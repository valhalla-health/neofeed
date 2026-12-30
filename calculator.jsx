// ============================================================
// TPN + Enteral Calculator — input-led, inline live results
// ============================================================
const { useState, useMemo } = React;
const D = window.NEOFEED_DATA;
// KCMH pharmacy stock strengths — every mL/day conversion resolves through this
const S = D.KCMH_STOCK;

// Format for display: at most `d` decimals and never a trailing zero (1.0 -> "1",
// 1.25 -> "1.3") — D.displayNum. There used to be a keepZeros option for
// side-by-side columns (a Ca:P of 1.70); Praew ruled it out on 2026-09-22 with
// every other trailing zero, because "18.0" can be read as 180.
// Positive Infinity = nutrient-without-counterpart (e.g. Ca with no P) → show "!!"
const fmt = (n, d = 1) => n === Infinity ? "!!" : D.displayNum(n, d);

// The mL pharmacy draws up from a stock vial: one decimal, half up (Pp,
// 2026-10-27: "ของจริง นับทศนิยม 1 ตำแหน่ง เช่น 1.25 > 1.3 ml"). Every stock
// goes through it, MgSO₄, K₂HPO₄, ZnSO₄ and heparin included (they had 2
// decimals). displayNum clears the float tail before it rounds; toFixed(1)
// read a KCl of 0.35 mL as 0.3, because 0.35 is stored as 0.34999….
const roundMl = (n) => Number(D.displayNum(n, 1));
// D50W, the amino acid and SWFI are drawn up with large syringes, so their mL
// are whole numbers (TPN unit pharmacists, 2026-11-16: "Dextrose, amino, SWI
// ขอไม่มีทศนิยม เพราะใช้ syringe scale ใหญ่ในการตวง ที่ผ่านมาถ้าได้ทศนิยมจะปัดให้").
// Half up, as displayNum. The order, the screen and the printed doses keep the
// ordered figures; the bag may hold up to half a mL of each stock more or less,
// the tolerance pharmacy used by hand. D50W has two exceptions (see d50wVol).
const roundWholeMl = (n) => Number(D.displayNum(n, 0));

// Is the host serving another release than this tab loaded (2026-11-17)? A ward PC
// keeps a tab open for days, and a sign-out remounts the app without loading new
// code. On 2026-11-17 a tab opened before the 23:21 release went on saving the old
// calculation: the doctor's own sheet printed, the TPN room refused the order and
// asked for Submit again, the same tab sent the old calculation again, and it took a
// third press, after a reload. So the form reads the served version file when it
// opens, and warns before anyone types; a Submit then asks for a reload instead of
// sending. A read less than RELEASE_FRESH_MS old decides the Submit by itself, so a
// Submit waits on the network only when the form has been open longer than that.
// It fails open: a read that fails, or a file it cannot read, lets the Submit go as
// before, and the TPN room's page still refuses an order on other versions than its own.
const RELEASE_CHECK_MS = 5000;
const RELEASE_FRESH_MS = 60000;
// How often an open form reads the release again, so the read stays fresh (2026-11-28).
const RELEASE_REFRESH_MS = 45000;
const RELEASE_BEHIND_TEXT = "NeoFeed ออกรุ่นใหม่แล้ว แท็บนี้ยังเป็นรุ่นเก่า ยังไม่ได้ Submit กดโหลดหน้าใหม่ แล้วกด Submit อีกครั้ง";
const RELEASE_PRINT_TEXT = "NeoFeed ออกรุ่นใหม่แล้ว แท็บนี้ยังเป็นรุ่นเก่า พิมพ์ใบสั่งไม่ได้ กดโหลดหน้าใหม่ แล้วเปิด order อีกครั้ง";
const OPEN_ORDER_GONE_TEXT = "order นี้ถูกแก้หรือลบจากเครื่องอื่นแล้ว พิมพ์ฉบับนี้ไม่ได้ กลับไปที่รายชื่อแล้วเปิด order ใหม่";
const RELEASE_SENT_TEXT = "order ที่เพิ่ง Submit ส่งจากแท็บรุ่นเก่า ห้อง TPN จะไม่รับ กดโหลดหน้าใหม่ แล้วเปิด order กด Submit อีกครั้ง";
// true: the host serves another release. false: the same one. null: not known.
async function tabIsBehindRelease() {
  if (typeof fetch !== "function") return null;
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), RELEASE_CHECK_MS) : null;
  try {
    const res = await fetch("compiled/tpn-room-version.js", { cache: "no-store", ...(ctrl ? { signal: ctrl.signal } : {}) });
    if (!res || !res.ok) return null;
    return D.tabDiffersFromServed(await res.text());
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Every printed order is fitted just before the print dialog lays it out,
// whatever opened it (Print order, Print ทั้งหมด, or Ctrl+P): up to 115 % with
// larger figures, one A4 page (D.fitPrintSheet, 2026-11-16). A page with no
// order on it (the growth charts) has nothing to fit.
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("beforeprint", () => {
    document.querySelectorAll("#print-form, .print-batch-sheet").forEach((sheet) => D.fitPrintSheet(sheet));
  });
}

// A route's K⁺-in-bag limits as they are written: "<word> 120" for the red
// tier and "max 200" for the maximum. Where red IS the maximum (peripheral 60
// since 2026-10-08) nothing can be ordered above red, so a red tier would read
// "confirm > 60" beside "max 60", a confirmation that cannot happen; the
// maximum is shown alone (Pp, 2026-10-08: "ให้เหลือแค่ max 60"). `redWord` is
// what the surface calls the tier: "red >", "confirm >", "confirm above".
const kRedIsMax = (lim) => !!lim.hardMax && lim.red >= lim.hardMax;
const kBagLimitParts = (lim, redWord) => [
  kRedIsMax(lim) ? null : `${redWord} ${lim.red}`,
  lim.hardMax ? `max ${lim.hardMax}` : null,
].filter(Boolean);

// Safety alerts must be deterministic and clinically prioritised. A stable
// sort preserves the calculation order within each severity group so the
// screen does not jump around while a prescription is being edited.
function sortClinicalAlerts(items) {
  const priority = { crit: 0, warn: 1, info: 2 };
  return items
    .map((alert, index) => ({ alert, index }))
    .sort((a, b) => (priority[a.alert.level] ?? 3) - (priority[b.alert.level] ?? 3) || a.index - b.index)
    .map(({ alert }) => alert);
}

// ── Calculator input model ────────────────────────────────────────
// The one definition of "the raw inputs of an order": what gets restored from
// a saved entry, what gets saved as calcInput, and what "has this form changed
// since it was saved?" compares. Prefill and change-detection MUST go through
// the same function, or a freshly opened entry would read as edited.
function normalizeCalcInput(src, fallbackWeight, fallbackFluid) {
  src = src || {};
  return {
    // curWtG is the new key; src.wtG is the pre-migration key an older saved
    // entry/localStorage draft used for the same "weight typed into the field".
    curWtG: src.curWtG ?? src.wtG ?? fallbackWeight ?? 0,
    // Manual TPN calculation weight; 0 = follow the birth-weight-floor rule.
    // Absent from every entry saved before 2026-09-15, which is exactly the
    // automatic behaviour those orders were calculated with, so ?? 0 restores
    // them unchanged.
    tpnWtOverrideG: src.tpnWtOverrideG ?? 0,
    // A row saved before calcInput existed has no fluid plan; start it from the
    // ESPGHAN midpoint rather than 0 (2026-09-11 review, F10).
    fluidTargetPerKg: src.fluidTargetPerKg ?? fallbackFluid ?? 0,
    otherIV_mL: src.otherIV_mL ?? 0,
    drug_mL: src.drug_mL ?? 0,
    ioInput: src.ioInput ?? 0,
    ioOutput: src.ioOutput ?? 0,
    drainContent: src.drainContent ?? 0,
    // Intake/Output per kg on the TPN calc. weight (Pp, 2026-11-15). Absent
    // from every row saved before then, which used the usual divisor.
    ioUseTpnWt: src.ioUseTpnWt === true,
    // "ไม่มี drain" ticked (Pp, 2026-12-18): today's drain is 0 by choice, for an
    // infant who has had a drain entered before. I/O, like ioUseTpnWt, not the
    // order. Absent from every row saved before then: unticked.
    // Written only when true: a save that carries `noDrain: false` would look like a
    // changed order to a backend that does not know the key yet (gas-backend.gs
    // IO_FREE_CALC_KEYS), and every row saved before today lacks it.
    ...(src.noDrain === true ? { noDrain: true } : {}),
    // null = no route chosen yet: an infant's first order starts that way and
    // cannot be submitted with a bag until Peripheral or Central is pressed
    // (Pp, 2026-10-21). Only a row saved before then has no route key at all,
    // and it was ordered and printed as Central, so it reopens as Central.
    route: src.route === null ? null : (src.route ?? "central"),
    // "No TPN" ticked in Step 3 (Pp, 2026-11-01): the day has no bag and no
    // lipid. An absent key reads as unticked here; for a submitted row saved
    // before then with no bag and no lipid, withLegacyNoTpn sets it first.
    noTpn: src.noTpn === true,
    totalTPN_mL: src.totalTPN_mL ?? 0,
    deadVol_mL: src.deadVol_mL ?? 0,
    // Only on an order whose dead space was typed for a ward of สก. (deadVolFor); no other row gains a key.
    ...(src.deadVolFor ? { deadVolFor: String(src.deadVolFor) } : {}),
    // Only on an order written on a ward that tries the calculation (trialOrder below; D.trialWard).
    ...(src.trialOrder === true ? { trialOrder: true } : {}),
    dexPct: src.dexPct ?? 0,
    aaPerKg: src.aaPerKg ?? 0,
    // Which amino-acid stock (a KCMH_STOCK key). Absent from every entry saved
    // before 2026-09-18, all of which were Aminoven — the only stock there was.
    aaProduct: src.aaProduct ?? "aminoven10",
    lipidPerKg: src.lipidPerKg ?? 0,
    lipidDripHours: src.lipidDripHours ?? 24,
    naCl: src.naCl ?? 0,
    naAcet: src.naAcet ?? 0,
    glycophosP: src.glycophosP ?? 0,
    kCl: src.kCl ?? 0,
    k2hpo4: src.k2hpo4 ?? 0,
    mgPerKg: src.mgPerKg ?? 0,
    caPerKg: src.caPerKg ?? 0,
    extraP_mg_kg: src.extraP_mg_kg ?? 0,
    enType: src.enType ?? "BM_20",
    enVol: src.enVol ?? 0,
    enFreq: src.enFreq ?? 0,
    // A second feed (Pp, 2026-10-28). Absent from every entry saved before
    // then: there was one feed, so feed 2 is none.
    enType2: src.enType2 ?? "BM_20",
    enVol2: src.enVol2 ?? 0,
    enFreq2: src.enFreq2 ?? 0,
    isMEN: src.isMEN ?? false,
    inclSoluvit: src.inclSoluvit ?? true,
    inclPeditrace: src.inclPeditrace ?? true,
    // ZnSO₄ added on top of Peditrace, mg elemental Zn/kg/d (TPN team,
    // 2026-09-22). Absent from every entry saved before then: none was added.
    znPerKg: src.znPerKg ?? 0,
    inclAddamel: src.inclAddamel ?? false,
    heparinUmL: src.heparinUmL ?? 1,
    suppVitD: src.suppVitD ?? 0,
    suppCa: src.suppCa ?? 0,
    suppCaType: src.suppCaType ?? "CA_CACO3_350",
    suppPO4: src.suppPO4 ?? 0,
    suppPO4Type: src.suppPO4Type ?? "PO4_PHOSPHATE",
    suppMTV: src.suppMTV ?? false,
    suppFerdek: src.suppFerdek ?? 0,
    suppFeType: src.suppFeType ?? "FE_FERDEK",
  };
}
// Order-independent fingerprint of a flat input object.
// What was typed, without the mark the ward sets: an infant's move is not typing.
const typedKey = (inputs) => calcInputKey({ ...inputs, trialOrder: undefined });
function calcInputKey(inputs) {
  return JSON.stringify(inputs, Object.keys(inputs || {}).sort());
}

// The dead space a NEW order starts with (Praew, 2026-09-18: "ใน SCN+NICU
// แก้เป็น +30 ml อัตโนมัติไปเลย"). A dead space set on the order it is copied
// from is kept. Yesterday's 0 was the old default, so it — like an order with
// none — takes the ward's default (D.defaultDeadVolFor: 30 mL on the newborn
// wards). A saved order being reopened never comes through here: its dead
// space is part of the record, and so is an unsaved draft's. On a ward whose
// dead space is not known yet nothing is carried: the order copied from may
// have been made on NICU or SCN, and its 30 mL would pass as this ward's. Nor
// does one typed for such a ward follow the infant to NICU.
function newOrderDeadVol(src, patient) {
  if (window.NEOFEED_DATA.deadVolPending(patient)) return 0;
  const v = src?.deadVolFor ? 0 : Number(src?.deadVol_mL);
  return v > 0 ? v : window.NEOFEED_DATA.defaultDeadVolFor(patient);
}

// The route a NEW order copied from `src` starts on (Pp, 2026-10-21): the route
// of a day that had a bag, and none (null) after a day without one, so the
// prescriber presses it. A bag row with no route key (saved before calcInput
// kept one) returns undefined, which normalizeCalcInput reads as "central", the
// route it was printed with.
function bagRouteFrom(src) {
  return Number(src?.totalTPN_mL) > 0 ? src.route : null;
}

// "No TPN" on a row saved before the tick existed (2026-11-01). A SUBMITTED
// order with neither a bag nor lipid was a day without TPN, so it reads as
// ticked: it reopens, reprints and is copied to a new day without
// CR-NO-TPN-TICK holding it, and CR-NO-TPN-EN checks its feeds as it would
// today's. A draft stays unticked: its TPN may only not have been filled in
// yet. A row whose calcInput already carries the key is read as saved. Only a
// row that recorded its TPN volume counts: an empty or unparsed calcInput is
// missing data, not a day without TPN.
// The rule is D.orderIsNoTpn, which the ward's print list reads too.
function withLegacyNoTpn(entry, src) {
  const ci = entry?.calcInput;
  if (!src || !ci || typeof ci !== "object" || Object.prototype.hasOwnProperty.call(ci, "noTpn")) return src;
  return window.NEOFEED_DATA.orderIsNoTpn(entry) ? { ...src, noTpn: true } : src;
}

// What the "changes vs previous order" list compares — per-kg ORDER values,
// so a weight change alone doesn't flag every electrolyte line.
const ORDER_DIFF_FIELDS = [
  ["route", "Route", ""],
  ["noTpn", "No TPN", ""],
  ["ioUseTpnWt", "I/O on TPN calc. weight", ""],
  ["fluidTargetPerKg", "Target fluid", "mL/kg/d"],
  ["totalTPN_mL", "TPN volume", "mL/d"],
  ["deadVol_mL", "Dead space", "mL"],
  ["dexPct", "Dextrose", "%"],
  ["aaPerKg", "Amino acid", "g/kg/d"],
  ["aaProduct", "Amino acid product", ""],
  ["lipidPerKg", "20% lipid", "g/kg/d"],
  ["lipidDripHours", "Lipid over", "h"],
  ["naCl", "20% NaCl", "mEq/kg/d"],
  ["naAcet", "Na acetate", "mEq/kg/d"],
  ["glycophosP", "Glycophos", "mL/kg/d"],
  ["kCl", "KCl", "mEq/kg/d"],
  ["k2hpo4", "K₂HPO₄", "mEq/kg/d"],
  ["mgPerKg", "MgSO₄", "mg/kg/d"],
  ["caPerKg", "Ca gluconate", "mg/kg/d"],
  ["heparinUmL", "Heparin", "U/mL"],
  ["inclSoluvit", "Soluvit", ""],
  ["inclPeditrace", "Peditrace", ""],
  ["znPerKg", "ZnSO₄", "mg Zn/kg/d"],
  ["otherIV_mL", "Other IV", "mL/d"],
  ["drug_mL", "Drug volume", "mL/d"],
  ["enType", "Feed", ""],
  ["enVol", "Feed volume", "mL/feed"],
  ["enFreq", "Feeds", "/d"],
  ["enType2", "Feed 2", ""],
  ["enVol2", "Feed 2 volume", "mL/feed"],
  ["enFreq2", "Feed 2 feeds", "/d"],
  ["isMEN", "MEN", ""],
  ["suppVitD", "Vit D", "IU/kg/d"],
  ["suppCa", "Oral Ca", "mg/kg/d"],
  ["suppPO4", "Oral PO₄", "mg/kg/d"],
  ["suppFerdek", "Oral Fe", "mg/kg/d"],
  ["suppMTV", "Munti-vim", ""],
];
function describeOrderValue(key, v) {
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (key === "enType2" && v == null) return "none";
  if (key === "enType" || key === "enType2") return (window.NEOFEED_DATA.EN_DB[v]?.label || v).split(" (")[0];
  if (key === "aaProduct") return window.NEOFEED_DATA.KCMH_STOCK[v]?.label || v;   // names the product: a change of stock
  // Stored in mEq, read in mg (Pp, 2026-10-28).
  if (key === "mgPerKg" && typeof v === "number") return window.NEOFEED_DATA.displayNum(v * window.NEOFEED_DATA.MG_MG_PER_MEQ, 2);
  // Glycophos typed by P has no end to its decimals (20 mg = 0.645161… mL/kg):
  // 4 decimals at most, as on the printed order; 0.0625 stays 0.0625.
  if (key === "glycophosP" && typeof v === "number" && isFinite(v)) return window.NEOFEED_DATA.displayNum(v, 4);
  // A volume derived from Rate × 24 used to reach this list — and the printed
  // pharmacy form — as "98.39999999999999" (review 2026-09-17, UP-C13).
  // toPrecision(12) strips float noise without rounding away a real decimal
  // (a Glycophos 0.0625 mL/kg/d stays 0.0625).
  if (typeof v === "number" && isFinite(v)) return String(Number(v.toPrecision(12)));
  // A route not yet chosen (null) reads "—", never "null".
  if (v == null) return "—";
  return String(v);
}
// Feed 2's milk means nothing on an order that gives no feed 2 (2026-10-28,
// Vera): it reads "none" there, and is left out when neither order gives one,
// so removing feed 2 never reads as a switch to the default milk.
const feed2Given = (o) => Number(o.enVol2) * Number(o.enFreq2) > 0;
// → [{ label, from, to, unit }] for every order field that differs.
function diffOrderInputs(prev, cur) {
  const out = [];
  for (const [key, label, unit] of ORDER_DIFF_FIELDS) {
    let a = prev[key], b = cur[key];
    if (key === "enType2") { a = feed2Given(prev) ? a : null; b = feed2Given(cur) ? b : null; }
    if (a === b) continue;
    if (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1e-9) continue;
    out.push({ label, from: describeOrderValue(key, a), to: describeOrderValue(key, b), unit });
  }
  return out;
}

// N1 (stakeholder walk, 2026-11-07; Pp: "บันทึกได้แค่ I/O"): while the nursing
// log is off, a nurse account records Intake/Output through the order itself, so
// on a doctor's order it may save those three boxes and nothing else. Any other
// Submit, or a re-save of an order the app holds, goes back to a doctor. The
// backend refuses the same writes in the same words (gas-backend.gs
// NURSE_SUBMIT_REFUSAL), so the two must stay identical.
const NURSE_SUBMIT_TEXT = "ใบสั่งนี้ต้องให้แพทย์ตรวจและกด Submit ใหม่ พยาบาลบันทึกได้เฉพาะ I/O";
// The fingerprint of an order without its Intake/Output: equal before and after
// a nurse's save, or the nurse changed more than I/O.
// The "I/O ใช้น้ำหนักคำนวณ TPN" tick is I/O too (Pp, 2026-11-15).
const orderKeyWithoutIo = (inputs) => calcInputKey({ ...inputs, ioInput: 0, ioOutput: 0, drainContent: 0, ioUseTpnWt: false, noDrain: false });
// The same, without the two weight boxes: what must still match when only Current weight
// is corrected on a submitted order (weightOnlyByDoctorNow, Pp, 2026-12-27). Whether the
// TPN calc. weight itself stayed is asked beside it, never read from this key.
const orderKeyWithoutWeight = (inputs) => orderKeyWithoutIo({ ...inputs, curWtG: 0, tpnWtOverrideG: 0 });

// Top insight 3 (stakeholder walk, 2026-11-07): an order held because NeoFeed's
// calculation or the dosing weight moved since it was saved lists each figure
// that changed, old against new, before anyone saves it again (Pp: "เก็บทุกตัว
// จากนี้ไป"). Every save keeps these figures, as printed (the same decimals as
// the front sheet, as strings), in calcInput.printedFigures; the held order
// compares them with the figures it would print now. A key added here later is
// skipped for rows saved before it. Not an input: normalizeCalcInput ignores it.
const PRINTED_FIGURES = [
  ["wtKg", "Weight for calculation", "kg", 2, (x) => x.wtKg],
  ["deliveredMl", "TPN delivered", "mL/day", 1, (x) => x.totalTPN_mL],
  ["preparedMl", "TPN prepared", "mL/day", 1, (x) => x.calc.preparedVol],
  ["dexG", "Dextrose in bag", "g", 1, (x) => x.calc.dexG_bag],
  ["dexGkg", "Dextrose", "g/kg/d", 2, (x) => x.calc.dexGPerKg],
  ["d50wMl", "D50W", "mL", 1, (x) => x.calc.d50wVol],
  ["aaMl", "Amino acid", "mL", 1, (x) => x.calc.solVol?.aa],
  ["lipidMl", "20% SMOF", "mL", 1, (x) => x.calc.solVol?.lipidSMOF],
  ["vitalipidMl", "Vitalipid N infant", "mL", 1, (x) => x.calc.vitalipidVol],
  ["lipidBagMl", "Lipid syringe total", "mL", 1, (x) => x.calc.lipidBagVol],
  ["lipidRate", "Lipid pump rate", "mL/hr", 1, (x) => x.lipidPump?.rate],
  ["lipidHours", "Lipid infusion", "h", 1, (x) => x.lipidPump?.hours],
  ["lipidGkgh", "Lipid", "g/kg/h", 2, (x) => x.lipidPerKg > 0 ? window.NEOFEED_DATA.lipidGkghAt(x.lipidPerKg, x.calc.lipidBagVol, x.lipidDripHours || 24) : 0],
  ["naClMeq", "20% NaCl", "mEq", 1, (x) => x.naCl * (x.calc.factor || 0)],
  ["naClMl", "20% NaCl", "mL", 1, (x) => x.calc.solVol?.naCl],
  ["naAcetMeq", "Na acetate", "mEq", 1, (x) => x.naAcet * (x.calc.factor || 0)],
  ["naAcetMl", "Na acetate", "mL", 1, (x) => x.calc.solVol?.naAcet],
  ["glycophosMl", "Glycophos", "mL", 1, (x) => x.calc.solVol?.glycophos],
  ["naKg", "Na", "mEq/kg/d", 2, (x) => x.calc.naKg],
  ["k2hpo4Meq", "K₂HPO₄", "mEq", 1, (x) => x.k2hpo4 * (x.calc.factor || 0)],
  ["k2hpo4Ml", "K₂HPO₄", "mL", 1, (x) => x.calc.solVol?.k2hpo4],
  ["kClMeq", "KCl", "mEq", 1, (x) => x.kCl * (x.calc.factor || 0)],
  ["kClMl", "KCl", "mL", 1, (x) => x.calc.solVol?.kCl],
  ["mgMg", "MgSO₄", "mg", 1, (x) => x.mgPerKg * window.NEOFEED_DATA.MG_MG_PER_MEQ * (x.calc.factor || 0)],
  ["mgMl", "MgSO₄ 10%", "mL", 1, (x) => x.calc.solVol?.mg],
  ["caMg", "Ca gluconate", "mg", 0, (x) => x.caPerKg * (x.calc.factor || 0)],
  ["caMl", "10% Ca gluconate", "mL", 1, (x) => x.calc.solVol?.ca],
  ["soluvitMl", "Soluvit N", "mL/day", 1, (x) => x.inclSoluvit ? x.calc.soluvitVol : 0],
  ["peditraceMl", "Peditrace", "mL/day", 1, (x) => x.inclPeditrace ? x.calc.peditrace_vol : 0],
  ["znMg", "ZnSO₄", "mg Zn", 2, (x) => x.znPerKg > 0 ? x.calc.znSO4_bag_mg : 0],
  ["heparinMl", "Heparin", "mL", 1, (x) => x.calc.solVol?.heparin],
  ["factor", "Factor", "", 3, (x) => x.calc.factor],
  ["gir", "GIR", "mg/kg/min", 1, (x) => x.calc.gir],
  ["protein", "Protein", "g/kg/d", 2, (x) => x.calc.proteinKg],
  ["kcal", "Energy", "kcal/kg/d", 0, (x) => x.calc.kcalKg],
  ["osm", "Osmolarity", "mOsm/L", 0, (x) => x.calc.osm],
  ["kBag", "K⁺ in bag", "mEq/L", 0, (x) => x.calc.kMeqPerL],
];
// A figure as the sheet prints it: "—" when there is none (PrintOrderForm's f).
const printedFigureText = (v, d) => (isFinite(v) && v > 0) ? window.NEOFEED_DATA.displayNum(v, d) : "—";
function printedFiguresOf(x) {
  const out = {};
  for (const [key, , , d, get] of PRINTED_FIGURES) out[key] = printedFigureText(get(x), d);
  return out;
}
// The Daily_Log columns every row has carried, for an order saved before
// printedFigures existed: the only old figures there are to compare.
const STORED_FIGURES = [
  ["fluid", "Fluid", "mL/kg/d", 1, (c) => c.totalFluidPerKg],
  ["gir", "GIR", "mg/kg/min", 1, (c) => c.gir],
  ["pro", "Protein", "g/kg/d", 2, (c) => c.proteinKg],
  ["kcal", "Energy", "kcal/kg/d", 0, (c) => c.kcalKg],
  ["na", "Na", "mEq/kg/d", 2, (c) => c.naTotalDelivered],
  ["k", "K", "mEq/kg/d", 2, (c) => c.kTotalDelivered],
  ["ca", "Ca", "mg/kg/d", 0, (c) => c.caKg],
  ["p", "P", "mg/kg/d", 0, (c) => c.pKg],
  ["enVolPerKg", "EN", "mL/kg/d", 1, (c) => c.enVolPerKg],
];
// → { basis: "printed" | "stored", changes: [{ label, from, to, unit }] }
function heldFigureChanges(entry, x) {
  const saved = entry?.calcInput?.printedFigures;
  const changes = [];
  if (saved && typeof saved === "object") {
    const now = printedFiguresOf(x);
    for (const [key, label, unit] of PRINTED_FIGURES) {
      if (typeof saved[key] !== "string" || saved[key] === now[key]) continue;
      changes.push({ label, from: saved[key], to: now[key], unit });
    }
    return { basis: "printed", changes };
  }
  for (const [key, label, unit, d, get] of STORED_FIGURES) {
    const from = printedFigureText(Number(entry?.[key]), d), to = printedFigureText(get(x.calc), d);
    if (from !== to) changes.push({ label, from, to, unit });
  }
  return { basis: "stored", changes };
}
// A nurse's I/O save on another account's order (N1) sends the order as stored,
// with only her Intake/Output and the save's time: the server writes the stored
// row whatever else is sent (gas-backend.gs _ioOnlyEntryFrom), and the ward's own
// copy then matches it until the next sync. An order the app holds for a doctor
// (calculation or dosing weight moved) stays held: Pp, 2026-11-07, "IO ... ไม่
// เกี่ยวกับใบสั่ง TPN", so I/O is recorded on it all the same.
const STORED_ORDER_FIELDS = ["dol", "weight", "fluid", "gir", "pro", "kcal", "na", "k", "ca", "p", "enVolPerKg", "route",
  "suppMTV", "suppVitD_IU", "suppCa_mg", "suppCaType", "suppPO4_mmol", "suppPO4Type", "suppFe_mg", "suppFeType"];
function storedOrderWithIo(saved, e) {
  const out = { ts: e.ts, status: e.status, ioInput: e.ioInput, ioOutput: e.ioOutput, drainContent: e.drainContent };
  for (const k of STORED_ORDER_FIELDS) out[k] = saved?.[k] !== undefined ? saved[k] : e[k];
  const ci = e.calcInput || {};
  out.calcInput = { ...(saved?.calcInput || {}), ioInput: ci.ioInput, ioOutput: ci.ioOutput, drainContent: ci.drainContent,
    ioUseTpnWt: ci.ioUseTpnWt === true ? true : undefined,
    noDrain: ci.noDrain === true ? true : undefined,
    savedAt: ci.savedAt, orderBy: ci.orderBy, orderRev: ci.orderRev, orderAt: ci.orderAt };
  out.constantsVersion = saved?.calcInput?.constantsVersion || saved?.constantsVersion || "";
  // The patient's rule set, as every save sends it: the backend refuses an order
  // whose set differs (Vera, 2026-11-25).
  out.ruleSet = e.ruleSet;
  out.appVersion = saved?.appVersion || "";
  out.printJson = null;
  return out;
}
const heldChangeLine = (c) => `${c.label} ${c.from} → ${c.to}${c.unit ? " " + c.unit : ""}`;

// Unsaved work survives a forced logout (session expiry mid-save) — 2026-09-11
// review, F3. Keyed per patient AND per order date, so it can never be offered
// on a different day's order. Cleared on a successful save and on deliberate
// logout (app.jsx); anything older than this is discarded unread.
const DRAFT_MAX_AGE_MS = 72 * 60 * 60 * 1000;
const draftStorageKey = (sessionId, dateStr) => `neofeed_draft_${sessionId}_${dateStr}`;
// "Prefilled from previous submission" state (neofeed_calc_<sessionId>). It
// was never expired, so a shared ward PC kept every infant's last order
// indefinitely (review 2026-09-17, SEC-F3). A week is past any plausible
// "continue yesterday's order" use; anything older is deleted unread.
const CALC_STATE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// Whose unsaved draft this is (SEC-F3). Ward PCs are shared, so a draft is
// only ever offered back to the account that typed it. `userEmail` is the
// explicit prop; app.jsx currently passes only `userLabel`, which carries the
// email as "Name (email)" or as the bare email — so the email is read from
// there. No email → "" → drafts are written unowned and never offered.
function draftOwnerOf(userEmail, userLabel) {
  const email = String(userEmail || "").trim()
    || (String(userLabel || "").match(/([^\s()<>]+@[^\s()<>]+)/) || [])[1] || "";
  return email.toLowerCase();
}

// Who saved a row, for the printed form and the Save card. The row itself holds
// only the email the server stamped; the TPN team need a name to call about an
// order (2026-09-22), so each save also keeps the saver's own "Name (email)" as
// calcInput.savedByLabel. That name is shown only while its email is the row's
// — lastModifiedBy, else submittedBy — so it can never sit on someone else's
// save. Otherwise, and on rows saved before names were kept, the email alone.
// Since 2026-11-07 the row's order is calcInput.orderBy's (gas-backend.gs
// _orderByOf), so a nurse's I/O save does not put her name on a doctor's order.
function savedByOf(entry) {
  const email = String(entry?.calcInput?.orderBy || entry?.lastModifiedBy || entry?.submittedBy || "").trim();
  const label = String(entry?.calcInput?.savedByLabel || "").trim();
  return label && email && draftOwnerOf("", label) === email.toLowerCase() ? label : email;
}
// When a row was saved, in Bangkok time ("22/09/2569 10:30"), or "—".
function savedAtLabelOf(at) {
  return at && isFinite(Date.parse(at))
    ? new Date(at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "—";
}

// app.jsx inserts a new log row optimistically under "tmp_…" (or
// "local_tmp_…" with no backend) until the server returns the real entryId.
// Such a row is not saved yet: opening it and printing put an id on the
// pharmacy form that no Daily_Log row has, and saving it again targeted a row
// the server has never seen (review 2026-09-17, UP-C9). log.jsx keeps its own
// copy of this test — the two files load as separate scripts.
const isPendingEntryId = (id) => /^(local_)?tmp_/.test(String(id || ""));

// The TPN dosing weight (g) a saved row was calculated with (UP-C2). Every
// per-kg dose follows the dosing weight. Rows saved from 2026-09-17 carry it as
// calcInput.tpnWtG (exact), and a submitted one stays on it whatever is
// corrected later (orderWtG). Older rows don't, and the automatic weight they
// reopen on floors at `patient.bw`, so a corrected birth weight re-doses them
// with the form unchanged. Their weight is recovered only from
// columns whose formula has not changed and depends on nothing but the dosing
// weight: GIR (delivered dextrose g × 1000 ÷ 1440 ÷ kg) or EN mL/kg/d. No such
// evidence → null → this rule never blocks (it holds a row back only when the
// record itself shows the weight moved). A row that old has no CONSTANTS_VERSION
// stamp either, so calcMoved holds it until it is saved again.
function savedDosingWeightOf(entry) {
  const ci = entry?.calcInput || {};
  const num = (v) => { const x = Number(v); return isFinite(x) ? x : 0; };
  if (num(ci.tpnWtG) > 0) return { g: num(ci.tpnWtG), exact: true, typed: num(ci.tpnWtOverrideG) };
  const dexG = num(ci.totalTPN_mL) * num(ci.dexPct) / 100, gir = num(entry?.gir);
  if (dexG > 0 && gir > 0) return { g: dexG * 1000 / (1440 * gir) * 1000, exact: false };
  const enTotal = num(ci.enVol) * num(ci.enFreq) + num(ci.enVol2) * num(ci.enFreq2), enPerKg = num(entry?.enVolPerKg);
  if (enTotal > 0 && enPerKg > 0) return { g: enTotal / enPerKg * 1000, exact: false };
  return null;
}

// The CONSTANTS_VERSION a saved row's figures were computed with (calcMoved) is
// D.savedCalcVersionOf, in data.js since 2026-11-17, so the ward list reads the
// same rule (D.orderHeldForResubmit, its "ต้อง Submit ใหม่" tag).

// The version of the sticker figures a saved row carries (D.STICKER_SCHEMA_VERSION),
// from the marker handleSave puts in calcInput.printJsonV. null = none: a row
// saved before 2026-10-31, or one with no TPN bag. The figures themselves live
// in Daily_Log AM, which the ward sync does not read, so the marker is the only
// way this form can tell (tpn-room-stickers, 2026-10-31). Not an input:
// normalizeCalcInput ignores it, so it never makes a row look edited.
function savedFiguresVOf(entry) {
  const v = Number(entry?.calcInput?.printJsonV);
  return v > 0 ? v : null;
}

// `name` + `required` + `onBlankChange` implement the "every field must be
// filled in before this order can be saved" rule (2026-09-15). What counts as
// filled is deliberately **the box is not empty**, not "the value is > 0":
// a fresh form renders 0 as an empty box with a "0" placeholder, so a field
// nobody has touched looks exactly like a field someone deliberately zeroed.
// Requiring a typed character separates the two — Other IV, Drug volume and
// Drain really are 0 most days, and the point of the rule is that somebody
// says so rather than that the default says so.
//
// `seedZero` is the other half: when the form is hydrated from a row that was
// already saved, a stored 0 IS an entered value, so it renders as "0" rather
// than as an empty box the user would have to re-type to save a correction to
// some other field.
// Which of two weights more than D.TPN_WT_ASK_DIFF apart to dose on (Pp,
// 2026-12-24). Neither is offered as the default. Back, Escape and a tap outside
// answer nothing: the last order's weight stands and Submit asks again.
function WeightChoice({ today, last, diff, note, onToday, onLast, onEdit, onClose }) {
  const boxRef = React.useRef(null);
  React.useEffect(() => { boxRef.current?.focus(); }, []);
  const pick = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, width: "100%", minHeight: 52, fontSize: 14.5, whiteSpace: "normal", textAlign: "left" };
  const g = { fontWeight: 700, fontSize: 17, whiteSpace: "nowrap" };
  return (
    <div className="modal-backdrop wt-choice" onClick={onClose} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="modal-box" role="dialog" aria-modal="true" aria-labelledby="wt-choice-title" tabIndex={-1} ref={boxRef}
        style={{ outline: "none" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2 id="wt-choice-title">ใช้น้ำหนักไหนคิดใบสั่งนี้</h2></div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5, lineHeight: 1.55 }}>
          <div>
            {note && <div>{note}</div>}
            {today.name} {diff > 0 ? "มากกว่า" : "น้อยกว่า"}น้ำหนักที่ใช้คิดครั้งก่อน <b className="num">{fmt(Math.abs(diff) * 100, 0)}%</b>
          </div>
          <button type="button" className="btn wt-today" style={pick} onClick={onToday}>
            <span>{today.name}</span><span className="num" style={g}>{fmt(today.g, 0)} g</span>
          </button>
          <button type="button" className="btn wt-last" style={pick} onClick={onLast}>
            <span>น้ำหนักที่ใช้คิดครั้งก่อน{last.dol ? ` (DOL ${last.dol})` : ""}</span><span className="num" style={g}>{fmt(last.g, 0)} g</span>
          </button>
          <div style={{ fontSize: 12.5, color: "var(--ink-2)" }}>
            {diff > 0 ? (note ? "" : "ถ้าเด็กบวม ให้เลือกน้ำหนักที่ใช้คิดครั้งก่อน") : "ถ้าไม่แน่ใจว่าชั่งถูก ให้ชั่งใหม่ก่อน"}
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn wt-edit" onClick={onEdit}>แก้ Current weight</button>
        </div>
      </div>
    </div>);
}

function NumField({ label, unit, value, onChange, step = 1, min = 0, hint,
  name, required = false, seedZero = false, onBlankChange }) {
  // Set once the user types anything into this box, cleared when they empty
  // it again. Without it a typed "0" erased itself: the keystroke sets the
  // value to 0, the sync effect below re-renders 0 as an empty box, and the
  // field the user just filled in reads as blank again — which the save gate
  // would then refuse, with no way to satisfy it. A field remounts (see the
  // `key` on the required fields) when the form moves to another patient or
  // entry, so this never carries one order's answer into the next.
  const typedRef = React.useRef(false);
  const shown = (v) => (v || ((seedZero || typedRef.current) && v === 0)) ? String(v) : "";
  const [raw, setRaw] = React.useState(() => shown(value));
  const focusedRef = React.useRef(false);
  React.useEffect(() => {
    if (focusedRef.current) return;
    setRaw(shown(value));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, seedZero]);
  // Report blankness up on every change, and once on mount so a field nobody
  // ever touches still counts against the save gate.
  React.useEffect(() => {
    if (!required || !onBlankChange || !name) return;
    onBlankChange(name, raw.trim() === "");
  }, [raw, required, name, onBlankChange]);
  const handle = (e) => {
    // Every field here is a physical clinical quantity (weight/volume/rate/
    // dose/%) — none are legitimately negative, so "-" isn't in the allowed
    // charset at all (rather than allowing it then clamping after parse,
    // which would still let a bad value slip through onChange transiently).
    let s = e.target.value.replace(/[^0-9.]/g, "");
    const firstDot = s.indexOf(".");
    if (firstDot !== -1) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
    typedRef.current = s !== "";   // emptying the box makes it blank again
    setRaw(s);
    let v = parseFloat(s);
    if (isNaN(v)) v = 0;
    if (min !== undefined && v < min) v = min;
    onChange(v);
  };
  return (
    <div className="field">
      {/* <wbr/>: the unit may drop under the label in a narrow column — with
          nothing to break at, "Frequency(feeds/d)" ran past a 280px phone's
          clipped step edge (2026-09-25 phone sweep). */}
      <label>{label}{unit && <><wbr /><span className="unit">({unit})</span></>}</label>
      <input
        type="text" inputMode="decimal" className="inp num"
        value={raw} placeholder="0" onChange={handle}
        onFocus={(e) => { focusedRef.current = true; e.target.select(); }}
        // Re-sync on blur so the box always shows the value actually in use
        // once focus leaves it. Without this, a field whose `value` is
        // computed rather than stored (the TPN calc weight falling back to
        // its automatic figure when the override is cleared) stays visually
        // empty while the order below it is calculated from a real number.
        // A field the user genuinely emptied re-renders empty, which is what
        // keeps the required-field gate honest.
        onBlur={() => { focusedRef.current = false; setRaw(shown(value)); }} />
      {hint && <div className="field-hint" style={{ fontSize: 10.5, color: "var(--ink-3)", marginTop: 2 }}>{hint}</div>}
    </div>);
}

function Chk({ label, value, onChange, hint }) {
  return (
    <label className="chk-label" style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 10px", borderRadius: 6, background: value ? "var(--brand-bg)" : "var(--bg-2)", border: `1px solid ${value ? "var(--brand-line)" : "var(--line-2)"}`, cursor: "pointer", fontSize: 13 }}>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 2, width: 18, height: 18, flexShrink: 0 }} />
      <span>
        <span style={{ fontWeight: 500, color: value ? "var(--brand-2)" : "var(--ink)" }}>{label}</span>
        {hint && <span className="chk-hint" style={{ display: "block", color: "var(--ink-3)", marginTop: 2, fontSize: 11 }}>{hint}</span>}
      </span>
    </label>);

}

// ── Step 2: one feed's milk, then its kcal/oz ───────────────
// Pp, 2026-10-28: "เลือกชนิดนม ต่อมาเลือก kcal/oz" for each feed. Both selects
// read D.EN_PRODUCTS; `value` and `onChange` carry the EN_DB key the order
// saves. Changing the milk keeps the kcal/oz when the new milk comes in it,
// else takes its first and says so beside the picker (Vera, 2026-10-28:
// Infatrini 30 → Pre Nan became 22 with nothing to point it out). A key the
// list does not offer is shown, never swapped.
function EnFeedPicker({ value, onChange }) {
  const atAny = D.enProductOf(value);   // found even when hidden: its kcal/oz carries over
  const at = atAny && !atAny.product.hidden ? atAny : null;   // shown as offered
  const offered = D.EN_PRODUCTS.filter(p => !p.hidden);   // FBM with HMF hidden (Pp, 2026-11-11)
  const groups = [...new Set(offered.map(p => p.group))];
  // The kcal/oz the last change of milk could not keep. Shown only while the
  // feed is still the one it switched to, so it never outlives that choice.
  const [dropped, setDropped] = React.useState(null);
  const pickProduct = (id) => {
    const p = offered.find(x => x.id === id);
    if (!p) return;
    const same = atAny && p.strengths.find(([oz]) => oz === atAny.kcalOz);
    const next = same || p.strengths[0];
    setDropped(atAny && !same ? { from: atAny.kcalOz, to: next[0], milk: p.label, key: next[1] } : null);
    onChange(next[1]);
  };
  return (<>
    {/* The same three columns as the Volume / Frequency row below: the milk spans
        two, kcal/oz takes the third (Pp, 2026-10-28: a fixed 112 px kcal/oz box
        beside a full-width milk box was out of proportion on desktop). */}
    <div className="en-picker" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
      <div className="field" style={{ gridColumn: "span 2" }}>
        <label>Feed type</label>
        <select className="sel en-product" value={at ? at.product.id : ""} onChange={(e) => pickProduct(e.target.value)}>
          {!at && <option value="">{D.EN_DB[value]?.label || value}</option>}
          {groups.map(g => (
            <optgroup key={g} label={g}>
              {offered.filter(p => p.group === g).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="field">
        <label>kcal/oz</label>
        {/* One strength (Breast Milk 20, FBM with HMF 24, Infatrini 30): fixed,
            shown locked so it never reads as a broken dropdown (Pp, 2026-11-11). */}
        <select className="sel en-strength" value={value} onChange={(e) => onChange(e.target.value)}
          disabled={!!at && at.product.strengths.length === 1}
          title={at && at.product.strengths.length === 1 ? `${at.product.label}: ${at.kcalOz} kcal/oz เสมอ` : undefined}>
          {(at ? at.product.strengths : [["—", value]]).map(([oz, k]) => <option key={k} value={k}>{oz}</option>)}
        </select>
        <div className="field-hint" style={{ fontSize: 10.5, color: "var(--ink-3)", marginTop: 2 }}>{fmt(D.EN_DB[value]?.kcal, 0)} kcal/100 mL</div>
      </div>
    </div>
    {dropped && dropped.key === value && (
      <div className="en-strength-changed" role="status" style={{ fontSize: 11.5, fontWeight: 600, color: "var(--warn-ink)", marginTop: 4 }}>
        kcal/oz {dropped.from} → {dropped.to}: {dropped.milk} ไม่มี {dropped.from} kcal/oz — ตรวจ kcal/oz ก่อน Submit
      </div>
    )}
  </>);
}

// What `calc` costs a day's feeds at when they have no composition: nothing
// is fed, or a feed's key is not in EN_DB, which refuses the order (feedUnknown).
const EN_NO_FEED = { kcal: 0, pro: 0, fat: 0, cho: 0, na: 0, k: 0, ca: 0, p: 0, osm: null, lf: false };

// With two feeds, each sits in its own box under its own title, and says what
// it gives over the day.
const EN_FEED_BOX = { padding: 10, border: "1px solid var(--line)", borderRadius: 8 };
const EN_FEED_TITLE = { fontSize: 11, fontWeight: 700, color: "var(--brand-2)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 };
function EnFeedDay({ mlPerDay, wtKg }) {
  return (
    <div className="en-feed-day" style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 4 }}>
      = <span className="num">{fmt(mlPerDay, 1)}</span> mL/day · <span className="num">{wtKg > 0 ? fmt(mlPerDay / wtKg, 0) : "—"}</span> mL/kg/d
    </div>
  );
}

// ── Range bar: green / yellow / red zones ────────────────────
// Praew, 2026-09-22: "สีที่เคยกำหนด range เฝ้าระวัง หายไปหมด ให้เอากลับมา สีเขียว
// OK, สีเหลืองระวัง สีแดง alert". The bar had become one Sage band on a grey
// track, and once the accent moved onto the brand green the band, the accent
// and the OK green were one family — the bar stopped saying anything.
//
// The zones are NOT a second copy of the thresholds. `statusAt` is the very
// function that grades the tile (D.rangeStatus with the tile's own hard
// limits, or the tile's custom rule), sampled across the bar with every flip
// bisected to within 1e-6 of the bar's width. So the colour under the needle
// is always the tile's status, and a hard limit can only move in one place.
// test/verify-status-zones.cjs asserts exactly that, tile by tile.
const ZONE_SAMPLES = 120;
function meterZones(statusAt, m) {
  const zones = [];
  const cell = (i) => (i + 0.5) / ZONE_SAMPLES * m;   // midpoints: never exactly 0 ("empty")
  let start = 0, prev = statusAt(cell(0));
  for (let i = 1; i < ZONE_SAMPLES; i++) {
    const s = statusAt(cell(i));
    if (s === prev) continue;
    let lo = cell(i - 1), hi = cell(i);
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (statusAt(mid) === prev) lo = mid; else hi = mid; }
    zones.push({ from: start, to: hi, status: prev });
    start = hi; prev = s;
  }
  zones.push({ from: start, to: m, status: prev });
  return zones;
}

function Meter({ value, target, max, optimal, statusAt }) {
  const m = max || target[1] * 1.6;
  const pct = (v) => Math.min(100, Math.max(0, v / m * 100));
  const zones = meterZones(statusAt || ((v) => D.rangeStatus(v, target)), m);
  return (
    <div className="meter">
      <div className="meter-track">
        {zones.map((z, i) => (
          <div key={i} className={`zone z-${z.status}`}
            style={{ left: `${pct(z.from)}%`, width: `${pct(z.to) - pct(z.from)}%` }} />
        ))}
        {optimal && (
          <div className="zone z-best" title={`Optimal: ${optimal[0]}–${optimal[1]}`}
            style={{ left: `${pct(optimal[0])}%`, width: `${pct(optimal[1]) - pct(optimal[0])}%` }} />
        )}
      </div>
      {/* Ink, not the status colour: it has to read on every zone, and the
          zone it sits in already says the status. Only for a real reading:
          0 is nothing entered ("empty", or a tile's own "nothing ordered")
          and Infinity is the "!!" of a nutrient with nothing to ratio it
          against — neither is a point on the scale, and a needle parked at
          either end would sit on a zone that contradicts the tile. */}
      {Number.isFinite(value) && value !== 0 &&
        <div className="needle" style={{ left: `${pct(value)}%` }} />}
    </div>);
}

// A tile that is off its range says so in a word, so it reads without the
// colour: on a greyscale print, on a colour-blind screen, on an iPad at the end
// of a night shift (WCAG 1.4.1; Hallmark audit 2026-10-11, C1). The direction
// is the value against the tile's own target, the same bounds the meter's zones
// are drawn from. An amber value that is still inside its target (a statusAt
// zone of its own) says "Caution": better a word that claims nothing about
// direction than a guessed one.
//
// A tile that is fine says nothing (Pp, 2026-10-11: "ไม่แสดง In range ตอนปกติ").
// Seventeen "In range" chips would spend the ward's attention on the state that
// needs none, the same call as the Osmolarity chip's in Step 3. The absence of a
// chip is the signal, so nothing depends on the green: it can be dropped from a
// print or a colour-blind screen without losing a reading.
function statusWord(status, value, target) {
  if (status !== "warn" && status !== "crit") return null; // ok, brand, empty
  const v = typeof value === "number" && !Number.isNaN(value) ? value : null;
  const lo = target && Number.isFinite(target[0]) ? target[0] : null;
  const hi = target && Number.isFinite(target[1]) ? target[1] : null;
  const below = v !== null && lo !== null && v < lo;
  const above = v !== null && hi !== null && v > hi;
  if (status === "crit") return below ? "Critical low" : above ? "Critical high" : "Critical";
  return below ? "Low" : above ? "High" : "Caution";
}

function Tile({ label, value, unit, decimals = 1, target, status, max, optimal, statusAt }) {
  const display = fmt(value, decimals); // fmt handles Infinity → "!!", null → "—"
  const word = statusWord(status, value, target);
  const shape = window.STATUS_ICON && window.STATUS_ICON[status];
  return (
    <div className={`metric s-${status}`}>
      {/* The chip sits beside .lbl, not in it: the label's own text is what
          the harnesses (and a screen reader's name for the tile) look up. */}
      <div className="metric-top">
        <div className="lbl">{label}</div>
        {word && (
          <span className={`stat-chip s-${status}`}>
            {shape && <span aria-hidden="true" style={{ display: "inline-flex" }}><Icon name={shape} size={13} stroke={2.2} /></span>}
            {word}
          </span>
        )}
      </div>
      <div className="val">{display}<span className="u">{unit}</span></div>
      {target && <Meter value={value || 0} target={target} max={max} optimal={optimal} statusAt={statusAt} />}
      {target && (
        <div className="target">
          <span>Range</span>
          {/* An open upper end (NPE:AA since 2026-10-27) reads "≥ 24", never "24–Infinity". */}
          <span className="range">{Number.isFinite(target[1]) ? `${target[0]}–${target[1]}` : `≥ ${target[0]}`}</span>
          {optimal && <span style={{ color:"var(--ok-ink)", marginLeft:8, fontSize:10 }}>▮ optimal {optimal[0]}–{optimal[1]}</span>}
        </div>
      )}
    </div>);
}

// The Remaining / Over-target box (under Step 6 since 2026-12-18), by tone: on target (within ±1 mL/d),
// room left, over by 1–10 mL/d (a caution) and over by more than 10 (critical).
const FLUID_TONE = {
  ok:   { bg: "var(--ok-bg)",    line: "var(--ok-line)",    ink: "var(--ok)" },
  left: { bg: "var(--brand-bg)", line: "var(--brand-line)", ink: "var(--brand-2)" },
  warn: { bg: "linear-gradient(180deg, var(--warn-bg), var(--surface) 75%)",
          line: "var(--warn-line)", ink: "var(--warn-ink)", stripe: "var(--warn)" },
  crit: { bg: "var(--crit-bg)",  line: "var(--crit)",       ink: "var(--crit)" },
};

function MiniReadout({ label, value, unit, fontSize = 13, color = "var(--ink)" }) {
  return (
    <div style={{ padding: "6px 10px", background: "var(--bg-2)", borderRadius: 4, display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
      <span style={{ fontSize: 11, color: "var(--ink-3)" }}>{label}</span>
      <span className="num" style={{ fontWeight: 600, fontSize, color }}>{value}<span style={{ fontSize: 10, color: "var(--ink-3)", marginLeft: 3 }}>{unit}</span></span>
    </div>);

}

// `mlPerKg`: the same dose in mL of stock per kg, for a stock entered in
// another unit — Glycophos is typed as mEq Na but drawn up in mL, so its mL/day
// sits beside the mEq Na/day at the same size (TPN team, 2026-09-22).
function SaltRow({ label, note, perKg, onChange, wtKg, unit = "mEq/kg/d", mlPerKg = 0 }) {
  const [raw, setRaw] = React.useState(perKg ? String(perKg) : "");
  const focusedRef = React.useRef(false);
  React.useEffect(() => {
    if (focusedRef.current) return;
    setRaw(perKg ? String(perKg) : "");
  }, [perKg]);
  const handle = (e) => {
    // A salt dose is a physical quantity — same reasoning as NumField just
    // above: "-" isn't in the allowed charset at all, rather than allowing it
    // and clamping after parse, which would let a negative value slip through
    // onChange transiently before the clamp caught it.
    let s = e.target.value.replace(/[^0-9.]/g, "");
    const fd = s.indexOf("."); if (fd !== -1) s = s.slice(0, fd + 1) + s.slice(fd + 1).replace(/\./g, "");
    setRaw(s);
    let v = parseFloat(s);
    if (isNaN(v)) v = 0;
    if (v < 0) v = 0;
    onChange(v);
  };
  return (
    <div className="salt-row-grid" style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr 90px", gap: 10, alignItems: "center", padding: "6px 0", borderBottom: "1px dashed var(--line-2)" }}>
      <div>
        <div style={{ fontSize: 12, color: "var(--ink)", fontWeight: 500 }}>{label}</div>
        {note && <div className="salt-note" style={{ fontSize: 11, color: "var(--ink-3)" }}>{note}</div>}
      </div>
      <input type="text" inputMode="decimal" className="inp num" style={{ height: 44 }}
        value={raw} placeholder="0" onChange={handle}
        onFocus={(e) => { focusedRef.current = true; e.target.select(); }}
        onBlur={() => { focusedRef.current = false; }} />
      <div style={{ fontSize: 11, color: "var(--ink-3)", textAlign: "right" }}>
        {wtKg > 0 && perKg > 0
          ? <><span className="num" style={{ color: "var(--ink)", fontWeight: 600, fontSize: 12 }}>= {fmt(perKg * wtKg, 1)}</span> {unit.replace("/kg/d", "/d").replace("/kg","")}
              {mlPerKg > 0 && (
                <div className="salt-ml"><span className="num" style={{ color: "var(--ink)", fontWeight: 600, fontSize: 12 }}>= {fmt(mlPerKg * wtKg, 2)}</span> mL/d</div>
              )}</>
          : <span style={{ color:"var(--ink-4)", fontSize:10 }}>{perKg > 0 ? `${perKg} ${unit.split("/")[0]}/kg` : "—"}</span>
        }
      </div>
    </div>);
}

// ============================================================
// Calculator
// ============================================================
// `scratch` (2026-09-21) — the Quick calc entry, reached from the floating
// button rather than from a patient. There is no patient, no Daily_Log row and
// no Google Sheet write: it is the same wizard, the same `calc`, run on a
// weight somebody types at the bedside. Everything that would persist a number
// is off (Save, Submit, Delete, the unsaved-draft store, the
// previous-submission store, the edit lock, the printed pharmacy form), and
// what stays is the arithmetic. Deliberately NOT folded into `centerPoint`:
// that mode still saves, just somewhere else.
function Calculator({ patient, entries, dol: dolProp, editEntry, baselineEntry, previousEntry, logDate, userLabel, userEmail, onLog, onUpdate, onPublish, onSaved, onOrderDate, onDelete, centerPoint, scratch,
  autoPrint = null, requestPrint = null,
  nursing = [], ordersReadOnly = false, nurseAccount = false, onOpenGrowth = null }) {
  // ── The date this order is FOR (review 2026-09-17, UP-C11) ────────────────
  // A new, non-back-dated order used to read "today" on every render, so a
  // form left open across midnight silently became the next day's order: its
  // required fields remounted blank under a new identity, its draft moved to a
  // new key, and Save stamped the new date (and the new DOL) onto numbers
  // typed for the old one. The date is now taken once, when the form opens
  // for a new order (reset on a patient switch in the prefill effect below),
  // and everything that identifies the order reads it: the draft key, the
  // required-field identity, the `ts` sent on save, the printed order date
  // and the DOL. An edit keeps its row's date; a back-fill keeps `logDate`.
  const [newOrderDate, setNewOrderDate] = useState(() => D.todayLocal());
  const orderDateKey = editEntry ? (D.normalizeDateStr(editEntry.ts) || D.todayLocal()) : (logDate || newOrderDate);
  const orderDayRolledOver = !scratch && !editEntry && !logDate && newOrderDate !== D.todayLocal();
  // App's `dol` is live (it ticks at midnight); the order's DOL is the one on
  // its own date — the same dolAtDate a back-filled order is given.
  const dol = orderDayRolledOver ? D.dolAtDate(patient, newOrderDate) : dolProp;
  // The target tables of this patient's rule set (data.js ruleTablesFor; by
  // age at admission, never by ward). Every band below reads them, not
  // D.TARGETS by name. Quick calc and Center Point have no patient: newborn.
  const RT = D.ruleTablesFor(patient);
  // Tell the page which day this order is for, so its header names the order's
  // own DOL and date, and looks up the previous order from it, instead of
  // moving to the next day at midnight while this order stays on its own.
  React.useEffect(() => { onOrderDate?.(orderDateKey); }, [orderDateKey]);
  // A new order for today reads the weight the strip shows; any other day —
  // an edit, a back-fill, an order left open past midnight — reads it as of
  // its own DOL, so an earlier day is never given a later weight.
  const orderIsToday = !editEntry && !logDate && !orderDayRolledOver;
  const weightAsOfDol = orderIsToday ? undefined : dol;
  const draftOwner = draftOwnerOf(userEmail, userLabel);

  // Current weight — the actual weight entered/measured for this log day.
  // Save writes it to the Daily_Log `weight` column, and from there
  // (D.weightSeries → D.currentWeight) it becomes the infant's weight on every
  // screen — once the order is saved, not while it is typed. The patient strip
  // used to show this box live, and kept an unsaved, draft or back-filled
  // figure there on every page until the patient changed (2026-09-24).
  const [curWtG, setCurWtG] = useState(0);

  // TPN calculated weight — the weight every dose/target below is actually
  // computed from. Floors at birth weight while the infant hasn't yet
  // regained it (KCMH bedside convention: dosing per-kg off a still-falling
  // post-natal-weight-loss nadir would over/under-dose everything), then
  // tracks current weight automatically once it clears birth weight.
  //
  // That rule still *prefills* the field, but since 2026-09-15 the attending
  // can override it (dry weight after a fluid shift, an oedematous infant,
  // a dosing weight agreed on rounds that is neither the birth weight nor
  // today's scale reading). `tpnWtOverrideG` is 0 when the automatic figure
  // is in use, which is what makes "type the automatic number" the same
  // thing as "no override" rather than a sticky manual value that stops
  // following the weight.
  const bwG = patient?.bw || 0;
  const [tpnWtOverrideG, setTpnWtOverrideG] = useState(0);
  // Current weight still empty on a patient's order: the per-kg figures show
  // from the last weight on record (the birth weight when there is none), until
  // today's is typed (Pp, 2026-12-24). It stands in for the TPN calc. weight
  // only. The Current weight box stays empty, a draft keeps weight 0, and
  // Submit and print wait for it. The quick calc has no infant to read.
  const recordedWeight = D.currentWeight(patient, entries, weightAsOfDol);
  const standInWtG = scratch || curWtG > 0 ? 0 : Number(recordedWeight?.w) || bwG;
  const calcFromWtG = curWtG > 0 ? curWtG : standInWtG;
  const autoWtG = (bwG > 0 && calcFromWtG > 0 && calcFromWtG < bwG) ? bwG : calcFromWtG;
  // The weight the last order was dosed on (Pp, 2026-12-24), set when a new
  // order opens; not read on a submitted order, which keeps its own (orderWtG). Typing
  // Current weight never moves the TPN calc. weight off it (the ward and Pp,
  // 2026-12-30: "ไม่อยากให้ sync ไป tpn cal weight อัตโนมัติ"): the form names both
  // weights, and today's is used once someone presses for it. From 2026-12-24
  // until then today's filled the box whenever it was within 10 %.
  const [savedStatus, setSavedStatus] = useState(editEntry ? (D.isDraftEntry(editEntry) ? "draft" : "submitted") : null);
  const [priorWt, setPriorWt] = useState(null);
  const priorWtG = scratch || savedStatus === "submitted" ? 0 : priorWt?.g || 0;
  const holdDiff = priorWtG > 0 && curWtG > 0 ? (autoWtG - priorWtG) / priorWtG : 0;
  // Dosing weight the saved row was calculated with — see savedDosingWeightOf.
  // null = nothing saved from this form, or a legacy row with no evidence.
  const [savedDosingWt, setSavedDosingWt] = useState(null); // { g, exact, typed }: typed is the TPN calc. weight box as saved
  // A submitted order stays on the weight it was dosed on, as saved, whichever of
  // Current weight and birth weight is corrected afterwards (Pp, 2026-12-30: "แก้ไข birth
  // weight หรือ current weight ใหม่ได้โดยที่ไม่ไปรบกวน TPN cal weight"). Only the TPN calc.
  // weight box moves it. A row from before that weight was recorded has none to keep.
  // `orderTyped`: that weight as the order's own box held it, typed or 0 for automatic.
  const orderWtG = savedStatus === "submitted" && savedDosingWt?.exact ? savedDosingWt.g : 0;
  const orderTyped = orderWtG > 0 && savedDosingWt.typed === orderWtG ? orderWtG : 0;
  // Today's weight taken over the hold ("ใช้น้ำหนักวันนี้"). It answers for that
  // weight only: a corrected Current weight is read by the rule again.
  const [todayTaken, setTodayTaken] = useState(false);
  // The dialog for a weight more than D.TPN_WT_ASK_DIFF away (Pp, 2026-12-24).
  // `wtKeptFor` is the automatic weight the last order's was chosen over, so a
  // corrected Current weight asks again. `wtBoxOn`: never while a weight is typed.
  const [wtKeptFor, setWtKeptFor] = useState(0);
  const [wtBoxOn, setWtBoxOn] = useState(false);
  const [wtAskClosed, setWtAskClosed] = useState(false);
  const takeToday = () => { setTpnWtOverrideG(autoWtG); setTodayTaken(true); setWtKeptFor(0); };
  const typeCurWt = (v) => {
    if (todayTaken) { setTpnWtOverrideG(orderTyped); setTodayTaken(false); }
    setWtKeptFor(0);
    setCurWtG(v);
  };
  const prefillWtG = orderWtG || priorWtG || autoWtG;
  const wtG = tpnWtOverrideG > 0 ? tpnWtOverrideG : prefillWtG;
  const tpnWtHeld = holdDiff !== 0 && wtG === priorWtG;
  const tpnWtAsOrdered = !tpnWtHeld && orderWtG > 0 && wtG === orderWtG;
  const wtChoiceDue = !ordersReadOnly && !nurseAccount && tpnWtHeld && Number(Math.abs(holdDiff).toPrecision(12)) > D.TPN_WT_ASK_DIFF && wtKeptFor !== autoWtG;
  const wtAskOpen = wtChoiceDue && !wtBoxOn && !wtAskClosed;
  const wtBoxFocus = {
    onFocus: () => { setWtBoxOn(true); setWtAskClosed(false); },
    onBlur: () => setWtBoxOn(false),
  };
  // The figure a typed weight is compared with. With no Current weight yet it is
  // the one the form stands on, never the last scale reading that was held off.
  const automaticWtG = curWtG > 0 ? autoWtG : prefillWtG;
  const tpnWtManual = wtG !== automaticWtG;
  // What an order is saved with: a kept weight is stored as the one typed in the
  // box, so the row reopens and reprints on it. With no Current weight yet, the
  // draft stores only what was typed, and is worked out again when it opens.
  const tpnWtToSave = curWtG > 0 ? (tpnWtManual ? wtG : 0) : tpnWtOverrideG;
  // Only says "= birth weight" when the automatic rule is what put it there.
  // An override that happens to equal the birth weight is still an override,
  // and the order form must not claim the floor rule produced it.
  const usingBirthWeight = !tpnWtManual && wtG === bwG && calcFromWtG > 0 && calcFromWtG < bwG;

  // Where the number in "Current weight" actually came from. The hint under
  // the TPN calc weight used to read "= current weight" whenever the
  // birth-weight floor was not engaged — including when the value beside it
  // had been carried over from yesterday's order, which is how the patient
  // strip could show 1,090 g over an order dosing 1,060 g with nothing on
  // screen admitting the difference (2026-09-23). The hint names the recorded
  // weight the box matches — D.currentWeight, the one every screen shows: a
  // growth-chart measurement (the nurses' morning weight included — it lands
  // in weights[]), or an earlier order's weight (since 2026-09-24; it used to
  // see the growth chart only). Anything else is a figure typed into this
  // order and not (yet) a recorded weight. It was the weight a new order started
  // from (Pp, 2026-09-24) until she had the box left empty (2026-12-24). Read
  // as of this order's own DOL when it is not today's — a back-filled DOL 8
  // order used to start at the DOL 20 weight.
  const weightIsRecorded = !!recordedWeight && curWtG > 0 && Math.round(curWtG) === Math.round(recordedWeight.w);
  const weightSourceHint = standInWtG > 0
    ? (priorWtG > 0 && wtG === priorWtG ? `= น้ำหนักที่ใช้คิดครั้งก่อน${priorWt.dol ? ` (DOL ${priorWt.dol})` : ""}`
      : recordedWeight ? `= น้ำหนักล่าสุด (DOL ${recordedWeight.dol})` : "= birth weight")
    : !weightIsRecorded ? "= น้ำหนักที่กรอกในใบสั่งนี้"
    : recordedWeight.src === "measured" ? `= น้ำหนักที่ชั่ง (DOL ${recordedWeight.dol})`
    : `= น้ำหนักในคำสั่ง DOL ${recordedWeight.dol}`;
  // Under an empty or typed box: the last weight on record, to compare with
  // (Pp, 2026-12-24: the box itself no longer starts from it).
  const lastWeightHint = editEntry || scratch || !recordedWeight ? undefined
    : `ล่าสุด ${fmt(recordedWeight.w, 0)} g (DOL ${recordedWeight.dol})`;
  // What the hold calls today's figure; a back-filled order is not "today".
  const heldName = autoWtG !== curWtG ? "birth weight" : orderDateKey === D.todayLocal() ? "น้ำหนักวันนี้" : `น้ำหนัก DOL ${dol}`;
  const wtKg = wtG / 1000;

  // ── Required-field gate (2026-09-15) ──────────────────────────────
  // Step 1 (the fluid plan + both weights) and the Intake / Output card must
  // be filled in before an order can be saved — see NumField for why "filled"
  // means a non-empty box rather than a non-zero value. Steps 2-6 are
  // deliberately NOT in this set: a day with no lipid, no oral supplement and
  // no enteral feed is a normal day, and a gate that demanded a typed 0 in
  // every one of those boxes would be cleared by rote within a week.
  //
  // The Center Point entry has no Intake / Output card: none of its three
  // values go to CP, and a required box whose answer is discarded only teaches
  // staff to type 0 (PR #57 review, finding 4). Other IV and Drug volume stay —
  // they feed the fluid budget the TPN volume is chosen against.
  const IO_FIELD_KEYS = new Set(["ioInput", "ioOutput", "drainContent"]);
  const REQUIRED_FIELDS = [
    { key: "fluidTargetPerKg", label: "Target fluid" },
    { key: "otherIV_mL",       label: "Other IV" },
    { key: "drug_mL",          label: "Drug volume" },
    { key: "curWtG",           label: "Current weight" },
    { key: "tpnWtG",           label: "TPN calc. weight" },
    { key: "ioInput",          label: "Input" },
    { key: "ioOutput",         label: "Urine output" },
    { key: "drainContent",     label: "Drain content" },
  ].filter(f => !((centerPoint || scratch) && IO_FIELD_KEYS.has(f.key)))
   // Quick calc saves nothing, so there is nothing to gate: a red "ยังกรอกไม่ครบ"
   // list under a form with no Save button is a dead end, and the one field it
   // would really be asking for (the weight) is already the first thing on the
   // screen and already reads 0 until it is typed.
   .filter(() => !scratch)
   // Nor does a nurse's (D5, 2026-09-24): a nurse computes, a prescriber saves.
   .filter(() => !ordersReadOnly);
  const [blankFields, setBlankFields] = useState(() => new Set(REQUIRED_FIELDS.map(f => f.key)));
  const reportBlank = React.useCallback((key, isBlank) => {
    setBlankFields(prev => {
      if (prev.has(key) === isBlank) return prev;   // no-op re-renders would loop
      const next = new Set(prev);
      if (isBlank) next.add(key); else next.delete(key);
      return next;
    });
  }, []);
  // "ไม่มี drain" (Pp, 2026-12-18): the small tick under Drain content. Drain is a
  // required box only for an infant who has had a drain entered before
  // (D.drainEverEntered, up to this order's date); on a day with none the tick
  // says so instead of a typed 0. For an infant who never had one the box may
  // stay empty and the order still submits.
  const [noDrain, setNoDrain] = useState(false);
  const [drainGen, setDrainGen] = useState(0);
  // The baseline and previous orders count beside the ward's list, so the answer
  // holds even where the list is not passed (a harness, a not-yet-synced row).
  const drainHistory = React.useMemo(
    () => D.drainEverEntered([...(Array.isArray(entries) ? entries : []), editEntry, baselineEntry, previousEntry].filter(Boolean), orderDateKey),
    [entries, editEntry, baselineEntry, previousEntry, orderDateKey]);
  const drainRequired = drainHistory && !noDrain;
  const blankRequired = REQUIRED_FIELDS.filter(f => (blankFields.has(f.key) || (f.key === "curWtG" && !(curWtG > 0)))   // a typed 0 is no weight
    && !(f.key === "drainContent" && !drainRequired));
  // Which required fields the entry being edited actually RECORDED. A stored
  // 0 is a typed 0 — it renders as "0" (NumField `seedZero`) so fixing a typo
  // elsewhere doesn't mean re-entering every zero the row already holds. A
  // field the row never carried (a legacy entry from before the Intake/Output
  // card) must come back blank instead, or the form would show a 0 nobody
  // wrote and the gate would count it as entered. Per field, not per entry,
  // because one row can be recorded in one and silent in the next.
  //
  // A brand-new form gets no credit at all, including one prefilled from
  // yesterday: yesterday's urine output is not today's.
  const seededZeros = React.useMemo(() => {
    const keys = new Set();
    if (!editEntry) return keys;
    const ci = editEntry.calcInput || {};
    const recorded = (v) => v !== undefined && v !== null && v !== "";
    const weight = ci.curWtG ?? ci.wtG ?? editEntry.weight;
    // Same precedence as withEntryIO: the dedicated columns are the record,
    // and they exist on rows whose calcInput predates them.
    const carried = {
      fluidTargetPerKg: ci.fluidTargetPerKg,
      otherIV_mL:       ci.otherIV_mL,
      drug_mL:          ci.drug_mL,
      curWtG:           weight,
      tpnWtG:           weight,
    };
    // A draft names the required boxes that were still blank when it was
    // saved (calcInput.blankFields). Their stored 0 is not a typed 0, so they
    // reopen blank and Submit still asks for them.
    const draftBlank = new Set(Array.isArray(ci.blankFields) ? ci.blankFields : []);
    Object.keys(carried).forEach(k => { if (recorded(carried[k]) && !draftBlank.has(k)) keys.add(k); });
    // Intake / Output: the AC–AE columns can't say "never recorded" —
    // getActivePatients returns Number('' || 0), so a row saved before the
    // card existed comes back with 0 in all three, and those zeros used to
    // count as entered (review 2026-09-17, UP-C5). A zero is a recorded zero
    // only when calcInput carries the key (every save since 2026-08-10 does);
    // a non-zero column is real data either way.
    ["ioInput", "ioOutput", "drainContent"].forEach(k => {
      if (draftBlank.has(k)) return;
      // A ticked "ไม่มี drain" is the answer, not the stored 0: unticking must ask again.
      if (k === "drainContent" && ci.noDrain === true) return;
      if (recorded(ci[k]) || (recorded(editEntry[k]) && Number(editEntry[k]) !== 0)) keys.add(k);
    });
    return keys;
  }, [editEntry]);
  // Intake / Output the prescriber took, with one tap, from the nurses' record
  // for the order's date (UX roadmap #4, D4): { date, keys, rec }, or null. A
  // figure the nurses recorded — a 0 included — is a measurement, so it seeds as
  // a typed zero and satisfies the required-field gate; a field they left blank
  // stays blank.
  const [nursingApplied, setNursingApplied] = useState(null);
  const seedsZero = (key) => seededZeros.has(key) || !!nursingApplied?.keys?.has(key);
  // A figure stops being "the nurses'" the moment the prescriber edits its box:
  // from then on an emptied box is blank, never the typed zero a recorded 0
  // seeds (review of 2026-09-24 — an emptied box snapped back to "0" and let a
  // Submit through on a figure nobody recorded).
  const releaseNursingKey = (key) => setNursingApplied(prev => {
    if (!prev?.keys?.has(key)) return prev;
    const keys = new Set(prev.keys);
    keys.delete(key);
    return keys.size ? { ...prev, keys } : null;
  });
  // Bumped by every take / re-take / clear of the nurses' figures: the three
  // Intake / Output boxes remount, so what they show is the value just set —
  // a box typed in before the tap must not keep its "typed" state, which would
  // show a cleared figure as "0" rather than blank.
  const [ioGen, setIoGen] = useState(0);
  // `nursing` is null while the backend does not serve nursing records (its
  // switch is off): nothing is offered then, and nothing already taken is
  // reported as "deleted" merely because the records stopped arriving.
  const nursingServed = Array.isArray(nursing);

  // Card key 1 — Fluid plan (displayed as Step 1)
  const [fluidTargetPerKg, setFluidTargetPerKg] = useState(0);
  const [otherIV_mL, setOtherIV_mL] = useState(0);
  const [drug_mL, setDrug_mL] = useState(0);

  // Intake/Output card (also Step 1's "volume" section). ioInput defaults to
  // the computed prescribed-fluid total and re-syncs to it as the fluid plan
  // changes, UNTIL the user edits it directly (ioInputTouched) or an entry is
  // restored/edited (a saved figure is the record — it must not get silently
  // recomputed out from under the user). Output/drain have no computed
  // default; they're bedside-measured numbers.
  const [ioInput, setIoInput] = useState(0);
  const [ioInputTouched, setIoInputTouched] = useState(false);
  // Ref mirror of ioInputTouched, read by the prescribed-fluid auto-sync
  // effect below. Both effects run in the same commit on mount, prefill
  // first — but the auto-sync effect's closure still saw the PRE-prefill
  // `false`, so it re-ran and overwrote the just-restored ioInput with the
  // (still zero, calc hadn't recomputed yet) prescribed total. The saved
  // Input silently came back as 0 on every edit, and saving again wrote that
  // 0 over the real figure. A ref updates synchronously, so the auto-sync
  // effect sees the prefill's decision in the same commit.
  const ioInputTouchedRef = React.useRef(false);
  const markIoInputTouched = (v) => { ioInputTouchedRef.current = v; setIoInputTouched(v); };
  const [ioOutput, setIoOutput] = useState(0);
  const [drainContent, setDrainContent] = useState(0);

  // Card key 2 — TPN main bag (displayed as Step 3)
  const [route, setRoute] = useState("central");
  // "No TPN" (Pp, 2026-11-01): the tick at the top right of Step 3 that
  // skips it. See tickNoTpn for what it clears, and noTpnOn for where it holds.
  const [noTpn, setNoTpn] = useState(false);
  // "I/O ใช้น้ำหนักคำนวณ TPN" (Pp, 2026-11-15): the Intake/Output card divides
  // by the TPN calc. weight instead of D.ioDivisorG's usual rule. Unticked by
  // default; saved with the order and carried into the next day's.
  const [ioUseTpnWt, setIoUseTpnWt] = useState(false);
  // What the tick cleared, so unticking it in the same visit puts it back.
  const noTpnStash = React.useRef(null);
  // Center Point's packet is a TPN order, so it offers no "No TPN": a row
  // that somehow carries the tick is read there as unticked.
  const noTpnOn = noTpn && !centerPoint;
  const [totalTPN_mL, setTotalTPN_mL] = useState(0); // mL/day DELIVERED to the infant (sheet C7)
  // Extra volume compounded that never reaches the infant — it stays in the giving
  // set (ปริมาตรคาสาย, sheet G8). Pharmacy prepares totalTPN_mL + this (sheet G7).
  // 0 = no overfill, which is how NeoFeed behaved before the Factor existed.
  const [deadVol_mL, setDeadVol_mL] = useState(0);
  // The ward the dead space was typed for, where the TPN room still owes that ward's (D.deadVolPending); "" otherwise.
  // Saved with the order, so NICU's 30 mL never passes for a ward of สก. after a transfer.
  const [deadVolFor, setDeadVolFor] = useState("");
  const typeDeadVol = (v) => { setDeadVol_mL(v); setDeadVolFor(D.deadVolPending(patient) ? D.patientWard(patient) : ""); };
  const [dexPct, setDexPct] = useState(0);
  const [aaPerKg, setAaPerKg] = useState(0);
  const [aaProduct, setAaProduct] = useState("aminoven10");   // KCMH_STOCK key — see aaStockKey
  const [lipidPerKg, setLipidPerKg] = useState(0);
  const [lipidDripHours, setLipidDripHours] = useState(24); // lipid bag infused over this many hours
  // Hours typed into the lipid pump card (TPN team, 2026-09-28), 1–24 h, to one
  // decimal — Center Point's sheet prints the hours to one decimal too. Over 24
  // is held at 24: lipid hangs 24 h at most, the same 24 h a pump may run
  // (D.PUMP_MAX_HOURS, CR-R-PUMP-RATE). Under 1 h is not taken — an emptied
  // box reads as 0 — so the box keeps the last good value and the bag is never
  // divided by 0 or by a fraction of an hour.
  const setLipidHoursTyped = (h) => {
    const r = Math.round(h * 10) / 10;
    if (r >= 1) setLipidDripHours(Math.min(r, D.PUMP_MAX_HOURS));
  };

  // Card key 3 — Electrolytes (displayed as Step 4; all zero baseline)
  const [naCl, setNaCl] = useState(0);
  const [naAcet, setNaAcet] = useState(0);
  // Glycophos® dosed by P (mmol P/kg/day = mL/kg/day since 1 mL = 1 mmol P)
  // Auto-contributes 2 mmol Na per mmol P — shown as computed readout, not input
  const [glycophosP, setGlycophosP] = useState(0);
  // How the Glycophos box is typed: "na" (mEq Na/kg/d, the KCMH worksheet's
  // way and the default) or "p" (mg P/kg/d, chips 15/30/45/60; Pp, 2026-11-06).
  // A view of the one stored dose, glycophosP: switching never changes the
  // order, so it is not saved, and every Calculator opens on Na.
  const [glycophosBy, setGlycophosBy] = useState("na");
  // The dose in the unit the box is typed in. Shown to 3 decimals at most, so
  // 15 mg P (15/31 mL/kg) reads 15 and its Na 0.968, never a float tail.
  const glycophosPerMl = glycophosBy === "p" ? S.glycophos.pMgPerMl : S.glycophos.naMeqPerMl;
  const glycophosTyped = Number(D.displayNum(glycophosP * glycophosPerMl, 3)) || 0;
  const setGlycophosTyped = (v) => setGlycophosP(v / glycophosPerMl);
  // Back to Na whenever the infant or the order changes: the header's "Switch
  // patient" keeps this component mounted, and a P left on from the last infant
  // would read the next infant's habitual "2" (mEq Na) as 2 mg P (Vera).
  React.useEffect(() => { setGlycophosBy("na"); }, [patient?.sessionId, editEntry]);
  const [kCl, setKCl] = useState(0);
  const [k2hpo4, setK2HPO4] = useState(0);
  const [mgPerKg, setMgPerKg] = useState(0);
  // MgSO₄ is always the 10% vial: KCMH uses no other (Praew, 2026-09-23), and the
  // 50% path, which no order ever used, is gone (Pp, 2026-10-27: "อันที่น้องกดไปก่อนหน้านี้ก็คิดตาม 10%MgSO4 ... เอาออกได้เลย").
  // A saved row's mgStrength is ignored.
  const [caPerKg, setCaPerKg] = useState(0);
  const [extraP_mg_kg, setExtraP_mg_kg] = useState(0);

  // Card key 5 — Enteral (displayed as Step 2)
  const [enType, setEnType] = useState("BM_20");
  const [enVol, setEnVol] = useState(0);
  const [enFreq, setEnFreq] = useState(0);
  // Feed 2 (Pp, 2026-10-28). It counts only while its volume × frequency is
  // above 0; showFeed2 is whether its fields are on screen.
  const [enType2, setEnType2] = useState("BM_20");
  const [enVol2, setEnVol2] = useState(0);
  const [enFreq2, setEnFreq2] = useState(0);
  const [showFeed2, setShowFeed2] = useState(false);
  const [isMEN, setIsMEN] = useState(false);

  // Card key 4 — Vitamins, Trace Elements, Heparin (displayed as Step 5)
  const [inclSoluvit,   setInclSoluvit]   = useState(true);
  const [inclPeditrace, setInclPeditrace] = useState(true);
  const [znPerKg,       setZnPerKg]       = useState(0);   // ZnSO₄, mg elemental Zn/kg/day
  const [inclAddamel,   setInclAddamel]   = useState(false);
  const [heparinUmL,    setHeparinUmL]    = useState(1);   // default 1 U/mL per KCMH practice

  // Card key 6 — Enteral Supplements (displayed as Step 6)
  const [suppVitD,   setSuppVitD]   = useState(0);               // IU/kg/day
  const [suppCa,     setSuppCa]     = useState(0);               // mg/kg/day elem Ca
  const [suppCaType, setSuppCaType] = useState("CA_CACO3_350");  // product key
  const [suppPO4,    setSuppPO4]    = useState(0);               // mg/kg/day elem P
  const [suppPO4Type,setSuppPO4Type]= useState("PO4_PHOSPHATE"); // product key
  const [suppMTV,    setSuppMTV]    = useState(false);           // Munti-vim 1 mL/day
  const [suppFerdek, setSuppFerdek] = useState(0);               // mg/kg/day elem Fe
  const [suppFeType, setSuppFeType] = useState("FE_FERDEK");     // product key

  // ── Accordion — which step cards are expanded ──────────────────
  // Only Step 1 open by default; others collapsed until user opens them
  const [openSteps, setOpenSteps] = useState(new Set([1]));

  // Step 3's Lipid volume, tapped: the 20% lipid syringe to the nearest whole
  // mL/day, and 20% lipid set to the dose that volume gives, so the pump rate
  // and g/kg/h follow (Pp, 2026-11-06). D.lipidDoseAtWholeMl never makes a
  // critical lipid line the typed dose did not have (4.0 g/kg/d, the g/kg/h
  // ceiling over the pump's actual hours), and a dose typed above 4.0 goes to
  // the whole mL below (Pp, 2026-11-18); the toast says what moved.
  const roundLipidToWholeMl = () => {
    const dose = D.lipidDoseAtWholeMl(lipidPerKg, wtKg, { hours: lipidDripHours, vitalipidMl: calc.vitalipidVol });
    if (dose == null) return;
    const mlNow = Number(D.displayNum(lipidPerKg * wtKg / D.KCMH_STOCK.smof20.gPerMl, 1));
    const mlNew = Number(D.displayNum(dose * wtKg / D.KCMH_STOCK.smof20.gPerMl, 1));
    if (dose === lipidPerKg) {
      showToast(Number.isInteger(mlNow) ? `Lipid ${D.displayNum(mlNow, 1)} mL/day เป็น mL เต็มแล้ว`
        : `Lipid ${D.displayNum(mlNow, 1)} mL/day ต่ำกว่า 0.5 mL — ไม่ปัด`, "info");
      return;
    }
    setLipidPerKg(dose);
    showToast(`Lipid ${D.displayNum(mlNow, 1)} → ${D.displayNum(mlNew, 1)} mL/day · 20% lipid ${D.displayNum(lipidPerKg, 4)} → ${D.displayNum(dose, 4)} g/kg/d`, "info");
  };

  // ── "No TPN" (Pp, 2026-11-01) ─────────────────────────────────────
  // Ticking it says the day has no TPN: no aqueous bag and no lipid. It clears
  // everything that would make one (Step 3's volume, dextrose, amino acid and
  // lipid, Step 4's salts, Step 5's ZnSO₄), so a TPN order prefilled from
  // yesterday does not stay in it, and Step 3 shows no pumps. Taking it off in
  // the same visit puts back what it cleared, but only into a box still empty:
  // a dose typed since is kept (Vera, 2026-11-01). Whether the feeds alone are
  // enough is CR-NO-TPN-EN; an order with no TPN and no tick is CR-NO-TPN-TICK.
  const tickNoTpn = (on) => {
    const fields = [
      ["TPN volume", totalTPN_mL, setTotalTPN_mL], ["Dextrose", dexPct, setDexPct],
      ["Amino acid", aaPerKg, setAaPerKg], ["20% lipid", lipidPerKg, setLipidPerKg],
      ["20% NaCl", naCl, setNaCl], ["Na acetate", naAcet, setNaAcet], ["Glycophos", glycophosP, setGlycophosP],
      ["KCl", kCl, setKCl], ["K₂HPO₄", k2hpo4, setK2HPO4], ["MgSO₄", mgPerKg, setMgPerKg],
      ["Ca gluconate", caPerKg, setCaPerKg], ["ZnSO₄", znPerKg, setZnPerKg],
    ];
    if (!on) {
      const stash = noTpnStash.current || {};
      const back = fields.filter(([label, v]) => stash[label] > 0 && !(v > 0));
      back.forEach(([label, , set]) => set(stash[label]));
      noTpnStash.current = null;
      setNoTpn(false);
      if (back.length) showToast(`คืนค่า ${back.map(([label]) => label).join(", ")}`, "info");
      return;
    }
    const held = fields.filter(([, v]) => v > 0);
    noTpnStash.current = Object.fromEntries(held.map(([label, v]) => [label, v]));
    held.forEach(([, , set]) => set(0));
    setNoTpn(true);
    if (held.length) showToast(`No TPN: ล้าง ${held.map(([label]) => label).join(", ")}`, "info");
  };

  // ── Restored-from-previous indicator (shown briefly on prefill) ─
  const [prefilledFrom, setPrefilledFrom] = useState(null); // {date, source}

  // ── Editing an existing entry: entryId/lastModified identify the row being
  // updated. Set once (from editEntry) or once the first save of a brand-new
  // entry returns an id — from then on, further saves in this same visit
  // update that row instead of appending a duplicate.
  const [savedEntryId, setSavedEntryId] = useState(editEntry?.entryId || null);
  const [savedLastModified, setSavedLastModified] = useState(editEntry?.lastModified || null);
  // "draft" | "submitted" | null (nothing saved yet). A draft cannot print or
  // copy until it is completed and Submitted (D.isDraftEntry — Praew, 2026-09-23).
  // Whose order the row is (lower-case email), for N1's rule on someone else's
  // draft: calcInput.orderBy, which the server stamps on every save but a nurse's
  // I/O-only one (gas-backend.gs _orderByOf), else the row's last saver.
  // A row from before orderBy is its creator's only when the same account last
  // saved it; otherwise no one's, so a nurse may change only I/O (fail closed).
  const saverOf = (e) => {
    const by = String(e?.calcInput?.orderBy || "").trim().toLowerCase();
    if (by) return by;
    const p = String(e?.submittedBy || "").trim().toLowerCase(), ab = String(e?.lastModifiedBy || "").trim().toLowerCase();
    return !ab || ab === p ? p : (e ? "(unknown)" : "");
  };
  const [savedSaver, setSavedSaver] = useState(() => saverOf(editEntry));
  // The saved row's TPN, for a same-day TPN order cancelled by a No TPN revision
  // (D.orderCancelsTpn; Vera, fifth review; Pp, 2026-11-01): whether it had TPN,
  // and whether it already replaced a submitted order that did
  // (calcInput.replacesTpn). See replacesTpn below.
  const [savedHadTpn, setSavedHadTpn] = useState(() => !!editEntry && D.orderHadTpn(editEntry));
  // ── The milk is looked at before a feeds-only order is Submitted (Pp, 2026-12-27) ──
  // A new order after a No TPN one opens with yesterday's feeds already in Step
  // 2, which is folded: a junior typed the weight in Step 1, pressed Submit, and
  // Needs entry closed on feeds nobody had looked at. So on an order with "No
  // TPN" ticked, Step 2 opens by itself and Submit waits for its "เช็กนมแล้ว"
  // tick (CR-NO-TPN-MILK-CHECK, a stop; a draft may be kept). It is asked of an
  // order not yet Submitted, and of a Submitted order with TPN that is being
  // revised to No TPN, the day milk becomes all the infant is given (Vera). A
  // Submitted feeds-only order revised was ticked when it was ordered, and is
  // not asked again. The tick is for the figures on screen: a new weight, which
  // moves every mL/kg/d, a feed changed after it, or a restored draft takes it
  // off. It is asked on this screen only and saved nowhere, so a draft reopened
  // asks again. Not the quick calc, not Center Point (noTpnOn is never on
  // there), not a nurse account, which cannot Submit.
  const [milkChecked, setMilkChecked] = useState(false);
  const milkCheckDue = noTpnOn && !scratch && !ordersReadOnly && !nurseAccount && (savedStatus !== "submitted" || savedHadTpn);
  const milkUnchecked = milkCheckDue && !milkChecked;
  const milkCheckText = `คำสั่งนี้ไม่มี TPN — เช็กนมที่ Step 2 แล้วติ๊ก "เช็กนมแล้ว" ก่อน Submit`;
  // Step 2 open, and its tick on screen: from the red line beside Submit.
  const showMilkCheck = () => {
    setOpenSteps(prev => (prev.has(5) ? prev : new Set(prev).add(5)));
    setTimeout(() => {
      const el = typeof document !== "undefined" ? document.getElementById("milk-check-input") : null;
      if (!el) return;
      if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center" });
      el.focus();
    }, 0);
  };
  React.useEffect(() => { setMilkChecked(false); },
    [curWtG, wtG, patient?.sessionId, enType, enVol, enFreq, showFeed2, enType2, enVol2, enFreq2, isMEN]);
  React.useEffect(() => {
    if (milkCheckDue) setOpenSteps(prev => (prev.has(5) ? prev : new Set(prev).add(5)));
  }, [milkCheckDue]);
  // Whether the saved order is a trial (D.isTrialOrder).
  const [savedTrial, setSavedTrial] = useState(() => D.isTrialOrder(editEntry));
  // Whether the TPN room holds it (D.isRoomOrder).
  const [savedAtRoom, setSavedAtRoom] = useState(() => D.isRoomOrder(editEntry));
  const [savedReplacesTpn, setSavedReplacesTpn] = useState(() => editEntry?.calcInput?.replacesTpn === true);
  const [saving, setSaving] = useState(false);
  // Publish-lock state — only meaningful behind D.ENABLE_PUBLISH_GATE. A row
  // opened for edit carries its own published flag; a brand-new entry always
  // starts as a draft.
  const [published, setPublished] = useState(!!editEntry?.published);
  const [publishing, setPublishing] = useState(false);
  const [conflict, setConflict] = useState(null); // {lastModified, lastModifiedBy} of the row on the server
  // The host serves another release than this tab loaded (tabIsBehindRelease):
  // { on: "open" | "submit", draft }. "open" is the read when the form opened, before
  // anyone typed; "submit" a Submit it refused, and `draft` whether what was typed went
  // to the draft. Only a reload clears it.
  const [releaseBehind, setReleaseBehind] = useState(null);
  // The last read of the served release: { behind, at, pending }. A ref, so a read
  // that lands renders nothing unless it finds the tab behind.
  const releaseRead = React.useRef({ behind: null, at: 0, pending: null });
  const readRelease = () => {
    const r = releaseRead.current;
    if (r.pending) return r.pending;
    const pending = tabIsBehindRelease().then((behind) => {
      releaseRead.current = { behind, at: Date.now(), pending: null };
      if (behind === true) setReleaseBehind((prev) => prev || { on: "open", draft: false });
      return behind;
    });
    releaseRead.current = { ...r, pending };
    return pending;
  };
  // When the form opens. Center Point never reaches the TPN room; the quick calc saves nothing.
  React.useEffect(() => { if (!centerPoint && !scratch) readRelease(); }, []);
  // …and again every 45 s while the form is open and on screen, and when it comes back on
  // screen (2026-11-28). A Submit or Print the last read decides runs in the tap itself; one
  // that had to wait for a read lost the tap on iPhone Safari, which then opened no prompt
  // and no print sheet. With a read under a minute old, neither waits.
  React.useEffect(() => {
    if (centerPoint || scratch) return undefined;
    const refresh = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const r = releaseRead.current;
      if (!r.pending && Date.now() - (r.at || 0) >= RELEASE_REFRESH_MS) readRelease();
    };
    const timer = setInterval(refresh, RELEASE_REFRESH_MS);
    const onShow = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onShow); };
  }, []);
  // A save refused because the order changed on another device: the banner sits at the top of
  // the form, off screen on a phone whose Submit is at the bottom, so the press seemed to do
  // nothing (audit 2026-11-28). Say it where the doctor is looking, and bring the banner up.
  const conflictRef = React.useRef(null);
  React.useEffect(() => {
    if (!conflict) return;
    showToast("ยังไม่ได้บันทึก — order นี้ถูกแก้จากเครื่องอื่น ดูแถบสีแดงด้านบน แล้วกดโหลดข้อมูลล่าสุด", "error");
    const el = conflictRef.current;
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center" });
  }, [conflict]);

  // ── "Is what's on screen what's saved?" ────────────────────────────
  // savedKey is the fingerprint of the inputs as last saved (or as loaded
  // from a saved entry); null = nothing saved from this form yet. Print and
  // Copy are only allowed when the live form still matches it — they used to
  // be gated on savedEntryId alone, so an edit made after opening a saved
  // entry printed under that entry's id without ever being saved
  // (2026-09-11 review, F2).
  const [savedKey, setSavedKey] = useState(null);
  // The same, without Intake/Output (orderKeyWithoutIo): what a nurse may not change (N1).
  const [savedOrderKey, setSavedOrderKey] = useState(null);
  // The same, without the two weight boxes too (orderKeyWithoutWeight).
  const [savedNoWtKey, setSavedNoWtKey] = useState(null);
  // The DOL the saved row carries (column C and calcInput.dol, which gas-backend.gs both
  // compares), null when the two differ or there is none. The DOL is worked out live, so a
  // date of birth or admission corrected after Submit moves it, and the next save is then
  // a new version (Vera, 2026-12-27).
  const dolOfRow = (e) => {
    const c = e?.calcInput?.dol;
    return c != null && c !== "" && isFinite(Number(c)) && Number(e.dol) === Number(c) ? Number(c) : null;
  };
  const [savedDol, setSavedDol] = useState(null);
  // The number the server stored for a save this form sent as the same order, when it is
  // another one (an older backend, a row that moved): the doctor phones the room after all.
  const [storedAsNew, setStoredAsNew] = useState(null);
  // Fingerprint right after prefill, with an untouched ioInput blanked — so
  // the auto-tracking Input figure never counts as the user having typed.
  const [prefillKey, setPrefillKey] = useState(null);
  // Who saved this order, when, and which revision — printed for pharmacy.
  const [savedMeta, setSavedMeta] = useState(null); // { by, at, revision }
  // Critical-alert override recorded with the saved order (F1 hard stop).
  const [critOverride, setCritOverride] = useState(editEntry?.calcInput?.critOverride || null);
  // the weekly length and HC (growthStop): the reason saved with this order that the
  // infant could not be measured, and one typed in this visit whose save did not go.
  const [savedGrowthSkip, setSavedGrowthSkip] = useState(editEntry?.calcInput?.growthSkip || null);
  const [growthSkipTyped, setGrowthSkipTyped] = useState(null);
  // The two reasons typed in the page, above Submit (2026-11-28): iPhone Safari on the
  // ward opened no window.prompt at all, so a red line or the weekly growth gate could not be
  // confirmed and the order could not go. A reason typed here is used as it stands;
  // with the box empty, Submit still asks with window.prompt, as before.
  const [critReasonTyped, setCritReasonTyped] = useState("");
  const [growthReasonTyped, setGrowthReasonTyped] = useState("");
  const [draftOffer, setDraftOffer] = useState(null); // this user's unsaved draft for this order
  // The CONSTANTS_VERSION the saved row was computed with — see
  // D.savedCalcVersionOf. null = nothing saved from this form, or a row saved
  // before 2026-09-18 (held by calcMoved until it is saved again).
  const [savedCalcVersion, setSavedCalcVersion] = useState(null);
  // The sticker-figures version the saved row carries — see savedFiguresVOf.
  // null = none, or nothing saved from this form yet. Set again on every save.
  const [savedFiguresV, setSavedFiguresV] = useState(() => savedFiguresVOf(editEntry));

  // Hydrates the full raw-input form from a saved entry's calcInput — shared
  // by "editing an entry" and "starting today from the latest entry" below,
  // since both need the exact same field-by-field restoration.
  // ioInputTouched: true for an existing entry's exact historical figure
  // (must not get silently recomputed); false when borrowing yesterday's
  // numbers as a starting point for a brand-new day, so ioInput still tracks
  // today's recomputed prescribed-fluid total until the user overrides it.
  // The fluid plan's default when a source carries no plan of its own: the
  // lower end of the day's band (Fanaroff Table 96.1, TARGETS.fluid; Pp,
  // 2026-11-20, of the options "ขอบล่างของช่วง"). Until then the midpoint of
  // Jochum's band. The name is kept for its callers.
  const fluidMidpoint = (weightG) => {
    const r = RT.TARGETS.fluid(dol, weightG || patient?.bw || 1000, patient?.bw);
    return r[0];
  };
  // The weight an earlier order was dosed on, and its DOL.
  const dosedOn = (e) => {
    const ci = e?.calcInput || {};
    const g = Number(ci.tpnWtG) || Number(ci.tpnWtOverrideG) || Math.max(Number(ci.curWtG ?? ci.wtG ?? e?.weight) || 0, 0);
    return g > 0 ? { g: Number(ci.tpnWtG) || Number(ci.tpnWtOverrideG) ? g : Math.max(g, bwG), dol: e.entryId || e.ts ? D.entryDol(patient, e) : null } : null;
  };
  // A kept draft put back on the form with the weight it was worked on
  // (`tpnWtG`), whatever Current weight, birth weight or the row under it is now.
  // `keptG` is the weight the form stands on by itself (the last order's, or this
  // submitted order's) and `keptTyped` what its box holds then. A stored 0 says
  // only "the automatic one that day" (Vera, 2026-12-30). A browser draft from
  // before that day has no tpnWtG: typed, or else the automatic weight.
  const draftWeights = (src, keptG, keptTyped = 0) => {
    const cur = Number(src.curWtG) || 0, typed = Number(src.tpnWtOverrideG) || 0;
    if (!(keptG > 0) || !(cur > 0)) return { ...src, tpnWtOverrideG: typed };
    const auto = Math.max(cur, bwG), used = Number(src.tpnWtG) || typed || auto;
    return used === keptG ? { ...src, tpnWtOverrideG: keptTyped } : { ...src, tpnWtOverrideG: used, todayTaken: used === auto };
  };
  const applyCalcInput = (src, fallbackWeight, ioTouched = true, fallbackFluid) => {
    const n = normalizeCalcInput(src, fallbackWeight, fallbackFluid);
    setTodayTaken(src.todayTaken === true);
    setWtKeptFor(0); setWtAskClosed(false); setWtBoxOn(false);
    setCurWtG(n.curWtG);
    setTpnWtOverrideG(n.tpnWtOverrideG);
    setFluidTargetPerKg(n.fluidTargetPerKg);
    setOtherIV_mL(n.otherIV_mL);
    setDrug_mL(n.drug_mL);
    setIoInput(n.ioInput);
    markIoInputTouched(ioTouched);
    setIoOutput(n.ioOutput);
    setDrainContent(n.drainContent);
    setRoute(n.route);
    setNoTpn(n.noTpn);
    setIoUseTpnWt(n.ioUseTpnWt);
    setNoDrain(n.noDrain === true);
    noTpnStash.current = null;
    setTotalTPN_mL(n.totalTPN_mL);
    setDeadVol_mL(n.deadVol_mL);
    setDeadVolFor(n.deadVolFor || "");
    setDexPct(n.dexPct);
    setAaPerKg(n.aaPerKg);
    setAaProduct(n.aaProduct);
    setLipidPerKg(n.lipidPerKg);
    setLipidDripHours(n.lipidDripHours);
    setNaCl(n.naCl);
    setNaAcet(n.naAcet);
    setGlycophosP(n.glycophosP);
    setKCl(n.kCl);
    setK2HPO4(n.k2hpo4);
    setMgPerKg(n.mgPerKg);
    setCaPerKg(n.caPerKg);
    setExtraP_mg_kg(n.extraP_mg_kg);
    setEnType(n.enType);
    setEnVol(n.enVol);
    setEnFreq(n.enFreq);
    setEnType2(n.enType2);
    setEnVol2(n.enVol2);
    setEnFreq2(n.enFreq2);
    setShowFeed2(n.enVol2 > 0 || n.enFreq2 > 0);
    setIsMEN(n.isMEN);
    setInclSoluvit(n.inclSoluvit);
    setInclPeditrace(n.inclPeditrace);
    setZnPerKg(n.znPerKg);
    setInclAddamel(n.inclAddamel);
    setHeparinUmL(n.heparinUmL);
    setSuppVitD(n.suppVitD);
    setSuppCa(n.suppCa);
    setSuppCaType(n.suppCaType);
    setSuppPO4(n.suppPO4);
    setSuppPO4Type(n.suppPO4Type);
    setSuppMTV(n.suppMTV);
    setSuppFerdek(n.suppFerdek);
    setSuppFeType(n.suppFeType);
    setPrefillKey(typedKey({ ...n, ioInput: ioTouched ? n.ioInput : null }));
    return n;
  };

  // Raw wizard state for a saved entry, with Intake/Output taken from the
  // entry's own ioInput/ioOutput/drainContent (Daily_Log AC–AE) in preference
  // to the copy inside calcInputJson. The dedicated columns are the record —
  // they are what the backend reads back and what any report would use — and
  // they exist even on a row whose calcInput predates the Intake/Output card
  // or failed to parse, where restoring from calcInput alone silently showed
  // an empty I/O card over real saved figures.
  const withEntryIO = (entry) => {
    const src = { ...(entry?.calcInput || {}) };
    if (entry?.ioInput      != null) src.ioInput      = entry.ioInput;
    if (entry?.ioOutput     != null) src.ioOutput     = entry.ioOutput;
    if (entry?.drainContent != null) src.drainContent = entry.drainContent;
    return withLegacyNoTpn(entry, src);
  };

  // D4 (Pp, 2026-09-24): "หมอพิมพ์เอง" — the prescriber types a new order's
  // Intake / Output. The nurses' 24-hour totals for the order's date are one
  // tap away (the button on the Intake / Output card), never filled in by
  // themselves: Input = IV + enteral actually received, and Urine and Drain as
  // recorded, each left editable. A tap is the prescriber's choice, so it counts
  // as typing (the unsaved-draft store keeps it). Never on a saved order, whose
  // figures are its record.
  const applyNursingIO = (dateKey) => {
    if (!nursingServed) return false;
    setIoGen(g => g + 1);
    const rec = D.nursingRecordOn(nursing, dateKey);
    // Taken again after the nurses changed their record: a figure they have
    // since blanked, or a record since deleted, must not stay in the form as if
    // it were still theirs — it goes back to blank (Input back to tracking the
    // prescribed total), for the prescriber to fill.
    const dropped = (key) => !!nursingApplied?.keys?.has(key);
    const keys = new Set();
    const intake = rec ? D.nursingIntakeMl(rec) : null;
    if (intake != null) { setIoInput(intake); markIoInputTouched(true); keys.add("ioInput"); }
    else if (dropped("ioInput")) markIoInputTouched(false);
    if (rec?.urineMl != null) { setIoOutput(Number(rec.urineMl)); keys.add("ioOutput"); }
    else if (dropped("ioOutput")) setIoOutput(0);
    if (rec?.drainMl != null) { setDrainContent(Number(rec.drainMl)); keys.add("drainContent"); if (Number(rec.drainMl) > 0) setNoDrain(false); }
    else if (dropped("drainContent")) setDrainContent(0);
    if (!keys.size) { setNursingApplied(null); return false; }
    // Input needs BOTH halves: IV alone, with the enteral total not recorded,
    // is not the day's intake (blank ≠ 0), so Input is left to the prescriber.
    const partialIntake = intake == null && (rec.ivInMl != null || rec.enInMl != null);
    setNursingApplied({ date: D.normalizeDateStr(rec.ts), keys, rec, partialIntake });
    return true;
  };

  // ── Prefill on patient change ──────────────────────────────────
  // 1. Editing an existing entry → restore its exact original inputs (calcInput),
  //    so edits work correctly regardless of which device created the entry
  // 2. Starting today's entry → baseline off the most recent entry's inputs,
  //    since a new day is usually a small tweak on the last one, not a from-
  //    scratch order (dol/entryId are NOT taken from it — this still creates
  //    a brand-new row for today, it only borrows the starting numbers)
  // 3. Otherwise restore full calc state from localStorage if previously submitted
  // 4. Otherwise: smart defaults — wt from latest weight, fluid from ESPGHAN midpoint
  // `orderDateKey` (top of this component) is the clinical date this order is
  // for — it keys the unsaved-draft store.
  // Identity of the order currently open. The required fields are keyed on it
  // so switching patient or date gives them fresh inputs: a "0" typed for one
  // infant must not arrive pre-satisfied on the next one's form.
  const formIdentity = `${patient?.sessionId || "?"}·${orderDateKey}·${editEntry?.entryId || "new"}`;

  // Browser-storage expiry, once per mount (SEC-F3). Drafts past 72 h and
  // "previous submission" state past 7 days are deleted for EVERY patient, not
  // only the one opened — on a shared ward PC nobody else will ever clean them
  // up. Declared before the prefill effect so it runs first. Never on the
  // Center Point entry, which reads nothing from browser storage at all.
  React.useEffect(() => {
    if (centerPoint || scratch) return;
    try {
      const now = Date.now(), doomed = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        const maxAge = k.startsWith("neofeed_draft_") ? DRAFT_MAX_AGE_MS
          : k.startsWith("neofeed_calc_") ? CALC_STATE_MAX_AGE_MS : 0;
        if (!maxAge) continue;
        let at = NaN;
        try { at = Date.parse(JSON.parse(localStorage.getItem(k))?.savedAt || ""); } catch {}
        if (!isFinite(at) || now - at > maxAge) doomed.push(k);
      }
      doomed.forEach(k => localStorage.removeItem(k));
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    // Quick calc: there is no patient, so there is no history, no draft and no
    // previous submission to prefill from — and nothing in browser storage is
    // read or written. It opens as an empty order carrying only the ward's
    // usual dead space, so the first number typed is the weight it exists for.
    if (scratch) {
      // No route, as on an infant's first order (D13, stakeholder walk 2026-11-07):
      // a source with no route key reads as the old default, Central.
      applyCalcInput({ deadVol_mL: D.defaultDeadVolFor(null), route: null }, 0, false, 0);
      setSavedKey(null); setSavedOrderKey(null); setSavedNoWtKey(null); setSavedDol(null); setStoredAsNew(null);
      setPrefilledFrom(null);
      setDraftOffer(null);
      return;
    }
    if (!patient?.sessionId) return;
    setNursingApplied(null);

    // A new order's date is taken when it is opened (UP-C11): a patient switch
    // is a deliberate new target, so it re-reads today. Read here as well as
    // set, because this run's draft lookup must not use the previous
    // patient's frozen date still held in state.
    const openedOn = D.todayLocal();
    if (!editEntry && !logDate) setNewOrderDate(openedOn);
    const dateKey = editEntry ? (D.normalizeDateStr(editEntry.ts) || openedOn) : (logDate || openedOn);

    // Re-sync the saved-row identity to the current editEntry every time patient
    // or editEntry changes — a patient switch while this component stays mounted
    // (e.g. via the header "Switch patient" picker, without leaving the Calculator
    // view) must not leave a stale entryId/lastModified pointing at the previous
    // patient's row, which would misdirect the next save.
    setSavedEntryId(editEntry?.entryId || null);
    setSavedLastModified(editEntry?.lastModified || null);
    setSavedStatus(editEntry ? (D.isDraftEntry(editEntry) ? "draft" : "submitted") : null);
    setSavedSaver(saverOf(editEntry));
    setSavedHadTpn(!!editEntry && D.orderHadTpn(editEntry));
    setSavedReplacesTpn(editEntry?.calcInput?.replacesTpn === true);
    setSavedTrial(D.isTrialOrder(editEntry)); setSavedAtRoom(D.isRoomOrder(editEntry));
    setPublished(!!editEntry?.published);   // it now decides Submit's lock (Vera, 2026-10-28)
    setConflict(null);
    setCritOverride(editEntry?.calcInput?.critOverride || null);
    setSavedGrowthSkip(editEntry?.calcInput?.growthSkip || null);
    setGrowthSkipTyped(null);
    setCritReasonTyped(""); setGrowthReasonTyped("");
    // The order's own save (orderAt, orderRev), not a nurse's I/O save after it.
    setSavedMeta(editEntry ? {
      by: savedByOf(editEntry),
      at: editEntry.calcInput?.orderAt || editEntry.lastModified || "",
      revision: Number(editEntry.calcInput?.orderRev) || editEntry.revisionNumber || 1,
    } : null);
    setSavedDosingWt(editEntry ? savedDosingWeightOf(editEntry) : null);
    setSavedCalcVersion(editEntry ? D.savedCalcVersionOf(editEntry) : null);
    setSavedFiguresV(savedFiguresVOf(editEntry));

    // An unsaved draft for this patient + order date is offered back rather
    // than silently overwritten — but only to the user who typed it (SEC-F3):
    // on a shared ward PC the next person to open the infant must not be
    // handed someone else's unsaved order. Another user's draft, or one with
    // no owner (written before 2026-09-17), is deleted unread.
    // It is offered even when the row was saved again after the draft was
    // taken (UP-C10): that is exactly the save-conflict case, where reloading
    // the newer row used to hide the typed order for good because only a
    // draft NEWER than the row was offered. The banner says it is older.
    // Never on the Center Point entry, which keeps no clinical value in
    // browser storage — it neither writes drafts (below) nor reads them.
    setDraftOffer(null);
    if (!centerPoint) try {
      const dk = draftStorageKey(patient.sessionId, dateKey);
      const raw = localStorage.getItem(dk);
      if (raw) {
        const draft = JSON.parse(raw);
        const at = Date.parse(draft?.savedAt || "");
        const mine = !!draftOwner && draft?.by === draftOwner;
        if (!mine || !isFinite(at) || Date.now() - at > DRAFT_MAX_AGE_MS) localStorage.removeItem(dk);
        else setDraftOffer(draft);
      }
    } catch {}

    if (editEntry) {
      // A saved row without a bag reopens with no route (bagRouteFrom), so a
      // bag added to it by an edit asks for one, as a new order would (Vera,
      // second review). Its route was never chosen for a bag: before 2026-10-21
      // every such row saved the old default, "central". Reprinted, it ticks
      // neither box, which is what a day without a bag has.
      const saved = withEntryIO(editEntry);
      let src = { ...saved, route: bagRouteFrom(saved) };
      // A draft kept before the infant was weighed takes the weight measured
      // since, on its own day; with none its box is still empty.
      const prior = D.isDraftEntry(editEntry) ? dosedOn(previousEntry) : null;
      setPriorWt(prior);
      if (prior) src = draftWeights({ ...src, curWtG: src.curWtG ?? src.wtG ?? editEntry.weight }, prior.g);
      if (D.isDraftEntry(editEntry) && !(Number(src.curWtG ?? src.wtG ?? editEntry.weight) > 0)) {
        const w = D.hasDolAnchor(patient) && (patient.weights || []).find(m => Number(m?.w) > 0 && Number(m.dol) === D.dolAtDate(patient, dateKey));
        src.curWtG = w ? Number(w.w) : 0;
      }
      const n = applyCalcInput(src, editEntry.weight, true, fluidMidpoint(src.curWtG ?? src.wtG ?? editEntry.weight));
      setSavedKey(calcInputKey(n)); setSavedOrderKey(orderKeyWithoutIo(n)); setSavedNoWtKey(orderKeyWithoutWeight(n));
      setSavedDol(dolOfRow(editEntry)); setStoredAsNew(null);
      setPrefilledFrom(null);
      return;
    }
    setSavedKey(null); setSavedOrderKey(null); setSavedNoWtKey(null); setSavedDol(null); setStoredAsNew(null);

    // Intake / Output is measured bedside for ONE day. A new order borrows
    // yesterday's plan, never yesterday's urine output or drain: carried over,
    // they filled the required boxes, so the gate passed and Save wrote
    // yesterday's figures as today's (review 2026-09-17, UP-C5). Input still
    // tracks today's prescribed total until typed (ioTouched false).
    const NEW_DAY_IO = { ioInput: 0, ioOutput: 0, drainContent: 0, noDrain: false };

    // Current weight is typed for each new order (Pp, 2026-12-24: "ให้ตรง
    // current weight ยังไม่ pre-fill เพื่อให้แพทย์ใส่ current weight ทุกวัน").
    // It started from the last weight on record, so an infant weighed weekly
    // was ordered for on an old weight nobody had looked at. Only a weight
    // MEASURED on the order's own day fills it: the growth chart or the nurses'
    // morning weight, already typed once today. The target's
    // default still reads the last weight; it is a starting plan, not a dose.
    const orderDol = D.dolAtDate(patient, dateKey);
    // With no DOB and no admission date the DOL falls back to the last weight's,
    // so an old weight would pass for today's.
    const todays = D.hasDolAnchor(patient) && (patient.weights || []).find(w => Number(w?.w) > 0 && Number(w.dol) === orderDol);
    const boxWeight = todays ? Number(todays.w) : 0;

    if (baselineEntry) {
      const base = { ...withEntryIO(baselineEntry), ...NEW_DAY_IO };
      // The route carries over only from a day that had a bag (Pp, 2026-10-21).
      // A day without one never had its route chosen for a bag: every such row
      // saved before then holds the old default, "central", so an infant on
      // feeds alone, or coming back to TPN, would start a bag on Central unasked.
      const src = { ...base, deadVol_mL: newOrderDeadVol(base, patient), deadVolFor: "",
        route: bagRouteFrom(base) };
      // The plan carries over from the previous order; the WEIGHT never does
      // (boxWeight, above). Until 2026-09-23 the whole row came over, weight
      // included, under a strip showing the morning's weigh.
      const baselineWeight = src.curWtG ?? src.wtG ?? baselineEntry.weight;
      const recorded = D.currentWeight(patient, entries, weightAsOfDol);
      const startWeight = recorded ? recorded.w : baselineWeight;
      setPriorWt(dosedOn(baselineEntry));
      applyCalcInput({ ...src, curWtG: boxWeight, tpnWtOverrideG: 0 }, 0, false, fluidMidpoint(startWeight));
      setPrefilledFrom({ dol: D.entryDol(patient, baselineEntry), baseline: true,
        ...(todays && Math.round(boxWeight) !== Math.round(baselineWeight)
          ? { weightFrom: { dol: orderDol, w: boxWeight }, weightWas: baselineWeight } : {}) });
      return;
    }

    let restored = null;
    // A deliberately dated/back-filled order must start from clinical history
    // relative to that date, never from an undated browser draft that may have
    // been created days later.
    if (!logDate && !centerPoint) {
      try {
        const raw = localStorage.getItem(`neofeed_calc_${patient.sessionId}`);
        if (raw) restored = JSON.parse(raw);
        // Expired (or unstamped) previous-submission state is not a starting
        // point — it is stale clinical data on a shared PC (SEC-F3).
        const at = Date.parse(restored?.savedAt || "");
        if (restored && (!isFinite(at) || Date.now() - at > CALC_STATE_MAX_AGE_MS)) {
          restored = null;
          localStorage.removeItem(`neofeed_calc_${patient.sessionId}`);
        }
      } catch {}
    }

    // No earlier order to copy. The weight box follows boxWeight, above; the
    // last weight on record, then this browser's last submission, then the birth
    // weight, only choose the target fluid the plan starts from.
    const recorded = D.currentWeight(patient, entries, weightAsOfDol);
    const wtDefault = recorded?.w ?? restored?.curWtG ?? restored?.wtG ?? patient.bw ?? 0;
    // Fresh entry — ioInput tracks the computed total until edited (ioTouched false).
    const fresh = restored ? { ...restored, ...NEW_DAY_IO } : {};
    // The infant's first order: no route until the prescriber presses one (Pp,
    // 2026-10-21). It used to start on Central, so a peripheral line left
    // unpressed printed as Central with no peripheral limit checked. This
    // browser's last submission for the infant keeps its route when it had a
    // bag, as the baseline above does.
    // It may have been a draft nobody submitted, so its weight stands in for nothing.
    setPriorWt(null);
    applyCalcInput({ ...fresh, route: bagRouteFrom(fresh), curWtG: boxWeight, tpnWtOverrideG: 0, deadVol_mL: newOrderDeadVol(fresh, patient), deadVolFor: "" }, 0, false, fluidMidpoint(wtDefault));

    if (restored?.savedAt) {
      setPrefilledFrom({ savedAt: restored.savedAt });
    } else {
      setPrefilledFrom(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.sessionId, editEntry]);

  // Which amino-acid stock this order compounds from. The ward decides what may
  // be offered (D.aaProductsFor — Aminoven only on every ward today, because
  // Aminoplasmal 15% is contraindicated under 2 years). The Center Point entry
  // is Aminoven only on any ward: its packet (neofeed-tpn-v2) has a single
  // amino-acid slot, printed "10% Aminoven infant". A saved choice the ward
  // does not allow falls back to the default — and since the live inputs then
  // differ from the saved ones, the order reads as edited and must be saved
  // again before it can print, never old id over new mL (UP-C2).
  const aaChoices = (centerPoint || scratch) ? ["aminoven10"] : D.aaProductsFor(patient);
  const aaStockKey = aaChoices.includes(aaProduct) ? aaProduct : aaChoices[0];

  // A trial (Pp, 2026-12-25: "ตอนนี้แค่ให้ลองคำนวณ"): written on a ward of WARDS trialOnly, so the TPN room never gets it and
  // it never prints. An order the room already holds (a bag Submitted on NICU before the move) stays real through every revision: the room
  // has it, and a revision marked trial would take it off the room's list unseen. A trial opened on NICU or SCN
  // reads as changed, so it waits for a Submit there. A trial of a day gone by stays one: its bag was
  // never made. A nurse's save on another's order never changes the mark. gas-backend.gs _trialRefusal holds the same rule.
  const onTrialWard = !centerPoint && !scratch && D.trialWard(patient);
  const realSubmitted = !!savedEntryId && savedAtRoom;
  const keepsMark = !!savedEntryId && ((savedTrial && orderDateKey < D.todayLocal())
    || (nurseAccount && !(savedStatus === "draft" && savedSaver === draftOwner)));
  const trialOrder = keepsMark ? savedTrial : onTrialWard && !realSubmitted;
  const trialToSubmit = savedTrial && !!savedEntryId && orderDateKey >= D.todayLocal() && !onTrialWard && !centerPoint && !scratch;
  const showsRealNote = onTrialWard && realSubmitted;
  // The order before this one, for the printed sheet: a real order names no trial, which pharmacy never had.
  const previousReal = D.isTrialOrder(previousEntry) && !trialOrder ? null : previousEntry;
  // The live inputs, in exactly the shape normalizeCalcInput produces.
  const currentInputs = () => normalizeCalcInput({
    curWtG, tpnWtOverrideG, fluidTargetPerKg, otherIV_mL, drug_mL,
    ioInput, ioOutput, drainContent, ioUseTpnWt, noDrain,
    route, noTpn: noTpnOn, totalTPN_mL, deadVol_mL, deadVolFor, trialOrder, dexPct, aaPerKg, aaProduct: aaStockKey, lipidPerKg, lipidDripHours,
    naCl, naAcet, glycophosP, kCl, k2hpo4, mgPerKg, caPerKg, extraP_mg_kg,
    enType, enVol, enFreq, enType2, enVol2, enFreq2, isMEN,
    inclSoluvit, inclPeditrace, znPerKg, inclAddamel, heparinUmL,
    suppVitD, suppCa, suppCaType, suppPO4, suppPO4Type, suppMTV, suppFerdek, suppFeType,
  });
  // Helper to bundle current input state for persistence
  const inputsToKeep = () => ({ ...currentInputs(), tpnWtOverrideG: tpnWtToSave });
  const captureState = () => ({ ...inputsToKeep(), dol, savedAt: new Date().toISOString() });

  const liveInputs = currentInputs();
  const formKey = calcInputKey(liveInputs);
  // Unsaved = nothing saved from this form yet, or the form moved since.
  // (`printable` — saved, unchanged AND nothing else holding the order back —
  // is derived further down, once the alerts it depends on exist.)
  const dirty = savedKey === null || formKey !== savedKey;
  // A row still under its optimistic "tmp_" id is not saved (UP-C9).
  const pendingSave = isPendingEntryId(savedEntryId);
  // "The user has typed something" — ignores the auto-tracking Input figure.
  const userKey = typedKey({ ...liveInputs, ioInput: ioInputTouched ? ioInput : null });
  const userEdited = prefillKey !== null && userKey !== prefillKey && formKey !== savedKey;

  // Autosave unsaved work for this patient + date (F3). Only once the user has
  // actually changed something, so merely opening a form never leaves a draft.
  // Off on the Center Point entry: a whole TPN order in localStorage for up to
  // 72 h on a shared workstation breaks CP's no-clinical-data-in-browser rule
  // (PR #57 review, finding 1). CP holds unsaved work in the open page only.
  // Each draft records who typed it (SEC-F3) and which saved version of the
  // row it was typed on top of (UP-C10) — see the prefill effect.
  const writeDraft = (inputs, inUseG = wtG) => {
    if (centerPoint || scratch || ordersReadOnly || !patient?.sessionId) return;
    try {
      localStorage.setItem(draftStorageKey(patient.sessionId, orderDateKey),
        JSON.stringify({ ...inputs, tpnWtG: inUseG, dol, savedAt: new Date().toISOString(),
          by: draftOwner, baseLastModified: savedLastModified || null }));
    } catch {}
  };
  // A change typed and then undone: the draft written on the way there would
  // bring back a half-typed figure, so it follows the form back.
  const draftWritten = React.useRef(null);
  React.useEffect(() => {
    const key = draftStorageKey(patient?.sessionId, orderDateKey);
    if (!userEdited) {
      if (draftWritten.current === key && userKey === prefillKey) {
        if (formKey === savedKey) clearDraft(); else writeDraft(inputsToKeep());
      }
      draftWritten.current = null;
      return;
    }
    draftWritten.current = key;
    writeDraft(inputsToKeep());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey, userEdited]);
  const clearDraft = () => {
    if (centerPoint || scratch || ordersReadOnly || !patient?.sessionId) return;
    try { localStorage.removeItem(draftStorageKey(patient.sessionId, orderDateKey)); } catch {}
  };
  // A draft typed on an older saved version of this row than the one now open.
  const draftIsStale = !!(draftOffer && editEntry &&
    (draftOffer.baseLastModified || null) !== (editEntry.lastModified || null));
  const restoreDraft = () => {
    if (!draftOffer) return;
    // The draft's Intake/Output is what was typed, not the nurses' record: the
    // "filled from" note goes, and the record is offered again (D4).
    setNursingApplied(null);
    // Typed before the infant was weighed: keep the weight now in the box.
    const typed = draftOffer.curWtG > 0 ? draftWeights(draftOffer, orderWtG || priorWtG, orderTyped)
      : { ...draftOffer, curWtG, tpnWtOverrideG: draftOffer.tpnWtOverrideG || tpnWtOverrideG, todayTaken: !draftOffer.tpnWtOverrideG && todayTaken };
    const n = applyCalcInput(typed, curWtG, true, fluidTargetPerKg);
    // The feeds on the form are now the draft's: the milk is ticked again (Vera).
    setMilkChecked(false);
    // Rebase the draft onto the version now open (UP-C10). This form already
    // holds that row's lastModified, so the next Save is an ordinary edit of
    // it — the user saw the conflict, reloaded and chose to carry on — rather
    // than another conflict against the stamp the draft was first typed on.
    // The weight goes back as the one in use, typed or not (draftWeights).
    const nWtG = n.tpnWtOverrideG || orderWtG || priorWtG || Math.max(n.curWtG, bwG);
    const nHeld = n.curWtG > 0 && nWtG !== Math.max(n.curWtG, bwG);
    writeDraft({ ...n, tpnWtOverrideG: nHeld ? nWtG : n.tpnWtOverrideG }, nWtG);
    setDraftOffer(null);
  };

  // Changes vs the previous day's order (for the prescriber and pharmacy).
  const orderChanges = useMemo(() => {
    if (!previousEntry?.calcInput) return null;
    return diffOrderInputs(normalizeCalcInput(withLegacyNoTpn(previousEntry, previousEntry.calcInput), previousEntry.weight, 0), { ...liveInputs, tpnWtOverrideG: tpnWtToSave });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previousEntry, formKey, tpnWtToSave]);
  const toggleStep = (n) => setOpenSteps(prev => {
    const next = new Set(prev);
    next.has(n) ? next.delete(n) : next.add(n);
    return next;
  });

  // The day's feeds, feed 1 first, each with the mL/day it is given (Pp,
  // 2026-10-28: up to two). Center Point's TPN packet holds one feed, so a
  // Center Point order has no feed 2 (its button is not offered either).
  const enFeeds = useMemo(() => [
    { key: enType, mlPerDay: enVol * enFreq },
    { key: enType2, mlPerDay: centerPoint ? 0 : enVol2 * enFreq2 },
  ], [enType, enVol, enFreq, enType2, enVol2, enFreq2, !centerPoint]);
  const hasFeed2 = enFeeds[1].mlPerDay > 0;
  // Two feeds given, not just a second one entered: feed 1 with no volume
  // beside feed 2 is a day of one feed (Vera, 2026-10-28).
  const twoFeeds = hasFeed2 && enFeeds[0].mlPerDay > 0;
  const enCopyLine = (k, v, n, ml) => `${D.EN_DB[k]?.label} | ${v} mL × ${n} feeds = ${fmt(ml, 2)} mL/day`;
  const showFeed2Ui = showFeed2 && !centerPoint;
  // Removing feed 2 puts it back to none, the way an order with one feed is
  // saved, so the change list does not report a feed nobody gives.
  const removeFeed2 = () => { setShowFeed2(false); setEnType2("BM_20"); setEnVol2(0); setEnFreq2(0); };

  // ===== compute =====
  const calc = useMemo(() => {
    if (!wtKg) {
      const en0 = D.enMixPer100mL(enFeeds) || EN_NO_FEED;
      const sv0 = { naCl:0, naAcet:0, glycophos:0, kCl:0, k2hpo4:0, ca:0, mg:0,
        heparin:0, znso4:0, aa:0, lipidSMOF:0 };
      return { wtKg:0, totalTPN_mL, lipidVol:0, lipidBagVol:0, vitalipidVol:0,
        enVolTotal:0, enVolPerKg:0, enKcal:0, enCounted:0, en:en0, useEnteralTargets:false,
        enFeedKg:{ kcal:0, pro:0, na:0, k:0, ca:0, p:0 }, aaStockKey,
        prescribedFluid:0, totalFluidPerKg:0, remaining:0,
        gir:0, dexG:0, aaG:0, lipidG:0,
        naKg:0, kKg:0, caKg:0, pKg:0, caP:0, caFromEN:0, pFromEN:0,
        naTotalDelivered:0, kTotalDelivered:0,
        proteinKg:0, lipidKgTotal:0, kcalKg:0, totalKcal:0, tpnKcal:0,
        kcalProtPct:0, kcalFatPct:0, kcalChoPct:0,
        npeN:0, peRatio:0, osm:300,
        pTotal_mg:0, p_glycophos:0, p_k2hpo4:0, na_glycophos:0, isMEN,
        d50wVol:0, soluvitVol:0, peditrace_vol:0, solVol:sv0,
        componentVol:0, wfiVol:0, dexGPerKg:0, kMeqPerL:0,
        preparedVol: D.preparedVolFor(totalTPN_mL, deadVol_mL), deadVol_mL, overfill:1, factor:0,
        deliveredFrac:1, dexG_bag:0, aaG_bag:0,
        bag:{ na_mEq:0, k_mEq:0, ca_mg:0, mg_mEq:0, p_mg:0, heparin_units:0 },
        znPeditrace_mg:0, znSO4_mg:0, znSO4_bag_mg:0, znTotal_mg:0,
      };
    }
    // ── Prepared vs delivered volume — the worksheet's C7 / G7 / G8 / H9 ─────
    // totalTPN_mL (C7) is what the pump actually delivers over 24 h.
    // deadVol_mL (G8) stays in the giving set, so pharmacy compounds
    // preparedVol (G7) = delivered + dead.
    //
    // Only totalTPN_mL/preparedVol of the bag ever reaches the infant, so to
    // land the ordered per-kg dose you must put `overfill`× more in the bag.
    // The sheet folds that into one number: Factor H9 = (G7/C7) × weight, a
    // "scaled kg" it then multiplies every per-kg dose by. Two consequences:
    //   • Delivered dose per kg comes back out exactly as ordered
    //     (perKg × factor × delivered/prepared ÷ wtKg = perKg), so all the
    //     per-kg targets, tiles and GIR below stay on `wtKg` and need no change.
    //   • Concentration in the bag is likewise unchanged — amount and volume
    //     both scale by `overfill` — so osmolarity needs no change either.
    // Only the absolute bag quantities (grams, mEq/day, mL of each stock) grow.
    // No TPN volume, no bag, so no dead space: since a new order starts at
    // 30 mL on the newborn wards (2026-09-18), counting it here would turn a
    // feeds-only day into a 30 mL bag of water and heparin on the pharmacy
    // form. The vitamins that go into that bag are zeroed below, for the same
    // reason.
    // Since 2026-11-16 the sum is rounded up to the next 10 mL above it
    // (D.preparedVolFor), so the line keeps more than the dead space typed.
    // Everything below reads preparedVol, so the Factor carries the extra.
    const preparedVol = D.preparedVolFor(totalTPN_mL, deadVol_mL);
    const overfill = totalTPN_mL > 0 ? preparedVol / totalTPN_mL : 1;   // G7/C7
    const factor = wtKg * overfill;                                     // H9
    const deliveredFrac = overfill > 0 ? 1 / overfill : 1;              // C7/G7

    const aaG = aaPerKg * wtKg;          // DELIVERED g/day — drives protein + kcal
    const aaG_bag = aaPerKg * factor;    // IN THE BAG (sheet F11) — drives the amino-acid stock mL
    const lipidG = lipidPerKg * wtKg;    // separate syringe: no overfill applied
    const lipidVol = lipidG / 0.20;
    // Vitalipid rides IN the lipid emulsion — it is not a standalone infusion,
    // so with no lipid ordered there is no Vitalipid. Computing it from weight
    // alone put 4 mL/kg/d (cap 10) of phantom volume into prescribedFluid, into
    // the "fluid available" readout at Step 1, and onto the printed pharmacy
    // order form, for patients with no lipid bag at all. It also silently
    // defeated the `calc.lipidBagVol > 0` guard below, which is meant to read
    // as "lipid is ordered" but could never be false once a weight was entered.
    // Rounded DOWN to a whole mL, as the ward gives it, so the order says what
    // the infant gets (TPN team, 2026-10-28: "ทำให้ในระบบและทำจริงเหมือนกัน >
    // ปัดลง"), and never below 1 mL when lipid is ordered (Pp, 2026-10-28, after
    // Vera: under 500 g the floor alone gave 1 mL or none). The 1e-9 keeps
    // 4 × 0.75 kg = 3 from flooring to 2 on a float tail.
    const vitalipidVol = lipidPerKg > 0 ? Math.max(1, Math.floor(Math.min(4 * wtKg, 10) + 1e-9)) : 0;
    const lipidBagVol = lipidVol + vitalipidVol;

    // dexPct is the final concentration of the PREPARED bag (sheet D10), so the
    // infant receives that concentration in the delivered volume.
    const dexG = totalTPN_mL * dexPct / 100;   // DELIVERED g/day — drives GIR + kcal
    const dexG_bag = preparedVol * dexPct / 100; // IN THE BAG (F10) — drives D50W mL
    const gir = dexG * 1000 / (1440 * wtKg);

    // Phosphate sources
    // Glycophos®: 1 mL = 1 mmol P + 2 mmol Na
    //   Input glycophosP in mmol P/kg/day (= mL/kg/day)
    //   P contribution: glycophosP × 31 mg/kg/day (31 mg/mL per order form)
    //   Na contribution: glycophosP × 2 mmol/kg/day (auto, not entered by doctor)
    const na_glycophos = glycophosP * S.glycophos.naMeqPerMl;          // mEq Na/kg/day from Glycophos
    const p_glycophos  = glycophosP * wtKg * S.glycophos.pMgPerMl;  // mg P total
    // K₂HPO₄: 1 mEq K → 15.5 mg P (K entered, P auto-derived)
    const p_k2hpo4 = k2hpo4 * wtKg * S.k2hpo4.pMgPerKMeq;
    const pTotal_mg = p_glycophos + p_k2hpo4 + extraP_mg_kg * wtKg;

    const naKg = naCl + naAcet + na_glycophos;
    const kKg = kCl + k2hpo4;
    // Parenteral P only. EN is added at the return (`pKg: pKg_tpn + pFromEN`),
    // so do NOT read this as the total — it was named plain `pKg` and shadowed
    // the returned total 139 lines later, in the highest-consequence function
    // in the app.
    const pKg_tpn = pTotal_mg / wtKg;

    // EN — computed before caP so EN minerals can be included in the ratio.
    // Up to two feeds (Pp, 2026-10-28): `en` is what they provide together per
    // 100 mL, weighted by each feed's mL/day, so every term below that reads
    // enVolTotal or enCounted × en is the sum over the feeds. With one feed it
    // is that feed's EN_DB row, exactly as before.
    const en = D.enMixPer100mL(enFeeds) || EN_NO_FEED;
    const enVolTotal = enFeeds.reduce((s, f) => s + f.mlPerDay, 0);
    const enVolPerKg = enVolTotal / wtKg;
    // The feed volume that COUNTS. A MEN (trophic) feed counts toward neither
    // the fluid total nor any nutrient total — energy, protein, lipid, Na, K,
    // Ca, P, Ca:P and everything saved or printed from them (NICU team,
    // 2026-09-18: "ติ๊ก MEN แล้ว ไม่ต้องเอาไปคิดสารอาหาร"; until then it left
    // fluid only). Every EN term below reads enCounted. enVolTotal/enVolPerKg
    // stay the feed actually given: the EN volume tile, the route and
    // Daily_Log's enVolPerKg (which savedDosingWeightOf reads) keep meaning that.
    const enCounted = isMEN ? 0 : enVolTotal;
    const enKcal = enCounted / 100 * en.kcal;
    const enProteinG = enCounted / 100 * en.pro;
    const enLipidG = enCounted / 100 * en.fat;
    // A MEN feed is not nutrition, so it never switches on the enteral targets.
    // The switch (CR-U-SWITCH; Pp, 2026-11-18): the counted feed at 120 mL/kg/d,
    // or giving 75 % of the enteral energy and protein needs, whichever first.
    const useEnteralTargets = D.fullEnReached({ mlKg: enCounted / wtKg, kcalKg: enKcal / wtKg, proKg: enProteinG / wtKg },
      { fullMlKg: D.FULL_EN_ML_KG, fraction: D.FULL_EN_NEEDS_FRACTION });
    // What the feed itself provides per kg/day, counted or not — Step 2 shows
    // it, marked "not counted" when MEN is ticked.
    const enFeedKg = {
      kcal: enVolTotal / 100 * en.kcal / wtKg, pro: enVolTotal / 100 * en.pro / wtKg,
      na:   enVolTotal / 100 * en.na   / wtKg, k:   enVolTotal / 100 * en.k   / wtKg,
      ca:   enVolTotal / 100 * en.ca   / wtKg, p:   enVolTotal / 100 * en.p   / wtKg,
    };

    // Fluid
    const targetFluid_mLd = fluidTargetPerKg * wtKg;
    const prescribedFluid = totalTPN_mL + lipidBagVol + otherIV_mL + drug_mL + enCounted;
    const remaining = targetFluid_mLd - prescribedFluid;
    const totalFluidPerKg = prescribedFluid / wtKg;

    // Energy
    const dexKcal = dexG * 3.4;
    const aaKcal = aaG * 4;
    // IV lipid at D.LIPID_IV_KCAL_PER_G, 10 kcal/g: a 20 % emulsion is 2.0 kcal/mL
    // with its glycerol (ESPGHAN 2018, Thai CPG; Pp, 2026-11-18, Q8). Until then
    // 9, the KCMH sheet's figure (E53 = 3.4×dex + 4×AA + 9×fat), so the kcal here
    // now reads 1 kcal per g of IV lipid above the pharmacy printout.
    const lipidKcal = lipidG * D.LIPID_IV_KCAL_PER_G;
    const tpnKcal = dexKcal + aaKcal + lipidKcal;
    const totalKcal = tpnKcal + enKcal;
    const kcalKg = totalKcal / wtKg;

    const totalProteinG = aaG + enProteinG;
    const proteinKg = totalProteinG / wtKg;
    const totalLipidG = lipidG + enLipidG;
    const lipidKgTotal = totalLipidG / wtKg;

    // Distribution per kg
    const kcalCho = (dexKcal + enCounted / 100 * en.cho * 4) / wtKg;
    const kcalPro = (aaKcal + enProteinG * 4) / wtKg;
    const kcalFat = (lipidKcal + enLipidG * 9) / wtKg;   // feed fat stays 9 kcal/g: not an emulsion
    const kcalProtPct = kcalKg > 0 ? kcalPro / kcalKg * 100 : 0;
    const kcalFatPct = kcalKg > 0 ? kcalFat / kcalKg * 100 : 0;
    const kcalChoPct = kcalKg > 0 ? kcalCho / kcalKg * 100 : 0;

    const nonProteinKcal = totalKcal - totalProteinG * 4;
    const npeN = totalProteinG > 0 ? nonProteinKcal / totalProteinG : 0;
    const peRatio = totalKcal > 0 ? totalProteinG / totalKcal * 100 : 0;

    const naFromEN = en.na * enCounted / 100 / wtKg;
    const kFromEN = en.k * enCounted / 100 / wtKg;
    const caFromEN = en.ca * enCounted / 100 / wtKg;
    const pFromEN = en.p * enCounted / 100 / wtKg;

    // Ca:P mass ratio — uses combined TPN + EN mineral delivery for accuracy
    // When Ca is ordered but total P = 0, Infinity triggers "crit" in rangeStatus
    const totalCaMg_combined = (caPerKg + caFromEN) * wtKg;
    const totalPMg_combined  = pTotal_mg + pFromEN * wtKg;
    const caP = totalPMg_combined > 0
      ? totalCaMg_combined / totalPMg_combined
      : (totalCaMg_combined > 0 ? Infinity : 0);

    // D50W volume — how much 50% dextrose to add to reach target concentration
    // D50W (0.5 g/mL): mL needed = glucose g IN THE BAG ÷ 0.5
    // Whole mL to the nearest (roundWholeMl, pharmacy 2026-11-16), with two
    // exceptions Pp set the same day, after a cold reader showed the rounding
    // moving the bag's dextrose: a bag with no dead space keeps one decimal (a
    // 10 mL bag of D7.5 % takes 1.5 mL; 2 would make it 10 %), and a
    // peripheral bag ordered at or under the peripheral limit is never rounded
    // up past it (17.5 → 18 mL in a 70 mL bag is 12.9 %): it rounds down. Any
    // route but "central" counts as peripheral, as the Central-only chip does.
    const d50wExact = dexG_bag / S.d50w.gPerMl;
    let d50wVol = 0;
    if (dexG_bag > 0) {
      if (!(deadVol_mL > 0)) {
        d50wVol = roundMl(d50wExact);
      } else {
        d50wVol = roundWholeMl(d50wExact);
        const bagPct = (ml) => ml * S.d50w.gPerMl / preparedVol * 100;
        if (route !== "central" && dexPct <= D.DEX_PERIPHERAL_MAX_PCT && bagPct(d50wVol) > D.DEX_PERIPHERAL_MAX_PCT + 1e-9) {
          d50wVol = Math.floor(d50wExact + 1e-9);
        }
      }
    }

    // Vitamins + TE volumes (added to aqueous PN bag)
    // Both 1 mL/kg/day per the KCMH sheet (B43, B45), capped at 10 / 15 mL a
    // day to the infant, then scaled by the overfill like every electrolyte
    // and the amino acid, so the infant receives the full 1 mL/kg (Praew,
    // 2026-09-18). The KCMH sheet itself does not: its rows G43/G45/G46 are
    // `× C6` (actual weight), not `× H9`, so an overfilled bag delivered only
    // `deliveredFrac` of them — 80 % on a 120 mL day once every NICU/SCN order
    // started with 30 mL dead space. On an overfilled bag NeoFeed's printed
    // mL therefore exceed that sheet's; the form says so, for pharmacy.
    // With no TPN volume there is no aqueous bag to add them to: 0, not the
    // mL (and the negative WFI) a feeds-only day used to print (review
    // 2026-09-18, finding 4).
    const soluvitVol    = inclSoluvit   && totalTPN_mL > 0 ? roundMl(D.vitaminMlPerDay("soluvit",   wtKg) * overfill) : 0;
    const peditrace_vol = inclPeditrace && totalTPN_mL > 0 ? roundMl(D.vitaminMlPerDay("peditrace", wtKg) * overfill) : 0;

    // ── Zinc reaching the infant, mg elemental Zn/day (TPN team, 2026-09-22) ─
    // Peditrace at the mL the infant receives (1 mL/kg, the 15 mL cap is on
    // that), not the rounded bag mL, plus ZnSO₄. ZnSO₄ is dosed per kg like
    // every additive, so the bag carries it × Factor. Its stock is 1 mg Zn/mL
    // (S.znso4; pharmacy, 2026-10-25), so since 2026-10-27 it has a mL
    // (solVol.znso4) and a share of the WFI; before that it had neither.
    // Counted even with no bag volume, like the salts: that order cannot be
    // saved (zeroVolumeBag).
    const znPeditrace_mg = inclPeditrace && totalTPN_mL > 0
      ? D.vitaminMlPerDay("peditrace", wtKg) * S.peditrace.znMgPerMl : 0;
    const znSO4_mg = znPerKg * wtKg;
    const znSO4_bag_mg = znPerKg * factor;
    const znTotal_mg = znPeditrace_mg + znSO4_mg;

    // ── Solution volumes mL/day (for pharmacist + order form writing) ────────
    // Every divisor comes from D.KCMH_STOCK — see the "DO NOT change" note there.
    // Every per-kg dose is multiplied by `factor` (H9), NOT wtKg, so the bag is
    // overfilled and the delivered dose lands on the ordered per-kg value.
    // Every stock mL is rounded once, by roundMl (one decimal, half up).
    const solVol = {
      naCl:      naCl   > 0 ? roundMl(naCl   * factor / S.naCl.naMeqPerMl     ) : 0, // 20% NaCl
      naAcet:    naAcet > 0 ? roundMl(naAcet * factor / S.naAcetate.naMeqPerMl) : 0, // Na Acetate
      glycophos: roundMl(glycophosP * factor),                                       // 1 mL = 1 mmol P
      kCl:       kCl    > 0 ? roundMl(kCl    * factor / S.kCl.kMeqPerMl       ) : 0, // KCl
      k2hpo4:    k2hpo4 > 0 ? roundMl(k2hpo4 * factor / S.k2hpo4.kMeqPerMl    ) : 0, // K₂HPO₄
      ca:        caPerKg> 0 ? roundMl(caPerKg* factor / S.caGluconate.caMgPerMl) : 0,// 10% Ca gluconate
      mg:        mgPerKg> 0 ? roundMl(mgPerKg* factor / S.mgso4_10.mgMeqPerMl ) : 0, // 10% MgSO₄
      // Heparin is dosed per mL of bag (sheet G51 = F51 × G7), so prepared volume
      heparin:   heparinUmL > 0 ? roundMl(heparinUmL * preparedVol / S.heparin.unitsPerMl) : 0,
      znso4:     znPerKg > 0 ? roundMl(znSO4_bag_mg / S.znso4.znMgPerMl) : 0,     // ZnSO₄, mg elemental Zn ÷ mg/mL
      aa:        roundWholeMl(aaG_bag / S[aaStockKey].gPerMl), // amino acid, chosen stock (aaStockKey), whole mL
      lipidSMOF: roundMl(lipidG / S.smof20.gPerMl),   // separate syringe — no overfill
    };

    // ── Bag quantities (what pharmacy weighs out) vs delivered ──────────────
    // Absolute amounts in the compounded bag — these are the numbers the sheet's
    // "Prescribed / mEq per Day" column shows, and they carry the overfill.
    const bag = {
      na_mEq: (naCl + naAcet + glycophosP * S.glycophos.naMeqPerMl) * factor,
      k_mEq:  (kCl + k2hpo4) * factor,
      ca_mg:  caPerKg * factor,
      mg_mEq: mgPerKg * factor,
      p_mg:   (glycophosP * S.glycophos.pMgPerMl + k2hpo4 * S.k2hpo4.pMgPerKMeq + extraP_mg_kg) * factor,
      heparin_units: heparinUmL * preparedVol,
    };

    // ── Bag make-up: components vs water for injection ───────────────────────
    // Mirrors the sheet's J52 (Σ component mL) and I53 (WFI q.s. = G7 − Σ).
    // Lipid + Vitalipid are a separate syringe, so they are NOT in this sum.
    // Summed in whole hundredths (every term has one decimal since
    // 2026-10-27; ZnSO₄ and heparin had two), then rounded half up to one
    // decimal like D.displayNum. Straight
    // toFixed(1) on the float sum read 116.05 as 116.0 when the float landed
    // at 116.0499… (2026-10-27, once ZnSO₄ added a fifth 2-decimal term).
    const componentHundredths = Math.round((
      d50wVol + solVol.aa + solVol.naCl + solVol.naAcet + solVol.glycophos +
      solVol.k2hpo4 + solVol.kCl + solVol.mg + solVol.ca +
      soluvitVol + peditrace_vol + solVol.znso4 + solVol.heparin
    ) * 100);
    const componentVol = Math.round(componentHundredths / 10) / 10;
    // WFI from the prepared volume as it is printed (D.displayNum, 1 decimal),
    // so the printed components + WFI = printed prepared exactly (NF-17, S7;
    // Pp, 2026-10-11). 130.45 mL used to print 87.5 + 42.9 = 130.5.
    // Since 2026-11-16 the WFI is whole mL too (pharmacy: "SWI ขอไม่มีทศนิยม"),
    // so components + WFI is the prepared volume to within half a mL, which is
    // how pharmacy rounded it by hand; the other additives keep one decimal.
    // A bag its components overfill keeps its exact negative WFI, so it is
    // still refused: rounding must never turn −0.3 into 0.
    const wfiExact = parseFloat((Number(D.displayNum(preparedVol, 1)) - componentVol).toFixed(1));
    const wfiVol = wfiExact < 0 ? wfiExact : roundWholeMl(wfiExact);

    // ── Sheet safety ceilings ────────────────────────────────────────────────
    // The sheet tests bag amounts against factor-scaled limits (F10 vs F9 = 18×H9,
    // G30 vs G25 = G7×40/1000). Dividing both sides by the overfill gives the
    // delivered-basis forms below — identical results, easier to read.
    const dexGPerKg = dexG / wtKg;                                             // vs D.MAX_DEXTROSE_G_KG
    const kMeqPerL  = preparedVol > 0 ? bag.k_mEq / (preparedVol / 1000) : 0;  // vs D.kBagLimitsFor(route)

    const osmIn = {   // returned too: the TPN room's sticker reads its aaPct (stickerFigures)
      dexPct,
      aaPct:      aaG > 0 && totalTPN_mL > 0 ? aaG / totalTPN_mL * 100 : 0,
      naMeqPerL:  totalTPN_mL > 0 ? naKg    * wtKg / (totalTPN_mL / 1000) : 0,
      kMeqPerL,
      caMgPerL:   totalTPN_mL > 0 ? caPerKg * wtKg / (totalTPN_mL / 1000) : 0, // elemental Ca mg/L
      mgMeqPerL:  totalTPN_mL > 0 ? mgPerKg * wtKg / (totalTPN_mL / 1000) : 0, // Mg mEq/L
    }, osm = D.estimateOsmolarity(osmIn);

    return {
      wtKg, totalTPN_mL, lipidVol, lipidBagVol, vitalipidVol,
      enVolTotal, enVolPerKg, enKcal, enCounted, en, useEnteralTargets, enFeedKg, aaStockKey, enProteinG,
      prescribedFluid, totalFluidPerKg, remaining,
      gir, dexG, aaG, lipidG, dexKcal, aaKcal, lipidKcal,
      naKg, kKg, caKg: caPerKg + caFromEN, pKg: pKg_tpn + pFromEN, caP,
      caFromEN, pFromEN,
      naTotalDelivered: naKg + naFromEN, kTotalDelivered: kKg + kFromEN,
      proteinKg, lipidKgTotal, kcalKg, totalKcal, tpnKcal,
      kcalProtPct, kcalFatPct, kcalChoPct,
      npeN, peRatio, osm, osmIn,
      pTotal_mg, p_glycophos, p_k2hpo4, na_glycophos, isMEN,
      d50wVol, soluvitVol, peditrace_vol, solVol,
      componentVol, wfiVol, dexGPerKg, kMeqPerL,
      // Prepared-vs-delivered (the Factor)
      preparedVol, deadVol_mL, overfill, factor, deliveredFrac, dexG_bag, aaG_bag, bag,
      znPeditrace_mg, znSO4_mg, znSO4_bag_mg, znTotal_mg,
    };
  }, [wtG, wtKg, fluidTargetPerKg, otherIV_mL, drug_mL,
  totalTPN_mL, deadVol_mL, dexPct, aaPerKg, aaStockKey, lipidPerKg,
  naCl, naAcet, glycophosP, kCl, k2hpo4, mgPerKg, caPerKg, extraP_mg_kg,
  enFeeds, isMEN,
  // `route` is a dependency since 2026-11-16: the D50W mL reads it (a
  // peripheral bag never rounds up past the peripheral dextrose limit). Until
  // then the memo never read it, and it was left out so a central/peripheral
  // toggle did not recompute it.
  route,
  inclSoluvit, inclPeditrace, znPerKg, heparinUmL]);

  // Keep ioInput tracking the computed prescribed-fluid total until the user
  // edits it directly — same "live default, sticky once touched" pattern the
  // rest of this form uses for smart prefills.
  React.useEffect(() => {
    if (ioInputTouchedRef.current) return;   // ref, not state — see markIoInputTouched
    setIoInput(Number(D.displayNum(calc.prescribedFluid, 0)) || 0);
  }, [calc.prescribedFluid, ioInputTouched]);

  // ── Intake / Output card ─────────────────────────────────────────
  // Divisor: previous day's weight, or birth weight while the infant hasn't
  // yet regained it — falling forward to today's entered weight (curWtG)
  // once that alone exceeds birth weight (D.ioDivisorG — see data.js).
  //
  // The Output field is urine output only (drain is entered separately),
  // entered/stored as raw mL/day like Input/Drain and the existing backend
  // column. ioOutputPerKgH is derived for display only — the mL/kg/h rate a
  // nurse judges against the 1–3 mL/kg/h target — shown as a hint under the
  // field, never stored.
  //
  // Balance = Input − Output(urine) − Drain: both are real fluid losses now
  // that Output no longer folds drain in, so both are subtracted explicitly.
  const ioDivisor = D.ioDivisorG(patient, dol, curWtG, entries, ioUseTpnWt ? wtG : null);
  const ioDivisorGVal = ioDivisor.g;
  const ioDivisorKg = ioDivisorGVal ? ioDivisorGVal / 1000 : null;
  const ioInputPerKg = ioDivisorKg ? ioInput / ioDivisorKg : null;
  const ioOutputPerKgH = ioDivisorKg ? ioOutput / ioDivisorKg / 24 : null;
  const ioDrainPerKg = ioDivisorKg ? drainContent / ioDivisorKg : null;
  const ioBalance = ioInput - ioOutput - drainContent;
  // The nurses' record for this order's date, when there is one to offer (a
  // new order only; never quick calc or Center Point, which record no I/O).
  const nursingForDate = (nursingServed && !centerPoint && !scratch && !editEntry) ? D.nursingRecordOn(nursing, orderDateKey) : null;
  // The nurses corrected (or deleted) the record after this form took its
  // figures — say so, so an order is not written on totals the ward has
  // already corrected. Compared on the figures taken, not on the row's stamp,
  // which also moves when a provisional row is confirmed.
  // ("||" = a record with none of the three, e.g. a stool count alone: nothing to take.)
  const nursingTaken = (r) => r ? [D.nursingIntakeMl(r), r.urineMl ?? null, r.drainMl ?? null].join("|") : "";
  const nursingChanged = !!nursingApplied && nursingServed && !editEntry &&
    nursingTaken(D.nursingRecordOn(nursing, nursingApplied.date)) !== nursingTaken(nursingApplied.rec);

  // ── Ca · PO₄ · Ca:P summary (Step 6) ────────────────────────────
  // Oral supplement doses are entered as elemental mg/kg/day, i.e. already in
  // the same unit as calc.caKg / calc.pKg — so the sources add directly.
  // Kept separate from `calc` on purpose: `calc` feeds the saved Daily_Log
  // entry and the Step 4 TPN tiles, which stay IV+EN only. This block is the
  // total-intake view (IV + feed + oral) that the bedside order needs.
  const mineral = useMemo(() => {
    // Ca present with zero P → Infinity, which rangeStatus reports as "crit"
    const ratio = (ca, p) => p > 0 ? ca / p : (ca > 0 ? Infinity : 0);
    const tpnCa = caPerKg,          tpnP = calc.pTotal_mg > 0 && wtKg > 0 ? calc.pTotal_mg / wtKg : 0;
    const enCa  = calc.caFromEN,    enP  = calc.pFromEN;
    const oralCa = suppCa,          oralP = suppPO4;
    const ivCa = tpnCa + enCa,      ivP  = tpnP + enP;   // everything except oral supplement
    const totCa = ivCa + oralCa,    totP = ivP + oralP;
    return {
      tpnCa, tpnP, tpnCaP: ratio(tpnCa, tpnP),
      enCa, enP,
      oralCa, oralP, oralCaP: ratio(oralCa, oralP),
      ivCa, ivP, ivCaP: ratio(ivCa, ivP),
      totCa, totP, totCaP: ratio(totCa, totP),
      hasOral: oralCa > 0 || oralP > 0,
      hasIV: ivCa > 0 || ivP > 0,
    };
  }, [caPerKg, suppCa, suppPO4, wtKg, calc.pTotal_mg, calc.caFromEN, calc.pFromEN]);

  // ── Step completion status (for dots + collapsed summaries) ──────
  // Keys are content ids, not the visible card order — 1 fluid, 2 TPN
  // (Step 3), 3 electrolytes (Step 4), 4 vitamins (Step 5), 5 enteral (Step 2)
  const stepStatus = {
    1: fluidTargetPerKg > 0 && Math.abs(calc.remaining) < 20 ? "done" : "partial",
    // "No TPN" ticked: Step 3 is answered, and Step 4 has no bag to fill.
    2: noTpnOn ? "done"
       : totalTPN_mL > 0 && dexPct > 0 && aaPerKg > 0 ? "done"
       : (totalTPN_mL > 0 || dexPct > 0 || aaPerKg > 0) ? "partial" : "empty",
    3: (naCl + naAcet + glycophosP + kCl + caPerKg + mgPerKg) > 0 || noTpnOn ? "done" : "empty",
    4: "done", // vitamins/TE always defaulted
    5: calc.useEnteralTargets || calc.enVolPerKg >= D.FULL_EN_ML_KG ? "done" : calc.enVolPerKg > 0 ? "partial" : "empty",
  };

  // StepHead is inlined in each card below (not a component — avoids unmount/remount issue)

  // Target switching
  const useEN = calc.useEnteralTargets;
  const T = useEN ? RT.ENTERAL_TARGETS : RT.TPN_TARGETS;
  const tFluid = RT.TARGETS.fluid(dol, wtG, patient?.bw);   // wtG already floors at bw; pass bw so the tier does too (Fanaroff Table 96.1, by weight only)
  const tGir   = RT.TARGETS.gir();                         // [2.5, 12] display range
  const tGirAim = RT.TARGETS.girTarget(dol, wtG, patient?.bw, patient?.ga);   // by day and term or preterm; grades nothing
  const tPro   = T.protein(dol, wtG, patient?.bw, patient?.ga);   // term by GA at birth (Pp, 2026-12-25)
  const tKcal  = T.kcal(dol, wtG, patient?.bw, patient?.ga);   // term by GA at birth (Pp, 2026-12-25)
  const tLip   = T.lipid(dol);
  // Phase-aware electrolyte targets (updated ESPGHAN 2018 + 2022). The PN rows
  // also take the weight group (Jochum 2018 < 1500 g), on the fluid tier's
  // weight; the enteral rows ignore it.
  const tNa    = T.na(dol, wtG, patient?.bw, patient?.ga); // mmol/kg/day, DOL-specific; term by GA (Q23)
  const tK     = T.k(dol, wtG, patient?.bw, patient?.ga);  // mmol/kg/day, DOL-specific; term by GA (Q23)
  const tCa    = T.ca(dol, wtG, patient?.bw, patient?.ga);   // mg/kg/day; T is route-aware; term by GA at birth (Pp, 2026-12-25)
  const tP     = T.p(dol, wtG, patient?.bw, patient?.ga);    // mg/kg/day; T is route-aware; term by GA at birth
  // Ca:P mass ratio (TARGETS.caP, CR-TGT-CAP): DOL 1–7 1.0–1.3, Mihatsch 2018
  // R 8.12's molar 0.8–1.0 × 1.294; from DOL 8 the unit's 1.25–1.85;
  // term 1.0–1.7 on every day (Pp, 2026-12-25). This comment
  // said "ESPGHAN 2018 molar 0.8–1.3" until 2026-11-20 (Q7); the guideline does not.
  const tCaP = RT.TARGETS.caP(dol, wtG, patient?.bw, patient?.ga);
  // PN zinc: the target of an infant born preterm, the term row from PMA 37 weeks (null
  // for a term birth, with no weight or bag, and once the enteral targets apply), what the order gives per kg, the ZnSO₄
  // that would reach it, and the bag's concentration, now and after the button.
  const tZn = calc.wtKg > 0 && totalTPN_mL > 0 && !useEN ? D.znTargetFor(dol, wtG, patient?.bw, patient?.ga) : null;
  const znPerKgTotal = calc.wtKg > 0 ? D.gradeNum(calc.znTotal_mg / calc.wtKg) : 0;
  const znAdd = tZn ? D.znTopUp(tZn, calc.znPeditrace_mg / calc.wtKg, znPerKgTotal) : 0;
  const znTermRow = !!tZn && tZn[0] === tZn[1]; // one figure, 0.25: past PMA 37 weeks
  const znGoal = tZn ? (znTermRow ? String(tZn[0]) : tZn.join("–")) : "";
  const znFor = znTermRow ? `ใช้ของเด็กครบกำหนด เพราะ PMA ครบ ${D.PRETERM_GA_WK} wk แล้ว`
    : D.gaTotalDays(Number(patient?.ga)) > 0 ? "เด็กเกิดก่อนกำหนด" : "น้ำหนัก < 2,500 g (ไม่มี GA)";
  const znLow = !!tZn && znPerKgTotal < tZn[0];
  const znHigh = !!tZn && znPerKgTotal > tZn[1];
  // Graded as shown, 1 decimal, so the line never reads "10 mg/L เกิน 10" (Vera, 2026-12-30).
  const znMgPerL = totalTPN_mL > 0 ? Number(D.displayNum(calc.znTotal_mg / totalTPN_mL * 1000, 1)) : 0;
  const znAddMgPerL = znAdd > 0 ? Number(D.displayNum((calc.znPeditrace_mg + znAdd * calc.wtKg) / totalTPN_mL * 1000, 1)) : 0;
  // Mg is typed, graded and printed in elemental mg/kg/d (TPN team, 2026-09-28
  // and 2026-10-28; Pp chose mg entry and ESPGHAN's mg figures on 2026-10-28):
  // 2.5–5 in the first days (DOL 1–7, D.FIRST_DAYS_LAST_DOL), 5–7.5 growing, term 2.4–5.
  // The order still stores mEq (calcInput.mgPerKg), so compounding, saved rows
  // and Center Point's packet are unchanged; mgMgPerKg is that dose in mg, to 2
  // decimals, which is what the box shows and what the tile grades.
  // Parenteral only: no enteral Mg target, and no Mg in EN_DB.
  const mgMgPerKg = mgPerKg > 0 ? Number(D.displayNum(mgPerKg * D.MG_MG_PER_MEQ, 2)) : 0;
  // Typed mg → stored mEq, to 10 decimals: 4.861 mg is 0.4 mEq, not
  // 0.4000000000000001, so retyping a saved dose leaves the order unchanged.
  const setMgFromMg = (mg) => setMgPerKg(Number((mg / D.MG_MG_PER_MEQ).toFixed(10)));
  const tMg = RT.TARGETS.mg(dol, wtG, patient?.bw, patient?.ga);

  // Non-protein energy per g amino acid — classic NPC:N 150:1 ÷ 6.25 g AA/g N = at least 24 kcal/g AA
  // (was briefly [30, 40] — that "correction" was unverified; reverted per clinical review 2026-08-11)
  // Soft-alert 20–<24 (AA start being burned as fuel) · caution IV < 20 ·
  // critical IV < 12. No upper end since 2026-10-27 (TPN team: "เอาเพดานออก").
  const tNPE = RT.TARGETS.npePerGAA();     // [24, Infinity]

  // Protein:Energy ratio — ESPGHAN 2022: 2.8–3.6 g protein/100 kcal
  // (was [2.5, 3.5] — updated to 2022 lean mass accretion target)
  const tPE  = RT.TARGETS.peRatio();       // [2.8, 3.6]

  const sFluid = D.rangeStatus(calc.totalFluidPerKg, tFluid); // no hardHi — attending discretion, may go >200
  // The Remaining / Over-target box under Step 6 (see FLUID_TONE).
  const fluidTone = Math.abs(calc.remaining) < 1 ? "ok"
    : calc.remaining < -10 ? "crit" : calc.remaining <= -1 ? "warn" : "left";
  // A tile's hard limit is named once and read twice: by its status and by
  // its range bar's red zone (Meter's statusAt). GIR's red starts above 12,
  // the "max 12" printed under it (TPN team, 2026-10-25: follow Mesotten
  // R 5.4); from 2026-09-22 to 2026-10-27 it started above 13.
  // The one GIR grading in the app (D.girStatus). The Alerts page graded the
  // same saved number itself and called anything over 12 critical, so a logged
  // 12.5 was amber here and red there (2026-09-23).
  const PRO_HARD = { hardHi: D.PROTEIN_HARD_HI };
  const girStatusAt = (v) => D.girStatus(v);
  const proStatusAt = (v) => D.rangeStatus(v, tPro, PRO_HARD);
  const sGir = girStatusAt(calc.gir);
  const sPro = proStatusAt(calc.proteinKg);
  // Energy: amber outside the phase band, never red (Pp, 2026-12-25).
  const kcalStatusAt = (v) => D.rangeStatus(v, tKcal);
  const sKcal = kcalStatusAt(calc.kcalKg);
  // Lipid, K and NPE:AA tiles show the TOTAL (TPN + EN) against the active
  // target band only; their hard limits are judged on the IV portion further
  // down (hardLip / hardK / hardNPE — Praew, 2026-09-17, UP-C4).
  const sLip = D.rangeStatus(calc.lipidKgTotal, tLip);
  const sNa = D.rangeStatus(calc.naTotalDelivered, tNa);
  const sK = D.rangeStatus(calc.kTotalDelivered, tK);
  const sCa = D.rangeStatus(calc.caKg, tCa);
  const sP = D.rangeStatus(calc.pKg, tP);
  // Ca:P graded with float noise stripped (D.caPStatus; Pp, 2026-11-18, Q6):
  // 52.7 / 31 is 1.7 on paper, and graded High beside a printed "1.7:1".
  // On DOL 1–7 the band is graded on the TPN bag's own Ca:P, not TPN + feed:
  // R 8.12 is a parenteral figure (Pp, 2026-11-20: "คิดจาก TPN อย่างเดียว").
  // A bag with Ca and no P, beside P from a feed or oral supplement, is amber;
  // critical stays "no P from any source" (CR-CAP-NO-P).
  const caPTpnOnly = dol <= D.FIRST_DAYS_LAST_DOL;
  // "No P from any source" (Ca from the bag, a feed or an oral supplement, with
  // no P anywhere) is checked on every source first: it is the alert's
  // critical and the Step 6 total tile's (Vera on PR #296: oral Ca with an
  // empty bag lost the critical). The bag tile is graded on the bag alone:
  // empty with no Ca in it, amber for bag Ca with P only elsewhere.
  const caPNoPAnywhere = mineral.totCa > 0 && !(mineral.totP > 0);
  // On DOL 1–3 (D.CAP_NO_P_GRACE_DOL) it is amber, with no alert line and no
  // reason: Na glycophosphate often cannot be given yet (Pp, 2026-12-25).
  const caPNoPCrit = caPNoPAnywhere && !(dol >= 1 && dol <= D.CAP_NO_P_GRACE_DOL);
  const caPTpnStatus = (!isFinite(mineral.tpnCaP) && mineral.tpnCaP > 0)
    ? (caPNoPCrit ? "crit" : "warn") : D.caPStatus(mineral.tpnCaP, dol, wtG, patient?.bw, patient?.ga);
  const sCaP = caPTpnOnly ? caPTpnStatus : D.caPStatus(calc.caP, dol, wtG, patient?.bw, patient?.ga);
  // Below D.MG_MEQ_HABIT_MG the dose was most likely typed in mEq, the unit
  // this box took until 2026-10-28: critical, so Submit asks (Pp, 2026-10-29).
  // The tile's bar draws it red through statusAt, as GIR's does.
  const mgStatusAt = (v) => D.rangeStatus(v, tMg, { hardLo: D.MG_MEQ_HABIT_MG });
  const sMg = mgStatusAt(mgMgPerKg);
  // Step 6 total-intake statuses — same targets as Step 4, applied to IV + feed + oral
  const sTotCa  = D.rangeStatus(mineral.totCa, tCa);
  const sTotP   = D.rangeStatus(mineral.totP, tP);
  const sTotCaP = caPTpnOnly ? (caPNoPCrit ? "crit" : caPNoPAnywhere ? "warn" : "empty") : D.caPStatus(mineral.totCaP, dol, wtG, patient?.bw, patient?.ga);   // DOL 1–7: only "no P anywhere"; the band grades the bag
  const sNPE = D.rangeStatus(calc.npeN, tNPE);
  const sPE = D.rangeStatus(calc.peRatio, tPE);
  // K⁺ concentration of the bag, by route (D.K_BAG_MEQ_PER_L; TPN team and
  // Praew, 2026-09-28): amber above `warn`, critical above `red`, and above
  // `hardMax` (peripheral 60 since 2026-10-08, central 200) not orderable at
  // all — see kOverMax. It replaced the worksheet's single 40 mEq/L stop (G25)
  // on both routes. Until a route is chosen (route null) the bag is graded as
  // on a peripheral line, the stricter one, here and for osmolarity and the
  // dextrose flag below; Submit waits for the choice (Pp, 2026-10-21).
  const kLim = D.kBagLimitsFor(route);
  const kRouteLabel = route === "central" ? "central" : "peripheral";
  // Graded with float noise stripped (toPrecision(12), as describeOrderValue
  // does). A bag that is 60 mEq/L on paper computes as 60.00000000000001 in
  // about a quarter of weight/volume pairs (1 kg, 50 mL, KCl 3), and once 60
  // became the peripheral maximum that refused an order at its own ceiling:
  // "60 mEq/L เกินค่าสูงสุด 60". A real decimal stays: 60.4 is above 60.
  const kGrade = (v) => isFinite(v) ? Number(v.toPrecision(12)) : v;
  const kMeqPerLGraded = kGrade(calc.kMeqPerL);
  const kConcStatusAt = (v) => D.rangeStatus(kGrade(v), [0, kLim.warn], { hardHi: kLim.red });
  const sKConc = kConcStatusAt(calc.kMeqPerL);
  // The tile's bar ends at the maximum when that lies above red (central 200).
  // Where the maximum IS red (peripheral 60 since 2026-10-08), ending there
  // would leave no red on the bar and park an over-maximum needle on amber, so
  // the bar runs to 1.5 × red, as it did before the maximum existed.
  const kBarMax = kLim.hardMax > kLim.red ? kLim.hardMax : kLim.red * 1.5;
  // Peripheral: crit at 900 and above (D.OSM_PERIPHERAL_MAX, the KCMH form's figure) ·
  // Central: no upper limit (Praew, 2026-09-28; it warned above 1800 until
  // then). No route yet: peripheral. The 850 caution below it had no source,
  // and the TPN team kept 900 alone (2026-10-25).
  // Graded on the whole number that prints, and 900 itself is over: the form
  // says "Peripheral (<900 mOsm/L)" (Pp, 2026-10-27, after Vera). Graded on
  // the raw estimate, 899.5–900 printed "900" beside "<900" with nothing red.
  const osmStatusAt = (v) => route !== "central"
    ? (Number(D.displayNum(v, 0)) >= D.OSM_PERIPHERAL_MAX ? "crit" : "ok")
    : "ok";
  const sOsm = osmStatusAt(calc.osm);
  // Lipid g/kg/h against the ceiling (D.LIPID_GKGH; TPN team and Praew,
  // 2026-09-28), graded on the 2-decimal figure the pump card shows.
  // Both pumps at 0.1 mL/hr, never past 24 h, and the hours each actually runs
  // (Pp, 2026-11-06; D.pumpRate). g/kg/h is the lipid dose over the lipid pump's
  // actual hours, so it is graded on what the pump does (CR-LIPID-RATE).
  const tpnPump = D.pumpRate(totalTPN_mL, 24);
  const lipidPump = D.pumpRate(calc.lipidBagVol, lipidDripHours);
  const lipidGrade = D.lipidRateGrade(lipidPerKg, calc.lipidBagVol, lipidDripHours);
  const lipidGkgh = lipidGrade.gkgh;
  const pumpHoursText = (pump) => pump ? `${fmt(pump.hours, 1)} h` : "—";
  const sLipidGkgh = lipidGrade.status;
  const tpnOver = D.tpnOverDelivery(totalTPN_mL);
  // EN volume: short of D.FULL_EN_ML_KG (120) mL/kg/d is a caution; nothing ordered is not.
  // A feed that is Full EN by its energy and protein (75 % of needs, CR-U-SWITCH)
  // is not short: the tile and Step 2's done mark follow calc.useEnteralTargets,
  // and the bar's amber zone then ends at the volume given, not at 120.
  const enVolFull = calc.useEnteralTargets ? Math.min(calc.enVolPerKg, D.FULL_EN_ML_KG) : D.FULL_EN_ML_KG;
  const enVolStatusAt = (v) => v >= enVolFull ? "ok" : v > 0 ? "warn" : "ok";

  // ── Hard limits on the IV (TPN) portion only — Praew, 2026-09-17 (UP-C4) ──
  // Lipid, K and NPE:AA are limits on what is infused; their figures are
  // D.LIPID_IV_HARD_HI, D.K_IV_HARD_HI and D.NPE_IV_CRIT_LO (TPN team,
  // 2026-10-25; until then lipid 4.5, K 3.5 and NPE:AA above 32). Judged on TPN + EN they sat inside or below the ENTERAL target
  // bands (lipid 4.8–8.1, K 2.3–4.6), so every infant on full feeds raised
  // critical alerts that could only be cleared by typing an override reason —
  // a stop that gets cleared by rote. What they read now: the lipid syringe
  // (g/kg/d), the bag's K (kKg, delivered mEq/kg/d) and the bag's non-protein
  // kcal per g AA; with no AA in the bag there is no IV NPE:AA to judge. A
  // pure-PN order is unchanged — IV and total are the same numbers — and
  // D.rangeStatus is kept so its semantics (a 0 is "empty", not critical)
  // carry over exactly. GIR is IV already; protein is left on the total.
  const ivLipidKg = wtKg > 0 ? calc.lipidG / wtKg : 0;
  const ivKKg     = calc.kKg;
  const ivNpeN    = calc.aaG > 0 ? (calc.tpnKcal - calc.aaG * 4) / calc.aaG : null;
  const hardLip = D.rangeStatus(ivLipidKg, tLip, { hardHi: D.LIPID_IV_HARD_HI }) === "crit";
  const hardK   = D.rangeStatus(ivKKg, tK, { hardHi: D.K_IV_HARD_HI }) === "crit";
  // NPE:AA < 20 kcal/g means amino acid is being oxidised for fuel rather than
  // laid down — real, but it is the normal shape of a ramping PN order, where
  // amino acid goes to target on day 1 while dextrose and lipid climb over the
  // week. With AA 3.5 g/kg and lipid 3 g/kg the ratio only clears 20 at
  // GIR ≥ 8.8, so it is a caution (2026-09-23: as a critical alert it fired on
  // fluid-restricted day-3 ELBW orders and was cleared by rote). Below 12 the
  // line is red (TPN team, 2026-10-25: "เตือนสีแดง") but asks for no reason
  // (Pp, 2026-10-27, after Vera: an early bag without lipid sits below 12, and
  // a reason on every one is the rote override again) — `noReason` keeps it
  // out of the Submit prompt and the Print gate. The > 32 critical (excess
  // non-protein energy → fat deposition) is gone: ESPGHAN's 30–40 kcal/g is a
  // minimum, so the old ceiling stopped orders the guideline asks for.
  const critLowNPE = ivNpeN !== null && ivNpeN < D.NPE_IV_CRIT_LO;
  // "· total incl. EN …" only when EN actually moves the figure.
  const withTotal = (iv, total, d, unit) => Math.abs(total - iv) >= 0.5 * Math.pow(10, -d)
    ? ` · total incl. EN ${fmt(total, d)} ${unit}` : "";
  // A value just past a limit must not print AS the limit ("IV 20 < 20" for
  // 19.97): add decimals until the two read differently.
  const vsLimit = (v, limit, d) => {
    while (d < 3 && fmt(v, d) === fmt(limit, d)) d++;
    return fmt(v, d);
  };
  const ivRef = "Hard limit · TPN (IV) portion";

  // The bag has ingredients but no volume (UP-C3) — see zeroVolumeBag below.
  // Here it only widens two bag alerts that used to need volume > 0, so the
  // screen never hides what the printed form would show.
  const bagIngredientsWithoutVolume = totalTPN_mL > 0 ? [] : [
    [aaPerKg, "Amino acid"], [dexPct, "Dextrose"], [naCl, "20% NaCl"], [naAcet, "Na acetate"],
    [glycophosP, "Glycophos"], [kCl, "KCl"], [k2hpo4, "K₂HPO₄"], [mgPerKg, "MgSO₄"], [caPerKg, "Ca gluconate"],
    [znPerKg, "ZnSO₄"],
  ].filter(([v]) => v > 0).map(([, label]) => label);
  const zeroVolumeBag = bagIngredientsWithoutVolume.length > 0;
  // K⁺ above the route's hard maximum (central 200 mEq/L, Praew, 2026-09-28;
  // peripheral 60, Praew, 2026-10-08): like the no-volume bag, not a
  // confirm-with-reason alert — Submit and Print refuse it. A draft may still
  // be kept.
  const kOverMax = kLim.hardMax != null && kMeqPerLGraded > kLim.hardMax;
  const kOverMaxText = `K⁺ ในถุง ${fmt(calc.kMeqPerL, 0)} mEq/L เกินค่าสูงสุด ${kLim.hardMax} mEq/L ของสาย ${kRouteLabel} — เพิ่มปริมาตรหรือลด K`;
  // A bag bigger than the TPN room's largest bottle (D.TPN_BOTTLE_MAX_ML): no
  // order, as for K⁺ over the maximum (Pp, 2026-10-27: "ห้ามสั่ง"). Graded on
  // the prepared volume as printed (1 decimal), so the refusal never reads
  // "1250 mL เกิน 1250 mL".
  const bagOverBottle = calc.totalTPN_mL > 0 && Number(D.displayNum(calc.preparedVol, 1)) > D.TPN_BOTTLE_MAX_ML;
  const bagOverBottleText = `ถุง TPN ต้องเตรียม ${fmt(calc.preparedVol, 1)} mL เกินขวดใหญ่สุด ${D.TPN_BOTTLE_MAX_ML} mL ของห้อง TPN — ลดปริมาตรหรือ dead space`;
  // The feeds given share one feeding schedule: at most 8 a day (q3h; q4h is
  // 6). Above it the order cannot be submitted (Pp, 2026-10-28), and since
  // 2026-11-20 a single feed is held to it too (Q18: "ยังไม่มีนโยบายกินทุก 2
  // ชม.", "สั่งไม่ได้"). A feed with no volume is not given and not counted.
  const feed1Given = enFeeds[0].mlPerDay > 0;
  const feedsPerDay = (feed1Given ? enFreq : 0) + (hasFeed2 ? enFreq2 : 0);
  const feedsOverMax = feedsPerDay > D.EN_FEEDS_PER_DAY_MAX;
  const oneFeedName = feed1Given ? "Feed 1" : "Feed 2";
  const feedsOverMaxText = twoFeeds
    ? `Feed 1 + Feed 2 รวม ${fmt(feedsPerDay, 1)} มื้อ/วัน เกิน ${D.EN_FEEDS_PER_DAY_MAX} มื้อ (q3h; q4h = 6 มื้อ) — ลดจำนวนมื้อของนมชนิดใดชนิดหนึ่ง`
    : `${oneFeedName} ${fmt(feedsPerDay, 1)} มื้อ/วัน เกิน ${D.EN_FEEDS_PER_DAY_MAX} มื้อ (q3h; ยังไม่มีนโยบายกินทุก 2 ชม.) — ลดจำนวนมื้อ`;
  // ...and together they fill a regular schedule, 24 h ÷ the feeds a day being
  // whole hours: 3 + 4 = 7 has no interval to give them on (Pp, 2026-10-28:
  // "ถ้าอันนึงกด 3 feed อันนึงกด 4 feed จะทำไม่ได้"), while 6 + 2 = 8 is q3h like
  // 4 + 4 ("ไม่ต้อง reject 6+2 ให้ทำได้"). Until then the two had to be equal.
  // Whole feeds only, so 4.8 + 3.2 is no q3h (Vera, 2026-10-28); each fault
  // says what it is.
  const feedsNotWhole = twoFeeds && (!Number.isInteger(enFreq) || !Number.isInteger(enFreq2));
  const feedsIrregular = feedsNotWhole
    || (twoFeeds && !Number.isInteger(Number((24 / feedsPerDay).toPrecision(12))));
  const feedsIrregularText = feedsNotWhole
    ? `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} มื้อ/วัน — จำนวนมื้อต้องเป็นจำนวนเต็ม`
    : `Feed 1 + Feed 2 รวม ${fmt(feedsPerDay, 1)} มื้อ/วัน ไม่ลงตัวกับทุก ชม. เท่ากัน — รวมได้ 8 (q3h), 6 (q4h), 4 (q6h), 3 (q8h) หรือ 2 (q12h) มื้อ เช่น 4 + 4, 6 + 2, 3 + 3`;
  // Each feed's own hint: alone, its interval; beside another, its share of
  // the one schedule, since 6 + 2 is not q4h beside q12h (they would meet at
  // 0 h and 12 h) but 6 and 2 of eight q3h feeds (Vera, 2026-10-28).
  const feedFreqHint = (n) => !twoFeeds ? `q${fmt(24 / Math.max(n, 1), 0)}h`
    : feedsIrregular || feedsOverMax ? "" : `${fmt(n, 1)} of ${fmt(feedsPerDay, 1)} feeds · q${fmt(24 / feedsPerDay, 1)}h`;
  // A feed given from a key EN_DB does not hold has no composition, so the
  // order cannot be submitted or printed until another milk is picked.
  const feedsUnknown = D.enFeedsUnknown(enFeeds);
  const feedUnknown = feedsUnknown.length > 0;
  const feedUnknownText = `นม ${feedsUnknown.join(", ")} ไม่อยู่ในรายการนมของ NeoFeed — เลือกชนิดนมใหม่ที่ Step 2`;
  // An ordered stock whose mL rounds to 0 at the 0.1 mL pharmacy measures
  // (roundMl): the back sheet would ask for 0 mL of a drug the order holds.
  // Refused like the bottle (Pp, 2026-10-27); a draft may be kept. Soluvit,
  // Peditrace and the lipid syringe cannot get there: 1 mL/kg at 200 g is
  // 0.2 mL, and the smallest lipid dose is more.
  const stocksAtZeroMl = calc.totalTPN_mL > 0 ? [
    [calc.dexG_bag > 0, calc.d50wVol, "D50W"], [aaPerKg > 0, calc.solVol.aa, "Amino acid"],
    [naCl > 0, calc.solVol.naCl, "20% NaCl"], [naAcet > 0, calc.solVol.naAcet, "Na acetate"],
    [glycophosP > 0, calc.solVol.glycophos, "Glycophos"], [kCl > 0, calc.solVol.kCl, "KCl"],
    [k2hpo4 > 0, calc.solVol.k2hpo4, "K₂HPO₄"], [mgPerKg > 0, calc.solVol.mg, "MgSO₄ 10%"],
    [caPerKg > 0, calc.solVol.ca, "Ca gluconate"], [znPerKg > 0, calc.solVol.znso4, "ZnSO₄"],
    [heparinUmL > 0, calc.solVol.heparin, "Heparin"],
  ].filter(([ordered, ml]) => ordered && ml === 0).map(([, , label]) => label) : [];
  const stockAtZeroMl = stocksAtZeroMl.length > 0;
  const stockAtZeroMlText = `${stocksAtZeroMl.join(", ")} ปัดแล้วเหลือ 0 mL ห้อง TPN ตวงไม่ได้ — ปรับขนาดยา หรือเอาออกจากถุง`;
  const bagOrdered = calc.totalTPN_mL > 0 || zeroVolumeBag;
  // A ward whose dead space the TPN room has not given yet (WARDS tpnPending): a bag needs one typed, never a 0
  // taken for granted. Not asked of a nurse, who enters I/O and cannot change the order.
  const deadVolOld = deadVol_mL > 0 && deadVolFor !== (D.deadVolPending(patient) ? D.patientWard(patient) : "");
  const deadVolMissing = !nurseAccount && bagOrdered && (deadVolOld || (!(deadVol_mL > 0) && D.deadVolPending(patient))) && !centerPoint && !scratch;
  const missingFields = deadVolMissing ? [...blankRequired, { key: "deadVol_mL", label: "ปริมาตรคาสาย (Step 3)" }] : blankRequired;
  // Stocks that add up to more than the bag as printed (WFI below 0): no
  // order, as for the bottle (Pp, 2026-10-28: "ถ้า WFI ติดลบ ให้ ไม่สามารถสั่งได้").
  // Until then it was a critical alert, so a typed reason sent pharmacy a form
  // asking for a negative volume of water. A draft may be kept.
  const bagOverfull = bagOrdered && calc.wfiVol < 0;
  const bagOverfullText = `ส่วนประกอบรวม ${fmt(calc.componentVol, 1)} mL เกินถุง ${fmt(calc.preparedVol, 1)} mL ไป ${fmt(Math.abs(calc.wfiVol), 1)} mL ห้อง TPN ผสมไม่ได้ — เพิ่มปริมาตร TPN หรือลดขนาดยา`;
  // The bottle (CR-BOTTLE-MAX) and the over-full bag (CR-BAG-OVERFULL) are one
  // stop on screen, "Bag cannot be made (ใส่ถุงไม่ได้)", naming whichever limit
  // holds, each with its own fix (Pp, 2026-11-01: "ใส่ถุงไม่ได้ คือรวม Bag over
  // the 1,250 mL bottle, WFI negative"). The two rules, and the IDs the backend
  // hears, are unchanged.
  const bagCannotBeMade = bagOverBottle || bagOverfull;
  // Both at once: the two single fixes contradict each other (raise the volume,
  // lower the volume; review of 2026-11-01), and no one step clears both. A lower
  // dose clears the WFI but not the bottle, since the prepared volume is the
  // delivered volume plus dead space whatever the doses; the bag must also come
  // down to the bottle (Vera, second review of #207). So both steps are named.
  const bagCannotBeMadeText = bagOverBottle && bagOverfull
    ? `ใส่ถุงไม่ได้: ถุง TPN ต้องเตรียม ${fmt(calc.preparedVol, 1)} mL เกินขวดใหญ่สุด ${D.TPN_BOTTLE_MAX_ML} mL และส่วนประกอบรวม ${fmt(calc.componentVol, 1)} mL เกินถุงไป ${fmt(Math.abs(calc.wfiVol), 1)} mL — ลดขนาดยา และลด dead space หรือปริมาตรให้ไม่เกิน ${D.TPN_BOTTLE_MAX_ML} mL`
    : `ใส่ถุงไม่ได้: ${bagOverBottle ? bagOverBottleText : bagOverfullText}`;
  // A bag needs a route before Submit (Pp, 2026-10-21); a draft may be kept
  // without one. A day with no bag needs none. Center Point's packet always
  // carries a route (tpn-document.mjs), so there it is needed on every order.
  // Not while "No TPN" is ticked: its route buttons are hidden, and a salt typed
  // into Step 4 then is CR-BAG-NO-VOLUME, whose line points at the tick (review
  // of 2026-11-01).
  const routeMissing = route == null && !noTpnOn && (bagOrdered || !!centerPoint);
  const routeMissingText = `ยังไม่ได้เลือก route ของ TPN — กด Peripheral หรือ Central ที่ Step 3 ก่อน${centerPoint ? "บันทึก" : " Submit"}`;
  // An order with no TPN, neither a bag nor lipid, is submitted only with "No
  // TPN" ticked, so its feeds are always cross-checked (CR-NO-TPN-EN; Pp,
  // 2026-11-01: block until ticked). A draft may be kept. Center Point's packet
  // is a TPN order and offers no tick; the quick calc submits nothing.
  const noTpnUnticked = !noTpnOn && !centerPoint && !scratch && !bagOrdered && !(lipidPerKg > 0);
  const noTpnUntickedText = `คำสั่งนี้ไม่มี TPN — ติ๊ก "No TPN" ที่ Step 3 ก่อน Submit`;
  // The weight every dose is computed from (Pp, 2026-10-08; D.TPN_WT_*).
  // Outside the range it is a typo, not a judgement: no order, no draft,
  // the way gas-backend.gs refuses it. A typed weight far from the
  // automatic one may be right (dry weight, oedema), so it is critical:
  // ordered with a reason, which prints. Only a typed weight is judged
  // against the automatic one; the birth-weight floor is the rule itself.
  const [tpnWtLo, tpnWtHi] = D.TPN_WT_RANGE_G;
  const tpnWtOutOfRange = wtG > 0 && (wtG < tpnWtLo || wtG > tpnWtHi);
  const tpnWtOutOfRangeText = `TPN calc. weight ${fmt(wtG, 0)} g อยู่นอกช่วง ${tpnWtLo}–${tpnWtHi} g — ตรวจว่าพิมพ์ถูกหลัก`;
  const tpnWtDiff = tpnWtManual && automaticWtG > 0 ? Math.abs(wtG - automaticWtG) / automaticWtG : 0;
  // Float noise stripped as for K⁺: 900 → 1080 g is 20 %, not above it.
  const tpnWtFar = !tpnWtOutOfRange && Number(tpnWtDiff.toPrecision(12)) > D.TPN_WT_MANUAL_MAX_DIFF;
  // -- Monday: the weekly length and HC before the order goes (Pp, 2026-11-22; Monday since 2026-11-29) --
  // data.js growthDayHolds: the order dated today, the growth day (Monday) in Bangkok, is held
  // while today's DOL lacks a length or an HC and no reason the infant cannot be
  // measured is saved with it (calcInput.growthSkip, not printed). Submit asks for
  // the reason; Print waits for the values or a saved reason. A nurse's save is
  // I/O only and is not held (her account cannot change the order's reason,
  // gas-backend.gs IO_FREE_CALC_KEYS); her Print is. Center Point and the quick
  // calc have no patient record to measure.
  const growthGateOn = !centerPoint && !scratch;
  const growthNeed = growthGateOn && orderDateKey === D.todayLocal() ? D.weeklyGrowthMissing(patient) : null;
  const growthHeldForPrint = growthGateOn && D.growthDayHolds(patient, orderDateKey, savedGrowthSkip);
  const growthSkipShown = [growthSkipTyped, savedGrowthSkip].find(sk => D.growthSkipCovers(sk, growthNeed?.dol, orderDateKey)) || null;
  const growthStop = growthHeldForPrint && !growthSkipShown && !(nurseAccount && !ordersReadOnly);
  const growthMissingText = growthNeed ? `${growthNeed.missing.join(" และ ")} ของสัปดาห์นี้ (วัดล่าสุดเกิน ${D.GROWTH_FRESH_DAYS} วัน)` : "";
  // The stops that hold, by the neofeed-clinical-rules skill's IDs, sent with
  // every save as calcInput.stops. gas-backend.gs has no copy of the bag
  // arithmetic, so it reads this list: it refuses a submitted row that carries
  // a stop, and a submitted row with no list, from a tab opened before the app
  // sent one (Pp, 2026-10-28). A new stop goes in here too, or the backend
  // never hears of it (verify-clinical-rules.cjs checks the IDs).
  const submitStops = [
    [tpnWtOutOfRange, "CR-WT-RANGE"], [routeMissing, "CR-ROUTE-REQUIRED"], [noTpnUnticked, "CR-NO-TPN-TICK"],
    [milkUnchecked, "CR-NO-TPN-MILK-CHECK"],
    [zeroVolumeBag, "CR-BAG-NO-VOLUME"], [kOverMax, "CR-K-BAG-MAX"],
    [bagOverBottle, "CR-BOTTLE-MAX"], [stockAtZeroMl, "CR-STOCK-ZERO"],
    [bagOverfull, "CR-BAG-OVERFULL"],
    [feedsOverMax, "CR-EN-FEEDS-MAX"], [feedsIrregular, "CR-EN-FEEDS-SCHEDULE"],
    [feedUnknown, "CR-EN-FEED-UNKNOWN"], [growthStop, "CR-GROWTH-WEEKLY"],
  ].filter(([holds]) => holds).map(([, id]) => id);

  const alerts = [];
  if (tpnWtOutOfRange) alerts.push({ level: "crit", title: "TPN calc. weight out of range", body: `${fmt(wtG, 0)} g — NeoFeed takes ${tpnWtLo}–${tpnWtHi} g, so this order cannot be saved. Check the digits.`, ref: "Pp, 2026-10-08" });
  else if (tpnWtFar) alerts.push({ level: "crit", title: "TPN calc. weight far from automatic", body: `${fmt(wtG, 0)} g ${tpnWtHeld ? "kept from the last order" : tpnWtAsOrdered ? "kept from this order" : "typed"}, automatic ${fmt(automaticWtG, 0)} g (${wtG > automaticWtG ? "+" : "−"}${fmt(tpnWtDiff * 100, 0)} %, more than ${fmt(D.TPN_WT_MANUAL_MAX_DIFF * 100, 0)} %). Every dose and mL on this order is computed from ${fmt(wtG, 0)} g — check the digits.`, ref: "Pp, 2026-10-08" });
  // GIR and dextrose g/kg/d are one figure in two units (g/kg/d = GIR × 1.44),
  // so one red line carries both (Pp, 2026-11-14). Until then a second line,
  // "Dextrose over KCMH max", fired on every order above 17.3 g/kg/d, which is
  // GIR 12.01 and already GIR-critical. It still raises this line on its own
  // should the two constants ever part. A reason saved under the old title
  // still prints: the check only looks for current titles missing from it.
  const dexOverMax = calc.dexGPerKg > D.MAX_DEXTROSE_G_KG;
  if (calc.totalTPN_mL > 0 && (sGir === "crit" || dexOverMax)) alerts.push({ level: "crit", noPrintAck: true, title: "GIR critically high",
    body: sGir === "crit"
      ? `${vsLimit(calc.gir, D.GIR_HARD_HI, 1)} mg/kg/min — above ${D.GIR_HARD_HI} (dextrose ${vsLimit(calc.dexGPerKg, D.MAX_DEXTROSE_G_KG, 1)} g/kg/d, max ${D.MAX_DEXTROSE_G_KG} g/kg/d). Lower dextrose % or bag volume.`
      : `Dextrose ${vsLimit(calc.dexGPerKg, D.MAX_DEXTROSE_G_KG, 1)} g/kg/d — above the ${D.MAX_DEXTROSE_G_KG} g/kg/d max (glucose ${fmt(D.MAX_DEXTROSE_G_KG / D.girToGPerKg(1), 1)} mg/kg/min); GIR ${fmt(calc.gir, 2)} mg/kg/min. Lower dextrose % or bag volume.`,
    ref: "ESPGHAN 2018 (Mesotten R 5.4)" });
  // Titles are unchanged from the total-based alerts they replace: a saved
  // critOverride lists titles, and print checks the current ones against it.
  if (critLowNPE) alerts.push({ level: "crit", noReason: true, title: "NPE:AA critically low", body: `NPE:AA IV ${vsLimit(ivNpeN, D.NPE_IV_CRIT_LO, 0)} kcal/g AA < ${D.NPE_IV_CRIT_LO} (TPN only) — พลังงานที่ไม่ใช่โปรตีนน้อยเกินไปเมื่อเทียบกับ amino acid ที่ให้ (สีแดง ไม่ต้องใส่เหตุผล)${withTotal(ivNpeN, calc.npeN, 0, "kcal/g")}.`, ref: `TPN team, 2026-10-25 · ${ivRef}` });
  // ── Every nutrient tile that is off target or critical is ALSO a line here ──
  // Until 2026-09-11 only GIR, NPE, Ca:P-warn and the worksheet ceilings were
  // pushed, so K 5 mEq/kg/d or Ca with zero P turned a tile red while this
  // panel said "All targets within range" (review F1). The rule is now
  // structural: a tile's status and its alert come from the same variable.
  // Amber lines are gone (Pp, 2026-12-18): an amber alert that asks for no action and leaves no trace is removed, not logged. The tile still turns amber.
  const tileRef = useEN ? "ESPGHAN 2022 (enteral)" : "ESPGHAN 2018 (parenteral)";
  const pushTile = (status, name, value, decimals, target, unit, critNote, ref = tileRef) => {
    if (status === "crit") alerts.push({ level: "crit", noPrintAck: true, title: `${name} critically out of range`,
      body: `${fmt(value, decimals)} ${unit} — ${critNote || `target ${target[0]}–${target[1]} ${unit}`}.`, ref });
    // An amber tile raises no line since 2026-12-18 (Pp): the tile's own colour says it.
  };
  pushTile(sPro,  "Protein",   calc.proteinKg,        1, tPro,  "g/kg/d",    `above the ${D.PROTEIN_HARD_HI} g/kg/d hard limit`);
  // One line per nutrient: an IV hard-limit breach replaces the tile's own
  // off-target line (its body carries the total too), as the single critical
  // alert did before the split.
  // One lipid line (Pp, 2026-12-18): when the rate is red too, one line below names
  // both, under its own title, so the red box on the order prints both limits.
  const lipidDoseText = `Lipid IV ${vsLimit(ivLipidKg, D.LIPID_IV_HARD_HI, 1)} g/kg/d > ${D.LIPID_IV_HARD_HI} g/kg/d hard limit (TPN lipid only)${withTotal(ivLipidKg, calc.lipidKgTotal, 1, "g/kg/d")}`;
  const lipidRateCrit = sLipidGkgh === "crit";
  if (hardLip) { if (!lipidRateCrit) alerts.push({ level: "crit", noPrintAck: true, title: "Lipid critically out of range",
    body: `${lipidDoseText}.`, ref: ivRef }); }
  else pushTile(sLip, "Lipid", calc.lipidKgTotal, 1, tLip, "g/kg/d");
  pushTile(sNa,   "Sodium",    calc.naTotalDelivered, 1, tNa,   "mEq/kg/d");
  // One K⁺ line (Pp, 2026-12-18): when the bag's K⁺ concentration is red too, one line
  // below names both, under its own title; above the maximum the stop names the dose.
  const kDoseText = `K IV ${vsLimit(ivKKg, D.K_IV_HARD_HI, 1)} mEq/kg/d > ${D.K_IV_HARD_HI} mEq/kg/d hard limit (TPN only)${withTotal(ivKKg, calc.kTotalDelivered, 1, "mEq/kg/d")}`;
  const kConcLine = kOverMax || kMeqPerLGraded > kLim.red;
  if (hardK) { if (!kConcLine) alerts.push({ level: "crit", noPrintAck: true, title: "Potassium critically out of range",
    body: `${kDoseText}.`, ref: ivRef }); }
  else pushTile(sK, "Potassium", calc.kTotalDelivered, 1, tK, "mEq/kg/d");
  // Mg has only a parenteral reference, so its line never cites the enteral table.
  // Its critical line (below D.MG_MEQ_HABIT_MG) asks about mEq in the title:
  // the Submit prompt lists titles only, and the title prints in the critical
  // box (Vera, 2026-10-29).
  if (sMg === "crit") alerts.push({ level: "crit", noPrintAck: true, title: `Magnesium below ${D.MG_MEQ_HABIT_MG} mg/kg/d: พิมพ์เป็น mEq หรือเปล่า`,
    body: `${fmt(mgMgPerKg, 2)} mg/kg/d — ช่องนี้รับ mg/kg/d (1 mEq = ${fmt(D.MG_MG_PER_MEQ, 2)} mg); target ${tMg[0]}–${tMg[1]} mg/kg/d.`,
    ref: "Pp, 2026-10-29 · ESPGHAN 2018 (parenteral)" });
  else pushTile(sMg, "Magnesium", mgMgPerKg, 2, tMg, "mg/kg/d", null, "ESPGHAN 2018 (parenteral)");
  // Glycophos typed in the wrong unit (CR-GLYCO-UNIT-HABIT; Pp, 2026-11-06,
  // after Vera): mEq Na and mg P differ 15.5-fold, and Na and P have no hard
  // limit, so nothing else would ask. The high line is graded on the dose
  // itself, whichever unit the box shows, so reopening an order (on Na) never
  // raises a line its saved reason did not name; the low line only on P.
  const glycoNaKg = Number((glycophosP * S.glycophos.naMeqPerMl).toPrecision(12));
  const glycoPMgKg = Number((glycophosP * S.glycophos.pMgPerMl).toPrecision(12));
  if (glycoNaKg >= D.GLYCO_NA_HABIT_MEQ) alerts.push({ level: "crit", title: `Glycophos ${D.GLYCO_NA_HABIT_MEQ} mEq Na/kg/d or more: พิมพ์เป็น mg P หรือเปล่า`,
    body: `Glycophos ${fmt(glycoNaKg, 2)} mEq Na/kg/d = P ${fmt(glycoPMgKg, 0)} mg/kg/d = ${fmt(glycophosP, 2)} mL/kg/d — `
      + (glycophosBy === "p"
        ? "ช่อง P รับ mg P/kg/d (15–60); ตรวจว่าพิมพ์เกินหรือเปล่า"
        : "ช่อง Na รับ mEq Na/kg/d (1–4); ถ้าตั้งใจสั่งเป็น P กดปุ่ม P แล้วใส่ mg P/kg/d"),
    ref: "Pp, 2026-11-06" });
  else if (glycophosBy === "p" && glycoPMgKg > 0 && glycoPMgKg < D.GLYCO_P_HABIT_MG) alerts.push({ level: "crit", title: `Glycophos below ${D.GLYCO_P_HABIT_MG} mg P/kg/d: พิมพ์เป็น mEq Na หรือเปล่า`,
    body: `Glycophos P ${fmt(glycoPMgKg, 1)} mg/kg/d = Na ${fmt(glycoNaKg, 2)} mEq/kg/d — ช่อง P รับ mg P/kg/d (15–60); ถ้าตั้งใจสั่งเป็น Na กดปุ่ม Na แล้วใส่ mEq Na/kg/d`,
    ref: "Pp, 2026-11-06" });
  // A bag with no amino acid in it (Pp, 2026-10-21). Its tile reads 0 as
  // "empty", not off target, and the form prints "—", so amino acid left out
  // by mistake reached pharmacy as "not ordered" with nothing on screen. A
  // caution, not a stop: a day without it can be meant. A bag without MgSO₄
  // was cautioned too until the TPN team answered that a bag without Ca, P or
  // Mg needs no warning (2026-10-25; Pp, 2026-10-27: "เอาออก").
  // Red with a reason since 2026-12-18 (Pp): an amber line left no trace.
  if (calc.totalTPN_mL > 0 && !(aaPerKg > 0)) alerts.push({ level: "crit", noPrintAck: true, title: "Amino acid not ordered",
    body: `ถุง TPN ${fmt(calc.totalTPN_mL, 0)} mL/d แต่ amino acid 0 g/kg/d — ตั้งใจไม่ให้ใช่ไหม ถ้าไม่ใช่ ใส่ขนาดที่ Step 3`, ref: "Pp, 2026-10-21" });
  // With an oral supplement the order is judged on the total (Step 6 tiles);
  // without one, on TPN + EN (Step 4 tiles) — never both, or they contradict.
  if (mineral.hasOral) {
    pushTile(sTotCa, "Calcium (total incl. oral)",   mineral.totCa, 0, tCa, "mg/kg/d");
    pushTile(sTotP,  "Phosphate (total incl. oral)", mineral.totP,  0, tP,  "mg/kg/d");
  } else {
    pushTile(sCa, "Calcium",    calc.caKg, 0, tCa, "mg/kg/d");
    pushTile(sP,  "Phosphorus", calc.pKg,  0, tP,  "mg/kg/d");
  }
  const caPStatus = caPTpnOnly ? (caPNoPCrit ? "crit" : sCaP) : mineral.hasOral ? sTotCaP : sCaP;
  const caPValue  = caPTpnOnly && sCaP !== "crit" ? mineral.tpnCaP : mineral.hasOral ? mineral.totCaP : calc.caP;
  const caPScope  = caPTpnOnly ? " (TPN)" : mineral.hasOral ? " (รวม oral supp)" : "";
  // The critical is "no P from any source" (CR-CAP-NO-P) from DOL 4, so its
  // title, which a saved reason names, keeps the every-source scope.
  if (caPStatus === "crit") alerts.push({ level: "crit", noPrintAck: true, title: `Ca:P ratio${mineral.hasOral ? " (รวม oral supp)" : ""} — ไม่มี P`, body: `Ca ${fmt(mineral.hasOral ? mineral.totCa : calc.caKg, 0)} mg/kg/d แต่ P = 0 — เสี่ยง metabolic bone disease / สั่ง phosphate ร่วมด้วย.`, ref: "ESPGHAN 2018" });
  // Only on the enteral targets, so never for a MEN feed (its P:E would be the
  // TPN's alone, judged on an enteral target). From the switch itself, at or
  // above D.FULL_EN_ML_KG: it was above 100 until Pp, 2026-11-10.
  // A MEN feed is left out of fluid and every nutrient total, and orders
  // prefill from yesterday — so a MEN tick left on after the feed is advanced
  // hides real feeds. Above the trophic ceiling it is flagged (Praew, 2026-09-18);
  // red with a reason since 2026-12-18 (Pp), never a stop.
  if (isMEN && calc.enVolPerKg > D.MEN_MAX_ML_KG) alerts.push({ level: "crit", noPrintAck: true, title: "MEN ticked above trophic volume",
    body: `EN ${fmt(calc.enVolPerKg, 0)} mL/kg/d is above the ${D.MEN_MAX_ML_KG} mL/kg/d trophic ceiling, and a MEN feed counts toward neither fluid nor nutrition. ถ้าเพิ่มนมแล้ว ให้เอาเครื่องหมาย MEN ออก.`,
    ref: `Feeding Advancement · MEF ${D.ESPGHAN_TARGETS.en.advancement.mef[0]}–${D.MEN_MAX_ML_KG} mL/kg/d` });
  // CR-NO-TPN-EN (Pp, 2026-11-01): a day ticked "No TPN" lives on its feeds,
  // so the counted feed (a MEN feed counts for nothing) must reach 80 mL/kg/d,
  // or the day's fluid requirement where that is lower (D.noTpnEnMinPerKg, on
  // the tier tFluid reads). Critical: Submit asks for a reason, which prints
  // (Pp chose it over a stop). A day on IV fluid is exempt since 2026-11-24 (below).
  // Float noise stripped, as for K⁺, so 80 is not 79.99…. Its title is
  // D.NO_TPN_FEEDS_LOW_TITLE: the ward list reads it off a Submitted order's
  // critOverride and keeps that infant on daily entries (Pp, 2026-11-14).
  // An infant on Other IV with no TPN is not expected to live on feeds yet (Pp,
  // 2026-11-24: "ให้คนไข้ที่ให้ IV fluid แต่ไม่ได้ให้ TPN ไม่ต้องนับนมมาเกี่ยว คือเค้ายังกินไม่ได้
  // ไม่ต้อง alarm ว่าทำไมไม่ให้ TPN"), so neither feed check below runs while
  // Other IV is above 0. CR-FLUID-PLAN still compares the total with the plan.
  const noTpnOnIv = noTpnOn && otherIV_mL > 0;
  // Other IV prefills from yesterday's order, so an IV stopped and left in the
  // box would silence both checks. Say the IV on such a day, in blue (Pp,
  // 2026-11-24, after Vera: "ขึ้นฟ้าบอก IV").
  if (noTpnOnIv && calc.wtKg > 0) alerts.push({ level: "info", title: "No TPN on IV fluid",
    body: `No TPN, Other IV ${fmt(otherIV_mL / calc.wtKg, 0)} mL/kg/d: ตรวจว่ายังให้ IV อยู่ ถ้าหยุดแล้วให้ใส่ Other IV 0`,
    ref: "Pp, 2026-11-24" });
  const noTpnEnMin = D.noTpnEnMinPerKg(dol, wtG, patient?.bw);
  const enCountedPerKg = calc.wtKg > 0 ? calc.enCounted / calc.wtKg : 0;
  const noTpnEnLow = noTpnOn && !noTpnOnIv && calc.wtKg > 0 && Number(enCountedPerKg.toPrecision(12)) < noTpnEnMin;
  const noTpnEnBasis = noTpnEnMin < D.NO_TPN_EN_MIN_ML_KG
    ? `fluid requirement DOL ${dol} ${tFluid[0]}–${tFluid[1]} mL/kg/d` : `เกณฑ์ ${D.NO_TPN_EN_MIN_ML_KG} mL/kg/d`;
  if (noTpnEnLow) alerts.push({ level: "crit", noPrintAck: true, title: D.NO_TPN_FEEDS_LOW_TITLE,
    body: `No TPN แต่นมที่นับได้ ${vsLimit(enCountedPerKg, noTpnEnMin, 0)} mL/kg/d ต่ำกว่า ${fmt(noTpnEnMin, 0)} mL/kg/d (${noTpnEnBasis})`
      + `${isMEN && calc.enVolTotal > 0 ? " · นม MEN ไม่นับ" : ""}`
      + ` — ตรวจว่าหยุด TPN ได้แล้ว หรือยังต้องให้ TPN / IV fluid.`,
    ref: "Pp, 2026-11-01" });
  if (bagOrdered && sOsm === "crit") alerts.push({ level: "crit", title: "Osmolarity > peripheral limit", body: `${fmt(calc.osm, 0)} mOsm/L — a peripheral line takes under ${D.OSM_PERIPHERAL_MAX} mOsm/L; switch to central.`, ref: "KCMH TPN form" });
  // CR-NO-TPN-PLAN (Pp, 2026-11-01): a day ticked "No TPN" whose counted feed is
  // more than 20 mL/kg/d below Step 1's plan is red with a reason (amber until
  // 2026-12-18), in case the TPN was forgotten ("เผื่อลืมสั่ง TPN"). Quiet when CR-NO-TPN-EN's red line already
  // holds, so one shortfall is not said twice; float noise stripped.
  const noTpnPlanGap = fluidTargetPerKg - enCountedPerKg;
  const noTpnPlanLow = noTpnOn && !noTpnOnIv && calc.wtKg > 0 && fluidTargetPerKg > 0 && !noTpnEnLow
    && Number(noTpnPlanGap.toPrecision(12)) > D.NO_TPN_PLAN_GAP_ML_KG;
  if (noTpnPlanLow) alerts.push({ level: "crit", noPrintAck: true, title: "No TPN: feeds well below the fluid plan",
    body: `No TPN · plan ${fmt(fluidTargetPerKg, 0)} mL/kg/d แต่นมที่นับได้ ${vsLimit(enCountedPerKg, fluidTargetPerKg - D.NO_TPN_PLAN_GAP_ML_KG, 0)} mL/kg/d`
      + ` (ขาด ${vsLimit(noTpnPlanGap, D.NO_TPN_PLAN_GAP_ML_KG, 0)} mL/kg/d)${isMEN && calc.enVolTotal > 0 ? " · นม MEN ไม่นับ" : ""} — ลืมสั่ง TPN หรือเปล่า?`,
    ref: "Pp, 2026-11-01" });
  // Also on a day ticked "No TPN", whose feeds may reach CR-NO-TPN-EN's bar
  // and still be far from the day's plan (Vera, 2026-11-01); there, a shortfall
  // already said in red above is not said again.
  if ((calc.totalTPN_mL > 0 || (noTpnOn && !noTpnEnLow && !noTpnPlanLow)) && Math.abs(calc.totalFluidPerKg - fluidTargetPerKg) > 20) alerts.push({ level: "info", title: "Fluid: prescribed ≠ target", body: `Prescribed ${fmt(calc.totalFluidPerKg, 0)} vs plan ${fluidTargetPerKg} mL/kg/d — attending discretion`, ref: "Plan" });
  // The TPN pump runs 24 h with no volume limit, so a rate rounded up gives more (Q21).
  if (tpnOver) alerts.push({ level: "info", title: "TPN rate gives more than ordered", body: `${fmt(tpnPump.rate, 1)} mL/hr for 24 h gives ${fmt(tpnOver.givenMl, 1)} mL, ${fmt(tpnOver.extraMl, 1)} mL (${tpnOver.pct} %) more than the ${fmt(totalTPN_mL, 1)} mL ordered, from the bag's dead space. Glucose and every additive run ${tpnOver.pct} % above the figures shown.`, ref: "Pp, 2026-11-10" });
  // ── KCMH worksheet hard ceilings (G25) + compoundability ──────────────────
  // The dextrose ceiling (F9) is part of "GIR critically high" above since
  // 2026-11-14 (Pp): the same limit in g/kg/d.
  // By route since 2026-09-28 (D.K_BAG_MEQ_PER_L — TPN team and Praew): above
  // `hardMax` the order cannot be saved (kOverMax); above `red` it is critical,
  // so it is ordered only with a confirmed reason; above `warn` the K⁺ in bag tile
  // turns amber (its caution line went on 2026-12-18, Pp).
  // The critical title is unchanged: a saved critOverride names alerts by title.
  const kDoseToo = hardK ? ` Also ${kDoseText}.` : "";
  if (kOverMax) alerts.push({ level: "crit", title: "K⁺ above the maximum", body: `${fmt(calc.kMeqPerL, 0)} mEq/L in the bag — the most a ${kRouteLabel} line may carry is ${kLim.hardMax} mEq/L, so this order cannot be saved. Increase volume or reduce K.${kDoseToo}`, ref: hardK ? `TPN team, 2026-09-28 · ${ivRef}` : "TPN team, 2026-09-28" });
  else if (kMeqPerLGraded > kLim.red) alerts.push({ level: "crit", title: hardK ? "K⁺ dose and bag concentration too high" : "K⁺ concentration too high", body: `${fmt(calc.kMeqPerL, 0)} mEq/L in the bag — above ${kLim.red} mEq/L for a ${kRouteLabel} line. Increase volume or reduce K.${kDoseToo}`, ref: hardK ? `TPN team, 2026-09-28 · ${ivRef}` : "TPN team, 2026-09-28" });
  // Lipid infusion rate, per the ceiling the TPN team set (2026-09-28).
  if (lipidRateCrit) alerts.push({ level: "crit", title: hardLip ? "Lipid dose and rate above the limit" : "Lipid rate above the ceiling", body: `${fmt(lipidGkgh, 2)} g/kg/h over ${pumpHoursText(lipidPump)} — ceiling ${D.LIPID_GKGH.max} g/kg/h. Give it over more hours or lower the dose.${hardLip ? ` Also ${lipidDoseText}.` : ""}`, ref: hardLip ? `TPN team, 2026-09-28 · ${ivRef}` : "TPN team, 2026-09-28" });
  // Zinc from Peditrace and ZnSO₄ together, above the TPN team's ceiling.
  // Critical, so Save asks the prescriber to confirm with a reason (2026-09-22).
  // Graded with float noise stripped (D.gradeNum): 1.6 kg on ZnSO₄ 2.875 is 5 mg on paper (review, 2026-11-19).
  if (D.gradeNum(calc.znTotal_mg) > D.MAX_ZN_MG_DAY) alerts.push({ level: "crit", noPrintAck: true, title: `Zinc total above ${D.MAX_ZN_MG_DAY} mg/day`, body: `Zn ${fmt(calc.znTotal_mg, 2)} mg/day (Peditrace ${fmt(calc.znPeditrace_mg, 2)} + ZnSO₄ ${fmt(calc.znSO4_mg, 2)}) — max ${D.MAX_ZN_MG_DAY} mg/day.`, ref: "KCMH TPN team" });
  // One title for both limits since 2026-11-01 (Pp). It was "Bag cannot be
  // compounded" (and "Bag larger than the largest bottle"): a reason saved
  // before 2026-10-28 names the old one, and such a row is held all the same,
  // since the WFI is worked out again. Both at once: both steps are named.
  if (bagCannotBeMade) alerts.push({ level: "crit", title: "Bag cannot be made (ใส่ถุงไม่ได้)",
    body: (bagOverBottle && bagOverfull
      ? `${fmt(calc.preparedVol, 1)} mL to prepare is above the TPN room's largest bottle, ${D.TPN_BOTTLE_MAX_ML} mL, and its components total ${fmt(calc.componentVol, 1)} mL, over the bag by ${fmt(Math.abs(calc.wfiVol), 1)} mL (WFI below 0). Lower a dose, and lower the dead space or the volume until the bag is ${D.TPN_BOTTLE_MAX_ML} mL or less.`
      : bagOverBottle ? `${fmt(calc.preparedVol, 1)} mL to prepare — the TPN room's largest bottle is ${D.TPN_BOTTLE_MAX_ML} mL. Lower the volume or the dead space.`
      : `Components total ${fmt(calc.componentVol, 1)} mL but the prepared bag is only ${fmt(calc.preparedVol, 1)} mL — over by ${fmt(Math.abs(calc.wfiVol), 1)} mL (WFI below 0). Raise the volume or lower a dose.`)
      + " This order cannot be submitted.",
    ref: [bagOverBottle && "TPN team, 2026-10-25", bagOverfull && "Pp, 2026-10-28 · WFI q.s."].filter(Boolean).join(" · ") });
  if (feedUnknown) alerts.push({ level: "crit", title: "Feed not in the formulary", body: `${feedsUnknown.join(", ")}: no composition in EN_DB, so its energy, protein and minerals cannot be counted — this order cannot be submitted.`, ref: "PR review (Vera), 2026-10-28" });
  if (feedsIrregular) alerts.push({ level: "crit", title: "Two feeds off a regular schedule", body: feedsNotWhole
    ? `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} feeds a day — each feed's feeds a day must be a whole number. This order cannot be submitted.`
    : `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} = ${fmt(feedsPerDay, 1)} feeds a day — two feeds share one schedule, and 24 h ÷ ${fmt(feedsPerDay, 1)} is not whole hours (8 is q3h, 6 q4h, 4 q6h, 3 q8h, 2 q12h). This order cannot be submitted.`, ref: "Pp, 2026-10-28" });
  if (feedsOverMax) alerts.push({ level: "crit", title: `Feeds above ${D.EN_FEEDS_PER_DAY_MAX} a day`, body: twoFeeds
    ? `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} = ${fmt(feedsPerDay, 1)} feeds a day — two feeds share one schedule, at most ${D.EN_FEEDS_PER_DAY_MAX} (q3h; q4h is 6), so this order cannot be submitted.`
    : `${oneFeedName} ${fmt(feedsPerDay, 1)} feeds a day (q${fmt(24 / feedsPerDay, 1)}h) — at most ${D.EN_FEEDS_PER_DAY_MAX} (q3h); the ward has no q2h policy, so this order cannot be submitted.`, ref: twoFeeds ? "Pp, 2026-10-28" : "Pp, 2026-11-20" });
  if (stockAtZeroMl) alerts.push({ level: "crit", title: "Stock rounds to 0 mL", body: `${stocksAtZeroMl.join(", ")}: prints as 0 mL (under 0.05 mL at one decimal, or under 0.5 mL where the stock is drawn up in whole mL: the amino acid, and D50W in a bag with dead space), so this order cannot be submitted. Raise the dose or take it out of the bag.`, ref: "Pp, 2026-10-27" });
  // Heparin above the usual 0.5–1 U/mL: red with a reason (a caution until 2026-12-18),
  // so a tenfold 10 U/mL is seen.
  if (calc.totalTPN_mL > 0 && heparinUmL > D.HEPARIN_USUAL_MAX_U_ML) alerts.push({ level: "crit", noPrintAck: true, title: "Heparin above the usual dose",
    body: `Heparin ${fmt(heparinUmL, 2)} U/mL — ปกติ 0.5–${D.HEPARIN_USUAL_MAX_U_ML} U/mL ตรวจว่าพิมพ์ถูกหลัก`, ref: "TPN team, 2026-10-25" });

  // ── May this order be printed / copied / submitted right now? ─────────────
  // Saved and unchanged was the whole test (F2). It let through a pharmacy
  // form whose numbers or acknowledgements no longer match the saved row
  // (review 2026-09-17):
  //  • UP-C9  a row still under its optimistic tmp_ id is not saved at all;
  //  • UP-C3  a bag with ingredients and no volume cannot be compounded;
  //  • UP-C2  the dosing weight moved after the save (since 2026-12-30 only on a
  //           row that never recorded it: a corrected birth weight re-doses it);
  //  • UP-C6  a critical alert on screen that the saved override reason does
  //           not name — a legacy row, or one saved before the alert existed;
  //  • 2026-09-18 (review, finding 1) the calculation changed after the save.
  const dosingWeightChanged = !!savedDosingWt && wtG > 0 && (savedDosingWt.exact
    ? Math.abs(savedDosingWt.g - wtG) > 0.01
    // Recovered from GIR / EN mL/kg: allow 0.5 % (min 1 g) so a legacy row is
    // only held back when its own record shows the weight moved.
    : Math.abs(savedDosingWt.g - wtG) > Math.max(1, wtG * 0.005));
  // A saved order prints what the calculator computes NOW from its inputs, so
  // a release that moves a printed figure would reprint an old order with new
  // numbers under its old entry id and revision — UP-C2's rule again. A row
  // knows the CONSTANTS_VERSION it was computed with (D.savedCalcVersionOf);
  // any other version holds Print until the order is saved again. A row saved
  // before 2026-09-18 knows none (null) and is older than every version, so it
  // is held too. Until 2026-10-17 such a row was checked only against
  // 2026-09-18.1's own changes (overfilled vitamins, a MEN feed). That was
  // right while 2026-09-18.1 was current; once 2026-09-28.1 moved the version
  // on, a feeds-only order from before the stamp reprinted figures computed
  // from today's constants (Vera, PR #159 finding 4).
  const calcMoved = !!savedEntryId && savedCalcVersion !== D.CONSTANTS_VERSION;
  // A red line marked `noReason` (NPE:AA below 12) needs no reason to print.
  const uncoveredCritical = alerts.filter(a => a.level === "crit" && !a.noReason)
    .map(a => a.title).filter(t => !(critOverride?.alerts || []).includes(t));
  const isDraftSaved = !!savedEntryId && savedStatus === "draft";
  // A saved bag the TPN room cannot print stickers for: it was saved before
  // 2026-10-31, so it carries no sticker figures (savedFiguresVOf), and the
  // TPN-room page tells the pharmacist "save again". Submit is offered, and
  // takes the full save below rather than only locking the order. Print is NOT
  // held: the doctor's sheet uses no sticker figure, so it stays `printable`.
  // Not a draft (it cannot be sent to the TPN room anyway) and not a day without
  // a bag (printJson null is right for it). tpn-room-stickers, controller
  // ruling 2026-10-31. Only for today's or tomorrow's order: only an order saved
  // before the release can lack figures, and a bag from an earlier day has already
  // been given, so a press there would only supersede the signed row.
  const daysSinceOrder = D.daysBetweenDateStr(orderDateKey, D.todayLocal());
  const figuresMissing = !centerPoint && !!savedEntryId && !isDraftSaved && calc.totalTPN_mL > 0
    && savedFiguresV !== D.STICKER_SCHEMA_VERSION && daysSinceOrder !== null && daysSinceOrder >= -1 && daysSinceOrder <= 0;
  // Every stop on its own, routeMissing too: the backend trusts the app's stop
  // list (submitStops), so a row stored past it must still not print (Vera, 2026-10-28).
  // A No TPN order is never printed (Pp, 2026-11-01: "ถ้า ไม่มี tpn เราก็จะไม่ปริ้นท
  // order"): there is no TPN order for pharmacy, and the form would tick a route,
  // Soluvit, Peditrace and heparin for a bag nobody makes. It is still saved.
  // Pp's answer the same day: the first No TPN day after a day with TPN prints a
  // short sheet, to tell pharmacy it has stopped ("TPN stopped"). Oral orders
  // (Step 6) alone print nothing (Pp, 2026-12-19; from 2026-11-01 they printed a
  // "No TPN today" sheet). The ward's Print order list
  // reads the same rule, D.orderPrints.
  const noTpnNoPrintText = "No TPN — ไม่มีใบสั่ง TPN ให้พิมพ์";
  const tpnStoppedToday = noTpnOn && D.orderHadTpn(previousReal);
  // Saving over a submitted order appends a revision of it (gas-backend.gs
  // updateDailyNutrition), so pharmacy may hold the order it replaces. Saved
  // over a submitted order with TPN, this order replaces a TPN order of its day;
  // a draft is saved over in place and keeps what it recorded. Saved as
  // calcInput.replacesTpn, on each later revision of the day too. With the tick
  // on, its short sheet says "TPN stopped today" too (D.orderCancelsTpn).
  const replacesTpn = savedReplacesTpn || (savedStatus === "submitted" && !!savedEntryId && savedHadTpn && !savedTrial);
  const tpnCancelledToday = noTpnOn && replacesTpn;
  // A save here would write a revision of a submitted order with TPN, for today or
  // tomorrow: the TPN room may already be working from it, so the doctor phones (Pp,
  // 2026-11-03: "โทรด้วย"). That is a typed change, or an order Print holds for a new
  // save with nothing typed. A bag put back over a No TPN order counts: the room was
  // told it stopped. An earlier day's bag has been given, and a draft has not
  // reached the room.
  const daysToOrder = D.daysBetweenDateStr(D.todayLocal(), orderDateKey);
  // A reason for the weekly length and HC on a submitted order is a revision too, with the
  // same figures: the doctor phones the TPN room, as for any revision (Pp, 2026-11-22,
  // after Vera: "ฉบับใหม่ + บอกให้โทร").
  const revisingForRoom = (dirty || calcMoved || dosingWeightChanged || uncoveredCritical.length > 0 || growthStop)
    && !scratch && !centerPoint && !ordersReadOnly && savedStatus === "submitted" && !savedTrial && !trialOrder && (savedHadTpn || bagOrdered)
    && (daysToOrder === 0 || daysToOrder === 1);
  const noTpnSheet = noTpnOn && (tpnStoppedToday || tpnCancelledToday);
  // orderSettled: saved, unchanged and held by nothing that needs a new save. It is
  // printable without the No TPN term, because a No TPN order with no short sheet
  // never prints, and Submit reads "nothing left to submit" from this, not from
  // printable (Pp, 2026-11-02: a locked No TPN order still offered Submit, and
  // pressing it wrote an identical revision).
  const orderSettled = !!savedEntryId && !dirty && !pendingSave && !routeMissing && !noTpnUnticked && !zeroVolumeBag && !kOverMax && !bagOverBottle && !bagOverfull && !stockAtZeroMl && !feedsOverMax && !feedsIrregular && !feedUnknown && !tpnWtOutOfRange
    && !dosingWeightChanged && !calcMoved && uncoveredCritical.length === 0 && !isDraftSaved;
  const printable = orderSettled && (!noTpnOn || noTpnSheet);
  // A tick per red alert before Print (BACKLOG C · 9 · 28, Pp, 2026-11-12). Every
  // red line that takes a reason counts: the reason typed at Submit covers the
  // order, the tick covers this print. A `noReason` red line (NPE:AA below 12) asks
  // for no tick and prints no acknowledgement box (Pp, 2026-12-01: "ไม่ต้องติ๊กก่อน
  // พิมพ์"; from 2026-11-12 it counted too, and the box printed on ordinary orders).
  // It stays red on the Calculator. Nor do the red lines marked `noPrintAck` (Pp,
  // 2026-12-01: GIR critically high, Potassium, Protein, Lipid, Zinc, Ca:P
  // with no P, Magnesium below 1 mg/kg/d, No TPN feeds low; since 2026-12-18 also Amino
  // acid not ordered, MEN above trophic volume, No TPN feeds well below the plan and
  // Heparin above the usual dose): Submit still asks for
  // a reason, and the reason still prints in the red box with the signature line;
  // only the tick before Print is gone. Osmolarity, K⁺ concentration, the lipid
  // rate, a typed weight far from automatic and Glycophos in the other unit keep
  // their tick. Ticks live only on this screen and are
  // keyed on the saved row and its revision, so a new save, another order or a
  // reload asks again; an alert that appears after ticking is unticked. Submit
  // and Copy do not wait for it. The Print button, the ward's Print list and the
  // sheet itself (a browser Ctrl+P prints nothing) wait (Pp, 2026-11-12). A doctor
  // or a nurse may tick: both may print; only a doctor submits an order.
  const redAlertTitles = [...new Set(alerts.filter(a => a.level === "crit" && !a.noReason && !a.noPrintAck).map(a => a.title))];
  const printAckKey = `${savedEntryId || ""}|${savedMeta?.at || ""}`;
  const [printAcks, setPrintAcks] = useState({ key: "", titles: [] });
  const ackedNow = printAcks.key === printAckKey ? printAcks.titles : [];
  const unackedRed = redAlertTitles.filter(t => !ackedNow.includes(t));
  const togglePrintAck = (t) => setPrintAcks({ key: printAckKey,
    titles: ackedNow.includes(t) ? ackedNow.filter(x => x !== t) : [...ackedNow, t] });
  // A test patient's order never prints (Pp, 2026-11-14: "ห้าม Print"): it is
  // kept in this browser only, and paper that looks like a pharmacy order is
  // exactly what must not leave the test area. Save and Submit still work.
  const testInfant = D.isTestSession(patient?.sessionId);
  // A trial is a test order too: neither ever prints (printReady).
  const testOrder = testInfant || trialOrder || trialToSubmit;
  const TEST_NO_PRINT_TEXT = "คนไข้ทดสอบพิมพ์ใบสั่งไม่ได้ ใช้ทดลองบันทึกเท่านั้น";
  const TRIAL_SUBMIT_TEXT = "order นี้แค่ลองคำนวณไว้ ยังไม่ถึงห้อง TPN ตรวจแล้วกด Submit ใหม่";
  const TRIAL_NO_PRINT_TEXT = trialToSubmit ? TRIAL_SUBMIT_TEXT
    : !onTrialWard ? "order นี้ลองคำนวณไว้เมื่อวันก่อน ไม่ถึงห้อง TPN และพิมพ์ไม่ได้"
    : "วอร์ดนี้ลองคำนวณได้อย่างเดียว order ไม่ถึงห้อง TPN และพิมพ์ไม่ได้";
  // A tab behind the served release prints nothing (code review, 2026-11-19, H2): a release that
  // moves the calculation holds orders saved before it for a re-Submit, and an old tab cannot know
  // that, since it compares with its own CONSTANTS_VERSION. The same read that refuses Submit; it
  // fails open on a read that could not be made, as Submit does.
  const releaseHoldsPrint = !!releaseBehind && !centerPoint && !scratch;
  // The order on screen is no longer the current one in the synced log (code review, 2026-11-19,
  // H3): another device revised it (the old row is superseded, so the log drops it) or deleted it.
  // A Calculator left open would otherwise go on printing the old figures. The app hands in the
  // patient's log; its own saves land there in the same render as savedEntryId (handleLogToGAS).
  const openOrderGone = !!savedEntryId && !centerPoint && !scratch && Array.isArray(entries)
    && !entries.some(e => e && e.entryId === savedEntryId);
  const printReady = printable && unackedRed.length === 0 && !testOrder && !releaseHoldsPrint && !openOrderGone && !growthHeldForPrint;
  const growthPrintText = `วันจันทร์ยังไม่มี ${growthMissingText} — กรอกที่หน้า Growth chart หรือ Submit ใหม่พร้อมเหตุผลที่วัดไม่ได้ ก่อนพิมพ์`;
  const printAckText = `ติ๊กรับทราบค่าวิกฤตทุกข้อก่อนพิมพ์ (${unackedRed.length} ข้อ): ${unackedRed.join(" · ")}`;
  // With "No TPN" ticked there is no Volume box to fill: the way out is the tick.
  // With it off, the tick is the one-step way to stop TPN (review of 2026-11-01);
  // Center Point offers no tick, so it is not offered there (Vera, 2026-11-01).
  const zeroVolumeText = `ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง: ${bagIngredientsWithoutVolume.join(", ")} — ลบส่วนประกอบ หรือ${noTpnOn ? "เอาติ๊ก \"No TPN\" ออกแล้วใส่ปริมาตร" : centerPoint ? "ใส่ปริมาตร" : "ใส่ปริมาตร หรือถ้าวันนี้ไม่มี TPN ติ๊ก \"No TPN\" ที่ Step 3"}`;
  // Why not, most actionable first. `before` is the verb phrase ("ก่อนพิมพ์").
  const printBlockMessage = (before) =>
    pendingSave ? `รายการนี้ยังบันทึกไม่เสร็จ (กำลังบันทึก…) — รอสักครู่แล้วเปิดใหม่${before}`
    : isDraftSaved && !dirty ? `เป็นแบบร่าง — กรอกให้ครบทุกช่องแล้วกด Submit${before}`
    : routeMissing ? `ยังไม่ได้เลือก route ของ TPN — เลือกที่ Step 3 แล้วบันทึก${before}`
    : noTpnUnticked ? `คำสั่งนี้ไม่มี TPN — ติ๊ก "No TPN" ที่ Step 3 แล้วบันทึก${before}`
    : zeroVolumeBag ? `${zeroVolumeText} แล้วบันทึก${before}`
    : kOverMax ? `${kOverMaxText} แล้วบันทึก${before}`
    : bagCannotBeMade ? `${bagCannotBeMadeText} แล้วบันทึก${before}`
    : stockAtZeroMl ? `${stockAtZeroMlText} แล้วบันทึก${before}`
    : feedsIrregular ? `${feedsIrregularText} แล้วบันทึก${before}`
    : feedsOverMax ? `${feedsOverMaxText} แล้วบันทึก${before}`
    : feedUnknown ? `${feedUnknownText} แล้วบันทึก${before}`
    : tpnWtOutOfRange ? `${tpnWtOutOfRangeText} แล้วบันทึก${before}`
    : dirty ? `มีการแก้ไขที่ยังไม่ได้บันทึก — กดบันทึก${before}`
    : dosingWeightChanged ? `น้ำหนักที่ใช้คำนวณเปลี่ยนไปหลังบันทึก (birth weight แก้ไข) — ตรวจสอบและบันทึกใหม่${before}`
    : calcMoved ? `NeoFeed ปรับการคำนวณหลังคำสั่งนี้ถูกบันทึก — ตัวเลขบางรายการเปลี่ยน ตรวจสอบและบันทึกใหม่${before}`
    : uncoveredCritical.length > 0 ? `มีค่าวิกฤตที่ยังไม่ได้ระบุเหตุผล — บันทึกพร้อมเหตุผล${before}`
    : "";
  const printBlockToast = testInfant ? TEST_NO_PRINT_TEXT
    : trialOrder ? TRIAL_NO_PRINT_TEXT
    : trialToSubmit ? TRIAL_SUBMIT_TEXT
    : openOrderGone ? OPEN_ORDER_GONE_TEXT
    : releaseHoldsPrint ? RELEASE_PRINT_TEXT
    : !printable ? printBlockMessage("ก่อนพิมพ์") : growthHeldForPrint ? growthPrintText
    : unackedRed.length > 0 ? printAckText : "";

  // N1: a nurse account saves Intake/Output on a doctor's submitted order, and
  // nothing else (NURSE_SUBMIT_TEXT). Its Submit is refused on a new order or a
  // draft, when anything but I/O changed, and on an order the app holds for a
  // doctor (the calculation or dosing weight moved, a critical value not
  // confirmed, no sticker figures yet). Not with the nursing log on, where a
  // nurse has no Submit at all (ordersReadOnly).
  const nurseIoOnly = nurseAccount && !ordersReadOnly && !scratch && !centerPoint;
  // The red lines a Submit asks a reason for, worked out once here so the reason box
  // above Submit shows exactly the lines handleSave confirms (Vera on PR #314: a revised
  // order asked again while the box, built from uncoveredCritical, was hidden).
  // A doctor's save that changes only I/O on a submitted order keeps its number
  // and its author too (Pp, 2026-11-15; gas-backend.gs writes it from the
  // stored row): the same order, on the same constants. Its critical values
  // were confirmed when it was ordered, so the stored confirmation stands, as
  // on a nurse's I/O save; asking again would make it a new version (Vera).
  const submittedAsDosed = !nurseIoOnly && !!savedEntryId && (savedStatus === "submitted" || published)
    && savedCalcVersion === D.CONSTANTS_VERSION
    // The dosing weight moved after the save (a corrected birth weight): every per-kg figure is
    // re-dosed while the inputs stay the same, so it is a new order and its critical values are
    // asked again (code review, 2026-11-19: the old reason went out beside a GIR nobody confirmed).
    && !dosingWeightChanged
    && uncoveredCritical.length === 0;
  const ioOnlyByDoctorNow = submittedAsDosed && savedOrderKey !== null && orderKeyWithoutIo(liveInputs) === savedOrderKey;
  // Current weight corrected on a submitted order, and the TPN is the same (Pp, 2026-12-27:
  // "ถ้า tpn เหมือนเดิม ไม่ต้องเปน revision"): the same order too. Only while the TPN calc.
  // weight is exactly the one the order was dosed on (an order that recorded it), so every
  // per-kg figure and every mL is as submitted: the infant is still below birth weight, or
  // the weight the order was dosed on stands in the TPN calc. weight box. Nothing else may
  // differ, the DOL must be the one the row was saved on (savedDol), and the red lines must be the
  // ones the stored reason names, no more (uncoveredCritical) and no fewer. Never with "TPN calc. weight far from automatic" on screen: its title stays while
  // its gap moves with Current weight, so a reason given for 23 % would stand for 51 % (Vera,
  // 2026-12-27). Any other change of weight re-doses the bag and is a new version, as before.
  // A nurse account changes I/O only (N1). gas-backend.gs _weightOnlyRevision asks the same.
  const reasonTitlesNow = alerts.filter(a => a.level === "crit" && !a.noReason).map(a => a.title);
  const weightOnlyByDoctorNow = submittedAsDosed && !ioOnlyByDoctorNow
    && savedNoWtKey !== null && orderKeyWithoutWeight(liveInputs) === savedNoWtKey
    && curWtG > 0 && !!savedDosingWt && savedDosingWt.exact && !tpnWtFar
    && savedDol !== null && Number(dol) === savedDol
    && (critOverride?.alerts || []).every(t => reasonTitlesNow.includes(t));
  const sameOrderByDoctorNow = ioOnlyByDoctorNow || weightOnlyByDoctorNow;
  // Monday's reason given in this visit and not stored with the order yet: handleSave
  // counts it as a new version (growthSkipUnsaved), so the save panel must not say the
  // order keeps its number (Vera, 2026-12-27).
  const growthSkipPending = !!growthSkipShown && growthSkipShown !== savedGrowthSkip;
  const criticalToConfirm = nurseIoOnly || sameOrderByDoctorNow ? [] : sortClinicalAlerts(alerts).filter(a => a.level === "crit" && !a.noReason);
  // A reason typed for some red lines does not confirm a line that appears after it:
  // the box empties when a new line joins (Vera on PR #314).
  const critTitlesSeen = React.useRef([]);
  const critTitlesNow = criticalToConfirm.map(a => a.title);
  React.useEffect(() => {
    if (critTitlesNow.some(t => !critTitlesSeen.current.includes(t))) setCritReasonTyped("");
    critTitlesSeen.current = critTitlesNow;
  }, [critTitlesNow.join("\u0001")]);
  const nurseSubmitRefused = nurseIoOnly && (!savedEntryId || pendingSave || savedStatus !== "submitted"
    || savedOrderKey === null || orderKeyWithoutIo(liveInputs) !== savedOrderKey);
  // An order held for a doctor (the calculation or dosing weight moved, a
  // critical value not confirmed, no sticker figures): she may still record I/O
  // on it (storedOrderWithIo), and the line says the order waits for a doctor.
  const nurseHeldOrder = nurseIoOnly && savedStatus === "submitted" && !!savedEntryId
    && (calcMoved || dosingWeightChanged || uncoveredCritical.length > 0 || figuresMissing);
  // …and on a draft another account saved (a doctor's, Pp 2026-11-07: "ได้แค่ I/O
  // เหมือนกัน"), her Save draft too may change only I/O, on the same calculation
  // and dosing weight. Her own draft she may change freely.
  const nurseDraftRefused = nurseIoOnly && !!savedEntryId && savedStatus === "draft"
    && !!savedSaver && savedSaver !== draftOwner
    && (savedOrderKey === null || orderKeyWithoutIo(liveInputs) !== savedOrderKey);
  // Top insight 3: what changed on an order held for a new save because the
  // calculation or the dosing weight moved (heldFigureChanges). Only the row as
  // it was opened can be held this way: a save in this visit stamps both anew.
  // The figures as the front sheet prints them, from the same values it reads.
  const printedFigureInput = { calc, wtKg, totalTPN_mL, lipidPerKg, lipidDripHours,
    lipidPump: D.pumpRate(calc.lipidBagVol, lipidDripHours || 24),
    naCl, naAcet, kCl, k2hpo4, mgPerKg, caPerKg, znPerKg, inclSoluvit, inclPeditrace };
  const heldChanges = (calcMoved || dosingWeightChanged) && !pendingSave && editEntry
    ? heldFigureChanges(editEntry, printedFigureInput) : null;

  // ── Print handler — opens all steps, prints, then restores ─────
  React.useEffect(() => {
    const ALL = new Set([1, 2, 3, 4, 5, 6]);
    const handler = () => {
      if (centerPoint) { centerPoint.review(); return; }
      // Quick calc prints nothing: a pharmacy order form with no patient on it
      // is exactly the artifact that could be carried to a bedside as if it
      // were one. `printable` is already false here (it needs a savedEntryId,
      // which the quick calc never has), so PrintOrderForm never renders —
      // this only keeps the toast honest about why.
      if (scratch) {
        showToast("Calculator นี้ไม่ได้ผูกกับผู้ป่วย จึงพิมพ์ใบสั่ง TPN ไม่ได้ — เปิดจากผู้ป่วยเพื่อบันทึกและพิมพ์", "error");
        return;
      }
      if (testInfant) { showToast(TEST_NO_PRINT_TEXT, "error"); return; }
      if (trialOrder) { showToast(TRIAL_NO_PRINT_TEXT, "error"); return; }
      if (noTpnOn && !noTpnSheet) { showToast(noTpnNoPrintText, "info"); return; }
      if (!savedEntryId) {
        showToast(ordersReadOnly ? "พิมพ์ได้เฉพาะคำสั่งที่แพทย์บันทึกแล้ว" : "กรุณาบันทึกคำสั่งให้สำเร็จก่อนพิมพ์", "error");
        return;
      }
      // Saved, but edited since (or held back — see printable): printing now
      // would put numbers nobody saved under the saved row's entry id.
      if (!printReady) {
        showToast(printBlockToast || "มีการแก้ไขที่ยังไม่ได้บันทึก — กดบันทึกก่อนพิมพ์", "error");
        return;
      }
      // iPhone Safari opens the print sheet only from the tap itself ("blocked for automatic
      // printing" otherwise), so a fresh, settled read decides here and prints at once, every
      // card-b section rendered first with flushSync. Only a read in flight or over a minute
      // old is waited for, as before (Vera on the code review's H2, 2026-11-19).
      const printNow = () => {
        const flush = window.ReactDOM && typeof window.ReactDOM.flushSync === "function"
          ? window.ReactDOM.flushSync : (fn) => fn();
        flush(() => setOpenSteps(ALL));
        window.print();
        window.onafterprint = () => setOpenSteps(new Set([1]));
      };
      const r = releaseRead.current;
      // A settled read under a minute old decides, even while the 45 s refresh has a newer one
      // in flight (`at` is set when a read settles): waiting on that one would lose the tap.
      if (Date.now() - (r.at || 0) < RELEASE_FRESH_MS) {
        if (r.behind === true) { showToast(RELEASE_PRINT_TEXT, "error"); return; }
        printNow();
        return;
      }
      releaseBeforePrint().then((behind) => {
        if (behind) { showToast(RELEASE_PRINT_TEXT, "error"); return; }
        printNow();
      });
    };
    document.addEventListener('__neofeed_print', handler);
    return () => document.removeEventListener('__neofeed_print', handler);
  }, [savedEntryId, printReady, printBlockToast, noTpnOn, noTpnSheet, testOrder, trialOrder]);

  // Opened from the ward's Print order list (registry.jsx WardPrintList): ask
  // for the print preview once, exactly as the Print order button does, as
  // soon as the saved order has loaded and `printable` holds. If it never
  // does (edited since, a critical value without its reason…), the request
  // still goes once after a short wait, so the handler above shows the same
  // reason the button would, rather than the page waiting silently.
  // One request per token: a re-render, or `printable` flipping, never prints
  // twice; app.jsx drops the token as soon as the calculator is left.
  // Print ทั้งหมด collects each sheet instead of printing it (app.jsx
  // CalculatorView), so the request says why an order is held back: the
  // reason as it stands when the request goes, the same text the toast shows.
  const autoPrintDone = React.useRef(null);
  const printBlockRef = React.useRef("");
  printBlockRef.current = printBlockToast && heldChanges && heldChanges.changes.length > 0
    ? `${printBlockToast} (${heldChanges.changes.map(heldChangeLine).join(" · ")})`
    : printBlockToast;
  // A red alert on an order opened from the print list (one order or Print ทั้งหมด): a
  // pop-up names them and asks once (Pp, 2026-11-12: "ถ้ามี red alert ให้เด้งขึ้นมาให้กด
  // ยืนยันก่อน"). Yes ticks them all, the same as ticking each; No leaves the order held.
  const autoAckAsked = React.useRef(null);
  React.useEffect(() => {
    if (!autoPrint || !requestPrint || autoPrintDone.current === autoPrint) return;
    const go = () => { autoPrintDone.current = autoPrint; requestPrint(printBlockRef.current); };
    if (printable && unackedRed.length > 0 && autoAckAsked.current !== autoPrint) {
      autoAckAsked.current = autoPrint;
      const yes = window.confirm(`${patient?.currentBed ? `เตียง ${D.bedLabelOf(patient.currentBed)} · ` : ""}คำสั่งนี้มีค่าวิกฤต ${redAlertTitles.length} ข้อ:\n`
        + redAlertTitles.map(t => `• ${t}`).join("\n") + "\n\nรับทราบทุกข้อและพิมพ์?");
      if (yes) { setPrintAcks({ key: printAckKey, titles: redAlertTitles }); return; }
      // No, or a phone that opened no pop-up at all (iPhone Safari, LINE's browser: a confirm
      // with no tap behind it returns false unseen, 2026-11-28): the order stays held, and the
      // tick boxes above Print order are brought on screen so it can still be acknowledged.
      go();
      setTimeout(() => {
        const box = typeof document !== "undefined" ? document.querySelector(".print-ack") : null;
        if (box && typeof box.scrollIntoView === "function") box.scrollIntoView({ block: "center" });
      }, 0);
      return;
    }
    // Behind the release: readRelease has set releaseBehind, printReady turns false, and this
    // effect runs again and sends the hold reason after the short wait below.
    if (printReady) {
      releaseBeforePrint().then((behind) => { if (!behind && autoPrintDone.current !== autoPrint) go(); });
      return;
    }
    const t = setTimeout(go, 1500);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, printReady, printable]);

  // TwoCol is defined at module level (below) — do NOT define inside Calculator
  // (inline component definitions cause React to unmount/remount on every render → focus lost)

  // ── Save (draft or submit) — creates a new row the first time, then updates
  // that same row for every further save in this visit. calcInput carries the
  // exact raw inputs so this entry stays editable on any device later.
  // asDraft (Save draft — Praew, 2026-09-23): keeps an order whose required
  // boxes are not all filled yet. Only the current weight is needed (the
  // backend refuses a row without one, and every dose hangs off it). The
  // required-field gate, the no-volume stop and the critical-value reason are
  // all asked for at Submit instead — a draft can neither print nor count.
  // Whether a Submit now is from a tab behind the served release: true or false when
  // the last read decides it, null when it is too old and a new read must come first.
  // A read less than RELEASE_FRESH_MS old decides, and so does one still in flight from
  // the form opening (by the result before it: unknown, so the Submit goes). Answered
  // without an await, so a Submit the last read decides stays synchronous up to its
  // first save call, as it was before this check.
  const releaseBehindNow = () => {
    const r = releaseRead.current;
    return r.pending || Date.now() - r.at < RELEASE_FRESH_MS ? r.behind === true : null;
  };
  // Print reads the release with Submit's timing (Vera on the code review's H2, 2026-11-19):
  // it waits for a read still in flight and reads again when the last one is over a minute
  // old, so a Calculator left open across a release, or an order opened from the print list
  // before the first read lands, does not print. A read that cannot be made does not hold
  // it (null), as it does not hold Submit. Resolves true when the tab is behind.
  const releaseBeforePrint = () => {
    if (centerPoint || scratch) return Promise.resolve(false);
    const r = releaseRead.current;
    if (r.pending) return r.pending.then((behind) => behind === true);
    if (Date.now() - r.at < RELEASE_FRESH_MS) return Promise.resolve(r.behind === true);
    return readRelease().then((behind) => behind === true);
  };
  // The same, reading again first when it must, under the given busy flag, so a
  // second press waits for the read.
  const releaseBehindForSubmit = (setBusy) => {
    const now = releaseBehindNow();
    if (now !== null) return now;
    setBusy(true);
    return readRelease().then((behind) => { setBusy(false); return behind === true; });
  };
  // What typed and unsaved goes to this user's draft before the reload, as on a save
  // conflict, so the reloaded form offers it back (กู้คืน).
  // A Submit that went out while the form's first read was still in flight, and the read
  // then finds the tab behind: the order is saved, and the TPN room will not print it. The
  // toast outlives a save that leaves this screen; the banner stays if it does not.
  const warnIfSentBehind = () => {
    readRelease().then((behind) => {
      if (behind !== true) return;
      setReleaseBehind({ on: "sent", draft: false });
      showToast(RELEASE_SENT_TEXT, "error");
    });
  };
  const refuseBehindRelease = () => {
    if (dirty) writeDraft(inputsToKeep());
    setReleaseBehind({ on: "submit", draft: !!dirty });
    showToast(RELEASE_BEHIND_TEXT, "error");
  };

  // A reason Submit could not get: point at the box above Submit, where it can be typed.
  const focusReasonBox = (id) => {
    const el = typeof document !== "undefined" ? document.getElementById(id) : null;
    if (!el) return;
    if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center" });
    el.focus();
  };

  // A Submit or Save draft that throws (an input no case foresaw) used to do nothing at all:
  // the promise was rejected with nobody listening, the button came back, and no toast said
  // why (audit 2026-11-28). Now the button is freed and the toast says the order did not go.
  // A throw before any write left the device: nothing was saved. After one left, the server may
  // have the row, so the toast says the outcome is unknown, as gasPost does (Vera, 2026-11-28).
  const saveWriteSent = React.useRef(false);
  const saveSafely = (asDraft) => {
    saveWriteSent.current = false;
    handleSave(asDraft).catch(() => {
      setSaving(false);
      showToast(saveWriteSent.current
        ? "ไม่ทราบผลการบันทึก — แอปขัดข้องหลังส่งข้อมูล ตรวจรายการก่อนกดส่งซ้ำ"
        : "ยังไม่ได้บันทึก — แอปขัดข้องระหว่างบันทึก ลองกดอีกครั้ง ถ้ายังไม่ได้ให้ Submit จากคอมพิวเตอร์และแจ้งผู้ดูแลระบบ", "error");
    });
  };

  const handleSave = async (asDraft = false) => {
    asDraft = asDraft === true;
    if (saving) return;
    // The quick calc renders no Save button; this is the belt to that braces.
    // It is the only path in this file that reaches Google Sheets, and
    // "ข้อมูลในนี้จะไม่เซฟลงกูเกิลชีท" is the whole premise of the mode.
    if (scratch) return;
    // …and nor does a nurse's form once the backend refuses a nurse's order
    // write (D5): no Save button is rendered either — this is the belt.
    if (ordersReadOnly) return;
    // N1: a nurse's Submit goes back to a doctor unless only I/O changed
    // (nurseSubmitRefused), before any prompt can ask her for a reason.
    if (!asDraft && nurseSubmitRefused) { showToast(NURSE_SUBMIT_TEXT, "error"); return; }
    if (asDraft && nurseDraftRefused) { showToast(NURSE_SUBMIT_TEXT, "error"); return; }
    // A tab older (or newer) than the release the host serves submits nothing: the TPN
    // room would refuse what it sends, and pressing again here would send the same
    // (2026-11-17). A draft still saves: the backend keeps any draft, and the room
    // prints none. Center Point has its own review and publish step, and never
    // reaches the TPN room.
    // A Submit decided while the form's first read is still in flight goes unchecked; the
    // read is followed up once the save lands (warnIfSentBehind, Vera 2026-11-17).
    const releaseInFlight = !asDraft && !centerPoint && !!releaseRead.current.pending;
    // The release is checked after the reason prompts below, never before them
    // (2026-11-28, ward photo: a Submit with "TPN calc. weight far from automatic"
    // showed only "ต้องระบุเหตุผลก่อน"). A read over a minute old is awaited, and
    // iPhone Safari drops the tap's user gesture across that await: window.prompt
    // then returns null without opening, which reads as a blank reason. Every
    // prompt runs in the tap itself; the read comes just before the network call.
    // A fresh or in-flight read answers at once (a boolean, no await), so the save call
    // stays in the tap's tick; only an older read gives a promise to wait on.
    const releaseRefuses = () => {
      if (asDraft || centerPoint) return false;
      const refuse = (behind) => { if (behind) refuseBehindRelease(); return !!behind; };
      const behind = releaseBehindForSubmit(setSaving);
      return behind === true || behind === false ? refuse(behind) : behind.then(refuse);
    };
    // -- the weekly length and HC (Pp, 2026-11-22), see growthStop --
    // Asked before anything is saved, a draft excepted. The reason is kept for
    // this visit, so a Submit a stop below refuses does not ask for it again.
    let growthSkipNew = null;
    if (!asDraft && growthStop) {
      const reason = growthReasonTyped.trim() || window.prompt(
        `วันจันทร์: ยังไม่มี ${growthMissingText}\n\n` +
        `ไปวัดแล้วกรอกที่หน้า Growth chart ก่อน (กด Cancel) หรือถ้าวันนี้วัดไม่ได้ ให้ระบุเหตุผล เช่น ไม่ stable, on HFOV, กำลังทำหัตถการ ` +
        `(เก็บไว้กับคำสั่งนี้ ไม่พิมพ์ลงใบสั่ง · ห้ามใส่ชื่อหรือ HN):`, "");
      if (reason == null || !String(reason).trim()) {
        showToast(`ยังไม่ได้ Submit — วันจันทร์ต้องมี ${growthMissingText} หรือเหตุผลที่วัดไม่ได้ (พิมพ์ในช่องเหตุผลเหนือปุ่ม Submit)`, "error");
        focusReasonBox("growth-reason-input");
        return;
      }
      growthSkipNew = { reason: String(reason).trim().slice(0, 200), dol: growthNeed.dol, at: new Date().toISOString() };
      setGrowthSkipTyped(growthSkipNew);
    }
    // What goes with this save: the reason just typed or typed earlier in this
    // visit, else the one stored with the order (kept even when it is for another day).
    const growthSkipSent = growthSkipNew || growthSkipShown || savedGrowthSkip || null;
    const growthSkipUnsaved = growthSkipSent !== savedGrowthSkip;
    // Submit locks the order (TPN team, 2026-10-28: "Submit แล้วไม่ให้แก้แล้ว").
    // An order submitted before the lock existed and reopened unchanged is only
    // locked: a revision of identical numbers would tell pharmacy nothing.
    // Only when nothing needs a new save (orderSettled): an order held from Print
    // (a calculation that moved since, a changed dosing weight, an unconfirmed
    // critical value) takes the full save below, a revision on today's numbers
    // (Vera, 2026-10-28). A No TPN order with no short sheet never prints, and is
    // locked all the same (Pp, 2026-11-02). An order with no sticker figures
    // (figuresMissing) takes the full save too: locking it would leave it without them.
    // A nurse locks nothing (gas-backend.gs publishDailyLog refuses her, N1).
    const lockFirst = !asDraft && !centerPoint && !nurseIoOnly && !!onPublish && !!savedEntryId && savedStatus === "submitted" && !published;
    if (lockFirst && !dirty && orderSettled && !figuresMissing && !growthSkipUnsaved) {
      let stop = releaseRefuses();
      if (stop !== true && stop !== false) stop = await stop;
      if (stop) return;
      setSaving(true);
      saveWriteSent.current = true;
      const res = await onPublish(savedEntryId, savedLastModified, { quiet: true });
      setSaving(false);
      if (res.conflict) { setConflict(res.current); return; }
      if (!res.ok) return;
      setPublished(true);
      onSaved && onSaved();
      return;
    }
    // ── Required-field gate (2026-09-15) ──────────────────────────────
    // Blocks the save outright rather than warning: an order row whose fluid
    // plan or urine output was never entered is not a partial record, it is a
    // record that reads as 0 to every trend, target band and alert downstream.
    // Step 1 is force-opened because the user may have collapsed it, and a
    // toast naming a field they cannot see is a dead end.
    // A draft needs no weight since 2026-12-24 (Pp: "แต่ให้เขียน draft ได้ก่อน"):
    // it is stored as 0, its per-kg figures as 0, and its box reopens blank.
    // ── TPN calc. weight out of range (Pp, 2026-10-08) ───────────────
    // Draft or not: gas-backend.gs refuses the row either way, and a
    // reason cannot confirm a weight no infant here has.
    if (tpnWtOutOfRange) {
      setOpenSteps(prev => new Set(prev).add(1));
      showToast(tpnWtOutOfRangeText, "error");
      return;
    }
    if (!asDraft && missingFields.length > 0) {
      setOpenSteps(prev => new Set(prev).add(blankRequired.length > 0 ? 1 : 3));
      showToast(`ยังกรอกไม่ครบ — ต้องกรอก: ${missingFields.map(f => f.label).join(", ")}`, "error");
      return;
    }
    // ── Two weights far apart and none chosen (Pp, 2026-12-24) — see wtChoiceDue ──
    if (!asDraft && wtChoiceDue) {
      setWtBoxOn(false);
      setWtAskClosed(false);
      return;
    }
    // ── No route on a bag (Pp, 2026-10-21) — see routeMissing ─────────────
    if (!asDraft && routeMissing) {
      setOpenSteps(prev => new Set(prev).add(2));
      showToast(routeMissingText, "error");
      return;
    }
    // ── No TPN, and "No TPN" not ticked (Pp, 2026-11-01) — see noTpnUnticked ──
    if (!asDraft && noTpnUnticked) {
      setOpenSteps(prev => new Set(prev).add(2));
      showToast(noTpnUntickedText, "error");
      return;
    }
    // ── A feeds-only order whose milk nobody ticked (Pp, 2026-12-27) — see milkCheckDue ──
    if (!asDraft && milkUnchecked) {
      showToast(milkCheckText, "error");
      showMilkCheck();
      return;
    }
    // A row still under its optimistic tmp_ id does not exist on the server
    // yet — an update would target an id no row has (UP-C9).
    if (pendingSave) {
      showToast("รายการนี้ยังบันทึกไม่เสร็จ (กำลังบันทึก…) — รอสักครู่แล้วเปิดใหม่", "error");
      return;
    }
    // ── Ingredients with no bag volume (review 2026-09-17, UP-C3) ─────
    // Not a clinical threshold and not overridable: with TPN volume 0 the
    // amino acid, dextrose and salts still count as delivered in every
    // total, while the printed form asks pharmacy for a bag of "—" mL. It
    // happens when TPN is stopped on a form prefilled from yesterday.
    if (!asDraft && zeroVolumeBag) {
      setOpenSteps(prev => new Set(prev).add(2).add(3));
      showToast(zeroVolumeText, "error");
      return;
    }
    // ── K⁺ above the route's hard maximum (Praew, 2026-09-28) ─────────
    // Not overridable either: a reason confirms a critical value, but above
    // the maximum there is no order to confirm.
    if (!asDraft && kOverMax) {
      setOpenSteps(prev => new Set(prev).add(3));
      showToast(kOverMaxText, "error");
      return;
    }
    // ── The bag cannot be made (Pp, 2026-11-01): over the largest bottle
    // (2026-10-27) or stocks over the bag's volume (2026-10-28) — refused the
    // same way, as one stop ──
    if (!asDraft && bagCannotBeMade) {
      setOpenSteps(prev => { const next = new Set(prev).add(2); if (bagOverBottle) next.add(1); if (bagOverfull) next.add(3); return next; });
      showToast(bagCannotBeMadeText, "error");
      return;
    }
    // ── An ordered stock at 0 mL (Pp, 2026-10-27) — refused the same way ──
    if (!asDraft && stockAtZeroMl) {
      setOpenSteps(prev => new Set(prev).add(2).add(3));
      showToast(stockAtZeroMlText, "error");
      return;
    }
    // ── Two feeds above 8 a day (Pp, 2026-10-28) — refused the same way ──
    if (!asDraft && feedsIrregular) {
      setOpenSteps(prev => new Set(prev).add(5));
      showToast(feedsIrregularText, "error");
      return;
    }
    if (!asDraft && feedsOverMax) {
      setOpenSteps(prev => new Set(prev).add(5));
      showToast(feedsOverMaxText, "error");
      return;
    }
    // ── A feed EN_DB does not hold — refused the same way ──────────────
    if (!asDraft && feedUnknown) {
      setOpenSteps(prev => new Set(prev).add(5));
      showToast(feedUnknownText, "error");
      return;
    }
    // ── Critical-alert hard stop (2026-09-11 review, F1) ──────────────
    // A critical value can still be ordered — the attending may have a
    // reason — but never silently: the reason is required, saved with the
    // order (calcInput.critOverride) and printed on the pharmacy form.
    // A nurse never answers the critical-value prompt: her I/O save keeps the
    // doctor's confirmation as saved, and nurseSubmitRefused holds an order
    // with a critical value nobody confirmed (N1).
    // See sameOrderByDoctorNow and criticalToConfirm, worked out with the render.
    const sameOrderByDoctor = !asDraft && sameOrderByDoctorNow;
    // A reason for the weekly length and HC is part of the order (not IO_FREE_CALC_KEYS), so
    // giving one makes a revision; its figures are the ones confirmed, so the stored
    // confirmation stands and nothing is asked again (Vera, 2026-11-22).
    const ioOnlyByDoctor = sameOrderByDoctor && !growthSkipUnsaved;
    const critical = asDraft ? [] : criticalToConfirm;
    let override = (nurseIoOnly || sameOrderByDoctor) && !asDraft ? critOverride : null;
    if (critical.length > 0) {
      // The reason prints on the pharmacy form (and, on Center Point, goes
      // into an order packet that deliberately carries no identity), so both
      // prompts say to keep names and HNs out of it (SEC-F7). It asks
      // "ยืนยันการสั่งหรือไม่?" in the TPN team's words (2026-09-22); a reason is
      // still what confirms, so the stop cannot be cleared with one tap.
      const reason = critReasonTyped.trim() || window.prompt(
        `มีค่าวิกฤต ${critical.length} รายการ:\n• ${critical.map(a => a.title).join("\n• ")}\n\n` +
        `ยืนยันการสั่งหรือไม่? — แพทย์ยืนยันคำสั่งโดยระบุเหตุผลทางคลินิก (จะพิมพ์ลงใบสั่ง TPN · ห้ามใส่ชื่อหรือ HN):`, "");
      if (reason == null || !String(reason).trim()) {
        showToast("ยังไม่ได้บันทึก — มีค่าวิกฤต ต้องระบุเหตุผลก่อน (พิมพ์ในช่องเหตุผลเหนือปุ่ม Submit)", "error");
        focusReasonBox("crit-reason-input");
        return;
      }
      override = { reason: String(reason).trim().slice(0, 300), alerts: critical.map(a => a.title), at: new Date().toISOString() };
    }
    // Every prompt has been answered in the tap; only now may the release read be awaited.
    {
      let stop = releaseRefuses();
      if (stop !== true && stop !== false) stop = await stop;
      if (stop) return;
    }
    const keyAtSave = formKey;
    // A nurse's save on an order another account owns: by now it is I/O only.
    const ioOnlyOnOthers = nurseIoOnly && !!savedEntryId && !!savedSaver && savedSaver !== draftOwner;
    // A doctor's save that keeps a saved order's number: it stays its author's, at its Submit time.
    const sameOrderOnSaved = ioOnlyByDoctor && !!savedEntryId && !!savedSaver && !(savedTrial && !trialOrder);
    // The order's next revision, as the server will count it (gas-backend.gs
    // orderRevNext): a submitted order is revised, a draft keeps its number. The
    // server's stamp is what is stored; this keeps the ward's copy right until the
    // next sync.
    const nextOrderRev = !savedEntryId || (savedTrial && !trialOrder) ? 1 : (savedMeta?.revision || 1) + ((savedStatus === "submitted" || published) && !ioOnlyByDoctor ? 1 : 0);
    const orderKeyAtSave = orderKeyWithoutIo(liveInputs);
    const noWtKeyAtSave = orderKeyWithoutWeight(liveInputs);
    const dosingWtAtSave = wtG;   // what every dose on this save was computed from (UP-C2)
    const savedWtRecord = { g: wtG, exact: true, typed: tpnWtOverrideG };
    // Center Point saves pass the same required-field gate and F1 stop above.
    // The F1 override goes with the order: CP's snapshot carries it to CP's
    // review and print, as the prompt promises (PR #57 review, finding 3).
    if (centerPoint) {
      setSaving(true);
      try {
        const result=await centerPoint.save({dol,wtG,wtKg,curWtG,usingBirthWeight,route,orderDate:logDate,
          dexPct,totalTPN_mL,aaPerKg,lipidPerKg,lipidDripHours,naCl,naAcet,glycophosP,kCl,k2hpo4,mgPerKg,caPerKg,
          inclSoluvit,inclPeditrace,inclAddamel,heparinUmL,calc,suppVitD,suppCa,suppCaType,suppPO4,suppPO4Type,suppMTV,suppFerdek,suppFeType,mineral,enType,enVol,enFreq,
          critOverride:override});
        setSavedEntryId(result.sourceRecordId);setSavedLastModified(result.recordedAt);
        // What CP now holds is what was on the form when Save was pressed.
        setSavedKey(keyAtSave);setSavedOrderKey(orderKeyAtSave);setSavedNoWtKey(noWtKeyAtSave);setCritOverride(override);setSavedDosingWt(savedWtRecord);setSavedCalcVersion(D.CONSTANTS_VERSION);
      } catch (error) { centerPoint.failed?.(error);showToast('บันทึกไป Center Point ไม่สำเร็จ กรุณาตรวจสถานะและลองใหม่','error'); }
      finally { setSaving(false); }
      return;
    }
    try { localStorage.setItem(`neofeed_calc_${patient.sessionId}`, JSON.stringify(captureState())); } catch {}
    const _suppPayload = {
      suppMTV:       suppMTV ? 1 : 0,
      suppVitD_IU:   suppVitD > 0 && wtKg > 0 ? Number(D.displayNum(suppVitD * wtKg, 0)) : 0,
      suppCa_mg:     suppCa   > 0 && wtKg > 0 ? Number(D.displayNum(suppCa   * wtKg, 0)) : 0,
      suppCaType:    suppCa   > 0 ? suppCaType   : "",
      suppPO4_mmol:  suppPO4  > 0 && wtKg > 0 ? parseFloat((suppPO4  * wtKg / 31).toFixed(2)) : 0,
      suppPO4Type:   suppPO4  > 0 ? suppPO4Type  : "",
      suppFe_mg:     suppFerdek > 0 && wtKg > 0 ? parseFloat((suppFerdek * wtKg).toFixed(1)) : 0,
      suppFeType:    suppFerdek > 0 ? suppFeType  : "",
    };
    // The TPN room's sticker figures (Daily_Log AM; openspec tpn-room-stickers,
    // D1), computed once from this same calc at the moment the order is saved,
    // so a sticker cannot show a figure the saved order does not have. Dated by
    // orderDateKey, the date the doctor's sheet prints. null for an order with
    // no bag. The doctor's sheet does not change.
    const figures = D.stickerFigures({ calc, dol, orderDate: orderDateKey, dexPct,
      naCl, naAcet, kCl, mgPerKg, caPerKg, heparinUmL, inclAddamel, critOverride: override });
    // NOT rounded here, deliberately. The two defects that looked like they
    // wanted rounding at this point — the Alerts page printing
    // "GIR 7.206498951781971", and the backend refusing an order reading
    // exactly 200 kcal/kg/d as "200.00000000000003" — are a display defect and
    // a validation defect, and are fixed where each belongs (app.jsx
    // computeAlerts goes through displayNum; gas-backend.gs _checkRange has
    // RANGE_EPSILON). Rounding the stored row instead would have thrown away
    // precision that test/verify-calc-oracle.cjs exists to pin, in the columns
    // a reprint and every trend are computed from, to fix a symptom neither of
    // them is about (2026-09-23).
    const entry = ({
      dol, weight: curWtG, fluid: calc.totalFluidPerKg, gir: calc.gir,
      pro: calc.proteinKg, kcal: calc.kcalKg, na: calc.naTotalDelivered, k: calc.kTotalDelivered,
      ca: calc.caKg, p: calc.pKg, enVolPerKg: calc.enVolPerKg,
      // Intake/Output card — raw mL/day, entered directly. Per-kg/rate figures
      // (e.g. urine mL/kg/h) are re-derived on display from these plus
      // D.ioDivisorG, never stored, so they stay correct if weights are
      // edited later.
      ioInput, ioOutput, drainContent,
      // Route reflects what was actually delivered, not just the IV-access toggle —
      // a fully-weaned-to-EN day (totalTPN_mL === 0) must not be logged as "TPN ...".
      // A draft whose route is not chosen yet logs plain "TPN" (still parenteral
      // to isParenteralEntry); a submitted bag always has a route (routeMissing).
      // With no weight anywhere there is no calc, so its feeds are read as typed.
      route: calc.totalTPN_mL > 0
        ? (route === "central" ? "TPN central" : route === "peripheral" ? "TPN peripheral" : "TPN")
        : (calc.enVolPerKg > 0 || (!(wtKg > 0) && enVol * enFreq + enVol2 * enFreq2 > 0) ? "Enteral only" : "NPO"),
      status: asDraft ? "draft" : "submitted", ..._suppPayload,
      // tpnWtG: the resolved dosing weight these numbers were computed with,
      // so a reopened row can tell when a birth-weight edit has re-dosed it
      // (UP-C2). Derived, not an input — normalizeCalcInput ignores it.
      // constantsVersion: the calculation these numbers came from, so a later
      // release that moves a printed figure holds this row's reprint (calcMoved).
      // savedByLabel: the saver's "Name (email)", so the form can name whom
      // to call (savedByOf). Not an input — normalizeCalcInput ignores it.
      // stops: the stops that hold (submitStops), read by gas-backend.gs.
      // Not an input either.
      // printJsonV: the version of the sticker figures saved beside it (below),
      // the one trace of them the ward sync carries back (it does not read
      // Daily_Log AM). Absent for an order with no bag. Not an input either.
      calcInput: { ...captureState(), tpnWtG: dosingWtAtSave > 0 ? dosingWtAtSave : "", constantsVersion: D.CONSTANTS_VERSION,
        stops: growthSkipNew ? submitStops.filter(id => id !== "CR-GROWTH-WEEKLY") : submitStops,
        // printedFigures: every figure the front sheet prints, as printed, so a
        // later release that moves one can say which (heldFigureChanges). Not an
        // input either.
        printedFigures: printedFiguresOf(printedFigureInput),
        // Whose order this stays, on a nurse's I/O-only save, and on a doctor's save
        // that keeps the order's number (sameOrderOnSaved: I/O, or Current weight with
        // the TPN as it was; Vera, 2026-12-27): the server writes the stored values
        // whatever is sent; these keep the ward's copy right until the next sync.
        // Not inputs.
        ...(ioOnlyOnOthers || sameOrderOnSaved
          ? { orderBy: savedSaver === "(unknown)" ? String(editEntry?.submittedBy || "").toLowerCase() : savedSaver,
              orderRev: ioOnlyOnOthers ? savedMeta?.revision || 1 : nextOrderRev, orderAt: savedMeta?.at || "" }
          : { orderRev: nextOrderRev }),
        ...(figures ? { printJsonV: figures.v } : {}),
        // replacesTpn: this row replaces a submitted order of its day that had
        // TPN (replacesTpn above). Not an input — normalizeCalcInput ignores it.
        ...(replacesTpn ? { replacesTpn: true } : {}),
        ...(userLabel ? { savedByLabel: userLabel } : {}),
        ...(override ? { critOverride: override } : {}),
        // growthSkip: why the weekly length or HC is not in (growthStop). Not an input.
        ...(growthSkipSent ? { growthSkip: growthSkipSent } : {}),
        // Which required boxes were blank — they reopen blank (seededZeros).
        ...(asDraft ? { blankFields: [...new Set([...blankRequired.map(f => f.key), ...(blankFields.has("drainContent") && !noDrain && REQUIRED_FIELDS.some(f => f.key === "drainContent") ? ["drainContent"] : [])])] } : {}) },
      // The sticker figures — kept out of calcInput on purpose: the doctor's
      // order carries no copy of what the TPN room prints.
      printJson: figures,
      // Provenance — which constants and which frontend computed these
      // numbers. Lands in Daily_Log AF/AG and prints on the order form, so a
      // constant that later turns out wrong can be traced to the exact rows
      // it affected. Sent on every save, including edits: an edit recomputes
      // the figures with today's constants, so the stamp must move with them.
      constantsVersion: D.CONSTANTS_VERSION,
      // ruleSet: the rule set these numbers were computed under (data.js
      // ruleSetFor). gas-backend.gs refuses the save when it differs from the
      // set it derives for the patient; a tab that sends none is newborn.
      ruleSet: D.ruleSetFor(patient),
      appVersion: D.appVersion(),
      // Editing must keep the entry's original calendar date; a brand-new entry
      // is stamped with the back-date the user picked (logDate) or else the
      // date the form was opened on — sent explicitly, so a form saved after
      // midnight is still filed under the day it was written for (UP-C11).
      ts: editEntry ? editEntry.ts : (logDate || newOrderDate),
    });
    const sent = ioOnlyOnOthers && editEntry ? storedOrderWithIo(editEntry, entry) : entry;

    setSaving(true);
    // An edit of a submitted order lands as a revision beside it, locked or
    // not: gas-backend.gs updateDailyNutrition revises any row stored as
    // submitted (Pp, 2026-10-29). Locking it here first, as this did from
    // 2026-10-28, failed for every order saved before calcInput.stops, since
    // publishDailyLog refuses a row with no stop list (Vera, second review).
    saveWriteSent.current = true;
    const res = savedEntryId
      ? await onUpdate(savedEntryId, savedLastModified, sent)
      : await onLog(sent);
    setSaving(false);

    // Make sure the typed order is on disk as this user's draft before showing
    // the conflict (UP-C10): the way forward is "โหลดข้อมูลล่าสุด", a full
    // reload, and the draft — still based on the stamp that conflicted — is
    // what brings the typed values back onto the newer row. Only when there
    // is something unsaved to bring back.
    if (res.conflict) { if (dirty) writeDraft(inputsToKeep()); setConflict(res.current); return; }
    if (!res.ok) return; // gasPost already surfaced an error toast
    if (releaseInFlight) warnIfSentBehind();

    if (res.revised) {
      // Editing a published row never overwrote it — the server appended a
      // new revision instead (gas-backend.gs updateDailyNutrition). This is
      // now a fresh draft under a new id, exactly like a brand-new entry.
      setSavedEntryId(res.entryId);
      setPublished(false);
    } else {
      if (!savedEntryId) setSavedEntryId(res.entryId);
    }
    setSavedLastModified(res.lastModified);
    setSavedStatus(asDraft ? "draft" : "submitted");
    // A nurse's save on another account's draft was I/O only: it stays theirs. So does an
    // order whose number a doctor's save kept, unless the server stored another number.
    const sameOrderKept = sameOrderOnSaved && (Number(res.orderRev) > 0 ? Number(res.orderRev) === (savedMeta?.revision || 1) : true);
    setSavedSaver(prev => (nurseIoOnly || sameOrderKept) && prev && prev !== draftOwner ? prev : draftOwner);
    setSavedHadTpn(D.orderHadTpn(entry));
    setSavedReplacesTpn(replacesTpn);
    setSavedTrial(D.isTrialOrder(sent)); setSavedAtRoom(D.isRoomOrder(sent));
    // What was just saved is what may now be printed — the inputs as they
    // were when Save was pressed, not whatever was typed while it ran.
    setSavedKey(keyAtSave); setSavedOrderKey(orderKeyAtSave); setSavedNoWtKey(noWtKeyAtSave); setSavedDol(Number(dol));
    // Her I/O save wrote the stored order back: whatever held it still does.
    if (!ioOnlyOnOthers) {
      setCritOverride(override);
      setSavedGrowthSkip(growthSkipSent);
      setCritReasonTyped(""); setGrowthReasonTyped("");
      setSavedDosingWt(savedWtRecord);
      setSavedCalcVersion(D.CONSTANTS_VERSION);
      setSavedFiguresV(figures ? figures.v : null);
    }
    // A nurse's I/O save on another account's order leaves whose order it is,
    // its time and its revision as they were (the server keeps them too).
    // The server says which number it stored (orderRev); an older backend does
    // not, and then the guess above stands. A number that moved is a new
    // version, whoever's save it was meant to be (Vera, 2026-11-15).
    const storedRev = Number(res.orderRev) > 0 ? Number(res.orderRev) : null;
    setStoredAsNew(sameOrderOnSaved && storedRev != null && storedRev !== (savedMeta?.revision || 1) ? storedRev : null);
    const keptRev = storedRev != null ? storedRev === (savedMeta?.revision || 1) && !!savedEntryId && !(savedTrial && !trialOrder) : (ioOnlyOnOthers || ioOnlyByDoctor);
    if (!keptRev) setSavedMeta({
      by: userLabel || "",
      at: res.lastModified || new Date().toISOString(),
      revision: storedRev ?? nextOrderRev,
    });
    clearDraft();
    setDraftOffer(null);

    // Then lock what was just submitted: the new row, the row edited in place,
    // or the revision the server appended. If the lock fails the order is
    // still saved and submitted; Submit again locks it (lockFirst), and an
    // edit is a revision all the same.
    if (!asDraft && onPublish && !nurseIoOnly) {
      const lockId = res.revised ? res.entryId : (savedEntryId || res.entryId);
      const pub = await onPublish(lockId, res.lastModified, { quiet: true });
      if (pub.ok) setPublished(true);
      else if (!pub.conflict) showToast("บันทึกแล้ว แต่ล็อกคำสั่งไม่สำเร็จ ลองกด Submit อีกครั้ง", "error");
    }

    // With the publish gate on, Save deliberately stays on this screen so
    // Submit and Print are reachable without reopening the entry. With the
    // gate off — today's behaviour, unchanged — Save still navigates away
    // immediately, same as before this existed.
    if (!D.ENABLE_PUBLISH_GATE) onSaved && onSaved();
  };

  // ── Submit — locks the saved row against further in-place edits (see the
  // publish-lock design). Only reachable once a row exists to publish.
  const handlePublish = async () => {
    if (!savedEntryId || published || publishing) return;
    // Submit signs specific numbers — they must be the saved ones, held back
    // by nothing that also holds back printing (see printable).
    if (!printable) { showToast(printBlockMessage("ก่อนส่ง"), "error"); return; }
    if (!centerPoint) {
      let behind = releaseBehindForSubmit(setPublishing);
      if (behind !== true && behind !== false) behind = await behind;
      if (behind) { refuseBehindRelease(); return; }
    }
    setPublishing(true);
    // savedLastModified makes Submit optimistic-locked (gas-backend.gs
    // publishDailyLog): if someone else saved this row since, it's refused.
    const res = await onPublish(savedEntryId, savedLastModified);
    setPublishing(false);
    if (res.conflict) { setConflict(res.current); return; }
    if (!res.ok) return; // gasPost already surfaced an error toast
    setPublished(true);
    onSaved && onSaved();
  };

  // ── Delete this entry — only once it actually exists on the server
  // (savedEntryId), only when the caller granted permission (onDelete, gated
  // to admin same as the Dashboard's trash icon). Native confirm() so the
  // action can't fire on a stray click — matches the confirmation already
  // used for the Dashboard's per-row delete.
  // A submitted order can be deleted too (Pp, 2026-10-29: one saved on the
  // wrong infant), and the server then removes every version of it, so the
  // prompt says so and reminds whoever deletes it that pharmacy may hold it.
  const handleDelete = () => {
    if (!savedEntryId || pendingSave || !onDelete) return;
    const ts = editEntry?.ts || logDate;
    const label = `DOL ${dol}${ts ? ` (${window.NEOFEED_FMT_DATE?.(ts) || ts})` : ""}`;
    const submitted = published || (savedStatus === "submitted" && !!editEntry);
    const ask = submitted
      ? `ลบคำสั่ง ${label} ใช่หรือไม่? คำสั่งนี้ Submit แล้ว จะลบทุกฉบับของคำสั่งนี้ รวมฉบับแก้ไขก่อนหน้า ถ้าเภสัชได้ใบสั่งไปแล้ว ต้องแจ้งเภสัชเอง การลบนี้ไม่สามารถย้อนกลับได้`
      : `ลบบันทึก ${label} ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`;
    window.NEOFEED_ASK.askThen(ask, () => onDelete({ entryId: savedEntryId, dol, ts }));
  };

  return (
    <>
      {wtAskOpen && (
        <WeightChoice today={{ name: heldName, g: autoWtG }} last={priorWt} diff={holdDiff}
          note={autoWtG === curWtG ? "" : `น้ำหนัก DOL ${dol} (${fmt(curWtG, 0)} g) ยังไม่ถึง birth weight เลยเทียบจาก birth weight`}
          onToday={takeToday} onLast={() => setWtKeptFor(autoWtG)}
          onClose={() => setWtAskClosed(true)}
          onEdit={() => {
            setWtAskClosed(true);
            setOpenSteps(prev => new Set(prev).add(1));
            setTimeout(() => document.querySelector(".s1-curwt input")?.focus(), 0);
          }} />
      )}
      {/* The host serves another release (tabIsBehindRelease, 2026-11-17): found when the
          form opened, or on a Submit it refused. Stays until the reload. */}
      {releaseBehind && (
        <div role="alert" className="release-behind" style={{ padding:"10px 12px", background:"var(--crit-bg)", border:"1px solid var(--crit-line)",
             borderRadius:8, marginBottom:10, fontSize:12.5, color:"var(--crit)",
             display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <Icon name="info" size={13} color="var(--crit)" />
          {releaseBehind.on === "sent" ? (
            <span>{RELEASE_SENT_TEXT}</span>
          ) : releaseBehind.on === "submit" ? (
            <span>
              NeoFeed ออกรุ่นใหม่แล้ว แต่แท็บนี้ยังเป็นรุ่นเก่า order นี้ยังไม่ได้ Submit และยังไม่ถึงห้อง TPN
              กดโหลดหน้าใหม่ แล้วกด Submit อีกครั้ง
              {releaseBehind.draft && " ที่กรอกไว้เก็บเป็นร่างแล้ว กู้คืนได้หลังโหลด"}
            </span>
          ) : (
            <span>
              NeoFeed ออกรุ่นใหม่แล้ว แต่แท็บนี้ยังเป็นรุ่นเก่า กดโหลดหน้าใหม่ก่อนกรอก order
              ถ้ากด Submit จากแท็บนี้ order จะไม่ถึงห้อง TPN
            </span>
          )}
          <div style={{ display:"flex", gap:6, marginLeft:"auto" }}>
            <button className="btn sm primary" onClick={() => window.location.reload()}>โหลดหน้าใหม่</button>
          </div>
        </div>
      )}

      {/* Conflict notice — someone else saved this entry after this page opened.
          The form is left untouched: only navigation/reload discards it, never this banner. */}
      {conflict && (
        <div ref={conflictRef} className="save-conflict" style={{ padding:"10px 12px", background:"var(--crit-bg)", border:"1px solid var(--crit-line)",
             borderRadius:8, marginBottom:10, fontSize:12.5, color:"var(--crit)",
             display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <Icon name="info" size={13} color="var(--crit)" />
          <span>
            รายการนี้ถูกแก้ไขจาก{conflict.lastModifiedBy ? ` ${conflict.lastModifiedBy}` : "เครื่องอื่น"} หลังจากหน้านี้เปิดขึ้นมา —
            ข้อมูลที่คุณกรอกยังอยู่ครบ กด "โหลดข้อมูลล่าสุด" เพื่อดูของใหม่ก่อนบันทึกทับ
            (ข้อมูลที่กรอกเก็บเป็นร่างไว้ — กู้คืนได้หลังโหลด)
          </span>
          <div style={{ display:"flex", gap:6, marginLeft:"auto" }}>
            <button className="btn sm" onClick={() => setConflict(null)}>แก้ไขต่อ</button>
            <button className="btn sm primary" onClick={() => window.location.reload()}>โหลดข้อมูลล่าสุด</button>
          </div>
        </div>
      )}

      {/* Unsaved draft from an earlier visit (e.g. the session expired mid-save,
          or a save conflict was reloaded). Only ever this user's own draft. */}
      {draftOffer && (
        <div style={{ padding:"10px 12px", background:"var(--warn-bg)", border:"1px solid var(--warn-line)",
             borderRadius:8, marginBottom:10, fontSize:12.5, color:"var(--warn)",
             display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <Icon name="info" size={13} color="var(--warn)" />
          <span>
            มีข้อมูลที่กรอกค้างไว้แต่ยังไม่ได้บันทึก
            {draftOffer.savedAt ? ` (เมื่อ ${new Date(draftOffer.savedAt).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}${draftOffer.by ? ` · โดย ${draftOffer.by}` : ""})` : ""}
            {draftIsStale && <strong> · ร่างนี้เก่ากว่าฉบับที่บันทึกล่าสุด — กู้คืนแล้วตรวจกับฉบับล่าสุดก่อนบันทึก</strong>}
            {" "}— กู้คืนเพื่อบันทึกต่อ หรือทิ้งไป
          </span>
          <div style={{ display:"flex", gap:6, marginLeft:"auto" }}>
            <button className="btn sm" onClick={() => { clearDraft(); setDraftOffer(null); }}>ทิ้ง</button>
            <button className="btn sm primary" onClick={restoreDraft}>กู้คืน</button>
          </div>
        </div>
      )}

      {/* Amber, with a stripe: editing a saved row is a mode to notice, not a
          brand tint to read past (Praew, 2026-09-22: "เตือนสีส้ม โอเค"). The
          same warn palette as the edit-lock notice above the form. */}
      {editEntry && !conflict && (
        <div style={{ padding:"8px 12px", background:"var(--warn-bg)", border:"1px solid var(--warn-line)",
             boxShadow:"inset 4px 0 0 var(--warn)",
             borderRadius:8, marginBottom:10, fontSize:12, color:"var(--warn-ink)",
             display:"flex", alignItems:"center", gap:8 }}>
          <Icon name="info" size={13} color="var(--warn)" />
          <span>กำลังแก้ไขบันทึก DOL <strong>{dol}</strong> ({window.NEOFEED_FMT_DATE?.(editEntry.ts) || editEntry.ts}) — บันทึกเพื่ออัปเดตรายการเดิม ไม่สร้างรายการใหม่</span>
        </div>
      )}

      {/* A new order left open across midnight stays the order for the day it
          was opened on (UP-C11) — say so, since the rest of the app has moved on. */}
      {orderDayRolledOver && !conflict && (
        <div role="status" style={{ padding:"8px 12px", background:"var(--warn-bg)", border:"1px solid var(--warn-line)",
             borderRadius:8, marginBottom:10, fontSize:12.5, color:"var(--warn)",
             display:"flex", alignItems:"center", gap:8 }}>
          <Icon name="info" size={13} color="var(--warn)" />
          <span>คำสั่งนี้เป็นของวันที่ <strong>{window.NEOFEED_FMT_DATE?.(newOrderDate) || newOrderDate}</strong> (DOL <strong>{dol}</strong>) — เปิดไว้ตั้งแต่ก่อนเที่ยงคืน และจะบันทึกเป็นของวันนั้น</span>
        </div>
      )}

      {!editEntry && logDate && !conflict && (
        <div style={{ padding:"8px 12px", background:"var(--brand-bg)", border:"1px solid var(--brand-line)",
             borderRadius:8, marginBottom:10, fontSize:12, color:"var(--brand-2)",
             display:"flex", alignItems:"center", gap:8 }}>
          <Icon name="info" size={13} color="var(--brand-2)" />
          <span>กำลังบันทึกย้อนหลังสำหรับวันที่ <strong>{window.NEOFEED_FMT_DATE?.(logDate) || logDate}</strong> (DOL <strong>{dol}</strong>)</span>
        </div>
      )}

      {/* A ward that only tries the calculation (Pp, 2026-12-25), and an order that crossed into or out of one. */}
      {(trialOrder || showsRealNote || trialToSubmit) && !conflict && (
        <div role="note" className="calc-trial" style={{ padding:"10px 12px", background:"var(--warn-bg)", border:"1px solid var(--warn-line)",
             borderRadius:8, marginBottom:10, fontSize:13, color:"var(--warn-ink)", lineHeight:1.5 }}>
          {trialToSubmit ? <strong>{TRIAL_SUBMIT_TEXT}</strong>
            : trialOrder ? <><strong>ลองคำนวณเท่านั้น order ไม่ถึงห้อง TPN</strong> {onTrialWard ? "บันทึกและ Submit ได้ แต่พิมพ์ไม่ได้ ถ้าจะสั่ง TPN จริง ใช้วิธีเดิมของวอร์ด" : "order ของวันก่อน แก้ได้ แต่พิมพ์ไม่ได้"}</>
            : <><strong>order นี้สั่งจริงไว้ตั้งแต่ก่อนย้ายวอร์ด</strong> ห้อง TPN ยังเห็นอยู่ ถ้าแก้หรือหยุด TPN ให้โทรบอกห้อง TPN ด้วย</>}
        </div>
      )}

      {/* The weight still to come (Pp, 2026-12-24, from the ward: the order is
          typed after morning rounds, before the infant is weighed, and nobody
          went back to change the weight). Submit waits for it; a draft does not. */}
      {!scratch && !(curWtG > 0) && !conflict && (
        <div role="status" className="calc-no-weight" style={{ padding:"8px 12px", background:"var(--warn-bg)", border:"1px solid var(--warn-line)",
             borderRadius:8, marginBottom:10, fontSize:12.5, color:"var(--warn)", lineHeight:1.5,
             display:"flex", alignItems:"center", gap:8 }}>
          <span style={{ flex: "none", display: "inline-flex" }}><Icon name="info" size={13} color="var(--warn)" /></span>
          <span><strong>ยังไม่ได้ใส่น้ำหนัก DOL {dol}</strong>{" "}{centerPoint ? "ใส่ Current weight ใน Step 1 ก่อนบันทึก"
            : <>{wtG > 0 && <>ตอนนี้คิดจาก TPN calc. weight <span className="num">{fmt(wtG, 0)}</span> g ไปก่อน </>}เก็บเป็น draft ได้ แต่ก่อน Submit หรือพิมพ์ ต้องชั่งแล้วใส่ Current weight และเช็กตัวเลขอีกรอบ</>}</span>
        </div>
      )}

      {/* Prefill notice — appears on patient switch if restored from previous submission */}
      {!editEntry && prefilledFrom && (
        <div style={{ padding:"8px 12px", background:"var(--brand-bg)", border:"1px solid var(--brand-line)",
             borderRadius:8, marginBottom:10, fontSize:12, color:"var(--brand-2)",
             display:"flex", alignItems:"center", gap:8 }}>
          <Icon name="info" size={13} color="var(--brand-2)" />
          <span>{prefilledFrom.baseline
            ? <>ดึงข้อมูลจากบันทึกล่าสุด (DOL <strong>{prefilledFrom.dol}</strong>) มาเป็นค่าตั้งต้น — ตรวจสอบและปรับก่อนบันทึก
                {prefilledFrom.weightFrom && <>
                  {" "}ส่วน Current weight ใช้ค่าที่ชั่งไว้ตอน DOL {prefilledFrom.weightFrom.dol} คือ <strong>{prefilledFrom.weightFrom.w} g</strong>
                  {!tpnWtHeld && <>{" แทนน้ำหนักในบันทึกเดิม "}{prefilledFrom.weightWas} g</>}
                </>}</>
            // The browser's copy of a previous submission records when it was
            // saved, not which day's order it was: say the former rather than
            // print the DOL number it stored, which goes stale like any other.
            : <>Prefilled from previous submission (saved <strong>{window.NEOFEED_FMT_DATE?.(D.normalizeDateStr(new Date(prefilledFrom.savedAt))) || D.normalizeDateStr(new Date(prefilledFrom.savedAt))}</strong>) — review and adjust before submitting today.</>}</span>
          <button className="btn sm" style={{ marginLeft:"auto", padding:"3px 10px", flex:"none", whiteSpace:"nowrap" }}
            onClick={() => setPrefilledFrom(null)}>Dismiss</button>
        </div>
      )}

      {/* ── Accordion controls ─────────────────────────────────── */}
      <div style={{ display:"flex", justifyContent:"flex-end", gap:6, marginBottom:8 }}>
        <button className="btn sm" onClick={() => setOpenSteps(new Set([1,2,3,4,5,6]))}>Open all</button>
        <button className="btn sm" onClick={() => setOpenSteps(new Set())}>Close all</button>
      </div>

      {/* ===== Step 1 — Fluid plan ===== */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h clickable" onClick={() => toggleStep(1)}>
          <Icon name="drop" size={14} color="var(--brand)" />
          Step 1 · Fluid plan
          {!openSteps.has(1) && (
            <div className="step-summary">
              <span className="step-summary-chip">{fluidTargetPerKg} mL/kg/d</span>
              <span className="step-summary-chip">{fmt(fluidTargetPerKg * wtKg, 0)} mL/day</span>
              {Math.abs(calc.remaining) > 5 && <span className="step-summary-chip" style={{ color:"var(--warn)" }}>{fmt(Math.abs(calc.remaining),0)} mL {calc.remaining < 0 ? "over":"left"}</span>}
            </div>
          )}
          <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:"auto" }}>
            <div className={`step-dot ${stepStatus[1]}`} />
            <span style={{ fontSize:13, color:"var(--ink-3)" }}>{openSteps.has(1) ? "▲" : "▼"}</span>
          </div>
        </div>
        <StepBody open={openSteps.has(1)}><div className="card-b">
          <div className="s1-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr)) minmax(min-content, 1fr)", gap: 12, alignItems: "stretch" }}>
            <div>
              <NumField label="Target fluid" unit="mL/kg/d" value={fluidTargetPerKg} onChange={setFluidTargetPerKg} step={5}
                key={`${formIdentity}·fluidTargetPerKg`} name="fluidTargetPerKg" required seedZero={seedsZero("fluidTargetPerKg")} onBlankChange={reportBlank}
                hint={`= ${fmt(fluidTargetPerKg * wtKg, 0)} mL/d`} />
              <PresetChips values={[60, 80, 100, 120, 150]} current={fluidTargetPerKg} onSelect={setFluidTargetPerKg} />
            </div>
            <NumField label="Other IV" unit="mL/d" value={otherIV_mL} onChange={setOtherIV_mL} step={1}
              key={`${formIdentity}·otherIV_mL`} name="otherIV_mL" required seedZero={seedsZero("otherIV_mL")} onBlankChange={reportBlank}
              hint={`= ${fmt(otherIV_mL / wtKg, 1)} mL/kg/d`} />
            <NumField label="Drug volume" unit="mL/d" value={drug_mL} onChange={setDrug_mL} step={1}
              key={`${formIdentity}·drug_mL`} name="drug_mL" required seedZero={seedsZero("drug_mL")} onBlankChange={reportBlank}
              hint={`= ${fmt(drug_mL / wtKg, 1)} mL/kg/d`} />
            <div className="s1-curwt" {...wtBoxFocus}><NumField label="Current weight" unit="g" value={curWtG} onChange={typeCurWt} step={5}
              key={`${formIdentity}·curWtG`} name="curWtG" required seedZero={seedsZero("curWtG")} onBlankChange={reportBlank}
              hint={lastWeightHint} /></div>
            {/* Editable since 2026-09-15 — prefilled by the birth-weight-floor
                rule exactly as before, but the attending can overrule it.
                Typing the automatic figure back in clears the override, so
                the field resumes tracking the weight instead of freezing at
                a number that merely matched it once. */}
            <div className="s1-tpnwt" {...wtBoxFocus}><NumField label="TPN calc. weight" unit="g" value={wtG} step={5}
              key={`${formIdentity}·tpnWtG`} name="tpnWtG" required seedZero={seedsZero("tpnWtG")} onBlankChange={reportBlank}
              onChange={(v) => { setTpnWtOverrideG(v === prefillWtG ? orderTyped : v); setTodayTaken(curWtG > 0 && v > 0 && v !== prefillWtG && v === autoWtG); }}
              hint={tpnWtHeld ? <span className="one-line">= น้ำหนักที่ใช้คิดครั้งก่อน{priorWt.dol ? ` (DOL ${priorWt.dol})` : ""}</span>
                : tpnWtManual ? `${tpnWtAsOrdered ? "= น้ำหนักเดิมของใบสั่งนี้" : "⚠ แก้เอง"} · อัตโนมัติ = ${fmt(automaticWtG, 0)} g`
                : usingBirthWeight ? "= birth weight (not yet regained)"
                : wtG > 0 ? <span className="one-line">{weightSourceHint}</span> : "—"} /></div>
          </div>
          {tpnWtHeld && (
            <div className="tpn-wt-held" role="status" style={{ marginTop: 10, fontSize: 12, color: tpnWtFar || tpnWtOutOfRange ? "var(--crit)" : "var(--warn)", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", lineHeight: 1.5 }}>
              <span>
                {autoWtG === curWtG ? heldName : `น้ำหนัก DOL ${dol} ยังไม่ถึง birth weight ต้องคิดที่ birth weight`} <span className="num" style={{ fontWeight: 600 }}>{fmt(autoWtG, 0)}</span> g {holdDiff > 0 ? "มากกว่า" : "น้อยกว่า"}น้ำหนักที่ใช้คิดครั้งก่อน {Math.abs(holdDiff) < 0.01 ? "ไม่ถึง 1" : fmt(Math.abs(holdDiff) * 100, 0)}% ตอนนี้ยังคิดจาก <span className="num" style={{ fontWeight: 600 }}>{fmt(wtG, 0)}</span> g {holdDiff > 0 ? "ถ้าไม่ได้บวม ให้เปลี่ยนมาใช้" : "ถ้าชั่งถูกแล้ว ให้เปลี่ยนมาใช้"}{heldName}
              </span>
              <button className="btn" style={{ fontSize: 12, padding: "3px 10px" }}
                onClick={takeToday}>ใช้{heldName} {fmt(autoWtG, 0)} g</button>
            </div>
          )}
          {tpnWtManual && !tpnWtHeld && (
            <div className="tpn-wt-manual" style={{ marginTop: 10, fontSize: 11.5, color: tpnWtFar || tpnWtOutOfRange ? "var(--crit)" : "var(--warn)", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span>
                TPN calc. weight {tpnWtAsOrdered ? "คงไว้ที่" : "ถูกแก้เป็น"} <span className="num" style={{ fontWeight: 600 }}>{fmt(wtG, 0)}</span> g — ทุก dose/target
                ด้านล่างคิดจากค่านี้ (อัตโนมัติ = {fmt(automaticWtG, 0)} g)
              </span>
              <button className="btn" style={{ fontSize: 11.5, padding: "3px 10px" }}
                onClick={() => { if (prefillWtG === automaticWtG) setTpnWtOverrideG(orderTyped); else takeToday(); }}>ใช้ค่าอัตโนมัติ</button>
            </div>
          )}
        </div></StepBody>
      </div>

      {/* ===== Intake / Output (volume card) ─────────────────────
          Per-kg divides by yesterday's weight, or birth weight while the
          infant hasn't yet regained it — falling forward to today's entered
          weight once that alone clears birth weight (D.ioDivisorG). Urine output is entered
          and stored as raw mL/day, same as Input/Drain — the mL/kg/h rate
          (ioOutputPerKgH above) is shown as a derived hint only. Balance =
          Input − Output − Drain. Not on the Center Point entry, which
          records none of these (see REQUIRED_FIELDS) — nor does the quick calc,
          which has no patient to measure and no row to record them on. */}
      {!centerPoint && !scratch && <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h">
          <Icon name="drop" size={14} color="var(--brand)" />
          Intake / Output
        </div>
        <div className="card-b">
          <div className="s1-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, alignItems: "stretch" }}>
            <NumField label="Input" unit="mL/d" value={ioInput} step={1}
              key={`${formIdentity}·ioInput·${ioGen}`} name="ioInput" required seedZero={seedsZero("ioInput")} onBlankChange={reportBlank}
              onChange={(v) => { markIoInputTouched(true); releaseNursingKey("ioInput"); setIoInput(v); }}
              hint={`(${fmt(ioInputPerKg, 1)} mL/kg/d)`} />
            <NumField label="Urine output" unit="mL/d" value={ioOutput} step={1}
              key={`${formIdentity}·ioOutput·${ioGen}`} name="ioOutput" required seedZero={seedsZero("ioOutput")} onBlankChange={reportBlank}
              onChange={(v) => { releaseNursingKey("ioOutput"); setIoOutput(v); }}
              hint={`(${fmt(ioOutputPerKgH, 2)} mL/kg/h)`} />
            <NumField label="Drain content" unit="mL/d" value={drainContent} step={1}
              onChange={(v) => { releaseNursingKey("drainContent"); setDrainContent(v); if (v > 0) setNoDrain(false); }}
              key={`${formIdentity}·drainContent·${ioGen}·${drainGen}`} name="drainContent" required seedZero={seedsZero("drainContent") || noDrain} onBlankChange={reportBlank}
              hint={`(${fmt(ioDrainPerKg, 1)} mL/kg/d)`} />
          </div>
          {/* Pp, 2026-12-18: an infant who has had a drain entered before must say
              so every day; this tick is the "no drain today" answer, like No TPN.
              An infant who never had one can leave the box empty. */}
          {drainHistory && !ordersReadOnly && (
            <label className="no-drain-tick" style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6,
              fontSize: 11.5, color: "var(--ink-3)", cursor: "pointer", justifyContent: "flex-end" }}>
              <input type="checkbox" name="noDrain" checked={noDrain} style={{ width: 15, height: 15 }}
                onChange={e => {
                  const on = e.target.checked;
                  setNoDrain(on);
                  if (on) { releaseNursingKey("drainContent"); setDrainContent(0); }
                  setDrainGen(g => g + 1);   // remount the Drain box only: a typed 0 in Input or Urine stays typed
                }} />
              ไม่มี drain วันนี้
            </label>
          )}
          {(ioInput > 0 || ioOutput > 0 || drainContent > 0) && (
            <div style={{ marginTop: 10, fontSize: 11.5, color: "var(--ink-3)" }}>
              Balance <span className="num" style={{ fontWeight: 600, color: "var(--ink-2)" }}>{ioBalance >= 0 ? "+" : ""}{fmt(ioBalance, 0)}</span> mL/d
              {ioDivisorGVal != null && <> · divisor <span className="num">{fmt(ioDivisorGVal, 0)}</span> g{ioDivisor.source === "tpn" ? " (TPN calc. weight)" : ioDivisor.source === "birth" ? " (birth weight)" : ioDivisor.source === "today" ? " (today)" : " (previous day)"}</>}
            </div>
          )}
          {/* Pp, 2026-11-15: per kg on the weight the TPN is dosed on, for an
              infant whose weight moved fast (460 → 560 g in days). */}
          <label className="io-tpn-wt" style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8,
            fontSize: 12.5, color: "var(--ink-2)", cursor: "pointer", minHeight: 36 }}>
            {/* I/O, not the order: a doctor and a nurse both set it (Pp,
                2026-11-15: "ทั้งของ doctor และ nurse ทำให้เหมือนกัน"). */}
            <input type="checkbox" name="ioUseTpnWt" checked={ioUseTpnWt}
              onChange={e => setIoUseTpnWt(e.target.checked)} style={{ width: 18, height: 18 }} />
            I/O ใช้น้ำหนักคำนวณ TPN{wtG > 0 && <> (<span className="num">{fmt(wtG, 0)}</span> g)</>}
          </label>
          {/* D4: the nurses' record for this order's date, one tap away —
              never filled in by itself — and, once taken, where the figures
              came from, and whether the ward has changed them since. */}
          {nursingApplied && (
            <div className="nursing-prefill-note" style={{ marginTop: 8, fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 }}>
              เติมจากบันทึกพยาบาล · ยอด 24 ชม. ปิดยอดเช้า {window.NEOFEED_FMT_DATE?.(nursingApplied.date) || nursingApplied.date}
              {" "}({[nursingApplied.keys.has("ioInput") && "Input", nursingApplied.keys.has("ioOutput") && "Urine", nursingApplied.keys.has("drainContent") && "Drain"].filter(Boolean).join(" · ")}) — แก้ได้
              {nursingApplied.partialIntake && <> · <strong>Input ไม่ได้เติม: บันทึก IV หรือ นม/EN ไม่ครบ</strong></>}
            </div>
          )}
          {nursingChanged && (
            <div className="nursing-prefill-changed" role="alert" style={{ marginTop: 8, display: "flex", alignItems: "center",
              gap: 8, flexWrap: "wrap", fontSize: 12, color: "var(--warn-ink)", fontWeight: 600 }}>
              {nursingForDate ? "พยาบาลแก้ยอด I/O นี้หลังเติมแล้ว" : "บันทึก I/O ที่ใช้เติมถูกลบแล้ว"}
              <button className="btn sm nursing-prefill-apply" onClick={() => applyNursingIO(nursingApplied.date)}>
                {nursingForDate ? "ใช้ยอดล่าสุด" : "ล้างยอดที่เติมไว้"}
              </button>
            </div>
          )}
          {!nursingApplied && nursingForDate && nursingTaken(nursingForDate) !== "||" && (
            <button className="btn sm nursing-prefill-apply" style={{ marginTop: 8 }}
              onClick={() => applyNursingIO(orderDateKey)}>
              ใช้ยอด I/O จากบันทึกพยาบาล (ปิดยอดเช้า {window.NEOFEED_FMT_DATE?.(orderDateKey) || orderDateKey})
            </button>
          )}
        </div>
      </div>}

      {/* ===== Step 2 — Enteral feeding ===== */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h clickable" onClick={() => toggleStep(5)}>
          <Icon name="milk" size={14} color="var(--brand)" />
          Step 2 · Enteral feeding
          {milkUnchecked && !openSteps.has(5) && <span className="step-summary-chip milk-unchecked-chip" style={{ color: "var(--warn)" }}>ยังไม่ได้เช็กนม</span>}
          {!openSteps.has(5) && calc.enVolPerKg > 0 && (
            <div className="step-summary">
              <span className="step-summary-chip">{fmt(calc.enVolPerKg, 0)} mL/kg/d</span>
              {enFeeds.filter(f => f.mlPerDay > 0).map((f, i) => <span key={i} className="step-summary-chip">{D.EN_DB[f.key]?.label?.split(" — ")[0]}</span>)}
              {calc.en?.lf && <span className="step-summary-chip" style={{ color:"var(--ok)", display:"inline-flex", alignItems:"center", gap:3 }}>LF <Icon name="check" size={12} stroke={2.4} /></span>}
              {calc.useEnteralTargets && <span className="step-summary-chip" style={{ color:"var(--ok)", display:"inline-flex", alignItems:"center", gap:3 }}>Full EN <Icon name="check" size={12} stroke={2.4} /></span>}
            </div>
          )}
          <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:"auto" }}>
            <div className={`step-dot ${stepStatus[5]}`} />
            <span style={{ fontSize:13, color:"var(--ink-3)" }}>{openSteps.has(5) ? "▲" : "▼"}</span>
          </div>
        </div>
        <StepBody open={openSteps.has(5)}><div className="card-b">
          <TwoCol>
            <div>
              {/* One or two feeds (Pp, 2026-10-28), each a milk, its kcal/oz, a
                  volume and a frequency. MEN applies to every feed. Center Point's
                  TPN packet holds one feed, so it is not offered a second. */}
              <div className="en-feed en-feed-1" style={showFeed2Ui ? EN_FEED_BOX : undefined}>
                {showFeed2Ui && <div className="en-feed-title" style={EN_FEED_TITLE}>Feed 1</div>}
                <EnFeedPicker value={enType} onChange={setEnType} />
                <div className="en-fields-row" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 10 }}>
                  <NumField label="Volume" unit="mL/feed" value={enVol} onChange={setEnVol} step={0.5} />
                  <NumField label="Frequency" unit="feeds/d" value={enFreq} onChange={setEnFreq} step={1}
                    hint={feedFreqHint(enFreq)} />
                  {!showFeed2Ui && (
                    <div className="field en-men-col">
                      <label style={{ visibility: "hidden" }}>MEN</label>
                      <Chk label="MEN (trophic)" value={isMEN} onChange={setIsMEN}
                        hint="Not counted in fluid or nutrient totals" />
                    </div>
                  )}
                </div>
                {showFeed2Ui && <EnFeedDay mlPerDay={enFeeds[0].mlPerDay} wtKg={wtKg} />}
              </div>
              {showFeed2Ui ? (
                <div className="en-feed en-feed-2" style={{ ...EN_FEED_BOX, marginTop: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div className="en-feed-title" style={EN_FEED_TITLE}>Feed 2</div>
                    <button className="btn sm en-feed-remove" style={{ marginLeft: "auto" }} onClick={removeFeed2}>Remove feed 2</button>
                  </div>
                  <EnFeedPicker value={enType2} onChange={setEnType2} />
                  <div className="en-fields-row" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 10 }}>
                    <NumField label="Volume" unit="mL/feed" value={enVol2} onChange={setEnVol2} step={0.5} />
                    <NumField label="Frequency" unit="feeds/d" value={enFreq2} onChange={setEnFreq2} step={1}
                      hint={feedFreqHint(enFreq2)} />
                  </div>
                  <EnFeedDay mlPerDay={enFeeds[1].mlPerDay} wtKg={wtKg} />
                </div>
              ) : !centerPoint && (
                <button className="btn sm en-feed-add" style={{ marginTop: 8 }} onClick={() => setShowFeed2(true)}>
                  + Add a second feed (นมชนิดที่ 2)
                </button>
              )}
              {/* The two feeds share one schedule: their total, and its interval;
                  red when that is not whole hours, or above 8 a day. */}
              {showFeed2Ui && twoFeeds && (
                <div className={`en-feeds-total${feedsOverMax || feedsIrregular ? " over" : ""}`} role={feedsOverMax || feedsIrregular ? "alert" : undefined}
                  style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: feedsOverMax || feedsIrregular ? "var(--crit)" : "var(--ink-2)" }}>
                  Feed 1 + 2 = <span className="num">{fmt(feedsPerDay, 1)}</span> feeds/d
                  {feedsIrregular ? (feedsNotWhole ? " — จำนวนมื้อต้องเป็นจำนวนเต็ม บันทึกไม่ได้" : " — ไม่ลงตัวกับทุก ชม. เท่ากัน (8, 6, 4, 3 หรือ 2 มื้อ/วัน) บันทึกไม่ได้")
                    : <>{feedsPerDay > 0 && <> · q{fmt(24 / feedsPerDay, 1)}h</>}
                      {feedsOverMax ? ` — เกิน ${D.EN_FEEDS_PER_DAY_MAX} มื้อ/วัน (q3h) บันทึกไม่ได้` : ` (max ${D.EN_FEEDS_PER_DAY_MAX})`}</>}
                </div>
              )}
              {/* With two feeds the MEN tick leaves feed 1's row: it covers both. */}
              {showFeed2Ui && (
                <div style={{ marginTop: 10 }}>
                  <Chk label="MEN (trophic)" value={isMEN} onChange={setIsMEN}
                    hint="Both feeds — not counted in fluid or nutrient totals" />
                </div>
              )}

              {/* Full feeds status — says the enteral targets are active, so it
                  shows exactly when they are (never for a MEN feed) */}
              {calc.useEnteralTargets && (
                <div style={{ padding: "8px 10px", background: "var(--ok-bg)", border: "1px solid var(--ok-line)",
                  borderRadius: 6, fontSize: 11.5, color: "var(--ok)", marginTop: 8, fontWeight: 600,
                  display: "flex", alignItems: "center", gap: 6 }}>
                  <Icon name="check" size={14} stroke={2.4} />
                  Full EN (≥{D.FULL_EN_ML_KG} mL/kg/d, or ≥{D.FULL_EN_NEEDS_FRACTION * 100}% of enteral energy and protein) — wean PN · ESPGHAN 2022 EN targets active
                </div>
              )}

              {/* What the feed provides per kg — shown for a MEN feed too, greyed
                  and marked, because it is real but counts toward no total. */}
              <div className="en-delivered" style={{ marginTop: 10, padding: 10, background: "var(--bg-2)", borderRadius: 6 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 10.5, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05 }}>Delivered per kg from EN</span>
                  {twoFeeds && (
                    <span style={{ fontSize: 10.5, fontWeight: 600, color: "var(--ink-2)" }}>feeds 1 + 2</span>
                  )}
                  {isMEN && calc.enVolTotal > 0 && (
                    <span style={{ fontSize: 10.5, fontWeight: 600, color: "var(--brand-2)" }}>MEN — not counted in totals</span>
                  )}
                </div>
                <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: "var(--ink-2)", flexWrap: "nowrap", overflowX: "auto" }}>
                  {[["kcal", calc.enFeedKg.kcal, 0], ["pro", calc.enFeedKg.pro, 1], ["Na", calc.enFeedKg.na, 1],
                    ["K", calc.enFeedKg.k, 1], ["Ca", calc.enFeedKg.ca, 0], ["P", calc.enFeedKg.p, 0]].map(([lab, v, d]) => (
                    <span key={lab} style={{ whiteSpace: "nowrap" }}>{lab} <span className="num" style={{ fontWeight: 600, color: isMEN ? "var(--ink-3)" : "var(--ink)" }}>{fmt(v, d)}</span></span>
                  ))}
                </div>
                {calc.enVolTotal > 0 && <MilkAssumption keys={enFeeds.filter(f => f.mlPerDay > 0).map(f => f.key)} />}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Tile label="EN volume" value={calc.enVolPerKg} unit=" mL/kg/d" target={[D.FULL_EN_ML_KG, D.ESPGHAN_TARGETS.en.advancement.maxVol]} status={enVolStatusAt(calc.enVolPerKg)} statusAt={enVolStatusAt} decimals={0} max={210} />
              {(() => {
                const avail   = fluidTargetPerKg * wtKg - totalTPN_mL - calc.lipidBagVol - otherIV_mL - drug_mL;
                const availKg = wtKg > 0 ? avail / wtKg : 0;
                const over    = avail < 0;
                return (
                  <div style={{ padding: "10px 12px",
                    background: over ? "var(--crit-bg)" : "var(--brand-bg)",
                    border: `1px solid ${over ? "var(--crit-line)" : "var(--brand-line)"}`,
                    borderRadius: 8, position: "relative", overflow: "hidden" }}>
                    <div style={{ position:"absolute", left:0, top:0, bottom:0, width:3,
                      background: over ? "var(--crit)" : "var(--brand)" }} />
                    <div style={{ fontSize: 10, color: "var(--ink-3)", fontWeight: 600,
                      textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>
                      Remaining fluid for EN
                    </div>
                    <div className="num" style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.1,
                      color: over ? "var(--crit)" : "var(--brand-2)" }}>
                      {over ? "0" : fmt(avail, 0)}
                      <span style={{ fontSize: 11, color: "var(--ink-3)", marginLeft: 4, fontWeight: 400 }}>mL/day</span>
                    </div>
                    <div style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 2 }}>
                      {over
                        ? <span style={{ color:"var(--crit)", fontWeight:600 }}>IV เกินแผนสารน้ำ {fmt(Math.abs(avail), 0)} mL</span>
                        : <span>= {fmt(availKg, 0)} mL/kg/d</span>
                      }
                    </div>
                  </div>
                );
              })()}
              {calc.useEnteralTargets &&
              <Tile label="Protein : Energy" value={calc.peRatio} unit=" g/100kcal" target={tPE} status={sPE} decimals={1} max={5} />
              }
            </div>
          </TwoCol>
          {/* A feeds-only order: Submit waits for this tick (milkCheckDue). */}
          {milkCheckDue && (
            <label className="chk-label milk-check" style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 12, padding: "12px 14px", minHeight: 44,
              borderRadius: 8, cursor: "pointer", fontSize: 13, lineHeight: 1.5,
              border: `1px solid ${milkChecked ? "var(--line)" : "var(--warn-line)"}`, background: milkChecked ? "var(--bg-2)" : "var(--warn-bg)" }}>
              <input id="milk-check-input" type="checkbox" checked={milkChecked} onChange={(e) => setMilkChecked(e.target.checked)}
                style={{ marginTop: 2, width: 20, height: 20, flexShrink: 0 }} />
              <span>
                <strong>เช็กนมแล้ว</strong>
                <span style={{ display: "block", fontSize: 12, color: "var(--ink-2)" }}>
                  ชนิดนม kcal/oz ปริมาณต่อมื้อ และจำนวนมื้อ ตรงกับที่ให้จริงวันนี้
                  <span style={{ display: "block" }}>รวม {fmt(calc.enVolPerKg, 0)} mL/kg/d</span>
                </span>
              </span>
            </label>
          )}
        </div></StepBody>
      </div>

      {/* ===== Step 3 — TPN main bag ===== */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h clickable step2-card-h" onClick={() => toggleStep(2)}>
          <Icon name="drop" size={14} color="var(--brand)" />
          Step 3 · TPN macronutrients
          {/* Route + Osm always visible — unless the day has no TPN, so no bag */}
          {!noTpnOn && <span className="step2-ctrl" style={{ display:"flex", alignItems:"center", gap:8, marginLeft:10 }} onClick={e => e.stopPropagation()}>
            <div className="seg" style={{ padding:1 }}>
              <button className={route === "peripheral" ? "on" : ""} onClick={() => setRoute("peripheral")}>Peripheral</button>
              <button className={route === "central"    ? "on" : ""} onClick={() => setRoute("central")}>Central</button>
            </div>
            {/* An infant's first order has no route until one is pressed
                (Pp, 2026-10-21) — see routeMissing. */}
            {route == null && (
              <span className="route-missing" style={{ fontSize:11, fontWeight:700, color:"var(--crit)" }}>
                ยังไม่ได้เลือก route
              </span>
            )}
            <span style={{ padding:"2px 10px", borderRadius:999, fontFamily:"IBM Plex Mono,monospace",
              fontSize:11, fontWeight:600,
              /* ok is deliberately NOT green (Praew, 2026-09-23: "ปกติให้เป็นเทา
                 เหลือสีเฉพาะตอนผิดปกติ") — an in-range osmolarity is the common
                 case, and colouring it spends the ward's attention on the state
                 that needs none. warn/crit keep their status colours. */
              background: sOsm==="crit" ? "var(--crit-bg)" : sOsm==="warn" ? "var(--warn-bg)" : "var(--bg-2)",
              color:       sOsm==="crit" ? "var(--crit)"   : sOsm==="warn" ? "var(--warn)"   : "var(--ink-2)" }}>
              Osm {fmt(calc.osm, 0)} mOsm/L{sOsm === "crit" && (
                <span title={`${D.OSM_PERIPHERAL_MAX} mOsm/L or more on a peripheral line`}
                  style={{ display:"inline-flex", verticalAlign:"-2px", marginLeft:4 }}>
                  <Icon name="warn" size={13} stroke={2.2} />
                </span>)}
            </span>
          </span>}
          {!openSteps.has(2) && totalTPN_mL > 0 && (
            <div className="step-summary">
              <span className="step-summary-chip">{fmt(totalTPN_mL,0)} mL/d</span>
              {calc.overfill > 1.001 && <span className="step-summary-chip">prep {fmt(calc.preparedVol,0)} mL · ×{fmt(calc.overfill,2)}</span>}
              <span className="step-summary-chip">{tpnPump ? fmt(tpnPump.rate, 1) : "—"} mL/hr</span>
              {calc.gir > 0 && <span className="step-summary-chip">GIR {fmt(calc.gir,1)}</span>}
              {aaPerKg > 0 && <span className="step-summary-chip">AA {aaPerKg}</span>}
              {lipidPerKg > 0 && <span className="step-summary-chip">Lip {lipidPump ? fmt(lipidPump.rate, 1) : "—"} mL/hr</span>}
            </div>
          )}
          {/* "No TPN" at the top right (Pp, 2026-11-01): skips Step 3. On a
              phone the shells' .step3-right rule lifts this group onto the
              title's row, above the chips and the route. Center Point's
              packet is a TPN order, so it has none. */}
          <div className="step3-right" style={{ display:"flex", alignItems:"center", gap:6, marginLeft:"auto" }}>
            {!centerPoint && (
              <label className="chk-label no-tpn-chk" onClick={e => e.stopPropagation()}
                style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 9px", borderRadius:6, cursor:"pointer",
                  fontSize:12, fontWeight:600, whiteSpace:"nowrap",
                  background: noTpnOn ? "var(--brand-bg)" : "var(--surface)",
                  border:`1px solid ${noTpnOn ? "var(--brand-line)" : "var(--line-2)"}`,
                  color: noTpnOn ? "var(--brand-2)" : "var(--ink-2)" }}>
                <input type="checkbox" checked={noTpnOn} onChange={(e) => tickNoTpn(e.target.checked)}
                  style={{ width:16, height:16, margin:0 }} />
                No TPN
              </label>
            )}
            <div className={`step-dot ${stepStatus[2]}`} />
            <span style={{ fontSize:13, color:"var(--ink-3)" }}>{openSteps.has(2) ? "▲" : "▼"}</span>
          </div>
        </div>

        <StepBody open={openSteps.has(2)}><div className="card-b" style={{ display:"flex", flexDirection:"column", gap:12 }}>

          {/* ══ No TPN ticked: no pumps, and no note (Pp, 2026-11-01:
              "คำอธิบาย ไม่ต้องใส่") ═══════════════════════════════════════ */}
          {noTpnOn ? null : (<>
          {/* ══ PUMP 1: TPN Aqueous ══════════════════════════════════════ */}
          <div style={{ border:"1.5px solid var(--brand-line)", borderRadius:8, overflow:"hidden" }}>
            <div style={{ background:"var(--brand-bg)", padding:"6px 12px", fontSize:11, fontWeight:700,
              color:"var(--brand-2)", display:"flex", alignItems:"center", gap:6 }}>
              TPN Aqueous Pump
            </div>
            <div style={{ padding:"12px 14px", display:"flex", flexDirection:"column", gap:10 }}>

              {/* Volume ↔ Rate — always both visible. alignItems:"start" (not
                  "end") keeps the two inputs on the same row regardless of
                  hint length — Volume's hint is blank at 0 while Rate's
                  never is, so bottom-aligning let the shorter field's input
                  drift down out of line with the other. The arrow gets an
                  invisible label spacer so its own "row" lines up with the
                  real inputs too. */}
              <div style={{ display:"grid", gridTemplateColumns:"minmax(0,1fr) 28px minmax(0,1fr)", gap:8, alignItems:"start" }}>
                <NumField label="Volume" unit="mL/day"
                  value={totalTPN_mL}
                  onChange={setTotalTPN_mL} step={1}
                  hint={totalTPN_mL > 0 ? `= ${fmt(totalTPN_mL/wtKg, 0)} mL/kg/d` : ""} />
                <div style={{ display:"flex", flexDirection:"column", gap:5, alignItems:"center" }}>
                  <div style={{ fontSize:12, visibility:"hidden" }}>&nbsp;</div>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:44,
                    fontSize:18, color:"var(--ink-3)", lineHeight:1 }}>↔</div>
                </div>
                {/* r × 24 rounded to 2 dp: 4.1 × 24 is 98.39999999999999 in
                    floating point, and that string reached the Volume box, the
                    changes list and the printed form (UP-C13). The box shows
                    the pump's rate at 0.1 mL/hr and the hours it runs (Pp,
                    2026-11-06; D.pumpRate): 100 mL/day is 4.2 mL/hr for 23.8 h. */}
                <NumField label="Rate" unit="mL/hr"
                  value={tpnPump ? tpnPump.rate : 0}
                  onChange={(r) => setTotalTPN_mL(parseFloat((r * 24).toFixed(2)))} step={0.1}
                  hint={totalTPN_mL > 0 ? `= ${tpnOver ? fmt(totalTPN_mL, 1) : fmt(totalTPN_mL, 0)} mL/day${tpnOver ? ` · 24 ชม. ได้ ${fmt(tpnOver.givenMl, 1)} mL เกิน ${fmt(tpnOver.extraMl, 1)} mL (${tpnOver.pct}%)` : ""}` : "ใส่ rate pump"} />
              </div>

              {/* ── Overfill: dead space → prepared volume ──────────────────
                  The worksheet's C7 / G8 / G7. Dead space is the state
                  (it is a property of the giving set, not of today's volume),
                  so prepared volume follows automatically and can never fall
                  below delivered. The Factor (H9) is pharmacy's figure: it is
                  on the printed back sheet, not on this screen, which doctors
                  and nurses use (Pp, 2026-11-06).                            */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, alignItems:"start" }}>
                <div>
                  {/* "NICU/SCN": the labels of the wards that start at this patient's
                      default dead space (data.js wardLabelsStartingAt, from the ward
                      table's deadVolMl), so a ward with another giving set is not
                      named here (openspec/changes/paediatric-wards, task 3.2). */}
                  <NumField label="ปริมาตรคาสาย (dead space)" unit="mL/day"
                    value={deadVol_mL} onChange={typeDeadVol} step={1}
                    hint={`${deadVolOld ? "ค่านี้มาจากวอร์ดก่อนย้าย กรอกค่าของวอร์ดนี้" : deadVol_mL > 0 ? "stays in the line" : D.deadVolPending(patient) ? "วอร์ดนี้ยังไม่มีค่าตั้งต้น ต้องกรอกเอง" : "0 = no overfill"}${D.defaultDeadVolFor(patient) > 0 ? ` · ${D.wardLabelsStartingAt(D.defaultDeadVolFor(patient)).join("/")} starts at ${D.defaultDeadVolFor(patient)}` : ""}`} />
                  {/* The TPN room's line volumes (TPN team, 2026-09-28); 0 or any
                      other value is typed in the box above. */}
                  <PresetChips values={[30, 50, 100]} current={deadVolOld ? null : deadVol_mL} onSelect={typeDeadVol} />
                </div>
                <div style={{ padding:"8px 10px", background:"var(--bg-2)", borderRadius:6, fontSize:12 }}>
                  <div style={{ color:"var(--ink-3)", fontSize:10, textTransform:"uppercase", letterSpacing:"0.04em" }}>Prepared (เตรียมจริง)</div>
                  <div className="num" style={{ fontWeight:700, fontSize:15, color:"var(--ink)" }}>
                    {fmt(calc.preparedVol,1)} mL/day
                  </div>
                  <div style={{ color:"var(--ink-3)", fontSize:10, marginTop:1 }}>
                    delivered {fmt(totalTPN_mL,1)} mL{deadVol_mL > 0 && totalTPN_mL > 0 ? ` + ${fmt(deadVol_mL,1)}, ปัดขึ้นหลักสิบ` : ""}
                  </div>
                </div>
              </div>

              {/* Dextrose + GIR row. On a phone it stacks (.dex-gir-row), so the
                  five % chips get the full width and sit on one line (Pp, 2026-11-06). */}
              <div className="dex-gir-row" style={{ display:"grid", gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)", gap:10, alignItems:"start" }}>
                <div>
                  {/* g/kg/d only: grams delivered and in the bag are for the TPN
                      room, which works in mL and has them on the form (TPN team,
                      2026-09-28). */}
                  <NumField label="Dextrose final" unit="%" value={dexPct} onChange={setDexPct} step={0.5}
                    hint={dexPct > 0 ? `${fmt(calc.dexGPerKg, 1)} g/kg/d (max ${D.MAX_DEXTROSE_G_KG})` : ""} />
                  <PresetChips values={[5, 7.5, 10, 12.5, 15]} current={dexPct} onSelect={setDexPct} suffix="%" />
                  {/* The stock mL (D50W, amino acid, Soluvit, Peditrace, ZnSO₄,
                      heparin) is the TPN room's: not on this screen, which doctors
                      and nurses use (Pp, 2026-11-06: "Hide them all"). The printed
                      order has every one. Lipid volume stays: a tap on it rounds
                      the syringe to a whole mL (#227; Pp kept it, 2026-11-07). */}
                  {calc.d50wVol > 0 && route!=="central" && dexPct > D.DEX_PERIPHERAL_MAX_PCT && (
                    <div style={{ marginTop:4, padding:"4px 8px", background:"var(--brand-bg)", borderRadius:4, fontSize:11 }}>
                      <span style={{ color:"var(--crit)", fontWeight:700, display:"inline-flex", alignItems:"center", gap:4, verticalAlign:"bottom" }}><Icon name="warn" size={13} stroke={2.2} />Central only!</span>
                    </div>
                  )}
                </div>
                {/* GIR readout inline. `gir-readout s-…` carries no style; it
                    names the status for test/verify-status-zones.cjs, the way a
                    Tile's `metric s-…` does. */}
                <div className={`gir-readout s-${sGir}`} style={{ background:`linear-gradient(180deg,${sGir==="crit"?"var(--crit-bg)":sGir==="warn"?"var(--warn-bg)":"var(--ok-bg)"},#fff 70%)`,
                  border:`1.5px solid ${sGir==="crit"?"var(--crit-line)":sGir==="warn"?"var(--warn-line)":"var(--ok-line)"}`,
                  borderRadius:8, padding:"8px 12px", position:"relative", overflow:"hidden" }}>
                  <div style={{ position:"absolute", left:0, top:0, bottom:0, width:3,
                    background:sGir==="crit"?"var(--crit)":sGir==="warn"?"var(--warn)":"var(--ok)" }} />
                  <div style={{ fontSize:10, color:"var(--ink-3)", fontWeight:600, letterSpacing:"0.04em" }}>GIR</div>
                  <div className="num" style={{ fontSize:26, fontWeight:500, lineHeight:1.1,
                    color:sGir==="crit"?"var(--crit)":sGir==="warn"?"var(--warn)":"var(--ok)" }}>
                    {/* <wbr/>: the unit may drop under the number in a narrow
                        column (a 280px phone clipped "6.7 mg/kg/min" at the
                        readout's edge, 2026-09-25 phone sweep). */}
                    {fmt(calc.gir,1)}<wbr /><span style={{ fontSize:11, color:"var(--ink-3)", marginLeft:4, fontWeight:400 }}>mg/kg/min</span>
                  </div>
                  <Meter value={calc.gir||0} target={tGir} max={16} optimal={tGirAim} statusAt={girStatusAt} />
                  <div style={{ fontSize:10, color:"var(--ink-3)", marginTop:2 }}>target {tGirAim.join("–")} · max {D.GIR_HARD_HI}</div>
                </div>
              </div>

              {/* AA row: dose and volume. No grams column — the TPN room works
                  in mL and the form keeps "g in bag" (TPN team, 2026-09-28). */}
              <div className="s2-aa-row" style={{ display:"grid", gridTemplateColumns:"minmax(0, 1fr)", gap:8, alignItems:"center",
                padding:"8px 10px", background:"var(--bg-2)", borderRadius:6 }}>
                <div>
                  <NumField label={aaStockKey === "aminoven10" ? S.aminoven10.short : `Amino acid (${S[aaStockKey].short})`} unit="g/kg/d" value={aaPerKg} onChange={setAaPerKg} step={0.1} />
                  <PresetChips values={[1.5, 2, 2.5, 3, 3.5]} current={aaPerKg} onSelect={setAaPerKg} />
                  {/* Offered only where the ward allows more than one stock — on
                      no ward today (D.aaProductsFor; never on Center Point). */}
                  {aaChoices.length > 1 && (
                    <div className="aa-product" style={{ display:"flex", alignItems:"center", gap:6, marginTop:3, flexWrap:"wrap" }}>
                      <span style={{ fontSize:10.5, color:"var(--ink-3)" }}>Product</span>
                      <div className="seg" style={{ padding:1 }}>
                        {aaChoices.map(k => (
                          <button key={k} className={aaStockKey === k ? "on" : ""} onClick={() => setAaProduct(k)}>{S[k].short}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {S[aaStockKey].caution && (
                    <div style={{ fontSize:10.5, color:"var(--warn)", fontWeight:600, marginTop:2, display:"flex", alignItems:"flex-start", gap:4 }}><span style={{ display:"inline-flex", marginTop:1 }}><Icon name="warn" size={12} stroke={2.2} /></span>{S[aaStockKey].caution}</div>
                  )}
                </div>
              </div>

              {/* ── Bag make-up: components vs the prepared bag ──────────────
                  Mirrors the KCMH worksheet's "Total volume (mL)" (J52).
                  Updates live as Step 4 / Step 5 change. WFI q.s. (I53) is
                  the TPN room's figure: it is on the form and the copied
                  order, not on this screen (TPN team, 2026-09-28). An over-full
                  bag still turns this box red and says so. Also shown for
                  ingredients with no volume (UP-C3) — the printed form shows
                  this over-full bag, so the screen must. */}
              {(totalTPN_mL > 0 || zeroVolumeBag) && (
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8,
                  padding:"8px 10px", borderRadius:6,
                  background: calc.wfiVol < 0 ? "var(--crit-bg)" : "var(--bg-2)",
                  border: calc.wfiVol < 0 ? "1.5px solid var(--crit-line)" : "1px solid var(--line-2)" }}>
                  <div>
                    <div style={{ color:"var(--ink-3)", fontSize:10, textTransform:"uppercase", letterSpacing:"0.04em" }}>Components</div>
                    <div className="num" style={{ fontWeight:600, fontSize:15,
                      color: calc.wfiVol < 0 ? "var(--crit)" : undefined }}>{fmt(calc.componentVol,1)} mL</div>
                  </div>
                  <div>
                    <div style={{ color:"var(--ink-3)", fontSize:10, textTransform:"uppercase", letterSpacing:"0.04em" }}>Bag total (prepared)</div>
                    <div className="num" style={{ fontWeight:600, fontSize:15 }}>{fmt(calc.preparedVol,1)} mL</div>
                  </div>
                  {calc.wfiVol < 0 && (
                    <div style={{ gridColumn:"1 / -1", fontSize:11, color:"var(--crit)", fontWeight:600, display:"flex", alignItems:"center", gap:5 }}>
                      <Icon name="warn" size={13} stroke={2.2} />
                      Components exceed the bag by {fmt(Math.abs(calc.wfiVol),1)} mL — cannot be compounded.
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>

          {/* ══ PUMP 2: Lipid (separate pump) ════════════════════════════ */}
          <div style={{ border:"1.5px solid var(--warn-line)", borderRadius:8, overflow:"hidden" }}>
            <div style={{ background:"var(--warn-bg)", padding:"6px 12px", fontSize:11, fontWeight:700,
              color:"var(--warn-ink)", display:"flex", alignItems:"center", gap:6 }}>
              Lipid Pump — separate pump
            </div>
            <div style={{ padding:"12px 14px", display:"flex", flexDirection:"column", gap:10 }}>

              {/* Rate — the pump-facing number, always front and center */}
              <div style={{ background:"linear-gradient(180deg,var(--warn-bg),#fff 70%)",
                border:"1.5px solid var(--warn-line)", borderRadius:8, padding:"10px 14px",
                position:"relative", overflow:"hidden",
                display:"flex", flexWrap:"wrap", justifyContent:"space-between", alignItems:"flex-start", gap:10 }}>
                <div style={{ position:"absolute", left:0, top:0, bottom:0, width:3, background:"var(--warn)" }} />
                <div>
                  <div style={{ fontSize:10, color:"var(--ink-3)", fontWeight:600, letterSpacing:"0.04em" }}>PUMP RATE</div>
                  <div className="num" style={{ fontSize:30, fontWeight:700, lineHeight:1.15, color:"var(--warn-ink)" }}>
                    {lipidPump ? fmt(lipidPump.rate, 1) : "—"}
                    <span style={{ fontSize:13, color:"var(--ink-3)", marginLeft:5, fontWeight:400 }}>mL/hr</span>
                  </div>
                  <div style={{ fontSize:11, color:"var(--ink-3)", marginTop:1 }}>
                    {fmt(calc.lipidBagVol,1)} mL/day · <span className="lipid-pump-hours">infusion {pumpHoursText(lipidPump)}</span>
                  </div>
                  {/* The same rate as lipid per kg per hour (TPN team,
                      2026-09-22), to 2 decimals and against the team's ceiling
                      (2026-09-28): red above 0.17 (D.lipidRateGrade); the amber at 0.13 went on 2026-11-18. Lipid only:
                      Vitalipid in the bag is not fat. */}
                  {lipidPerKg > 0 && (
                    <div className={`lipid-gkgh s-${sLipidGkgh}`} style={{ fontSize:12, fontWeight:600, marginTop:2,
                      color: sLipidGkgh === "crit" ? "var(--crit)" : sLipidGkgh === "warn" ? "var(--warn-ink)" : "var(--ink-2)" }}>
                      = <span className="num">{fmt(lipidGkgh, 2)}</span> g/kg/h
                      <span className="lipid-ceiling" style={{ fontWeight:400, color:"var(--ink-3)", marginLeft:6 }}>เพดาน {D.LIPID_GKGH.max}</span>
                    </div>
                  )}
                </div>
                <div>
                  {/* Any number of hours can be typed, besides the three chips
                      (TPN team, 2026-09-28) — see setLipidHoursTyped. */}
                  <NumField label="Infuse over" unit="h" value={lipidDripHours} onChange={setLipidHoursTyped} step={1} hint={`1–${D.PUMP_MAX_HOURS} h`} />
                  <div className="seg" style={{ padding:1 }}>
                    {[16, 20, 24].map(h => (
                      <button key={h} className={lipidDripHours === h ? "on" : ""} onClick={() => setLipidDripHours(h)}>{h}h</button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="s2-lip-row" style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, alignItems:"center" }}>
                <div>
                  {/* The dose, by concentration rather than brand (TPN team,
                      2026-09-28). The form still ticks the product on the KCMH
                      paper form's own list. */}
                  <NumField label="20% lipid" unit="g/kg/d" value={lipidPerKg} onChange={setLipidPerKg} step={0.1} />
                  <PresetChips values={[0.5, 1, 2, 3, 4]} current={lipidPerKg} onSelect={setLipidPerKg} />
                </div>
                {/* Tap to round the syringe to a whole mL/day; the dose is set
                    back from it, so the pump rate and g/kg/h above follow (Pp,
                    2026-11-06; D.lipidDoseAtWholeMl, never across 4.0 g/kg/d). */}
                <button type="button" className="lipid-vol-round" onClick={roundLipidToWholeMl}
                  disabled={!(lipidPerKg > 0 && wtKg > 0)}
                  title="แตะเพื่อปัดเป็น mL เต็ม แล้วคำนวณ g/kg/d ย้อนกลับ"
                  style={{ padding:"8px 10px", background:"var(--bg-2)", borderRadius:6, fontSize:12, border:"none",
                    textAlign:"left", font:"inherit", color:"inherit", width:"100%",
                    cursor: lipidPerKg > 0 && wtKg > 0 ? "pointer" : "default" }}>
                  <div style={{ color:"var(--ink-3)", fontSize:10, textTransform:"uppercase", letterSpacing:"0.04em" }}>Lipid volume</div>
                  <div className="num" style={{ fontWeight:700, fontSize:15, color:"var(--ink)" }}>
                    {lipidPerKg > 0 ? fmt(calc.solVol.lipidSMOF,1) : "—"} mL/day
                  </div>
                  <div style={{ color:"var(--ink-3)", fontSize:10, marginTop:1 }}>
                    {lipidPerKg > 0 ? `${fmt(calc.lipidG,1)} g/day` : ""}
                    {lipidPerKg > 0 && wtKg > 0 && <span style={{ marginLeft:6, color:"var(--brand-2)", fontWeight:600 }}>= {fmt(lipidPerKg*5,1)} mL/kg/d</span>}
                  </div>
                  {lipidPerKg > 0 && wtKg > 0 && !Number.isInteger(calc.solVol.lipidSMOF) && (
                    <div className="lipid-vol-round-hint" style={{ color:"var(--brand-2)", fontSize:10, marginTop:2 }}>แตะเพื่อปัดเป็น mL เต็ม</div>
                  )}
                </button>
                <div style={{ padding:"8px 10px", background:"var(--bg-2)", borderRadius:6, fontSize:12 }}>
                  <div style={{ color:"var(--ink-3)", fontSize:10, textTransform:"uppercase", letterSpacing:"0.04em" }}>+ Vitalipid N</div>
                  <div className="num" style={{ fontWeight:700, fontSize:15, color:"var(--ink)" }}>
                    {fmt(calc.vitalipidVol,1)} mL/day
                  </div>
                  <div style={{ color:"var(--ink-3)", fontSize:10, marginTop:1 }}>4 mL/kg (max 10)</div>
                </div>
              </div>

            </div>
          </div>
          </>)}

          {/* ══ Metric tiles — horizontal row ═══════════════════════════ */}
          <div className="metric-tiles-4" style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:8 }}>
            <Tile label="Energy (total)" value={calc.kcalKg} unit=" kcal/kg/d" target={tKcal} status={sKcal} statusAt={kcalStatusAt} decimals={0} max={180} />
            <Tile label="Protein" value={calc.proteinKg} unit=" g/kg/d" target={tPro} status={sPro} statusAt={proStatusAt} decimals={1} max={5.5} />
            <Tile label="Lipid (total)" value={calc.lipidKgTotal} unit=" g/kg/d" target={tLip} status={sLip} decimals={1} max={7} />
            <Tile label="NPC : Protein" value={calc.npeN} unit=" kcal/g AA" target={tNPE} status={sNPE} decimals={0} max={60} />
            {/* Peripheral range 0–900, the same threshold sOsm and the alert use
                (UP-C12, Praew 2026-09-17). A central line has no upper limit
                (Praew, 2026-09-28), so its tile shows the figure with no range.
                No route chosen yet grades as peripheral (see osmStatusAt). */}
            <Tile label="Osmolarity" value={calc.osm} unit=" mOsm/L" target={route!=="central" ? [0, D.OSM_PERIPHERAL_MAX] : null} status={sOsm} statusAt={osmStatusAt} decimals={0} max={1100} />
          </div>
          {/* A MEN feed is in none of these totals (since 2026-09-18), and Step
              2 says so — but the TPN team read the totals here as still
              counting it (2026-09-22), so it is said beside them too. */}
          {isMEN && calc.enVolTotal > 0 && (
            <div className="men-note" style={{ fontSize:11.5, color:"var(--ink-2)", padding:"6px 10px", background:"var(--bg-2)", borderRadius:6 }}>
              นม MEN (trophic) <span className="num">{fmt(calc.enVolPerKg, 0)}</span> mL/kg/d ไม่นับในค่ารวม — Energy, Protein, Lipid ด้านบน และ Na K Ca P ใน Step 4
            </div>
          )}

        </div></StepBody>
      </div>

      {/* ===== Step 4 — Electrolytes ===== */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h clickable" onClick={() => toggleStep(3)}>
          <Icon name="drop" size={14} color="var(--brand)" />
          Step 4 · Electrolytes
          {!openSteps.has(3) && (naCl + kCl + caPerKg + glycophosP) > 0 && (
            <div className="step-summary">
              {naCl > 0    && <span className="step-summary-chip">Na {fmt(calc.naKg,1)} mEq/kg</span>}
              {kCl > 0     && <span className="step-summary-chip">K {fmt(calc.kKg,1)} mEq/kg</span>}
              {caPerKg > 0 && <span className="step-summary-chip">Ca {caPerKg} mg/kg</span>}
              {glycophosP > 0 && <span className="step-summary-chip">P {fmt(glycophosP, 4)} mL/kg Glycophos</span>}
            </div>
          )}
          <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:"auto" }}>
            <div className={`step-dot ${stepStatus[3]}`} />
            <span style={{ fontSize:13, color:"var(--ink-3)" }}>{openSteps.has(3) ? "▲" : "▼"}</span>
          </div>
        </div>
        <StepBody open={openSteps.has(3)}><div className="card-b">
          <TwoCol>
            <div>
              {/* ── Na ── */}
              {/* Each salt shows its conversion to mL/kg/d. The mL the pharmacy
                  prepares (เตรียม) is not shown on this screen, which doctors and
                  nurses use (Pp, 2026-11-06); it is on the printed order's
                  "For Pharmacist Only" column. The split into what reaches the infant and what
                  stays in the line is calculated but not shown (Praew, 2026-09-28). */}
              <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05, marginBottom: 4 }}>Na (mEq/kg)</div>
              <SaltRow label={S.naCl.label} note={`${S.naCl.naMeqPerMl} mEq Na/mL`} perKg={naCl} onChange={setNaCl} wtKg={wtKg} />
              <PresetChips values={[1, 2, 3, 4]} current={naCl} onSelect={setNaCl} />
              {calc.solVol.naCl > 0 && (
                <div style={{ fontSize:10.5, color:"var(--brand-2)", paddingLeft:2, marginTop:1, marginBottom:3 }}>
                  {fmt(naCl, 1)} mEq Na/kg/d = {fmt(naCl / S.naCl.naMeqPerMl, 2)} mL/kg/d
                </div>
              )}

              {/* Acetate appears once S.naAcetate.acetateMeqPerMl is read off the
                  vial label (TPN team, 2026-09-28; Praew: wait for the label).
                  Until then it is null and nothing about acetate is shown. */}
              <SaltRow label={S.naAcetate.label} note={`metabolic acidosis · ${S.naAcetate.naMeqPerMl} mEq Na/mL${S.naAcetate.acetateMeqPerMl ? ` · acetate ${S.naAcetate.acetateMeqPerMl} mEq/mL` : ""}`} perKg={naAcet} onChange={setNaAcet} wtKg={wtKg} />
              <PresetChips values={[1, 2, 3, 4]} current={naAcet} onSelect={setNaAcet} />
              {calc.solVol.naAcet > 0 && (
                <div style={{ fontSize:10.5, color:"var(--brand-2)", paddingLeft:2, marginTop:1, marginBottom:3 }}>
                  {fmt(naAcet, 1)} mEq Na/kg/d = {fmt(naAcet / S.naAcetate.naMeqPerMl, 2)} mL/kg/d
                  {S.naAcetate.acetateMeqPerMl ? ` · acetate ${fmt(naAcet / S.naAcetate.naMeqPerMl * S.naAcetate.acetateMeqPerMl, 1)} mEq/kg/d` : ""}
                </div>
              )}

              {/* Entered as SODIUM (as on the KCMH worksheet), which is the
                  opposite of how phosphate is usually thought about: 1 mmol P/kg
                  means typing 2. The phosphate it delivers is therefore always
                  shown, even at 0, so "Glycophos 1" can't silently mean half
                  the intended P (2026-09-11 review, F7). */}
              {/* P per mL, as the K₂HPO₄ note below (TPN team, 2026-09-28). */}
              {/* Or typed as phosphorus, mg P/kg/d (Pp, 2026-11-06): the Na / P
                  buttons switch what the box and its chips are in, never the
                  dose. Whichever is typed, the other is shown on the line below. */}
              {/* key: a switch remounts the row, so a box still focused shows the
                  dose in the new unit, never the old number under the new label (Vera). */}
              <SaltRow key={glycophosBy}
                label={<>Glycophos® (ใส่เป็น {glycophosBy === "p" ? "P" : "Na"})
                  <span className="seg glycophos-by" style={{ padding:1, marginLeft:8, display:"inline-flex", verticalAlign:"middle" }}>
                    <button type="button" className={glycophosBy === "na" ? "on" : ""} onClick={() => setGlycophosBy("na")}>Na</button>
                    <button type="button" className={glycophosBy === "p" ? "on" : ""} onClick={() => setGlycophosBy("p")}>P</button>
                  </span></>}
                note={glycophosBy === "p"
                  ? `ใส่ mg P/kg · P ${S.glycophos.pMgPerMl} mg/mL (1 mmol) · ${S.glycophos.naMeqPerMl} mEq Na/mL`
                  : `ใส่ mEq Na/kg · ${S.glycophos.naMeqPerMl} mEq Na/mL · P ${S.glycophos.pMgPerMl} mg/mL (1 mmol)`}
                perKg={glycophosTyped} onChange={setGlycophosTyped} wtKg={wtKg}
                unit={glycophosBy === "p" ? "mg P/kg" : "mEq Na/kg"} />
              <PresetChips values={glycophosBy === "p" ? [15, 30, 45, 60] : [1, 2, 3, 4]} current={glycophosTyped} onSelect={setGlycophosTyped} />
              <div className="glycophos-p" style={{ fontSize:11.5, fontWeight:700, color: glycophosP > 0 ? "var(--brand-2)" : "var(--ink-3)", paddingLeft:2, marginTop:1 }}>
                {glycophosBy === "p"
                  ? <>→ Na {fmt(glycophosP * S.glycophos.naMeqPerMl, 2)} mEq/kg/d · P {fmt(glycophosP, 2)} mmol/kg/d</>
                  : <>→ P {fmt(glycophosP, 2)} mmol/kg/d = {fmt(glycophosP * S.glycophos.pMgPerMl, 0)} mg/kg/d</>}
              </div>
              {glycophosP > 0 && (
                <div style={{ fontSize:10.5, color:"var(--brand-2)", paddingLeft:2, marginTop:1, marginBottom:3 }}>
                  {glycophosBy === "p"
                    ? <>P {fmt(glycophosP * S.glycophos.pMgPerMl, 1)} mg/kg/d = {fmt(glycophosP, 2)} mL/kg/d · Na {fmt(glycophosP * S.glycophos.naMeqPerMl, 2)} mEq/kg/d</>
                    : <>{fmt(glycophosP * S.glycophos.naMeqPerMl, 1)} mEq Na/kg/d = {fmt(glycophosP, 2)} mL/kg/d · P {fmt(glycophosP * S.glycophos.pMgPerMl, 0)} mg/kg/d</>}
                </div>
              )}

              {/* ── K ── */}
              <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05, margin: "12px 0 4px" }}>K (mEq/kg)</div>
              <SaltRow label={S.kCl.label} note={`${S.kCl.kMeqPerMl} mEq K/mL`} perKg={kCl} onChange={setKCl} wtKg={wtKg} />
              <PresetChips values={[1, 2, 3, 4]} current={kCl} onSelect={setKCl} />
              {calc.solVol.kCl > 0 && (
                <div style={{ fontSize:10.5, color:"var(--brand-2)", paddingLeft:2, marginTop:1, marginBottom:3 }}>
                  {fmt(kCl, 1)} mEq K/kg/d = {fmt(kCl / S.kCl.kMeqPerMl, 2)} mL/kg/d
                </div>
              )}

              <SaltRow label="K₂HPO₄" note={`${S.k2hpo4.kMeqPerMl} mEq K/mL · P ${fmt(S.k2hpo4.pMgPerKMeq * S.k2hpo4.kMeqPerMl, 1)} mg/mL`} perKg={k2hpo4} onChange={setK2HPO4} wtKg={wtKg} />
              <PresetChips values={[1, 2, 3, 4]} current={k2hpo4} onSelect={setK2HPO4} />
              {calc.solVol.k2hpo4 > 0 && (
                <div style={{ fontSize:10.5, color:"var(--brand-2)", paddingLeft:2, marginTop:1, marginBottom:3 }}>
                  {fmt(k2hpo4, 1)} mEq K/kg/d = {fmt(k2hpo4 / S.k2hpo4.kMeqPerMl, 2)} mL/kg/d · P {fmt(k2hpo4 * S.k2hpo4.pMgPerKMeq, 0)} mg/kg/d
                </div>
              )}

              {/* ── Mg · Ca ── */}
              <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05, margin: "12px 0 4px" }}>Mg (mg/kg) · Ca (mg/kg)</div>
              {/* Typed in elemental mg/kg/d (Pp, 2026-10-28) and kept as mEq, the
                  unit the stock's mL is computed from (see mgMgPerKg). The chips
                  are ESPGHAN's mg bounds, close to the old 0.2 / 0.4 / 0.6 mEq. */}
              <SaltRow label="MgSO₄" unit="mg/kg/d"
                note={`${fmt(S.mgso4_10.mgMeqPerMl * D.MG_MG_PER_MEQ, 2)} mg Mg/mL (${S.mgso4_10.mgMeqPerMl} mEq/mL)`}
                perKg={mgMgPerKg} onChange={setMgFromMg} wtKg={wtKg} />
              <PresetChips values={[2.5, 5, 7.5]} current={mgMgPerKg} onSelect={setMgFromMg} />
              {mgPerKg > 0 && (
                <div style={{ fontSize:10.5, color:"var(--brand-2)", paddingLeft:2, marginTop:1, marginBottom:3 }}>
                  {fmt(mgMgPerKg, 2)} mg Mg/kg/d = {fmt(mgPerKg, 2)} mEq/kg/d
                </div>
              )}
              {/* KCMH compounds from 10% MgSO₄ only (Pp, 2026-10-27). */}
              <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:3, flexWrap:"wrap" }}>
                <span style={{ fontSize:10.5, color:"var(--ink-3)" }}>Vial 10%</span>
              </div>

              <SaltRow label={S.caGluconate.label} note={`Elemental Ca ${fmt(S.caGluconate.caMgPerMl, 1)} mg/mL · Ca:P ~1.7:1`} perKg={caPerKg} onChange={setCaPerKg} wtKg={wtKg} unit="mg/kg/d" />
              <PresetChips values={[32, 60, 80, 100]} current={caPerKg} onSelect={setCaPerKg} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Tile label="Sodium" value={calc.naTotalDelivered} unit=" mEq/kg/d" target={tNa} status={sNa} decimals={1} max={7} />
              <Tile label="Potassium" value={calc.kTotalDelivered} unit=" mEq/kg/d" target={tK} status={sK} decimals={1} max={4} />
              {/* K⁺ concentration of the finished bag, not a per-kg dose. A tile
                  since the TPN team missed it as a line of small text
                  (2026-09-22); graded by route since 2026-09-28. */}
              <Tile label="K⁺ in bag" value={calc.kMeqPerL} unit=" mEq/L" target={[0, kLim.warn]} status={sKConc} statusAt={kConcStatusAt} decimals={0} max={kBarMax} />
              <div className="k-conc-ref" style={{ marginTop:-4, fontSize:10.5, textAlign:"right", color:"var(--ink-3)" }}>
                {route ? kRouteLabel : "peripheral (no route yet)"}: {[`amber > ${kLim.warn}`, ...kBagLimitParts(kLim, "red >")].join(" · ")} mEq/L
              </div>
              {/* Mg in mg/kg/d, the unit it is typed and graded in (tMg), with
                  its mEq beside it. TPN only: EN_DB carries no Mg. */}
              <Tile label="Magnesium" value={mgMgPerKg} unit=" mg/kg/d" target={tMg} status={sMg} statusAt={mgStatusAt} decimals={2} max={12} />
              {mgPerKg > 0 && (
                <div className="mg-mgkg" style={{ marginTop:-4, fontSize:10.5, textAlign:"right", color:"var(--ink-3)" }}
                  title={`ESPGHAN/ESPEN/ESPR/CSPEN 2018 (Mihatsch): preterm, first days ${D.ESPGHAN_TARGETS.pn.electrolytes.mg.dol1.join("–")} mmol (${RT.TPN_TARGETS.mg(1).map(v => fmt(v, 1)).join("–")} mg)/kg/d; growing ${D.ESPGHAN_TARGETS.pn.electrolytes.mg.growing.join("–")} mmol (${RT.TPN_TARGETS.mg(D.FIRST_DAYS_LAST_DOL + 1).map(v => fmt(v, 1)).join("–")} mg)/kg/d; term ${D.ESPGHAN_TARGETS.pn.electrolytes.mg.term.join("–")} mmol (${RT.TPN_TARGETS.mg(1, 3000).map(v => fmt(v, 1)).join("–")} mg)/kg/d · 1 mmol Mg = 2 mEq`}>
                  = {fmt(mgPerKg, 2)} mEq/kg/d · TPN only
                </div>
              )}
              <Tile label="Calcium" value={calc.caKg} unit=" mg/kg/d" target={tCa} status={sCa} decimals={0} max={140} />
              <Tile label="Phosphorus" value={calc.pKg} unit=" mg/kg/d" target={tP} status={sP} decimals={0} max={90} />
              <Tile label={caPTpnOnly ? "Ca:P ratio (TPN)" : "Ca:P ratio"} value={caPTpnOnly ? mineral.tpnCaP : calc.caP} unit=":1 (mass)" target={tCaP} status={sCaP} decimals={2} max={2.5} />
            </div>
          </TwoCol>
        </div></StepBody>
      </div>

      {/* ===== Step 5 — Vitamins, Trace Elements, Heparin ===== */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h clickable" onClick={() => toggleStep(4)}>
          <Icon name="info" size={14} color="var(--brand)" />
          Step 5 · Vitamins · Trace Elements · Heparin
          {!openSteps.has(4) && (
            <div className="step-summary">
              {/* The dose, only when there is a bag to give it in (Vera): a No
                  TPN day leaves both ticked and gives neither. */}
              {calc.soluvitVol    > 0 && <span className="step-summary-chip">Soluvit {S.soluvit.mlPerKg} mL/kg</span>}
              {calc.peditrace_vol > 0 && <span className="step-summary-chip">Peditrace {S.peditrace.mlPerKg} mL/kg</span>}
              {znPerKg > 0 && <span className="step-summary-chip">ZnSO₄ {znPerKg} mg Zn/kg</span>}
              {/* Step 5 starts folded, so off target is said here too: above it is yesterday's
                  ZnSO₄ on the day PMA reaches 37 weeks (Vera, 2026-12-30). */}
              {znLow && <span className="step-summary-chip zn-low-chip" style={{ color:"var(--warn-ink)", background:"var(--warn-bg)" }}>Zinc {fmt(znPerKgTotal, 2)} · ยังไม่ถึงเป้า {znGoal} mg/kg/d</span>}
              {znHigh && <span className="step-summary-chip zn-high-chip" style={{ color:"var(--warn-ink)", background:"var(--warn-bg)" }}>Zinc {fmt(znPerKgTotal, 2)} · เกินเป้า {znGoal} mg/kg/d</span>}
              {znMgPerL > D.ZN_BAG_MAX_MG_L && <span className="step-summary-chip zn-conc-chip" style={{ color:"var(--warn-ink)", background:"var(--warn-bg)" }}>Zinc ในถุง {fmt(znMgPerL, 1)} mg/L · เกิน max {D.ZN_BAG_MAX_MG_L}</span>}
              <span className="step-summary-chip">Heparin {heparinUmL} U/mL</span>
            </div>
          )}
          <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:"auto" }}>
            <div className={`step-dot ${stepStatus[4]}`} />
            <span style={{ fontSize:13, color:"var(--ink-3)" }}>{openSteps.has(4) ? "▲" : "▼"}</span>
          </div>
        </div>
        <StepBody open={openSteps.has(4)}><div className="card-b">
          <TwoCol>
            <div>
              <div className="sub-h">5. Multivitamin</div>
              <Chk label="Soluvit N® (water-soluble vitamins)" value={inclSoluvit} onChange={setInclSoluvit}
                hint={!inclSoluvit ? "Not included" : !(calc.soluvitVol > 0) ? "ไม่มีถุง TPN วันนี้ — ไม่ได้ให้" : `${S.soluvit.mlPerKg} mL/kg/day (max ${S.soluvit.maxMl} mL/day) · add to aqueous PN`} />

              <div className="sub-h" style={{ marginTop: 14 }}>6. Trace Elements</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <Chk label={`Peditrace (Zn ${S.peditrace.znMgPerMl * 1000} µg/mL)`} value={inclPeditrace} onChange={setInclPeditrace}
                  hint={!inclPeditrace ? "Not included" : !(calc.peditrace_vol > 0) ? "ไม่มีถุง TPN วันนี้ — ไม่ได้ให้" : `${S.peditrace.mlPerKg} mL/kg/day (max ${S.peditrace.maxMl} mL/day) · add to aqueous PN`} />
                {/* ZnSO₄ on top of Peditrace — the KCMH paper form's "ZnSO₄
                    (Additional to the above)" line, dosed in mg of ELEMENTAL
                    zinc per kg like every additive (TPN team + Praew,
                    2026-09-22). Not on Center Point: its packet has no slot. */}
                {!centerPoint && (
                  <NumField label="ZnSO₄ (เพิ่มจาก Peditrace)" unit="mg Zn/kg/d" value={znPerKg} onChange={setZnPerKg} step={0.05}
                    hint={znPerKg > 0
                      ? `elemental Zn · = ${fmt(calc.znSO4_mg, 2)} mg/day ถึงผู้ป่วย`
                      : "elemental Zn · ไม่ให้เพิ่ม = เว้นว่าง"} />
                )}
                {(calc.znTotal_mg > 0 || znLow) && (
                  <div className="zn-total" style={{ fontSize:12, padding:"6px 10px", borderRadius:6,
                    background: calc.znTotal_mg > D.MAX_ZN_MG_DAY ? "var(--crit-bg)" : "var(--bg-2)",
                    color: calc.znTotal_mg > D.MAX_ZN_MG_DAY ? "var(--crit)" : "var(--ink-2)" }}>
                    Zinc รวม <strong className="num">{fmt(calc.znTotal_mg, 2)} mg/day</strong> = <span className="num">{fmt(wtKg > 0 ? calc.znTotal_mg / wtKg : 0, 2)}</span> mg/kg/d
                    <div style={{ fontSize:10.5, color:"var(--ink-3)" }}>
                      Peditrace <span className="num">{fmt(calc.znPeditrace_mg, 2)}</span> + ZnSO₄ <span className="num">{fmt(calc.znSO4_mg, 2)}</span> · max {D.MAX_ZN_MG_DAY} mg/day
                    </div>
                    {tZn && (
                      <div className="zn-target" style={{ marginTop:4, color: znLow || znHigh ? "var(--warn-ink)" : "var(--ink-2)" }}>
                        เป้า zinc ทาง PN (ไม่นับนม) {znFor}: <span className="num">{znGoal}</span> mg/kg/d{znLow ? " · ยังไม่ถึงเป้า" : znHigh ? (znPerKg > 0 ? " · เกินเป้า ลด ZnSO₄ ได้" : " · เกินเป้า") : ""}{znLow && centerPoint ? " · packet ไม่มีช่อง ZnSO₄" : ""}
                      </div>
                    )}
                    {znAdd > 0 && !centerPoint && (
                      <button type="button" className="btn sm zn-add" style={{ marginTop:6 }} onClick={() => setZnPerKg(znAdd)}>
                        {znPerKg > 0 ? "ปรับ ZnSO₄ เป็น" : "ใส่ ZnSO₄"} {znAdd} mg Zn/kg/d
                      </button>
                    )}
                    {znAddMgPerL > D.ZN_BAG_MAX_MG_L && !centerPoint && znMgPerL <= D.ZN_BAG_MAX_MG_L && (
                      <div className="zn-add-conc" style={{ marginTop:4, color:"var(--warn-ink)" }}>
                        ถ้าใส่เท่านี้ zinc ในถุงจะขึ้นเป็น <span className="num">{fmt(znAddMgPerL, 1)}</span> mg/L เกิน max {D.ZN_BAG_MAX_MG_L} mg/L · เสี่ยงตกตะกอน ให้ใส่น้อยลงหรือเพิ่ม volume
                      </div>
                    )}
                    {znMgPerL > D.ZN_BAG_MAX_MG_L && (
                      <div className="zn-conc" style={{ marginTop:4, color:"var(--warn-ink)" }}>
                        Zinc ในถุง <span className="num">{fmt(znMgPerL, 1)}</span> mg/L เกิน max {D.ZN_BAG_MAX_MG_L} mg/L · เสี่ยงตกตะกอน {znPerKg > 0 ? "ให้ลด ZnSO₄ หรือเพิ่ม volume" : "ให้เพิ่ม volume"}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="sub-h" style={{ marginTop: 14 }}>7. Heparin</div>
              {/* Units from the PREPARED volume, as the mL beside them are
                  (solVol.heparin, sheet G51) — with dead space the two halves
                  of this hint used to disagree (UP-C13). */}
              <NumField label="Heparin" unit="U/mL" value={heparinUmL} onChange={setHeparinUmL} step={0.5}
                hint={`Normal 0.5–${D.HEPARIN_USUAL_MAX_U_ML} U/mL · total ${fmt(heparinUmL * calc.preparedVol, 0)} U/day`} />
            </div>

            <div style={{ background: "var(--bg-2)", borderRadius: 8, padding: "16px", display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="sub-h" style={{ marginTop: 0 }}>Additives Summary</div>
              <MiniReadout label="Vitalipid N Infant (fat-sol.)" value={fmt(calc.vitalipidVol, 1)} unit="mL/day"
                color="var(--brand-2)" />
              <MiniReadout label="Soluvit N (water-sol.)" value={calc.soluvitVol > 0 ? S.soluvit.mlPerKg : "—"} unit={calc.soluvitVol > 0 ? "mL/kg/day" : ""}
                color={calc.soluvitVol > 0 ? "var(--brand-2)" : "var(--ink-3)"} />
              <MiniReadout label="Peditrace" value={calc.peditrace_vol > 0 ? S.peditrace.mlPerKg : "—"} unit={calc.peditrace_vol > 0 ? "mL/kg/day" : ""}
                color={calc.peditrace_vol > 0 ? "var(--brand-2)" : "var(--ink-3)"} />
              <MiniReadout label="Heparin" value={heparinUmL} unit="U/mL" />
              <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 6, background: "var(--surface)", fontSize: 11, color: "var(--ink-3)", borderTop: "1px solid var(--line-2)" }}>
                Vitalipid → <strong>lipid bag</strong><br/>
                Soluvit + Peditrace → <strong>aqueous PN bag</strong><br/>
                Heparin 0.5–{D.HEPARIN_USUAL_MAX_U_ML} U/mL → <strong>aqueous PN bag</strong>
              </div>
            </div>
          </TwoCol>
        </div></StepBody>
      </div>

      {/* ===== Step 6 — Enteral Supplements ===== */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h clickable" onClick={() => toggleStep(6)}>
          <Icon name="info" size={14} color="var(--brand)" />
          Step 6 · Enteral Supplements
          {!openSteps.has(6) && (suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0) && (
            <div className="step-summary">
              {suppVitD   > 0  && <span className="step-summary-chip">Vit D {suppVitD} IU/kg</span>}
              {suppCa     > 0  && <span className="step-summary-chip">Ca {suppCa} mg/kg</span>}
              {suppPO4    > 0  && <span className="step-summary-chip">PO₄ {suppPO4} mg/kg</span>}
              {suppMTV         && <span className="step-summary-chip">MTV ✓</span>}
              {suppFerdek > 0  && <span className="step-summary-chip">Fe {suppFerdek} mg/kg</span>}
            </div>
          )}
          <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:"auto" }}>
            <div className={`step-dot ${(suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0) ? "done" : "empty"}`} />
            <span style={{ fontSize:13, color:"var(--ink-3)" }}>{openSteps.has(6) ? "▲" : "▼"}</span>
          </div>
        </div>
        <StepBody open={openSteps.has(6)}><div className="card-b">
          <div className="guidelines-grid">
            {/* ── Left column ── */}
            <div>

              {/* Munti-vim Drop */}
              <div className="sub-h">Multivitamin — Munti-vim Drop</div>
              <Chk label="Munti-vim Drop 1 mL/day" value={suppMTV} onChange={setSuppMTV}
                hint="Vit D3 400 IU · Vit A 2000 IU · B1/B2/B3/B6/B12 · Vit C 40 mg · 1 mL/day · ให้พร้อมอาหาร" />

              {/* Iron */}
              <div className="sub-h" style={{ marginTop: 14 }}>Iron (oral)</div>
              <div className="field" style={{ marginBottom: 6 }}>
                <label>ผลิตภัณฑ์</label>
                <select className="sel" style={{ height: 38 }} value={suppFeType} onChange={e => setSuppFeType(e.target.value)}>
                  {Object.entries(D.SUPP_DB).filter(([,v]) => v.category === "fe").map(([k,v]) =>
                    <option key={k} value={k}>{v.label} · {v.fe_mg_per_ml} mg elem Fe/mL</option>
                  )}
                </select>
              </div>
              <NumField label="Iron" unit="mg/kg/day elem Fe" value={suppFerdek} onChange={setSuppFerdek} step={0.5}
                hint={(() => {
                  const prod = D.SUPP_DB[suppFeType];
                  const totalMg = suppFerdek * wtKg;
                  const vol = prod && totalMg > 0 ? totalMg / prod.fe_mg_per_ml : 0;
                  return suppFerdek > 0 && wtKg > 0
                    ? `= ${fmt(totalMg, 1)} mg elem Fe/day · ${fmt(vol, 2)} mL/day (${prod?.label})`
                    : `ESPGHAN 2022: ${D.ESPGHAN_TARGETS.en.fe.range.join("–")} mg/kg/day · เริ่มอายุ 2–4 สัปดาห์`;
                })()} />
              <PresetChips values={[2, 3, 4]} current={suppFerdek} onSelect={setSuppFerdek} />

            </div>

            {/* ── Right column ── */}
            <div>

              {/* Calcium */}
              <div className="sub-h">Calcium (oral)</div>
              <div className="field" style={{ marginBottom: 6 }}>
                <label>ผลิตภัณฑ์</label>
                <select className="sel" style={{ height: 38 }} value={suppCaType} onChange={e => setSuppCaType(e.target.value)}>
                  {Object.entries(D.SUPP_DB).filter(([,v]) => v.category === "ca").map(([k,v]) =>
                    <option key={k} value={k}>{v.label} — {v.ca_mg_per_unit} mg elem Ca/tab</option>
                  )}
                </select>
              </div>
              <NumField label="ปริมาณ elem Ca" unit="mg/kg/day" value={suppCa} onChange={setSuppCa} step={10}
                hint={(() => {
                  const prod = D.SUPP_DB[suppCaType];
                  const totalMg = suppCa * wtKg;
                  const tabs = prod && totalMg > 0 ? totalMg / prod.ca_mg_per_unit : 0;
                  return suppCa > 0 && wtKg > 0
                    ? `= ${fmt(totalMg, 0)} mg/day · ${fmt(tabs, 2)} tab/day (${prod?.label})`
                    : `ESPGHAN 2022 target: ${RT.ENTERAL_TARGETS.ca().join("–")} mg/kg/day · ${D.SUPP_DB[suppCaType]?.note || ""}`;
                })()} />
              <PresetChips values={[50, 80, 100, 120]} current={suppCa} onSelect={setSuppCa} />

              {/* Phosphate */}
              <div className="sub-h" style={{ marginTop: 14 }}>Phosphate (oral)</div>
              <div className="field" style={{ marginBottom: 6 }}>
                <label>ผลิตภัณฑ์</label>
                <select className="sel" style={{ height: 38 }} value={suppPO4Type} onChange={e => setSuppPO4Type(e.target.value)}>
                  {Object.entries(D.SUPP_DB).filter(([,v]) => v.category === "po4").map(([k,v]) =>
                    <option key={k} value={k}>{v.label} · {v.unitVol} mL = {fmt(v.po4_mg_per_ml * v.unitVol, 0)} mg P</option>
                  )}
                </select>
              </div>
              <NumField label="ปริมาณ elem P" unit="mg/kg/day" value={suppPO4} onChange={setSuppPO4} step={5}
                hint={(() => {
                  const prod = D.SUPP_DB[suppPO4Type];
                  const totalMg = suppPO4 * wtKg;
                  const vol = prod && totalMg > 0 ? totalMg / prod.po4_mg_per_ml : 0;
                  return suppPO4 > 0 && wtKg > 0
                    ? `= ${fmt(totalMg, 1)} mg/day (${fmt(totalMg / 31, 2)} mmol) · ${fmt(vol, 1)} mL/day (${prod?.label})`
                    : `ESPGHAN 2022 target: ${D.ESPGHAN_TARGETS.en.p.range.join("–")} mmol/kg/day (~${D.ESPGHAN_TARGETS.en.p.mgPerKg.join("–")} mg/kg/day) · ${D.SUPP_DB[suppPO4Type]?.note || ""}`;
                })()} />
              <PresetChips values={[30, 40, 60]} current={suppPO4} onSelect={setSuppPO4} />
              {/* Nutrition Unit AUG2026 slide 8 — oral Ca and P bind each other in the
                  gut lumen, so the doses have to be separated in time, not just totalled. */}
              {suppCa > 0 && suppPO4 > 0 && (
                <div style={{ fontSize: 10.5, color: "var(--warn)", marginTop: 3, display: "flex", alignItems: "flex-start", gap: 4 }}>
                  <span style={{ display: "inline-flex", marginTop: 1 }}><Icon name="warn" size={12} stroke={2.2} /></span>
                  ให้ทั้ง Ca และ P — บริหารยาคนละเวลา หรือห่างกันอย่างน้อย 1 ชั่วโมง
                </div>
              )}

              {/* Vitamin D */}
              <div className="sub-h" style={{ marginTop: 14 }}>Vitamin D drops</div>
              <NumField label="Vitamin D" unit="IU/kg/day" value={suppVitD} onChange={setSuppVitD} step={100}
                hint={suppVitD > 0 && wtKg > 0
                  ? `= ${fmt(suppVitD * wtKg, 0)} IU/day · ESPGHAN 2022: ${D.ESPGHAN_TARGETS.en.vitD.range.join("–")} IU/kg`
                  : `ESPGHAN 2022: ${D.ESPGHAN_TARGETS.en.vitD.range.join("–")} IU/kg/day`} />
              <PresetChips values={[400, 500, 600, 700]} current={suppVitD} onSelect={setSuppVitD} suffix=" IU/kg" />
              {/* Munti-vim is a fixed 1 mL/day, so its D3 is 400 IU/DAY — not
                  400 IU/kg/day. It used to be added per kg ((suppVitD + 400) ×
                  wtKg), which overstated the total for every infant above 1 kg
                  (2.5 kg on 400 IU/kg: 2000 IU/day shown for a real 1400) and
                  understated it below 1 kg — in the one line whose job is to
                  stop a vitamin D overdose. The printed form and the copied
                  order were always right; only this warning was wrong. */}
              {suppMTV && suppVitD > 0 && (
                <div className="vitd-total" style={{ fontSize: 10.5, color: "var(--warn)", marginTop: 3, display: "flex", alignItems: "flex-start", gap: 4 }}>
                  <span style={{ display: "inline-flex", marginTop: 1 }}><Icon name="warn" size={12} stroke={2.2} /></span>
                  Munti-vim มี D3 400 IU อยู่แล้ว — รวมเป็น {fmt(suppVitD * wtKg + 400, 0)} IU/day
                </div>
              )}

              {/* Summary */}
              {(suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0) && (
                <div style={{ marginTop: 14, padding: "12px 14px", background: "var(--brand-bg)",
                  border: "1px solid var(--brand-line)", borderRadius: 8 }}>
                  <div style={{ fontSize: 11, color: "var(--ink-3)", fontWeight: 600,
                    textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
                    Supplement order / day
                  </div>
                  {suppMTV && (
                    <MiniReadout label="Munti-vim Drop" value="1" unit="mL/day" color="var(--brand-2)" />
                  )}
                  {suppVitD > 0 && wtKg > 0 && (
                    <MiniReadout label="Vitamin D" value={`${fmt(suppVitD * wtKg, 0)} IU`} unit="/day" color="var(--brand-2)" />
                  )}
                  {suppCa > 0 && wtKg > 0 && (() => {
                    const prod = D.SUPP_DB[suppCaType];
                    const tabs = prod ? (suppCa * wtKg) / prod.ca_mg_per_unit : 0;
                    return <MiniReadout label={`Ca · ${prod?.label}`}
                      value={`${fmt(suppCa * wtKg, 0)} mg`}
                      unit={`→ ${fmt(tabs, 2)} tab/day`} color="var(--brand-2)" />;
                  })()}
                  {suppPO4 > 0 && wtKg > 0 && (() => {
                    const prod = D.SUPP_DB[suppPO4Type];
                    const vol = prod ? (suppPO4 * wtKg) / prod.po4_mg_per_ml : 0;
                    return <MiniReadout label={`PO₄ · ${prod?.label}`}
                      value={`${fmt(suppPO4 * wtKg, 1)} mg`}
                      unit={`→ ${fmt(vol, 1)} mL/day`} color="var(--brand-2)" />;
                  })()}
                  {suppFerdek > 0 && wtKg > 0 && (() => {
                    const prod = D.SUPP_DB[suppFeType];
                    const vol = prod ? (suppFerdek * wtKg) / prod.fe_mg_per_ml : 0;
                    return <MiniReadout label={`Fe · ${prod?.label}`}
                      value={`${fmt(suppFerdek * wtKg, 1)} mg`}
                      unit={`→ ${fmt(vol, 2)} mL/day`} color="var(--brand-2)" />;
                  })()}
                </div>
              )}

            </div>
          </div>

          {/* ── Ca · PO₄ · Ca:P summary ─────────────────────────────────
              Oral supplement on its own, then combined with the Ca/PO₄ the
              baby is already getting from TPN and from the feed. Step 4's
              tiles only ever show TPN+EN, so without this the oral dose is
              invisible to the ratio the order is actually judged on. */}
          {(mineral.hasOral || mineral.hasIV) && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line-2)" }}>
              {/* text-transform off: .sub-h uppercases, which would render the
                  element symbols as "CA" / "PO₄" / "CA:P" */}
              <div className="sub-h" style={{ marginTop: 0, textTransform: "none", letterSpacing: "0.02em", fontSize: 12 }}>
                สรุป Ca · PO₄ · Ca:P ratio
              </div>

              {/* Source breakdown — everything per kg/day, elemental */}
              <div style={{ border: "1px solid var(--line-2)", borderRadius: 8, overflow: "hidden", marginBottom: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 0.9fr", gap: 6,
                  padding: "7px 10px", background: "var(--bg-2)", fontSize: 10.5, color: "var(--ink-3)",
                  fontWeight: 600, letterSpacing: "0.03em" }}>
                  <span>แหล่ง</span>
                  <span style={{ textAlign: "right" }}>Ca</span>
                  <span style={{ textAlign: "right" }}>PO₄</span>
                  <span style={{ textAlign: "right" }}>Ca:P</span>
                </div>
                <CaPRow label="TPN (IV)"        ca={mineral.tpnCa}  p={mineral.tpnP}  ratio={mineral.tpnCaP} />
                {(mineral.enCa > 0 || mineral.enP > 0) &&
                  <CaPRow label="EN (นม)" ca={mineral.enCa} p={mineral.enP} ratio={null} />}
                <CaPRow label="Oral supplement" ca={mineral.oralCa} p={mineral.oralP} ratio={mineral.oralCaP} highlight />
                <CaPRow label="รวมทั้งหมด"      ca={mineral.totCa}  p={mineral.totP}  ratio={mineral.totCaP} total />
                <div style={{ padding: "6px 10px", fontSize: 10, color: "var(--ink-4)", background: "var(--bg-2)" }}>
                  หน่วย mg/kg/day (elemental) · Ca:P = mass ratio
                  {!mineral.hasIV && " · ยังไม่มี Ca/PO₄ จาก TPN หรือนม"}
                </div>
              </div>

              {/* Combined intake vs. target — the number the order is judged on */}
              <div style={{ fontSize: 11, color: "var(--ink-3)", fontWeight: 600, marginBottom: 6 }}>
                รวม TPN + EN + oral supplement · เทียบเป้าหมาย
                <span style={{ fontWeight: 400, color: "var(--ink-4)" }}>
                  {" "}({calc.useEnteralTargets ? "ESPGHAN 2022 enteral" : "ESPGHAN 2018 parenteral"})
                </span>
              </div>
              <div className="capo4-tiles">
                <Tile label="Calcium (total)"   value={mineral.totCa}  unit=" mg/kg/d"   target={tCa}  status={sTotCa}  decimals={0} max={220} />
                <Tile label="Phosphate (total)" value={mineral.totP}   unit=" mg/kg/d"   target={tP}   status={sTotP}   decimals={0} max={130} />
                <Tile label="Ca:P ratio (total)" value={mineral.totCaP} unit=":1 (mass)" target={caPTpnOnly ? null : tCaP} status={sTotCaP} decimals={2} max={2.5} exact />
              </div>
              {mineral.oralCa > 0 && mineral.oralP === 0 && (
                <div style={{ fontSize: 10.5, color: "var(--warn)", marginTop: 8, display: "flex", alignItems: "flex-start", gap: 4 }}>
                  <span style={{ display: "inline-flex", marginTop: 1 }}><Icon name="warn" size={12} stroke={2.2} /></span>
                  ให้ Ca ทางปากโดยไม่มี PO₄ — ตรวจสอบ ratio รวมก่อนสั่ง
                </div>
              )}
            </div>
          )}
        </div></StepBody>
      </div>

      {/* Remaining / Over-plan fluid (Pp, 2026-12-18: the ward asked for it at the
          bottom, under Step 6 and above the alerts, not in Step 1). Same box, same
          tones (FLUID_TONE), same words as before. Over the plan by 1–10 mL/d is a
          caution in the warn palette, not the brand tint "Remaining" has (Praew,
          2026-09-22), over by more than 10 stays critical, within ±1 is on target;
          the words say which target (TPN team, 2026-09-28: "Over target" could be
          read as over the bottle). */}
      <div className="fluid-remaining" style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 8,
        background: FLUID_TONE[fluidTone].bg,
        border: `1px solid ${FLUID_TONE[fluidTone].line}`,
        boxShadow: FLUID_TONE[fluidTone].stripe ? `inset 3px 0 0 ${FLUID_TONE[fluidTone].stripe}` : undefined,
        display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 4 }}>
        <div style={{ fontSize: 11, color: "var(--ink-3)", fontWeight: 500, textTransform: "uppercase", letterSpacing: 0.05 }}>
          {fluidTone === "warn" || fluidTone === "crit" ? "สารน้ำเกินแผน" : "Remaining"}
        </div>
        <div className="num" style={{ fontSize: 26, fontWeight: 500,
          color: FLUID_TONE[fluidTone].ink,
          letterSpacing: "-0.02em" }}>
          {calc.remaining >= 0 ? "" : "+"}{fmt(Math.abs(calc.remaining), 1)}<span style={{ fontSize: 12, color: "var(--ink-3)", marginLeft: 4 }}>mL/d {calc.remaining < 0 ? "over" : "left"}</span>
        </div>
        <div style={{ fontSize: 11, color: "var(--ink-3)" }}>
          Plan <span className="num">{fmt(fluidTargetPerKg * wtKg, 0)}</span> · Prescribed <span className="num">{fmt(calc.prescribedFluid, 0)}</span> mL/d
        </div>
      </div>

      {/* ===== Energy distribution + Alerts + Save ===== */}
      <div className="calc-bottom" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 280px", gap: 14 }}>
        <div className="card">
          <div className="card-h">
            <Icon name="info" size={14} color="var(--brand)" />
            Energy distribution
            <span className="h-meta">{fmt(calc.kcalKg, 0)} kcal/kg/d</span>
          </div>
          <div className="card-b">
            <KcalBar cho={calc.kcalChoPct} pro={calc.kcalProtPct} fat={calc.kcalFatPct} />
            <div className="kcal-legend" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", marginTop: 14, gap: 10 }}>
              <KcalLegend color="oklch(75% 0.13 80)" label="CHO" pct={calc.kcalChoPct} target="45–55%" />
              <KcalLegend color="oklch(55% 0.13 155)" label="Protein" pct={calc.kcalProtPct} target="10–15%" />
              <KcalLegend color="oklch(60% 0.11 25)" label="Fat" pct={calc.kcalFatPct} target="35–45%" />
            </div>
            <div style={{ marginTop: 12, borderTop: "1px solid var(--line-2)", paddingTop: 10, display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--ink-3)" }}>
              <span>TPN <span className="num" style={{ color: "var(--ink)" }}>{fmt(calc.tpnKcal, 0)}</span></span>
              <span>EN <span className="num" style={{ color: "var(--ink)" }}>{fmt(calc.enKcal, 0)}</span>
                {isMEN && calc.enVolTotal > 0 && <span style={{ marginLeft: 4 }}>(MEN — not counted)</span>}</span>
              <span>EN share <span className="num" style={{ color: "var(--ink)" }}>{calc.totalKcal > 0 ? fmt(calc.enKcal / calc.totalKcal * 100, 0) : 0}%</span></span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <Icon name="bell" size={14} color="var(--brand)" />
            Active alerts
            <span className="h-meta">{alerts.length} flagged</span>
          </div>
          <div className="card-b">
            {alerts.length === 0 ?
            <div className="alert-row info">
                <div className="ico"><Icon name="check" size={12} color="#fff" /></div>
                <div><div className="title">No safety flags</div><div className="body">Nothing to confirm. A tile in amber is outside its target range.</div></div>
              </div> :
            sortClinicalAlerts(alerts).map((a, i) =>
            <div key={i} className={`alert-row ${a.level}`}>
                <div className="ico">{a.level === "crit" ? "!" : "!"}</div>
                <div style={{ flex: 1 }}>
                  <div className="title">{a.title}</div>
                  <div className="body">{a.body}</div>
                  <div className="meta">Ref: {a.ref}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-h"><Icon name={scratch ? "calc" : "save"} size={14} color="var(--brand)" /> {scratch ? "ผลคำนวณ · คัดลอก" : "Save Order"}</div>
          <div className="card-b">
            {scratch && (
              <div className="scratch-note" role="note" style={{ fontSize: 11.5, lineHeight: 1.55, marginBottom: 10,
                padding: "8px 10px", borderRadius: 6, background: "var(--warn-bg)", color: "var(--warn)",
                border: "1px solid var(--warn-line)" }}>
                <strong style={{ fontWeight: 700 }}>Calculator — ไม่บันทึกลง Google Sheets</strong>
                <div style={{ fontWeight: 400 }}>
                  ไม่ผูกกับผู้ป่วยรายใด ไม่มีใน Daily log และไม่พิมพ์ใบสั่ง TPN —
                  ปิดหน้านี้แล้วตัวเลขทั้งหมดจะหายไป
                </div>
              </div>
            )}
            {/* D5 (Pp, 2026-09-24): a nurse computes; a prescriber saves. Said
                where the Save and Submit buttons would have been. */}
            {ordersReadOnly && (
              <div className="nurse-readonly-note" role="note" style={{ fontSize: 11.5, lineHeight: 1.55, marginBottom: 10,
                padding: "8px 10px", borderRadius: 6, background: "var(--bg-2)", color: "var(--ink-2)",
                border: "1px solid var(--line)" }}>
                <strong style={{ fontWeight: 700 }}>พยาบาล: ใช้ Calculator คำนวณได้ — บันทึกและ Submit ใบสั่งทำโดยแพทย์</strong>
                <div>บันทึก I/O ประจำวันที่ Dashboard › I/O ประจำวัน · พิมพ์ได้เฉพาะคำสั่งที่แพทย์บันทึกแล้ว</div>
              </div>
            )}
            <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginBottom: 10 }}>
              <span className="num">{scratch ? "ไม่ผูกกับผู้ป่วย" : (D.patientName(patient) || "—")}</span> · DOL <span className="num">{dol}</span> · {curWtG > 0 ? `${curWtG}g` : `ยังไม่ได้ใส่น้ำหนัก${standInWtG > 0 ? ` (คิดจาก ${wtG}g)` : ""}`}{curWtG > 0 && usingBirthWeight && <> (calc. at birth weight {wtG}g)</>}{curWtG > 0 && tpnWtManual && <> (calc. weight {tpnWtHeld ? "kept from the last order" : "set manually"}: {wtG}g)</>} · {route === "central" ? "Central" : route === "peripheral" ? "Peripheral" : "no route"}
            </div>
            {/* Whom to call about this order (TPN team, 2026-09-22) — the same
                name the printed form carries (savedByOf). */}
            {!centerPoint && !scratch && savedEntryId && savedMeta?.by && (
              <div className="saved-by" style={{ fontSize: 11.5, color: "var(--ink-3)", marginBottom: 10 }}>
                บันทึกโดย <span style={{ color: "var(--ink-2)", fontWeight: 600 }}>{savedMeta.by}</span> · {savedAtLabelOf(savedMeta.at)}
              </div>
            )}

            {/* A test patient's order is never printed (Pp, 2026-11-14). */}
            {trialOrder && !testInfant && (
              <div className="trial-no-print" style={{ fontSize: 11.5, color: "var(--warn)", fontWeight: 600, marginBottom: 8 }}>
                ● {TRIAL_NO_PRINT_TEXT}
              </div>
            )}
            {testInfant && !centerPoint && !scratch && (
              <div className="test-no-print" style={{ fontSize: 11.5, color: "var(--warn)", fontWeight: 600, marginBottom: 8 }}>
                ● {TEST_NO_PRINT_TEXT}
              </div>
            )}
            {/* Saved-state indicator — Print/Submit need a saved, unchanged form */}
            {savedEntryId && dirty && (
              <div style={{ fontSize: 11.5, color: "var(--warn)", fontWeight: 600, marginBottom: 8 }}>
                ● มีการแก้ไขที่ยังไม่ได้บันทึก{trialOrder ? "" : " — พิมพ์ได้หลังบันทึก"}
              </div>
            )}
            {/* Saved and unchanged, but still held back (see printable). The
                no-volume case has its own line by the Save button. */}
            {!centerPoint && (!noTpnOn || noTpnSheet) && savedEntryId && !dirty && !printable && !routeMissing && !noTpnUnticked && !zeroVolumeBag && !kOverMax && !bagOverBottle && !bagOverfull && !stockAtZeroMl && !feedsOverMax && !feedsIrregular && !feedUnknown && !tpnWtOutOfRange && (
              <div className="print-blocked" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                ● {printBlockMessage("ก่อนพิมพ์")}
                {!pendingSave && dosingWeightChanged && (
                  <div style={{ fontWeight: 400 }}>
                    บันทึกไว้ที่ <span className="num">{fmt(savedDosingWt.g, 0)}</span> g · ตอนนี้ <span className="num">{fmt(wtG, 0)}</span> g
                  </div>
                )}
                {!pendingSave && !dosingWeightChanged && uncoveredCritical.length > 0 && (
                  <div style={{ fontWeight: 400 }}>{uncoveredCritical.join(" · ")}</div>
                )}
                {heldChanges && (
                  <div className="held-changes" style={{ fontWeight: 400, color: "var(--ink)", marginTop: 4 }}>
                    {heldChanges.changes.length > 0 ? (
                      <>
                        <div style={{ fontWeight: 600 }}>ตัวเลขที่เปลี่ยน (เดิม → ใหม่) ตรวจก่อนบันทึกใหม่</div>
                        <ul style={{ margin: "2px 0 0", paddingLeft: 18 }}>
                          {heldChanges.changes.map(c => (
                            <li key={c.label + c.unit}>{c.label} <span className="num">{c.from}</span> → <span className="num" style={{ fontWeight: 700 }}>{c.to}</span>{c.unit ? ` ${c.unit}` : ""}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <div>{heldChanges.basis === "printed" ? "ตัวเลข TPN บนใบสั่งนี้ไม่เปลี่ยน" : "ตัวเลขที่เทียบได้ไม่เปลี่ยน"}</div>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* Settled and saved, but this tab is behind the release (H2) or the order was revised or
                deleted on another device (H3): Print is held, and says why. */}
            {printable && (releaseHoldsPrint || openOrderGone) && (
              <div className="print-blocked print-held-elsewhere" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                ● {openOrderGone ? OPEN_ORDER_GONE_TEXT : RELEASE_PRINT_TEXT}
              </div>
            )}

            {/* Changes vs the previous order — the cross-check for rounds and pharmacy.
                A table since Pp, 2026-11-01 ("ทำเป็นตารางให้อ่านง่ายขึ้น"): name,
                old value, new value and unit each in their own column. The old
                value is right-aligned and the new one left-aligned, both against
                the arrow, so a row reads "80 → 90" even when a feed's name
                widens the columns. The arrow has room on each side (Pp,
                2026-11-01: "ให้ช่องว่างเดิมกับใหม่ห่างกันอีกเล็กน้อย"), so the old
                and new values never read as one. The table is only as wide as
                its content.
                On screen only: the printed form keeps its one line. */}
            {previousEntry && (
              <div className="order-changes" style={{ fontSize: 11.5, marginBottom: 10, padding: "8px 10px", background: "var(--bg-2)", borderRadius: 6 }}>
                <div style={{ fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 }}>
                  เปลี่ยนแปลงจากคำสั่งก่อนหน้า (DOL {D.entryDol(patient, previousEntry)})
                </div>
                {!orderChanges
                  ? <div style={{ color: "var(--ink-3)" }}>คำสั่งก่อนหน้าไม่มีข้อมูลละเอียดให้เปรียบเทียบ</div>
                  : orderChanges.length === 0
                    ? <div style={{ color: "var(--ink-3)" }}>ไม่มีการเปลี่ยนแปลง</div>
                    : <table className="order-changes-table" style={{ borderCollapse: "collapse", maxWidth: "100%" }}>
                        <thead>
                          <tr style={{ fontSize: 10.5, color: "var(--ink-3)" }}>
                            <th scope="col" style={{ textAlign: "left", fontWeight: 600, padding: "2px 10px 4px 0" }}>รายการ</th>
                            <th scope="col" style={{ textAlign: "right", fontWeight: 600, padding: "2px 4px 4px" }}>เดิม</th>
                            <th aria-hidden="true" style={{ padding: 0 }}></th>
                            <th scope="col" style={{ textAlign: "left", fontWeight: 600, padding: "2px 4px 4px" }}>ใหม่</th>
                            <th scope="col" style={{ textAlign: "left", fontWeight: 600, padding: "2px 0 4px 6px" }}>หน่วย</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orderChanges.map(c => (
                            <tr key={c.label} style={{ borderTop: "1px solid var(--line)" }}>
                              <td style={{ padding: "4px 10px 4px 0", color: "var(--ink)" }}>{c.label}</td>
                              <td className="num" style={{ padding: "4px", textAlign: "right", color: "var(--ink-2)" }}>{c.from}</td>
                              <td aria-hidden="true" style={{ padding: "4px 10px", color: "var(--ink-3)" }}>→</td>
                              <td className="num" style={{ padding: "4px", textAlign: "left", color: "var(--ink)", fontWeight: 700 }}>{c.to}</td>
                              <td style={{ padding: "4px 0 4px 6px", color: "var(--ink-3)", whiteSpace: "nowrap" }}>{c.unit}</td>
                            </tr>))}
                        </tbody>
                      </table>}
              </div>
            )}

            {/* Save bar — sticky on mobile */}
            <div className="calc-save-bar">
            {/* Copy the calculation to the clipboard — the quick calc only.
                A patient's order has no Copy since Pp, 2026-10-28; it leaves
                as the printed form (or, on Center Point, CP's reviewed
                revision). The quick calc has no Save and no form, so Copy is
                all it has, and its text says it is not an order and carries
                no patient. */}
            {scratch && <button className="btn" style={{ width: "100%", marginBottom: 8 }} onClick={() => {
              if (!(wtKg > 0)) {
                showToast("ใส่น้ำหนักก่อน จึงจะคัดลอกผลคำนวณได้", "error");
                return;
              }
              // Completeness check — warn if any clinical step is empty
              // stepStatus keys are content ids, not card display order — map to the
              // visible "Step N" label (fluid=1, TPN=3, electrolytes=4)
              const stepDisplayNumber = { 1: 1, 2: 3, 3: 4 };
              const incomplete = Object.entries(stepStatus)
                .filter(([n, s]) => s === "empty" && ["1","2","3"].includes(n))
                .map(([n]) => `Step ${stepDisplayNumber[n]}`);
              const copy = () => {
              const lines = [
                `══ NeoFeed — Calculator (ไม่ใช่คำสั่งการรักษา) ══`,
                // No bed and no NeoFeed ID — there is no patient behind it —
                // and it says so on its own second line, because a paste into
                // LINE arrives without the screen it came from.
                `⚠ คำนวณจากน้ำหนักที่พิมพ์เอง · ไม่ผูกกับผู้ป่วย · ไม่ได้บันทึกในระบบ — ตรวจกับผู้ป่วยจริงก่อนใช้`,
                `DOL: ${dol} | Wt: ${curWtG} g${tpnWtManual ? ` (calc. weight ${wtG}g)` : ""}`,
                `Route: ${route === "central" ? "Central" : route === "peripheral" ? `Peripheral (<${D.OSM_PERIPHERAL_MAX} mOsm/L)` : "—"}`,
                // Every figure below goes through fmt: at most the decimals
                // shown, never a trailing zero (Praew, 2026-09-22). The stock
                // mL in solVol/soluvitVol/peditrace_vol are already rounded
                // to the mL pharmacy draws up, and print as they are.
                `Osm: ${fmt(calc.osm, 0)} mOsm/L`,
                `──────────────────────────────`,
                `FLUID: Target ${fluidTargetPerKg} mL/kg/d = ${fmt(fluidTargetPerKg*calc.wtKg, 0)} mL/day`,
                `  TPN aqueous: ${fmt(totalTPN_mL, 1)} mL/day delivered → Rate ${tpnPump ? fmt(tpnPump.rate, 1) : "—"} mL/hr over 24 h`,
                calc.overfill > 1.001
                  ? `  PREPARE:     ${fmt(calc.preparedVol, 1)} mL/day (+${fmt(deadVol_mL, 1)} mL ปริมาตรคาสาย, ปัดขึ้นหลักสิบ) · Factor ${fmt(calc.factor, 3)} = ${fmt(calc.wtKg, 2)} kg × ${fmt(calc.overfill, 3)}`
                  : `  PREPARE:     ${fmt(calc.preparedVol, 1)} mL/day (no overfill)`,
                `  Lipid bag:   ${fmt(calc.lipidBagVol, 1)} mL/day → Rate ${lipidPump ? fmt(lipidPump.rate, 1) : "—"} mL/hr, infusion ${pumpHoursText(lipidPump)}${lipidPerKg > 0 ? ` (${fmt(lipidGkgh, 2)} g/kg/h)` : ""}`,
                `  Prescribed:  ${fmt(calc.prescribedFluid, 0)} mL/day | Remaining: ${fmt(calc.remaining, 1)} mL`,
                `──────────────────────────────`,
                `DEXTROSE: ${dexPct}% → D50W ${calc.d50wVol} mL/day | ${fmt(calc.dexG_bag, 1)} g in bag, ${fmt(calc.dexG, 1)} g delivered = ${fmt(calc.dexGPerKg, 1)} g/kg/d (max ${D.MAX_DEXTROSE_G_KG})`,
                `  GIR: ${fmt(calc.gir, 1)} mg/kg/min`,
                `AA (${S[aaStockKey].short}): ${aaPerKg} g/kg/d → ${fmt(calc.aaG_bag, 1)} g in bag = ${calc.solVol.aa} mL/day (${fmt(calc.aaG, 1)} g delivered)`,
                `Lipid (SMOF 20%): ${lipidPerKg} g/kg/d = ${fmt(calc.lipidG, 1)} g/d → ${calc.solVol.lipidSMOF} mL/day`,
                `Vitalipid N Infant: ${fmt(calc.vitalipidVol, 1)} mL/day → lipid bag`,
                `──────────────────────────────`,
                `ELECTROLYTES (ordered per kg → amount IN BAG → mL of stock):`,
                naCl>0 ? `  ${S.naCl.label}:    ${naCl} mEq/kg → ${fmt(naCl*calc.factor, 1)} mEq → ${calc.solVol.naCl} mL` : "",
                naAcet>0 ? `  Na Acetate:   ${naAcet} mEq/kg → ${fmt(naAcet*calc.factor, 1)} mEq → ${calc.solVol.naAcet} mL${S.naAcetate.acetateMeqPerMl ? ` (acetate ${fmt(naAcet*calc.factor / S.naAcetate.naMeqPerMl * S.naAcetate.acetateMeqPerMl, 1)} mEq)` : ""}` : "",
                glycophosP>0 ? `  Glycophos®:   ${fmt(glycophosP, 4)} mL/kg → ${calc.solVol.glycophos} mL (Na ${fmt(glycophosP*S.glycophos.naMeqPerMl*calc.factor, 1)} mEq | P ${fmt(glycophosP*S.glycophos.pMgPerMl*calc.factor, 0)} mg)` : "",
                `  Total Na:     ${fmt(calc.bag.na_mEq, 1)} mEq in bag = ${fmt(calc.naKg, 1)} mEq/kg/d delivered`,
                kCl>0 ? `  KCl (${S.kCl.kMeqPerMl} mEq/mL): ${kCl} mEq/kg → ${fmt(kCl*calc.factor, 1)} mEq → ${calc.solVol.kCl} mL` : "",
                k2hpo4>0 ? `  K2HPO4:       ${k2hpo4} mEq/kg → ${fmt(k2hpo4*calc.factor, 1)} mEq → ${calc.solVol.k2hpo4} mL (P ${fmt(k2hpo4*S.k2hpo4.pMgPerKMeq*calc.factor, 0)} mg)` : "",
                `  Total K:      ${fmt(calc.bag.k_mEq, 1)} mEq in bag = ${fmt(calc.kKg, 1)} mEq/kg/d delivered (${fmt(calc.kMeqPerL, 0)} mEq/L; ${kBagLimitParts(kLim, "confirm above").join(", ")} ${route ? `on a ${kRouteLabel} line` : "peripheral limits, no route chosen"})`,
                // The quick calc copies whatever is on screen, so its text says
                // when K⁺ is over the maximum, as an over-full bag's does.
                kOverMax ? `  !! K⁺ ${fmt(calc.kMeqPerL, 0)} mEq/L IS ABOVE THE ${kLim.hardMax} mEq/L MAXIMUM — cannot be ordered` : "",
                caPerKg>0 ? `  Ca-gluconate: ${caPerKg} mg/kg → ${fmt(caPerKg*calc.factor, 0)} mg → ${calc.solVol.ca} mL` : "",
                mgPerKg>0 ? `  MgSO4 10%:    ${fmt(mgMgPerKg, 2)} mg/kg (${fmt(mgPerKg, 2)} mEq) → ${fmt(mgPerKg*D.MG_MG_PER_MEQ*calc.factor, 1)} mg (${fmt(mgPerKg*calc.factor, 2)} mEq) → ${calc.solVol.mg} mL` : "",
                calc.caP > 0 ? `  Ca:P ratio:   ${isFinite(calc.caP) ? fmt(calc.caP, 2) : "!! (Ca ordered, P = 0)"}:1 (mass, TPN+EN)` : "",
                `──────────────────────────────`,
                inclSoluvit   ? `Soluvit N:      ${calc.soluvitVol} mL/day → aqueous bag${calc.overfill > 1.001 ? ` (× Factor — delivers ${fmt(calc.soluvitVol*calc.deliveredFrac, 2)} mL)` : ""}` : "",
                inclPeditrace ? `Peditrace:      ${calc.peditrace_vol} mL/day → aqueous bag${calc.overfill > 1.001 ? ` (× Factor — delivers ${fmt(calc.peditrace_vol*calc.deliveredFrac, 2)} mL)` : ""}` : "",
                znPerKg > 0 ? `ZnSO₄:          ${znPerKg} mg Zn/kg → ${fmt(calc.znSO4_bag_mg, 2)} mg Zn in bag → ${calc.solVol.znso4} mL of ${S.znso4.znMgPerMl} mg Zn/mL → aqueous bag (elemental Zn)` : "",
                calc.znTotal_mg > 0 ? `  Zn total ${fmt(calc.znTotal_mg, 2)} mg/day delivered (Peditrace ${fmt(calc.znPeditrace_mg, 2)} + ZnSO₄ ${fmt(calc.znSO4_mg, 2)}) · max ${D.MAX_ZN_MG_DAY} mg/day` : "",
                `Heparin:        ${heparinUmL} U/mL = ${calc.solVol.heparin} mL of ${S.heparin.unitsPerMl} U/mL`,
                `──────────────────────────────`,
                `BAG MAKE-UP:  components ${fmt(calc.componentVol, 1)} mL + WFI q.s. ${fmt(calc.wfiVol, 1)} mL (whole mL) → ${fmt(calc.preparedVol, 1)} mL prepared`,
                calc.wfiVol < 0 ? `  !! COMPONENTS EXCEED BAG VOLUME by ${fmt(Math.abs(calc.wfiVol), 1)} mL — cannot compound` : "",
                bagOverBottle ? `  !! ${fmt(calc.preparedVol, 1)} mL IS ABOVE THE ${D.TPN_BOTTLE_MAX_ML} mL LARGEST BOTTLE — cannot be ordered` : "",
                stockAtZeroMl ? `  !! ${stocksAtZeroMl.join(", ")} ROUNDS TO 0 mL — cannot be measured` : "",
                `──────────────────────────────`,
                // One feed given (feed 1, or feed 2 alone): the one line it always had.
                calc.enVolPerKg > 0 && !twoFeeds ? `EN: ${hasFeed2 ? enCopyLine(enType2, enVol2, enFreq2, calc.enVolTotal) : enCopyLine(enType, enVol, enFreq, calc.enVolTotal)} (${fmt(calc.enVolPerKg, 0)} mL/kg/d)${isMEN ? " [MEN — not counted in fluid or nutrition]" : ""}` : "",
                // Two feeds (Pp, 2026-10-28): one line each, then the day's total.
                twoFeeds ? [
                  `EN: Feed 1 ${enCopyLine(enType, enVol, enFreq, enFeeds[0].mlPerDay)}`,
                  `    Feed 2 ${enCopyLine(enType2, enVol2, enFreq2, enFeeds[1].mlPerDay)}`,
                  // Only the quick calc copies a refused schedule (a patient's
                  // Copy waits for `printable`): no interval, and a "!!" line.
                  `    Total ${fmt(calc.enVolTotal, 2)} mL/day (${fmt(calc.enVolPerKg, 0)} mL/kg/d) · ${fmt(feedsPerDay, 1)} feeds/d${feedsIrregular || feedsOverMax ? "" : ` q${fmt(24 / feedsPerDay, 1)}h`}${isMEN ? " [MEN — not counted in fluid or nutrition]" : ""}`,
                ].join("\n") : "",
                feedsIrregular || feedsOverMax ? `  !! ${feedsIrregular ? "TWO FEEDS OFF A REGULAR SCHEDULE" : `${twoFeeds ? "TWO FEEDS" : "FEEDS"} ABOVE ${D.EN_FEEDS_PER_DAY_MAX} A DAY`} — cannot be ordered` : "",
                calc.enVolPerKg > 0 ? "" : "EN: None",
                `──────────────────────────────`,
                (suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0) ? `ENTERAL SUPPLEMENTS:` : `SUPPLEMENTS: None`,
                suppMTV    ? `  Munti-vim Drop: 1 mL/day  (D3 400 IU · Vit A 2000 IU)` : "",
                suppVitD > 0 && wtKg > 0 ? `  Vit D: ${suppVitD} IU/kg/d = ${fmt(suppVitD * wtKg, 0)} IU/day` : "",
                suppCa > 0 && wtKg > 0 ? `  Ca oral (${D.SUPP_DB[suppCaType]?.label}): ${suppCa} mg/kg/d = ${fmt(suppCa * wtKg, 0)} mg/day → ${fmt(suppCa * wtKg / (D.SUPP_DB[suppCaType]?.ca_mg_per_unit || 1), 2)} tab/day` : "",
                suppPO4 > 0 && wtKg > 0 ? `  PO₄ oral (${D.SUPP_DB[suppPO4Type]?.label}): ${suppPO4} mg/kg/d = ${fmt(suppPO4 * wtKg, 1)} mg/day → ${fmt(suppPO4 * wtKg / (D.SUPP_DB[suppPO4Type]?.po4_mg_per_ml || 1), 1)} mL/day` : "",
                suppFerdek > 0 && wtKg > 0 ? `  Fe oral (${D.SUPP_DB[suppFeType]?.label}): ${suppFerdek} mg/kg/d = ${fmt(suppFerdek * wtKg, 1)} mg/day → ${fmt(suppFerdek * wtKg / (D.SUPP_DB[suppFeType]?.fe_mg_per_ml || 1), 2)} mL/day` : "",
                (mineral.hasOral || mineral.hasIV) ? `──────────────────────────────` : "",
                (mineral.hasOral || mineral.hasIV) ? `Ca · PO₄ · Ca:P (mg/kg/d elemental):` : "",
                mineral.tpnCa > 0 || mineral.tpnP > 0 ? `  TPN (IV):         Ca ${fmt(mineral.tpnCa,0)} | P ${fmt(mineral.tpnP,0)} | ${mineral.tpnCaP > 0 ? fmt(mineral.tpnCaP,2)+":1" : "—"}` : "",
                mineral.enCa > 0 || mineral.enP > 0 ? `  EN (นม):          Ca ${fmt(mineral.enCa,0)} | P ${fmt(mineral.enP,0)}` : "",
                mineral.hasOral ? `  Oral supplement:  Ca ${fmt(mineral.oralCa,0)} | P ${fmt(mineral.oralP,0)} | ${mineral.oralCaP > 0 ? fmt(mineral.oralCaP,2)+":1" : "—"}` : "",
                (mineral.hasOral || mineral.hasIV) ? `  TOTAL:            Ca ${fmt(mineral.totCa,0)} | P ${fmt(mineral.totP,0)} | ${mineral.totCaP > 0 ? fmt(mineral.totCaP,2)+":1" : "—"} (target ${tCaP[0]}–${tCaP[1]}:1)` : "",
                `──────────────────────────────`,
                `SUMMARY: Protein ${fmt(calc.proteinKg, 1)} g/kg | Energy ${fmt(calc.kcalKg, 0)} kcal/kg | GIR ${fmt(calc.gir, 1)} mg/kg/min`,
                `Na ${fmt(calc.naTotalDelivered, 1)} mEq/kg | Ca ${fmt(calc.caKg, 0)} mg/kg | P ${fmt(calc.pKg, 0)} mg/kg  (TPN+EN — see Ca·PO₄ block above for total)`,
                `══ NeoFeed · Calculator · ESPGHAN 2018/2022 · ไม่ได้บันทึก ══`,
              ].filter(l => l !== "").join("\n");

              navigator.clipboard.writeText(lines)
                .then(() => showToast("คัดลอกผลคำนวณแล้ว"))
                .catch(() => showToast("Copy failed — try again"));
              };
              if (incomplete.length > 0) window.NEOFEED_ASK.askThen(`${incomplete.join(", ")} ยังไม่ได้กรอก\nคัดลอกผลคำนวณต่อไปหรือไม่?`, copy);
              else copy();
            }}>
              คัดลอกผลคำนวณ
            </button>}

            {missingFields.length > 0 && (
              <div style={{ fontSize: 11.5, color: "var(--crit)", marginBottom: 8, lineHeight: 1.5 }}>
                ยังกรอกไม่ครบ ({missingFields.length}) — ต้องกรอก{deadVolMissing ? "ช่องเหล่านี้" : `ทุกช่องใน Step 1${centerPoint ? "" : " และ Intake / Output"}`} ก่อน{centerPoint ? "บันทึก" : " Submit (บันทึกร่างไว้ก่อนได้)"}:
                <div style={{ fontWeight: 600 }}>{missingFields.map(f => f.label).join(" · ")}</div>
              </div>
            )}
            {routeMissing && !ordersReadOnly && (
              <div className="route-missing-save" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {routeMissingText}
              </div>
            )}
            {noTpnUnticked && !ordersReadOnly && (
              <div className="no-tpn-unticked" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {noTpnUntickedText}
              </div>
            )}
            {milkUnchecked && (
              <div className="milk-unchecked" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {milkCheckText}
                <button type="button" className="btn milk-unchecked-go" onClick={showMilkCheck}
                  style={{ display: "block", marginTop: 6, minHeight: 44, width: "100%" }}>ไปเช็กนมที่ Step 2</button>
              </div>
            )}
            {/* the weekly length and HC (growthStop): held, or the reason given. */}
            {growthNeed && (growthHeldForPrint && !growthSkipShown ? (
              <div className="growth-gate" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                วันจันทร์ยังไม่มี {growthMissingText} — {nurseAccount ? "พิมพ์ไม่ได้จนกว่าจะกรอกที่หน้า Growth chart"
                  : "Submit และพิมพ์ไม่ได้จนกว่าจะกรอกที่หน้า Growth chart หรือระบุเหตุผลที่วัดไม่ได้ตอนกด Submit"}
                {!nurseAccount && !ordersReadOnly && (
                  <div style={{ marginTop: 4 }}>
                    <label htmlFor="growth-reason-input" style={{ display: "block", fontWeight: 600, marginBottom: 2 }}>
                      เหตุผลที่วันนี้วัดไม่ได้ (เก็บไว้กับคำสั่ง ไม่พิมพ์ลงใบสั่ง · ห้ามใส่ชื่อหรือ HN)
                    </label>
                    <textarea id="growth-reason-input" className="growth-reason-input" rows={2} maxLength={200}
                      value={growthReasonTyped} onChange={(e) => setGrowthReasonTyped(e.target.value)}
                      placeholder="เช่น ไม่ stable, on HFOV, กำลังทำหัตถการ"
                      style={{ width: "100%", boxSizing: "border-box", fontSize: 16, fontWeight: 400, color: "var(--ink, #000)" }} />
                  </div>
                )}
                {onOpenGrowth && (
                  <div style={{ marginTop: 4 }}>
                    <button type="button" className="btn" style={{ minHeight: 36 }} onClick={onOpenGrowth}>ไปกรอก Length / HC</button>
                  </div>
                )}
              </div>
            ) : growthSkipShown ? (
              <div className="growth-gate-skip" role="note" style={{ fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                วันนี้ไม่ได้วัด {growthMissingText}: {growthSkipShown.reason}{growthSkipShown !== savedGrowthSkip ? " (ยังไม่ได้บันทึก)" : ""}
              </div>
            ) : null)}
            {zeroVolumeBag && (
              <div className="zero-volume-bag" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {zeroVolumeText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {kOverMax && (
              <div className="k-over-max" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {kOverMaxText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {bagCannotBeMade && (
              <div className="bag-cannot-be-made" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {bagCannotBeMadeText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {stockAtZeroMl && (
              <div className="stock-at-zero-ml" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {stockAtZeroMlText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {feedsIrregular && (
              <div className="feeds-irregular" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {feedsIrregularText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {feedsOverMax && (
              <div className="feeds-over-max" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {feedsOverMaxText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {feedUnknown && (
              <div className="feed-unknown" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {feedUnknownText} — บันทึก/พิมพ์ไม่ได้
              </div>
            )}
            {tpnWtOutOfRange && (
              <div className="tpn-wt-out-of-range" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {tpnWtOutOfRangeText} — บันทึก/พิมพ์ไม่ได้ (รวมแบบร่าง)
              </div>
            )}
            {isDraftSaved && !dirty && (
              <div className="draft-note" style={{ fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8 }}>
                ● บันทึกเป็นแบบร่าง{trialOrder ? "" : " — ยังพิมพ์ไม่ได้ จนกว่าจะกรอกครบและกด Submit"}
              </div>
            )}
            {/* The critical-value reason, typed in the page (2026-11-28): Submit uses it
                instead of window.prompt, which iPhone Safari on the ward did not open. */}
            {!scratch && !ordersReadOnly && !nurseAccount && criticalToConfirm.length > 0 && (
              <div className="crit-reason-box" style={{ border: "1px solid var(--crit-line)", borderRadius: 6, padding: "6px 8px", marginBottom: 8 }}>
                <label htmlFor="crit-reason-input" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--crit)", marginBottom: 4, lineHeight: 1.4 }}>
                  เหตุผลยืนยันค่าวิกฤต: {critTitlesNow.join(" · ")}
                  <span style={{ display: "block", fontWeight: 400 }}>พิมพ์ลงใบสั่ง TPN · ห้ามใส่ชื่อหรือ HN</span>
                </label>
                <textarea id="crit-reason-input" className="crit-reason-input" rows={2} maxLength={300}
                  value={critReasonTyped} onChange={(e) => setCritReasonTyped(e.target.value)}
                  placeholder="เหตุผลทางคลินิก เช่น hydrops ใช้ dry weight"
                  style={{ width: "100%", boxSizing: "border-box", fontSize: 16 }} />
              </div>
            )}
            {/* Save draft: keep an incomplete order (Praew, 2026-09-23). Not on
                Center Point, which has its own review step. */}
            {!scratch && !centerPoint && !ordersReadOnly && (
              <button className="btn save-draft" style={{ width: "100%", marginBottom: 8 }}
                disabled={saving || pendingSave || tpnWtOutOfRange || (savedStatus === "submitted" && !!savedEntryId)}
                title={savedStatus === "submitted" && savedEntryId ? "Submit แล้ว — แก้ไขแล้วกด Submit อีกครั้ง" : "บันทึกไว้ก่อน แม้ยังกรอกไม่ครบ — พิมพ์ไม่ได้จนกว่าจะ Submit"}
                onClick={() => saveSafely(true)}>
                <Icon name="save" size={14} /> {saving ? "กำลังบันทึก..." : "Save draft (บันทึกร่าง)"}
              </button>
            )}
            {/* A locked order saved before the sticker figures existed: say why
                Submit is offered again (figuresMissing). */}
            {figuresMissing && !scratch && !ordersReadOnly && !nurseIoOnly && (
              <div className="sticker-figures-missing" style={{ fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8 }}>
                ยังไม่มีตัวเลขสติกเกอร์ — กด Submit อีกครั้ง
              </div>
            )}
            {(nurseSubmitRefused || nurseHeldOrder) && (
              <div className="nurse-doctor-submits" role="note" style={{ fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {NURSE_SUBMIT_TEXT}
              </div>
            )}
            {/* Only Current weight corrected, the TPN as submitted (weightOnlyByDoctorNow): the
                save keeps the order's number, so the doctor is told so, not to phone the room.
                Not while Monday's length and HC hold the order, nor while their reason, given in
                this visit, is not stored yet (a save that failed): that save is a new version. */}
            {weightOnlyByDoctorNow && dirty && !growthStop && !growthSkipPending && !scratch && !centerPoint && !ordersReadOnly && (
              <div className="same-order-note" role="note" style={{ fontSize: 11.5, color: "var(--ink-2)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                แก้เฉพาะ Current weight — น้ำหนักคำนวณ TPN <span className="num">{fmt(wtG, 0)}</span> g และตัวเลขทุกตัวเท่าเดิม กด Submit แล้วยังเป็นฉบับเดิม
              </div>
            )}
            {/* The save went as the same order and the server stored another number
                (storedAsNew): the TPN room has a new version nobody phoned about yet. */}
            {storedAsNew != null && !scratch && !centerPoint && (
              <div className="stored-new-version-note" role="alert" style={{ fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                บันทึกแล้วเป็นฉบับที่ <span className="num">{storedAsNew}</span> (ฉบับใหม่) ไม่ใช่ฉบับเดิม — โทรแจ้งห้อง TPN ด้วย
              </div>
            )}
            {revisingForRoom && !nurseIoOnly && !(weightOnlyByDoctorNow && !growthStop && !growthSkipPending) && (
              <div className="revise-phone-note" style={{ fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 }}>
                {growthStop && !dirty && !calcMoved && !dosingWeightChanged && uncoveredCritical.length === 0
                  ? "Submit แล้ว — ใส่เหตุผลแล้วจะเป็นฉบับใหม่ ตัวเลขเท่าเดิม โทรแจ้งห้อง TPN ด้วย"
                  : "Submit แล้ว — แก้ไขแล้วกด Submit อีกครั้ง และโทรแจ้งห้อง TPN ด้วย"}
              </div>
            )}
            {/* A tick per red alert before Print (printAcks). Shown once the order
                is otherwise printable, so the ticks are on the numbers that print. A doctor
                or a nurse may tick, as both may print (Pp, 2026-11-12). */}
            {!centerPoint && !scratch && printable && !trialOrder && redAlertTitles.length > 0 && (
              <div className="print-ack" role="group" aria-label="ติ๊กรับทราบค่าวิกฤตก่อนพิมพ์"
                style={{ border: "1px solid var(--crit-line)", borderRadius: 6, padding: "6px 8px", marginBottom: 8, fontSize: 12 }}>
                <div style={{ fontWeight: 600, color: "var(--crit)", marginBottom: 4 }}>
                  รับทราบค่าวิกฤตก่อนพิมพ์ ({redAlertTitles.length - unackedRed.length}/{redAlertTitles.length})
                </div>
                {redAlertTitles.map(t => (
                  <label key={t} style={{ display: "flex", gap: 6, alignItems: "flex-start", lineHeight: 1.4, cursor: "pointer" }}>
                    <input type="checkbox" checked={ackedNow.includes(t)} onChange={() => togglePrintAck(t)} />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            )}
            {/* A locked order with nothing changed has nothing to submit, unless
                something is holding it for a new save (orderSettled). A No TPN
                order that never prints is still settled. An order with no sticker figures
                yet (figuresMissing) is offered Submit too, and so is a Monday order held
                for its length and HC (growthStop): Submit is how its reason is given. */}
            {!scratch && !ordersReadOnly && (
              <button className="btn primary" style={{ width: "100%" }} disabled={saving || missingFields.length > 0 || routeMissing || noTpnUnticked || milkUnchecked || zeroVolumeBag || kOverMax || bagOverBottle || bagOverfull || stockAtZeroMl || feedsOverMax || feedsIrregular || feedUnknown || tpnWtOutOfRange || pendingSave || (!centerPoint && published && !dirty && orderSettled && !figuresMissing && !growthStop) || (nurseIoOnly && !dirty)}
                onClick={() => saveSafely(false)}>
                <Icon name="check" size={14} color="#fff" /> {saving ? "กำลังบันทึก..." : centerPoint ? "บันทึก" : "Submit"}
              </button>
            )}

            {/* CP has its own review → publish step and passes no onPublish. */}
            {D.ENABLE_PUBLISH_GATE && !centerPoint && !scratch && !ordersReadOnly && (
              <button className="btn primary" style={{ width: "100%", marginTop: 8 }}
                disabled={!savedEntryId || published || publishing || !printable}
                onClick={handlePublish}>
                <Icon name="check" size={14} color="#fff" />
                {publishing ? "กำลังส่ง..." : published ? "ส่งแล้ว" : "Submit"}
              </button>
            )}

            {savedEntryId && !pendingSave && onDelete && (
              <button className="btn" style={{ width: "100%", marginTop: 8, color: "var(--crit)", borderColor: "var(--crit-line)" }}
                onClick={handleDelete}>
                <Icon name="trash" size={14} color="var(--crit)" /> ลบบันทึกนี้
              </button>
            )}
            </div>{/* /calc-save-bar */}
          </div>
        </div>
      </div>
      {/* ── Ramathibodi PN order form — print only ── */}
      {/* Rendered only while the form matches what was saved — so neither the
          Print button nor the browser's own Ctrl+P can put unsaved numbers
          on a pharmacy order (2026-09-11 review, F2). */}
      {printReady && !centerPoint && !scratch && <PrintOrderForm
        printAcks={redAlertTitles.map(t => ({ title: t, ticked: ackedNow.includes(t) }))}
        targets={{ na: tNa, k: tK, ca: tCa, p: tP, mg: tMg, source: tileRef }}
        savedMeta={savedMeta} critOverride={critOverride} orderChanges={previousReal ? orderChanges : null}
        previousDol={previousReal ? D.entryDol(patient, previousReal) : null}
        noTpnSheet={noTpnSheet}
        patient={patient} dol={dol} wtG={wtG} wtKg={wtKg} curWtG={curWtG} usingBirthWeight={usingBirthWeight}
        tpnWtManual={tpnWtManual} autoWtG={autoWtG} route={route}
        orderDate={editEntry?.ts || logDate || newOrderDate}
        dexPct={dexPct} totalTPN_mL={totalTPN_mL} entryId={savedEntryId}
        published={D.ENABLE_PUBLISH_GATE ? published : true}
        aaPerKg={aaPerKg} lipidPerKg={lipidPerKg} lipidDripHours={lipidDripHours}
        naCl={naCl} naAcet={naAcet} glycophosP={glycophosP}
        kCl={kCl} k2hpo4={k2hpo4} mgPerKg={mgPerKg} caPerKg={caPerKg}
        inclSoluvit={inclSoluvit} inclPeditrace={inclPeditrace} znPerKg={znPerKg}
        inclAddamel={inclAddamel} heparinUmL={heparinUmL} calc={calc}
        suppVitD={suppVitD} suppCa={suppCa} suppCaType={suppCaType}
        suppPO4={suppPO4} suppPO4Type={suppPO4Type}
        suppMTV={suppMTV} suppFerdek={suppFerdek} suppFeType={suppFeType}
        mineral={mineral}
      />}
    </>);

}

// ── ElecRow — compact chip-selector for electrolytes (no free-text input) ────
// values: array of choices · current: active value · onSelect: setter
// clicking active chip → deselects (sets to 0)
function ElecRow({ label, note, values, current, onSelect, wtKg, unit = "mEq/kg", solVol }) {
  const active = current > 0;
  return (
    <div style={{ display:"grid", gridTemplateColumns:"140px 1fr auto", gap:10, alignItems:"center",
      padding:"8px 0", borderBottom:"1px dashed var(--line-2)" }}>
      <div>
        <div style={{ fontSize:12, color:"var(--ink)", fontWeight:500 }}>{label}</div>
        {note && <div style={{ fontSize:10, color:"var(--ink-3)" }}>{note}</div>}
      </div>
      <div style={{ display:"flex", gap:5, flexWrap:"wrap", alignItems:"center" }}>
        <button
          className={`preset-chip${current === 0 ? " active" : ""}`}
          style={{ fontSize:11, padding:"3px 9px", opacity: current === 0 ? 1 : 0.5 }}
          onClick={() => onSelect(0)}>—</button>
        {values.map(v => (
          <button key={v}
            className={`preset-chip${current === v ? " active" : ""}`}
            style={{ fontSize:11, padding:"3px 9px" }}
            onClick={() => onSelect(current === v ? 0 : v)}>
            {v}
          </button>
        ))}
        <span style={{ fontSize:10, color:"var(--ink-3)", marginLeft:2 }}>{unit}</span>
      </div>
      <div style={{ textAlign:"right", minWidth:90 }}>
        {active
          ? <div>
              <div className="num" style={{ fontSize:12, fontWeight:600, color:"var(--ink)" }}>
                = {fmt(current * wtKg, 1)} <span style={{ fontSize:10, color:"var(--ink-3)" }}>{unit.replace("/kg","")}/d</span>
              </div>
              {solVol > 0 && <div style={{ fontSize:10.5, color:"var(--brand-2)", fontWeight:600 }}>→ {solVol} mL/day</div>}
            </div>
          : <span style={{ fontSize:11, color:"var(--ink-4)" }}>—</span>
        }
      </div>
    </div>
  );
}

// ── Preset chips — quick-fill common values ──────────────────────
// MUST stay outside Calculator (inline definitions break focus on re-render)
function PresetChips({ values, current, onSelect, suffix = "" }) {
  return (
    <div className="preset-chips">
      {values.map(v => (
        <button key={v}
          className={`preset-chip${current === v ? " active" : ""}`}
          onClick={() => onSelect(v)}>
          {v}{suffix}
        </button>
      ))}
    </div>
  );
}

// One source row in the Step 6 Ca · PO₄ · Ca:P breakdown.
// `ratio` = null hides the ratio cell (a feed's own Ca:P isn't an order decision).
function CaPRow({ label, ca, p, ratio, highlight, total }) {
  const dim = ca === 0 && p === 0;
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 0.9fr", gap: 6,
      padding: "8px 10px", alignItems: "baseline",
      borderTop: "1px solid var(--line-2)",
      background: total ? "var(--surface)" : highlight ? "var(--bg-2)" : "transparent",
      fontWeight: total ? 600 : 400,
    }}>
      <span style={{ fontSize: 11.5, color: total ? "var(--brand-2)" : "var(--ink-3)" }}>{label}</span>
      <span className="num" style={{ fontSize: 12.5, textAlign: "right", color: dim ? "var(--ink-4)" : "var(--ink)" }}>{fmt(ca, 0)}</span>
      <span className="num" style={{ fontSize: 12.5, textAlign: "right", color: dim ? "var(--ink-4)" : "var(--ink)" }}>{fmt(p, 0)}</span>
      <span className="num" style={{ fontSize: 12.5, textAlign: "right", color: dim ? "var(--ink-4)" : "var(--ink)" }}>
        {ratio === null ? "—" : ratio > 0 ? `${fmt(ratio, 2)}` : "—"}
      </span>
    </div>);
}

// ── Module-level layout helpers ─────────────────────────────────
// One step's collapsible body. The shells' .accordion-body slides a single
// grid row from 0fr to 1fr, so an open step is exactly as tall as its content
// on every screen — it replaced a `max-height: 1800px` that clipped Step 3's
// last tiles on a phone (2026-09-25). The row needs exactly one grid item
// between it and the padded .card-b, and that is .accordion-inner: build every
// step body through this, never a hand-written "accordion-body" div.
function StepBody({ open, children }) {
  return (
    <div className={`accordion-body${open ? " open" : ""}`}>
      <div className="accordion-inner">{children}</div>
    </div>
  );
}

// minmax(0, 1fr), not 1fr: a bare 1fr cannot shrink below its content, and a
// <select> is as wide as its longest option — Step 2's feed list pushed its
// tiles 6px past the step's clipped edge on an iPad mini (2026-09-25 sweep).
function TwoCol({ children }) {
  return (
    <div className="two-col" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 280px", gap: 14 }}>
      {children}
    </div>
  );
}

function KcalBar({ cho, pro, fat }) {
  return (
    <div style={{ height: 22, borderRadius: 6, overflow: "hidden", display: "flex", border: "1px solid var(--line)" }}>
      <div style={{ width: `${cho}%`, background: "oklch(75% 0.13 80)" }} />
      <div style={{ width: `${pro}%`, background: "oklch(55% 0.13 155)" }} />
      <div style={{ width: `${fat}%`, background: "oklch(60% 0.11 25)" }} />
    </div>);

}
function KcalLegend({ color, label, pct, target }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--ink-3)" }}>
        <span style={{ width: 10, height: 10, background: color, borderRadius: 2 }} />{label}
      </div>
      <div style={{ fontFamily: "IBM Plex Mono, monospace", fontWeight: 500, fontSize: 16, marginTop: 2 }}>{fmt(pct, 0)}%</div>
      <div style={{ fontSize: 10.5, color: "var(--ink-3)" }}>{target}</div>
    </div>);

}

// ── The breast milk assumed (NF-12) ─────────────────────────────
// NOURISH (Belfort, Inder; JAMA Pediatrics) found a unit's standard
// fortification enough for very preterm infants and did not support routine
// milk analysis, so NeoFeed keeps an assumed breast milk, has no measured-milk
// input, and says what it assumes (Pp's apply list, 2026-10-27).
// Every figure is read from window.NEOFEED_DATA when it renders, never a copy
// (test/verify-show-working-1028.cjs §3). Screen only; the print form and the
// copied order read none of it. A day can have two feeds (main's #182): it reads
// the feeds given, never feed 1's picker alone, which can sit at 0 mL beside
// feed 2. Step 3's working panels, four buttons under the tiles, were here until
// 2026-12-25 (Pp).
const BM_ASSUMED_FEEDS = { BM_20: false, BM_HMF_24: true, FBM_INF_MIX: true, BM_PFP_22: false, BM_PFP_24: false, BM_PFP_27: false };   // feed → carries HMF

// One figure in the milk line, keyed for the harness; `t` is one already formatted.
function WorkVal({ k, v, d = 2, t }) {
  return <span className="num" data-v={k}>{t ?? fmt(v, d)}</span>;
}

// `keys`: the EN_DB key of each feed given today.
function MilkAssumption({ keys }) {
  const bmKeys = keys.filter((k) => k in BM_ASSUMED_FEEDS);
  const donor = keys.includes("DONOR_BM") ? D.EN_DB.DONOR_BM : null;
  if (bmKeys.length === 0 && !donor) return null;
  const bm = D.EN_DB.BM_20, bmh = D.EN_DB.BM_HMF_24;
  const hmfG = D.EN_HMF_PROTEIN_G_PER_DOSE;
  const hmfKcal = D.EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN.kcal * hmfG;
  const quiet = { color: "var(--ink-3)" };
  return (
    <div className="en-milk-assumption" data-rule="CR-U-BREASTMILK" style={{ marginTop: 8, paddingTop: 6,
      borderTop: "1px dashed var(--line-2)", fontSize: 11, color: "var(--ink-2)", lineHeight: 1.5 }}>
      {bmKeys.length > 0 && (
        <div>
          นมแม่ที่ใช้คำนวณ ต่อ 100 mL: protein <WorkVal k="bm.pro" v={bm.pro} /> g · <WorkVal k="bm.kcal" v={bm.kcal} d={1} /> kcal
          <span style={quiet}> · {bm.source}</span>
        </div>
      )}
      {donor && (
        <div>
          Donor milk ที่ใช้คำนวณ ต่อ 100 mL: true protein <WorkVal k="dbm.pro" v={donor.pro} /> g · <WorkVal k="dbm.kcal" v={donor.kcal} d={1} /> kcal
          <span style={quiet}> · {donor.source}</span>
        </div>
      )}
      {bmKeys.some((k) => BM_ASSUMED_FEEDS[k]) && (
        <div>
          HMF ที่เติมต่อ 100 mL: protein +<WorkVal k="hmf.pro" v={hmfG} /> g · +<WorkVal k="hmf.kcal" v={hmfKcal} d={1} /> kcal
          รวมเป็น <WorkVal k="bmhmf.pro" v={bmh.pro} /> g · <WorkVal k="bmhmf.kcal" v={bmh.kcal} d={1} /> kcal
          <span style={quiet}> · {bmh.source.replace(/^BM_20 \+ /, "")}</span>
        </div>
      )}
      {bmKeys.includes("FBM_INF_MIX") && <div style={quiet}>{D.EN_DB.FBM_INF_MIX.note}</div>}
      <div style={{ fontWeight: 600 }}>{bmKeys.length > 0
        ? "นมแม่จริงแต่ละคนมีโปรตีนและพลังงานไม่เท่ากัน ค่านี้มาจากแหล่งอ้างอิง ไม่ได้วัดจากนมของแม่คนนี้"
        : "Donor milk แต่ละ pool มีโปรตีนและพลังงานไม่เท่ากัน ค่านี้มาจากแหล่งอ้างอิง ไม่ได้วัดจากนมขวดนี้"}</div>
    </div>
  );
}

// ── KCMH Pediatric PN Order Form (print only) ───────────────────
// Two sheets, printed back to back (Praew, 2026-09-22).
//
// FRONT — the doctor's order, in the KCMH paper form's own layout and words
// ("เอาหน้าตาที่หมอสั่ง confirm เห็นเท่าเดิม"), one table row per product, so
// every figure sits on its own product's line whichever products are
// ordered, and an ordered product's line is bold. The per-kg and in-bag
// cells used to stack only the products ordered: with no Na acetate,
// Glycophos's 1.5 mL sat on the Na acetate line and KCl's 2 mEq on K₂HPO₄'s
// ("ค่าที่ขึ้น per kg มันไม่ตรงกับ Na เดี๋ยวจะสั่งผิด"). No alert text: alerts are
// settled in the app, at Save ("อะไรจะ alert ให้คุยให้เสร็จใน app").
//
// BACK — pharmacy's: the Factor, the bag recipe in mL of each stock, what
// reaches the infant, the critical-value confirmation, changes since the
// last order, and who saved it.
//
// Two harness contracts: the patient table stays the form's first direct
// <table> child (the parity and §6 figure sweeps skip it), and the
// provenance footer stays the form's last child.
function PrintOrderForm({ patient, dol, wtG, wtKg, curWtG, usingBirthWeight, tpnWtManual, autoWtG, route, orderDate, dexPct, totalTPN_mL, entryId,
  aaPerKg, lipidPerKg, lipidDripHours, naCl, naAcet, glycophosP, kCl, k2hpo4, mgPerKg, caPerKg,
  inclSoluvit, inclPeditrace, znPerKg, inclAddamel, heparinUmL, calc,
  suppVitD, suppCa, suppCaType, suppPO4, suppPO4Type, suppMTV, suppFerdek, suppFeType,
  mineral, published, targets, savedMeta, critOverride, orderChanges, previousDol, noTpnSheet, printAcks = [] }) {
  // "Normal requirement" comes from the same targets the tiles use — it used
  // to be hard-coded form text (P 30-70, Ca 50-120, K 1-3) that contradicted
  // the calculator after the 2026-09-05 phosphorus correction (review F4).
  // Kept on the paper-form front too (Praew, 2026-09-22).
  const rng = (r) => (r ? `${r[0]}–${r[1]}` : "—");
  // The Ca:P band the sheet prints, from the patient's rule set (data.js ruleTablesFor).
  const caPBand = D.ruleTablesFor(patient).TARGETS.caP(dol, wtG, patient?.bw, patient?.ga);
  const tgtNote = targets ? `NeoFeed target DOL ${dol} · ${targets.source}` : "";
  const savedAtLabel = savedAtLabelOf(savedMeta?.at);

  // Never a trailing zero on the pharmacy form (D.displayNum, 2026-09-22).
  const f  = (n, d=1) => (isFinite(n) && n > 0) ? D.displayNum(n, d) : "—";
  const printLipidPump = D.pumpRate(calc.lipidBagVol, lipidDripHours || 24);
  const f0 = (n)      => f(n, 0);
  // WFI q.s. can legitimately be 0 or negative (over-filled bag) — must not print "—"
  const fSigned = (n, d=1) => D.displayNum(n, d);
  const normalizedOrderDate = D.normalizeDateStr(orderDate) || D.todayLocal();
  const orderDateLabel = new Date(`${normalizedOrderDate}T12:00:00`).toLocaleDateString("th-TH", { year:"numeric", month:"2-digit", day:"2-digit" });
  const printedAt = new Date().toLocaleDateString("th-TH", { year:"numeric", month:"2-digit", day:"2-digit" });
  const chk = (v) => v ? "☑" : "☐";
  // 1.5px, not 3px, so the fullest order is one A4 page (Pp, 2026-11-02). The font sizes
  // are unchanged; the shells' @media print block sets the row line height.
  const td  = { border:"1px solid #999", padding:"1.5px 6px", verticalAlign:"top", fontSize:10 };
  const tdr = { ...td, textAlign:"right" };
  const tdh = { ...td, background:"#f0f0f0", fontWeight:600, textAlign:"center" };
  const tdGroup = { ...td, fontWeight:700, background:"#fafafa" };
  // An ordered product's line is bold; one not ordered is plain and grey.
  const tdRx = (on) => on ? { ...td, fontWeight:700 } : { ...td, color:"#555" };
  const plain = { fontWeight:400 };
  const note = { fontSize:9, color:"#555", fontWeight:400 };
  const bag = totalTPN_mL > 0;
  const aaKey = calc.aaStockKey || "aminoven10";
  const orals = [
    suppMTV && <span key="mtv">{chk(true)} Munti-vim Drop <strong>1</strong> mL/day</span>,
    suppVitD > 0 && <span key="vd">{chk(true)} Vitamin D drops <strong>{suppVitD}</strong> IU/kg/d = <strong>{f0(suppVitD * (wtKg||0))}</strong> IU/day</span>,
    suppCa > 0 && <span key="ca">{chk(true)} Ca oral ({D.SUPP_DB[suppCaType]?.label}) <strong>{suppCa}</strong> mg/kg/d = <strong>{f0(suppCa*(wtKg||0))}</strong> mg → {f(suppCa*(wtKg||0)/(D.SUPP_DB[suppCaType]?.ca_mg_per_unit||1),2)} tab/day</span>,
    suppPO4 > 0 && <span key="po4">{chk(true)} PO₄ oral ({D.SUPP_DB[suppPO4Type]?.label}) <strong>{suppPO4}</strong> mg/kg/d = <strong>{f0(suppPO4*(wtKg||0))}</strong> mg → {f(suppPO4*(wtKg||0)/(D.SUPP_DB[suppPO4Type]?.po4_mg_per_ml||1),1)} mL/day</span>,
    suppFerdek > 0 && <span key="fe">{chk(true)} Fe oral ({D.SUPP_DB[suppFeType]?.label}) <strong>{suppFerdek}</strong> mg/kg/d = <strong>{f(suppFerdek*(wtKg||0),1)}</strong> mg → {f(suppFerdek*(wtKg||0)/(D.SUPP_DB[suppFeType]?.fe_mg_per_ml||1),2)} mL/day</span>,
  ].filter(Boolean);
  // The paper form's amino-acid list, ours ticked.
  // PED AMINE is the same 10% product line for pharmacy (TPN team and Pp, 2026-10-28).
  // No age range after the two 10% products: the ward asked to drop "(0-1 yr.)" and
  // "(>1 Yr.)" (ward request, 2026-11-16).
  const AA_CHOICES = [["aminoven10", "10% Aminoven infant / PED AMINE"], [null, "10% Amiparen"], [null, "8% Aminoleban"],
    [null, "7% Nephrosteril"], ["aminoplasmal15", "15% Aminoplasmal"]];

  // Who signs — the paper form's own line, left blank for the doctor to write and sign
  // (Pp, 2026-11-06: "รายชื่อแพทย์ตรงหน้าปริ้น ไม่ต้องขึ้นตามล็อกอินก็ได้ เพราะต้องลงชื่อใหม่
  // อยู่ดี"): a nurse may print the ward's orders, and the doctor who checks each one
  // signs it, who need not be the one logged in when it was saved. Until then it
  // printed the saver's name (TPN team, 2026-09-22; name only, 2026-09-28). The back
  // sheet's "บันทึกโดย" names the saver on screen only: .print-back does not print
  // (2026-10-28), so no saver's name reaches paper. The saved row keeps who saved it. With a confirmed critical value the line sits
  // inside the red box, so the signature is on the same page as the confirmation it signs
  // (Pp, 2026-11-02). The shells' @media print block keeps the box and the line unsplit.
  // Inside the box the line also names the infant and the day, the same strings the sheet prints at its
  // top: if an order ever overflows, the box and its signature move whole to page 2, and that page
  // must not be anonymous (Pp, 2026-11-02). Plain spans, not <strong>: they are not figures. The gap above
  // the line is room to sign by hand, so it is not cut to fit; an order with no critical value keeps its
  // line as it was.
  // The red box holds a reason confirmed at Submit, the ticks made before Print, or both.
  const inCritBox = !!critOverride || printAcks.length > 0;
  const signRow = (
    <div className="print-sign" style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", gap:"4px 12px",
      marginTop:inCritBox ? 18 : 14, flexWrap:inCritBox ? "wrap" : undefined }}>
      <div>แพทย์ <span className="print-doctor">..............................................................</span> (ลงนาม)</div>
      {inCritBox && (
        <div className="print-sign-id">NeoFeed ID: <span style={{ fontWeight:700 }}>{patient?.sessionId || "—"}</span> · {noTpnSheet ? "วันที่สั่ง" : "วันที่ให้ TPN"}: <span style={{ fontWeight:700 }}>{orderDateLabel}</span></div>
      )}
      <div>รหัส ................................</div>
    </div>
  );

  return (
    // data-session-id and data-entry-id name the order on this sheet, so the
    // ward's Print ทั้งหมด can check each sheet it collects is the order it
    // opened (app.jsx CalculatorView) before it goes into the one print job.
    <div id="print-form" data-session-id={patient?.sessionId || ""} data-entry-id={entryId || ""} style={{ position:"relative", fontFamily:"'IBM Plex Sans','Sarabun',serif", fontSize:10.5, color:"#000", padding:"0 2mm", display:"none" }}>

      {/* Draft watermark — printed before Submit locks the row (see the
          publish-lock design). Not shown once published, and never shown at
          all with D.ENABLE_PUBLISH_GATE off (Calculator passes published=true
          unconditionally in that case). */}
      {!published && (
        <div aria-hidden="true" style={{
          position:"absolute", top:"45%", left:"50%",
          transform:"translate(-50%, -50%) rotate(-30deg)",
          fontSize:44, fontWeight:800, color:"rgba(200,0,0,0.28)",
          letterSpacing:4, whiteSpace:"nowrap", pointerEvents:"none", zIndex:10,
        }}>รอผลแลป</div>
      )}

      {/* A revision says so at the top right of the doctor's sheet, where
          pharmacy looks first: the order it replaces may already be mixed
          (TPN team, 2026-10-28). */}
      {(savedMeta?.revision || 1) > 1 && (
        <div className="print-revision" style={{ position:"absolute", top:"4mm", right:"6mm",
          border:"1.5px solid #000", padding:"1px 6px", fontWeight:700, fontSize:11 }}>
          Revision · ฉบับที่ {savedMeta.revision}
        </div>
      )}

      {/* ════════════ FRONT — the doctor's order ════════════ */}
      {/* The gaps between the front's blocks went from 6 or 8 px to 3 px on 2026-12-01, to pay for
          the 21 mm sticker box: the fullest order (14 alerts, a 300-character reason) measured
          282.4 mm in CI against a 281 mm page. No text was shrunk or cut. */}
      <div style={{ textAlign:"center", borderBottom:"2px solid #000", paddingBottom:4, marginBottom:3 }}>
        {/* The short sheet is not a PN order (Vera, fifth review; Pp, 2026-11-01: "Retitle it"). */}
        <div style={{ fontWeight:700, fontSize:13 }}>{noTpnSheet ? "NO TPN — ORAL / STOP ORDER" : "PEDIATRIC PARENTERAL NUTRITION ORDER FORM"}</div>
        <div style={{ fontSize:11 }}>กลุ่มงานเภสัชกรรม ร.พ.จุฬาลงกรณ์</div>
      </div>

      {/* Patient info — must stay the form's first direct <table> child */}
      <table style={{ width:"100%", borderCollapse:"collapse", marginBottom:4, fontSize:10.5 }}>
        <tbody>
          <tr>
            <td style={{ width:"45%" }}>ชื่อ: <strong>{D.patientName(patient) || "—"}</strong>
              {patient?.twinSuffix && <strong> (Twin {patient.twinSuffix})</strong>}</td>
            {/* Was labeled "AN:" — read as the hospital's real Admission Number, but this
                is NeoFeed's own sessionId: "NF-" and six random digits since 2026-09-27,
                initials+BW+twinSuffix before. Mislabeling it as AN gives a pharmacist a false
                cross-check against the chart. */}
            <td style={{ width:"30%" }}>NeoFeed ID: <strong>{patient?.sessionId || "—"}</strong></td>
            <td>{noTpnSheet ? <>วันที่สั่ง: <strong>{orderDateLabel}</strong></>
              : <>วันที่ให้ TPN: <strong>{orderDateLabel}</strong></>}</td>
          </tr>
          {/* NeoFeed deliberately stores no HN/AN (PDPA minimisation), but
              pharmacy needs a chart identifier to dispense against — so the
              form leaves a box for it to be written or stickered on. The
              hospital's sticker (name, barcode, HN, AN) is 6 × 2 cm; the box is
              a little larger so a hand-placed sticker fits, under the name and
              the NeoFeed ID, never over them (Pp, 2026-12-01, with a photo of a
              sticker over the AN line). Its size is divided by the print zoom
              (fitPrintSheet), so it prints at this size whatever zoom is picked. */}
          <tr>
            <td rowSpan={3} style={{ verticalAlign:"top" }}>
              <div className="print-sticker-box" style={{
                width:"calc(62mm / var(--print-zoom, 1))", height:"calc(21mm / var(--print-zoom, 1))",
                border:"1px dashed #555", boxSizing:"border-box",
                display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
                color:"#888", fontSize:10, lineHeight:1.3 }}>
                <div>เขียนหรือติดสติกเกอร์</div>
                <div style={{ fontSize:9 }}>HN · AN</div>
              </div>
            </td>
            {/* Age, ward and the dosing weight on one line, beside the sticker box, so the
                box adds as little height as it can to a sheet that must stay one A4 page. */}
            <td colSpan={2}>อายุ: DOL <strong>{dol}</strong> &nbsp; ตึก: <strong>{D.bedLabelOf(patient?.currentBed) || "—"}</strong>
              &nbsp; Weight for calculation: <strong>{f(wtKg, 2)}</strong> Kg
              {usingBirthWeight && <span style={{ fontSize:9, color:"#555" }}> (birth weight — current {curWtG}g not yet regained)</span>}
              {/* A dosing weight that is neither the scale reading nor the
                  birth-weight floor, typed or kept from an earlier order (CR-WT-HOLD),
                  prints with what the automatic rule would have given — pharmacy can
                  see the difference without opening the app. */}
              {tpnWtManual && <span style={{ fontSize:9, color:"#555" }}> (กำหนดเอง — current {curWtG}g, อัตโนมัติ {autoWtG}g)</span>}</td>
          </tr>
          <tr>
            {/* Frontend only (Pp, 2026-11-05): patient.pnIndication,
                liverDysfunction and renalDysfunction have no Patient_Registry
                column yet, so an older record reads "—"/undefined here, same
                as diagnosis always has, and both boxes print unticked. */}
            <td colSpan={2}>โรค: <strong>{patient?.diagnosis || "—"}</strong> &nbsp; Indication for PN: <strong>{patient?.pnIndication || "—"}</strong>
              <br />{patient?.liverDysfunction ? <strong>☑ Liver Dysfunction</strong> : <>☐ Liver Dysfunction</>}
              &nbsp; {patient?.renalDysfunction ? <strong>☑ Renal Dysfunction</strong> : <>☐ Renal Dysfunction</>}</td>
          </tr>
          {/* The paper form's Nutritional Status row is left off (TPN team,
              2026-09-28). */}
          <tr>
            {/* No route (null) is a day with no bag, or a draft (which cannot
                print): neither box is ticked. A No TPN sheet has no route at
                all, whatever route the order last held. Peripheral and Central
                each on a line of its own, so the tick reads at a glance (Pp,
                2026-12-01). */}
            <td colSpan={2} className="print-route">
              <div style={{ display:"flex", gap:6 }}>
                <div>Route of Delivery:</div>{" "}
                {noTpnSheet ? <div>— (No TPN)</div> : <div>
                  <div>{route === "peripheral" ? <strong>☑ Peripheral</strong> : <>☐ Peripheral</>} (&lt;{D.OSM_PERIPHERAL_MAX} mOsm/L)</div>{" "}
                  <div>{route === "central" ? <strong>☑ Central</strong> : <>☐ Central</>}</div>
                </div>}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* A No TPN order's short sheet (Pp, 2026-11-01): no TPN lines, route,
          vitamins or heparin, only "TPN stopped today" and any oral orders,
          which ride on this sheet. It prints on the first No TPN day after a
          TPN day or when it cancels the day's TPN order (D.orderPrints); its
          other line, "No TPN today", went with the oral-only sheet (Pp,
          2026-12-19). */}
      {noTpnSheet ? (<>
      <div className="print-no-tpn print-tpn-stopped" style={{ fontWeight:700, border:"1.5px solid #000", padding:"4px 8px", margin:"4px 0", fontSize:11 }}>
        TPN stopped today
      </div>
      <table style={{ width:"100%", borderCollapse:"collapse", marginTop:4, fontSize:10 }}>
        <tbody>
          <tr>
            <td style={{ ...td, fontWeight:700 }}>8. Other</td>
            <td style={td}>{orals.length === 0 ? "—" : orals.map((o, i) => <div key={i} style={plain}>{o}</div>)}</td>
          </tr>
        </tbody>
      </table>
      </>) : (<>
      <div style={{ fontWeight:700, borderBottom:"1px solid #000", marginBottom:4 }}>PARENTERAL NUTRITION FLUID:</div>
      <table style={{ width:"100%", marginBottom:4, fontSize:10.5 }}><tbody>
        <tr>
          <td>Total Volume</td>
          <td><strong>{f(totalTPN_mL, 1)}</strong> mL (Delivered Vol.) / <strong>{f(calc.preparedVol,1)}</strong> mL (Prepared Vol.) / Day
            {/* The bag's own osmolarity, small, on the front sheet (Pp,
                2026-11-15: "osm เอาขึ้นหน้าแรกตัวเล็กๆ ได้"). On this line, not
                the Route cell: there it wrapped in CI's wide font and pushed the
                fullest order 3.8 mm onto a second page. Rounded as the
                Osmolarity tile, its alert and CR-OSM-PERIPH read it (fmt →
                displayNum), so all of them read one number. No bag volume,
                or an estimate of 0 (no dextrose, AA or electrolyte), no figure;
                nor with no dosing weight, where the calc returns a placeholder
                osm of 300 that is not the bag's (Vera, PR #265). */}
            {totalTPN_mL > 0 && wtKg > 0 && calc.osm > 0 && (
              <span className="print-osm" style={{ fontSize:9, color:"#333" }}> · Bag osm {fmt(calc.osm, 0)} mOsm/L</span>
            )}
            {/* The Factor beside it, the same size (Pp, 2026-12-01: pharmacy wrote it in by
                hand). The back sheet's figure, three decimals; none without a bag or a weight. */}
            {totalTPN_mL > 0 && wtKg > 0 && calc.factor > 0 && (
              <span className="print-factor" style={{ fontSize:9, color:"#333" }}> · Factor {f(calc.factor, 3)}</span>
            )}</td>
        </tr>
        <tr>
          <td>Dextrose</td>
          <td>Final Conc. <strong>{dexPct || "—"}%</strong> = <strong>{f(calc.dexG_bag,1)}</strong> g. (ในถุง) = <strong>{wtKg ? f(calc.dexGPerKg,2) : "—"}</strong> g/kg/d → <strong>{f(calc.d50wVol,1)}</strong> mL (D50W)
            {/* GIR after D50W (Pp, 2026-12-01): the Calculator tile's figure, one decimal,
                from the delivered dextrose; none without a bag, a dosing weight or any dextrose
                (a dextrose-free bag printed "— mL (D50W) (GIR 0 …)"). Two decimals where one would
                read as the hard limit itself, as the alert does (12.04 next to "GIR critically high"). */}
            {totalTPN_mL > 0 && wtKg > 0 && calc.gir > 0 && (
              <span className="print-gir"> (GIR <strong>{fmt(calc.gir, fmt(calc.gir, 1) === fmt(D.GIR_HARD_HI, 1) ? 2 : 1)}</strong> mg/kg/min)</span>
            )}</td>
        </tr>
        <tr>
          <td style={{ verticalAlign:"top" }}>Amino acid</td>
          <td>
            {/* Two lines, not six (Pp, 2026-11-02): the ticked product with its dose,
                then the paper form's other choices side by side, all still printed. */}
            <div className="print-aa-picked" style={{ display:"flex", gap:12 }}>
              {AA_CHOICES.filter(([key]) => key === aaKey).map(([key, label]) => (
                <div key={label} style={{ fontWeight:700 }}>{chk(true)} {label}</div>
              ))}
              <div>= <strong>{f(aaPerKg,2)}</strong> g/kg/d = <strong>{f(calc.solVol?.aa,1)}</strong> mL</div>
            </div>
            <div className="print-aa-others" style={{ display:"flex", flexWrap:"wrap", gap:"0 10px", color:"#555" }}>
              {AA_CHOICES.filter(([key]) => key !== aaKey).map(([key, label]) => (
                <div key={label}>{chk(false)} {label}</div>
              ))}
              <div>☐ Other ........</div>
            </div>
          </td>
        </tr>
        <tr>
          <td>Lipid</td>
          <td><span style={lipidPerKg > 0 ? { fontWeight:700 } : undefined}>{chk(lipidPerKg > 0)} 20% SMOF</span> &nbsp;<span style={{ color:"#555" }}>☐ 20% Intralipid &nbsp;☐ 20% Clinoleic &nbsp;☐ Other (Specify) ....</span>
            &nbsp;= <strong>{f(lipidPerKg,3)}</strong> g/kg/d = <strong>{f(calc.solVol?.lipidSMOF,1)}</strong> mL</td>
        </tr>
        <tr>
          <td>Fat soluble vitamin</td>
          <td><span style={calc.vitalipidVol > 0 ? { fontWeight:700 } : undefined}>{chk(calc.vitalipidVol > 0)} Vitalipid N infant</span> = <strong>{f(calc.vitalipidVol,1)}</strong> mL</td>
        </tr>
      </tbody></table>

      <table style={{ width:"100%", borderCollapse:"collapse", marginTop:4, fontSize:10 }}>
        <thead>
          <tr>
            <th style={tdh} rowSpan={2}>Electrolyte</th>
            <th style={tdh} colSpan={2}>Prescribed</th>
            <th style={tdh} rowSpan={2}>Normal Requirement</th>
          </tr>
          <tr>
            <th style={tdh}>per kg</th>
            <th style={tdh}>total per day<br/><span style={{fontWeight:400,fontSize:9}}>(For Pharmacist Only — in bag, × Factor)</span></th>
          </tr>
        </thead>
        <tbody>
          {/* 1. Na⁺ — a row per product, then Total Na */}
          <tr>
            <td style={tdGroup} colSpan={3}>1. Na⁺</td>
            <td style={td} rowSpan={5}>Na {rng(targets?.na)} mEq/kg/day<br/><span style={{ fontSize:9, color:"#555" }}>{tgtNote}</span></td>
          </tr>
          <tr>
            <td style={tdRx(naCl > 0)}>{chk(naCl > 0)} NaCl</td>
            <td style={tdr}>{naCl > 0 ? <><strong>{naCl}</strong> mEq</> : "—"}</td>
            <td style={tdr}>{naCl > 0 ? <><strong>{f(naCl*(calc.factor||0),1)}</strong> mEq = <strong>{f(calc.solVol?.naCl,1)}</strong> mL</> : "—"}</td>
          </tr>
          <tr>
            <td style={tdRx(naAcet > 0)}>{chk(naAcet > 0)} Na Acetate</td>
            <td style={tdr}>{naAcet > 0 ? <><strong>{naAcet}</strong> mEq</> : "—"}</td>
            <td style={tdr}>{naAcet > 0 ? <><strong>{f(naAcet*(calc.factor||0),1)}</strong> mEq = <strong>{f(calc.solVol?.naAcet,1)}</strong> mL</> : "—"}</td>
          </tr>
          <tr>
            <td style={tdRx(glycophosP > 0)}>{chk(glycophosP > 0)} Disodium glycerophosphate<br/><span style={plain}>(Na = {S.glycophos.naMeqPerMl} mEq/mL, P = {S.glycophos.pMgPerMl} mg/mL)</span></td>
            {/* The paper form's "{ mL · Na mEq · P mg }": the mL is the dose;
                Na and P are what it brings, so plain text (not figures). */}
            <td style={tdr}>{glycophosP > 0 ? <><strong>{f(glycophosP, 4)}</strong> mL<br/><span style={note}>Na {f(glycophosP * S.glycophos.naMeqPerMl, 2)} mEq · P {f(glycophosP * S.glycophos.pMgPerMl, 3)} mg</span></> : "—"}</td>
            <td style={tdr}>{glycophosP > 0 ? <><strong>{f(calc.solVol?.glycophos,1)}</strong> mL</> : "—"}</td>
          </tr>
          <tr>
            <td style={{ ...td, textAlign:"right" }}>Total Na</td>
            <td style={tdr}><strong>{f(calc.naKg,2)}</strong> mEq</td>
            <td style={tdr}></td>
          </tr>
          {/* 2. K⁺ */}
          <tr>
            <td style={tdGroup} colSpan={3}>2. K⁺</td>
            <td style={td} rowSpan={3}>K⁺ {rng(targets?.k)} mEq/kg/day<br/>P {rng(targets?.p)} mg/kg/day<br/>K⁺ in bag: {kBagLimitParts(D.kBagLimitsFor(route), "confirm >").join(" · ")} mEq/L ({route === "central" ? "central" : route === "peripheral" ? "peripheral" : "no route"})</td>
          </tr>
          <tr>
            <td style={tdRx(k2hpo4 > 0)}>{chk(k2hpo4 > 0)} K₂HPO₄<br/><span style={plain}>(K {S.k2hpo4.kMeqPerMl} mEq/mL, P {S.k2hpo4.pMgPerKMeq} mg/mL)</span></td>
            <td style={tdr}>{k2hpo4 > 0 ? <>K <strong>{k2hpo4}</strong> mEq<br/>P <strong>{f(k2hpo4*S.k2hpo4.pMgPerKMeq,1)}</strong> mg</> : "—"}</td>
            <td style={tdr}>{k2hpo4 > 0 ? <><strong>{f(k2hpo4*(calc.factor||0),1)}</strong> mEq = <strong>{f(calc.solVol?.k2hpo4,1)}</strong> mL</> : "—"}</td>
          </tr>
          <tr>
            {/* The bag's K⁺ concentration in small type on the front, since K⁺ is a high-alert drug (TPN
                unit through Pp, 2026-11-19: "K in bag ถ้าพอเติมได้ ตัวเล็กๆ ให้ pharmacy มั่นใจ"). After KCl
                since 2026-12-01 (Pp: "KCl ให้เพิ่ม K concentration ตัวเล็กๆ"); it was on the K⁺ group's line,
                where it went unseen. It is the whole bag's K⁺, K₂HPO₄ included. The back sheet's line does not
                reach paper (.print-back is hidden in print). Same guard as the Bag osm line: no figure without
                a bag volume and a dosing weight, and none for a K-free bag ("K⁺ in bag 0"). "K⁺ in bag N mEq/L (KCl + K₂HPO₄)" (the cell is nowrap, as its wrap to two lines cost the
                fullest order 3.6 mm and its one page) says the
                figure is the whole bag's K⁺, not the KCl line's alone (Pp, 2026-12-01, after a cold reader). One decimal, not the tile's whole number: pharmacy reads it
                against the limits printed beside it, and a central bag graded 120.4 (critical) would print
                "120" next to "confirm > 120" (Vera). */}
            <td style={{ ...tdRx(kCl > 0), whiteSpace:"nowrap" }}>{chk(kCl > 0)} KCl ({S.kCl.kMeqPerMl} mEq/mL){totalTPN_mL > 0 && wtKg > 0 && calc.kMeqPerL > 0 && (<>
              <span className="print-kbag" style={{ fontSize:9, color:"#333", fontWeight:400 }}> · K⁺ in bag {fmt(calc.kMeqPerL, 1)} mEq/L (KCl + K₂HPO₄)</span></>
            )}</td>
            <td style={tdr}>{kCl > 0 ? <><strong>{kCl}</strong> mEq</> : "—"}</td>
            <td style={tdr}>{kCl > 0 ? <><strong>{f(kCl*(calc.factor||0),1)}</strong> mEq = <strong>{f(calc.solVol?.kCl,1)}</strong> mL</> : "—"}</td>
          </tr>
          {/* 3. Mg⁺⁺ and 4. Ca⁺⁺ — one product each */}
          <tr>
            <td style={tdRx(mgPerKg > 0)}>3. Mg⁺⁺ &nbsp;{chk(mgPerKg > 0)} 10% MgSO₄</td>
            {/* Mg in elemental mg first, its mEq beside it (TPN team, 2026-10-28). */}
            <td style={tdr}>{mgPerKg > 0 ? <><strong>{f(mgPerKg*D.MG_MG_PER_MEQ,2)}</strong> mg<br/><span style={note}>({f(mgPerKg,2)} mEq)</span></> : "—"}</td>
            <td style={tdr}>{mgPerKg > 0 ? <><strong>{f(mgPerKg*D.MG_MG_PER_MEQ*(calc.factor||0),1)}</strong> mg ({f(mgPerKg*(calc.factor||0),2)} mEq) = <strong>{f(calc.solVol?.mg,1)}</strong> mL</> : "—"}</td>
            <td style={td}>Mg {rng(targets?.mg)} mg/kg/day</td>
          </tr>
          <tr>
            <td style={tdRx(caPerKg > 0)}>4. Ca⁺⁺ &nbsp;{chk(caPerKg > 0)} Ca Gluconate</td>
            <td style={tdr}>{caPerKg > 0 ? <><strong>{caPerKg}</strong> mg</> : "—"}</td>
            <td style={tdr}>{caPerKg > 0 ? <><strong>{f0(caPerKg*(calc.factor||0))}</strong> mg = <strong>{f(calc.solVol?.ca,1)}</strong> mL</> : "—"}</td>
            <td style={td}>Ca {rng(targets?.ca)} mg/kg/day (Ca:P {caPBand[0]}–{caPBand[1]}:1 mass)</td>
          </tr>
          {/* 5. Multivitamin */}
          <tr>
            <td style={tdGroup} colSpan={3}>5. Multivitamin</td>
            <td style={td} rowSpan={3}>Soluvit N {S.soluvit.mlPerKg} mL/kg/day (max {S.soluvit.maxMl} mL/day)</td>
          </tr>
          <tr>
            <td style={tdRx(inclSoluvit && bag)}>{chk(inclSoluvit)} Soluvit N</td>
            <td style={tdr} colSpan={2}><strong>{inclSoluvit ? f(calc.soluvitVol,1) : "—"}</strong> mL/day</td>
          </tr>
          <tr>
            <td style={tdRx(false)}>☐ อื่นๆ ........</td>
            <td style={tdr} colSpan={2}></td>
          </tr>
          {/* 6. Trace Element — Peditrace, Addamel N (never offered), ZnSO₄ */}
          <tr>
            <td style={tdGroup} colSpan={3}>6. Trace Element</td>
            <td style={td} rowSpan={4}>Peditrace {S.peditrace.mlPerKg} mL/kg/day (max {S.peditrace.maxMl} mL/day)
              <div style={{ marginTop:2 }}>Zn รวม {f(calc.znTotal_mg, 2)} mg/day{wtKg > 0 && calc.znTotal_mg > 0 ? ` (${f(calc.znTotal_mg / wtKg, 2)} mg/kg/d)` : ""} · max {D.MAX_ZN_MG_DAY} mg/day</div></td>
          </tr>
          <tr>
            <td style={tdRx(inclPeditrace && bag)}>{chk(inclPeditrace)} Peditrace (Zn {S.peditrace.znMgPerMl * 1000} µg/mL)</td>
            <td style={tdr} colSpan={2}><strong>{inclPeditrace ? f(calc.peditrace_vol,1) : "—"}</strong> mL/day</td>
          </tr>
          <tr>
            <td style={tdRx(false)}>☐ Addamel N (Zn 650 µg/mL)</td>
            <td style={tdr} colSpan={2}>—</td>
          </tr>
          {/* The paper form's "ZnSO₄ (Additional to the above)" line: per kg
              as ordered, and the bag's amount × Factor. Elemental Zn, said
              outright — a ZnSO₄ salt figure would be ~4.4× higher (TPN team,
              2026-09-22; pharmacy confirmed elemental, 2026-10-25). Its mL, from
              the 1 mg Zn/mL stock, is on the back. */}
          <tr>
            <td style={tdRx(znPerKg > 0)}>{chk(znPerKg > 0)} ZnSO₄ (Additional to the above) <span style={note}>elemental Zn</span></td>
            <td style={tdr}><strong>{znPerKg > 0 ? znPerKg : "—"}</strong> mg Zn/kg</td>
            <td style={tdr}><strong>{znPerKg > 0 ? f(calc.znSO4_bag_mg, 2) : "—"}</strong> mg Zn</td>
          </tr>
          {/* 7. Heparin: the U/mL ordered, then the mL of 100 U/mL stock the
              prepared bag takes, the back sheet's heparin mL. Until
              2026-11-16 its mL was on the back only, which has not printed since
              2026-10-28, so the paper carried no heparin volume (ward, 2026-11-16). */}
          <tr className="print-heparin">
            <td style={tdRx(heparinUmL > 0)}>7. Heparin ({S.heparin.unitsPerMl} unit/mL)</td>
            <td style={tdr}><strong>{heparinUmL}</strong> unit/mL</td>
            <td style={tdr}>{heparinUmL > 0 && bag ? <><strong>{f(calc.solVol?.heparin,1)}</strong> mL</> : "—"}</td>
            <td style={td}>0.5–{D.HEPARIN_USUAL_MAX_U_ML} unit/mL</td>
          </tr>
          {/* 8. Other — the oral orders, which the paper form has no line for */}
          <tr>
            <td style={{ ...td, fontWeight:700 }}>8. Other</td>
            <td style={td} colSpan={3}>
              {orals.length === 0 ? "........" : orals.map((o, i) => <div key={i} style={plain}>{o}</div>)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* The lipid pump rate and the doctor's critical-value confirmation sit
          on the doctor's sheet since the pharmacy sheet stopped printing (Pp,
          2026-10-28, after Vera): the ward sets the pump from the order, and
          pharmacy must see that a critical value was confirmed, and why.
          "แพทย์ยืนยันคำสั่ง" above the critical-value heading, whose own text
          is unchanged: Center Point's sheet prints it too, and the parity
          check reads the alerts after it. */}
      <div className="print-lipid-rate" style={{ marginTop:3, fontSize:10.5 }}>
        {/* The rate at 0.1 mL/hr and the hours the pump actually runs at it
            (Pp, 2026-11-06; D.pumpRate), as Step 3 shows them. */}
        Lipid pump rate: bag total <strong>{f(calc.lipidBagVol,1)}</strong> mL
        = Rate <strong>{printLipidPump ? f(printLipidPump.rate,1) : "—"}</strong> mL/hr, infusion <strong>{printLipidPump ? f(printLipidPump.hours,1) : "—"}</strong> h
        {/* A conversion of two figures printed on this line, so plain
            text like the Mg mEq beside its mg — not a dose of its own. */}
        {lipidPerKg > 0 && <span style={{ fontSize:9.5 }}> (= {f(D.lipidGkghAt(lipidPerKg, calc.lipidBagVol, lipidDripHours || 24), 2)} g/kg/h)</span>}
      </div>
      </>)}
      {inCritBox ? (
        <div className="print-crit-box" style={{ border:"2px solid #c00", padding:"4px 8px 8px", marginTop:3 }}>
          <div style={{ color:"#c00", fontSize:10.5, fontWeight:700 }}>
            {(() => {
              // One line for the ticks: a count, folded into the confirmation line when there is
              // one, and by name only what the reason does not already name, so 15 alerts still
              // fit one A4 page (Pp, 2026-11-02).
              const acked = printAcks.filter(a => a.ticked).length;
              const ackCount = printAcks.length > 0
                ? <span className="print-acks">รับทราบก่อนพิมพ์ {acked === printAcks.length ? "☑" : "☐"} {acked}/{printAcks.length} ข้อ</span> : null;
              const unnamed = printAcks.filter(a => !(critOverride?.alerts || []).includes(a.title));
              return (<>
                {critOverride && (<>
                <div className="crit-confirmed">✔ แพทย์ยืนยันคำสั่ง (ยืนยันพร้อมเหตุผลตอนบันทึก){ackCount && <> · {ackCount}</>}</div>
                ⚠ สั่งทั้งที่มีค่าวิกฤต: {critOverride.alerts.join("; ")}
                <div style={{ fontWeight:400, color:"#000" }}>เหตุผล: {critOverride.reason}</div>
                </>)}
                {(!critOverride || unnamed.length > 0) && ackCount && (
                  <div style={{ fontWeight:400, color:"#000" }}>
                    {!critOverride && ackCount}
                    {unnamed.map(a => <span key={a.title} style={{ marginLeft:8 }}>{a.ticked ? "☑" : "☐"} {a.title}</span>)}
                  </div>
                )}
              </>);
            })()}
          </div>
          {signRow}
        </div>
      ) : signRow}

      {!noTpnSheet && (<>
      {/* ════════════ BACK — pharmacy (print double-sided) ════════════ */}
      <div className="print-back" style={{ breakBefore:"page", pageBreakBefore:"always", paddingTop:4 }}>
        <div style={{ textAlign:"center", borderBottom:"2px solid #000", paddingBottom:4, marginBottom:6 }}>
          <div style={{ fontWeight:700, fontSize:12 }}>สำหรับเภสัชกร — รายละเอียดการผสม (ด้านหลังใบสั่ง)</div>
          {/* Plain text, no figures: this sheet must name the infant if the two part. */}
          <div style={{ fontSize:10 }}>
            {D.patientName(patient) || "—"}{patient?.twinSuffix ? ` (Twin ${patient.twinSuffix})` : ""} · NeoFeed ID {patient?.sessionId || "—"} · DOL {dol} · ตึก {D.bedLabelOf(patient?.currentBed) || "—"} · วันที่ให้ TPN {orderDateLabel}
          </div>
        </div>

        {/* Who saved exactly these numbers, when, and which revision */}
        <div className="print-saved-by" style={{ marginBottom:6, fontSize:10.5 }}>
          บันทึกโดย <strong>{savedMeta?.by || "—"}</strong> (ผู้สั่ง — ติดต่อ) · เวลา <strong>{savedAtLabel}</strong> · ฉบับที่ <strong>{savedMeta?.revision || 1}</strong>
        </div>

        <table style={{ width:"100%", marginBottom:4, fontSize:10.5 }}><tbody>
          <tr>
            <td>Total Volume:</td>
            <td><strong>{f(totalTPN_mL, 1)}</strong> mL delivered / <strong>{f(calc.preparedVol,1)}</strong> mL prepared
              {calc.overfill > 1.001 && <> &nbsp;·&nbsp; ปริมาตรคาสาย <strong>{f(calc.deadVol_mL,1)}</strong> mL, ปัดขึ้นหลักสิบ</>}</td>
          </tr>
          <tr>
            <td>Factor:</td>
            <td><strong>{f(calc.factor,3)}</strong>
              {calc.overfill > 1.001
                ? <> = {f(wtKg,2)} kg × {f(calc.overfill,3)} (prepared ÷ delivered) — every per-kg dose is scaled by this</>
                : <> = weight (no overfill)</>}</td>
          </tr>
          <tr>
            <td style={{ whiteSpace:"nowrap" }}>Dextrose Final Conc.</td>
            <td><strong>{dexPct || "—"}%</strong> = <strong>{f(calc.dexG_bag,1)}</strong> g in bag → <strong>{f(calc.d50wVol,1)}</strong> mL (D50W)
              &nbsp;·&nbsp; delivered <strong>{f(calc.dexG,1)}</strong> g = <strong>{wtKg ? f(calc.dexGPerKg,2) : "—"}</strong> g/kg/d
              &nbsp;<span style={{ fontSize:9, color:"#555" }}>(max {D.MAX_DEXTROSE_G_KG} g/kg/d)</span></td>
          </tr>
          <tr>
            <td>Amino acid</td>
            <td><strong>☑ {S[aaKey]?.label || S.aminoven10.label}</strong> = <strong>{f(aaPerKg,2)}</strong> g/kg/d = <strong>{f(calc.aaG_bag,1)}</strong> g in bag = <strong>{f(calc.solVol?.aa,1)}</strong> mL</td>
          </tr>
          <tr>
            <td>Lipid</td>
            <td><strong>☑ 20% SMOF</strong> = <strong>{f(lipidPerKg,3)}</strong> g/kg/d = <strong>{f(calc.solVol?.lipidSMOF,1)}</strong> mL &nbsp;&nbsp;
              Vitalipid N infant = <strong>{f(calc.vitalipidVol,1)}</strong> mL</td>
          </tr>
        </tbody></table>

        {/* The aqueous bag, stock by stock — the KCMH worksheet's J column */}
        <table style={{ width:"100%", borderCollapse:"collapse", marginTop:4, fontSize:10 }}>
          <thead>
            <tr><th style={tdh}>Aqueous bag — stock</th><th style={tdh}>in bag</th><th style={tdh}>mL</th></tr>
          </thead>
          <tbody>
            <tr><td style={td}>50% Dextrose (D50W)</td><td style={tdr}>{f(calc.dexG_bag,1)} g</td><td style={tdr}><strong>{f(calc.d50wVol,1)}</strong></td></tr>
            <tr><td style={td}>{S[aaKey]?.label || S.aminoven10.label}</td><td style={tdr}>{f(calc.aaG_bag,1)} g</td><td style={tdr}><strong>{f(calc.solVol?.aa,1)}</strong></td></tr>
            {naCl > 0 && <tr><td style={td}>{S.naCl.label}</td><td style={tdr}>{f(naCl*(calc.factor||0),1)} mEq</td><td style={tdr}><strong>{f(calc.solVol?.naCl,1)}</strong></td></tr>}
            {naAcet > 0 && <tr><td style={td}>Na Acetate</td><td style={tdr}>{f(naAcet*(calc.factor||0),1)} mEq</td><td style={tdr}><strong>{f(calc.solVol?.naAcet,1)}</strong></td></tr>}
            {glycophosP > 0 && <tr><td style={td}>Disodium glycerophosphate</td><td style={tdr}>Na {f(glycophosP*S.glycophos.naMeqPerMl*(calc.factor||0),1)} mEq · P {f0(glycophosP*S.glycophos.pMgPerMl*(calc.factor||0))} mg</td><td style={tdr}><strong>{f(calc.solVol?.glycophos,1)}</strong></td></tr>}
            {kCl > 0 && <tr><td style={td}>KCl</td><td style={tdr}>{f(kCl*(calc.factor||0),1)} mEq</td><td style={tdr}><strong>{f(calc.solVol?.kCl,1)}</strong></td></tr>}
            {k2hpo4 > 0 && <tr><td style={td}>K₂HPO₄</td><td style={tdr}>{f(k2hpo4*(calc.factor||0),1)} mEq</td><td style={tdr}><strong>{f(calc.solVol?.k2hpo4,1)}</strong></td></tr>}
            {mgPerKg > 0 && <tr><td style={td}>MgSO₄ 10%</td><td style={tdr}>{f(mgPerKg*D.MG_MG_PER_MEQ*(calc.factor||0),1)} mg ({f(mgPerKg*(calc.factor||0),2)} mEq)</td><td style={tdr}><strong>{f(calc.solVol?.mg,1)}</strong></td></tr>}
            {caPerKg > 0 && <tr><td style={td}>10% Ca Gluconate</td><td style={tdr}>{f0(caPerKg*(calc.factor||0))} mg</td><td style={tdr}><strong>{f(calc.solVol?.ca,1)}</strong></td></tr>}
            {/* Soluvit and Peditrace are × Factor (Praew, 2026-09-18), so the
                bag holds more than the order's 1 mL/kg; what reaches the infant
                is said here, for pharmacy, and not on the doctor's front. */}
            {inclSoluvit && bag && <tr><td style={td}>Soluvit N</td><td style={tdr}>{calc.overfill > 1.001 ? `× Factor → delivers ${f(calc.soluvitVol * calc.deliveredFrac, 2)} mL (KCMH sheet G43: × actual weight)` : "no overfill"}</td><td style={tdr}><strong>{f(calc.soluvitVol,1)}</strong></td></tr>}
            {inclPeditrace && bag && <tr><td style={td}>Peditrace</td><td style={tdr}>{calc.overfill > 1.001 ? `× Factor → delivers ${f(calc.peditrace_vol * calc.deliveredFrac, 2)} mL (KCMH sheet G45: × actual weight)` : "no overfill"}</td><td style={tdr}><strong>{f(calc.peditrace_vol,1)}</strong></td></tr>}
            {znPerKg > 0 && <tr><td style={td}>ZnSO₄ (Zn {S.znso4.znMgPerMl} mg/mL)</td><td style={tdr}>{f(calc.znSO4_bag_mg, 2)} mg Zn</td><td style={tdr}><strong>{f(calc.solVol?.znso4,1)}</strong></td></tr>}
            <tr><td style={td}>Heparin {S.heparin.unitsPerMl} unit/mL</td><td style={tdr}>{bag ? `${fmt(heparinUmL * calc.preparedVol, 0)} unit` : "—"}</td><td style={tdr}><strong>{f(calc.solVol?.heparin,1)}</strong></td></tr>
            {/* Bag make-up — the sheet's J52 / I53 */}
            <tr>
              <td style={{ ...td, fontWeight:700 }}>Water for injection q.s.</td>
              <td style={tdr} colSpan={2}>
                Components <strong>{f(calc.componentVol,1)}</strong> mL + WFI <strong style={{ color: calc.wfiVol < 0 ? "#c00" : "#000" }}>{fSigned(calc.wfiVol,1)}</strong> mL
                {/* WFI is whole mL since 2026-11-16, so the sum is the bag to within half a mL. */}
                &nbsp;→&nbsp; <strong>{f(calc.preparedVol,1)}</strong> mL prepared
                {calc.wfiVol < 0 && <div style={{ color:"#c00", fontWeight:700 }}>เกินปริมาตรถุง {f(Math.abs(calc.wfiVol),1)} mL</div>}
              </td>
            </tr>
            <tr>
              <td style={td} colSpan={3}>
                K⁺ in bag {fmt(calc.kMeqPerL, 0)} mEq/L ({kBagLimitParts(D.kBagLimitsFor(route), "confirm >").join(", ")}, {route === "central" ? "central" : route === "peripheral" ? "peripheral" : "no route"}) · Osm {bag && calc.osm ? fmt(calc.osm, 0) : "—"} mOsm/L · Lipid + Vitalipid are a separate syringe, not in this bag
              </td>
            </tr>
          </tbody>
        </table>

        {/* Combined Ca · PO₄ · Ca:P — TPN, feed and oral supplement together */}
        {mineral && (mineral.hasOral || mineral.hasIV) && (
          <table style={{ width:"100%", borderCollapse:"collapse", marginTop:6, fontSize:10 }}><tbody>
            <tr><td style={{...td, fontWeight:700, background:"#f0f0f0", fontSize:10.5}} colSpan={4}>Ca · PO₄ · Ca:P (mg/kg/day elemental)</td></tr>
            <tr>
              <td style={td}>TPN (IV)</td>
              <td style={tdr}>Ca <strong>{f0(mineral.tpnCa)}</strong></td>
              <td style={tdr}>PO₄ <strong>{f0(mineral.tpnP)}</strong></td>
              <td style={td}>Ca:P {isFinite(mineral.tpnCaP) && mineral.tpnCaP > 0 ? `${fmt(mineral.tpnCaP, 2)}:1` : mineral.tpnCaP > 0 ? "!! (Ca, no P)" : "—"}{dol <= D.FIRST_DAYS_LAST_DOL ? ` (target ${caPBand[0]}–${caPBand[1]}:1, DOL 1–${D.FIRST_DAYS_LAST_DOL} TPN only)` : ""}</td>
            </tr>
            {(mineral.enCa > 0 || mineral.enP > 0) && <tr>
              <td style={td}>EN (นม)</td>
              <td style={tdr}>Ca <strong>{f0(mineral.enCa)}</strong></td>
              <td style={tdr}>PO₄ <strong>{f0(mineral.enP)}</strong></td>
              <td style={td}>—</td>
            </tr>}
            {mineral.hasOral && <tr>
              <td style={td}>Oral supplement</td>
              <td style={tdr}>Ca <strong>{f0(mineral.oralCa)}</strong></td>
              <td style={tdr}>PO₄ <strong>{f0(mineral.oralP)}</strong></td>
              <td style={td}>Ca:P {isFinite(mineral.oralCaP) && mineral.oralCaP > 0 ? `${fmt(mineral.oralCaP, 2)}:1` : mineral.oralCaP > 0 ? "!! (Ca, no P)" : "—"}</td>
            </tr>}
            <tr>
              <td style={{...td, fontWeight:700}}>รวมทั้งหมด</td>
              <td style={tdr}>Ca <strong>{f0(mineral.totCa)}</strong></td>
              <td style={tdr}>PO₄ <strong>{f0(mineral.totP)}</strong></td>
              <td style={{...td, fontWeight:700}}>Ca:P {isFinite(mineral.totCaP) && mineral.totCaP > 0 ? `${fmt(mineral.totCaP, 2)}:1` : mineral.totCaP > 0 ? "!! (Ca, no P)" : "—"} {dol > D.FIRST_DAYS_LAST_DOL ? ` (target ${caPBand[0]}–${caPBand[1]}:1)` : ""}</td>
            </tr>
          </tbody></table>
        )}

        {/* ── องค์ประกอบที่ผู้ป่วยได้รับ — what actually reaches the infant ──────
            The worksheet's rows 83–98: every bag amount × delivered ÷ prepared.
            Because the bag was overfilled by the same ratio, these come back to
            the ordered per-kg doses — printing them is the ward's cross-check
            that the Factor was applied correctly.                              */}
        <div style={{ fontWeight:700, borderBottom:"1px solid #000", marginTop:8, marginBottom:4 }}>
          องค์ประกอบที่ผู้ป่วยได้รับ / DELIVERED IN {f(totalTPN_mL,1)} mL
          {calc.overfill > 1.001 && <span style={{ fontWeight:400, fontSize:9.5 }}> &nbsp;(= bag × {f(calc.deliveredFrac,3)})</span>}
        </div>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:10 }}><tbody>
          <tr>
            <td style={td}>Dextrose <strong>{f(calc.dexG,1)}</strong> g</td>
            <td style={td}>Amino acid <strong>{f(calc.aaG,1)}</strong> g = <strong>{f(aaPerKg,2)}</strong> g/kg</td>
            {/* TPN-only kcal and its own per-kg, then the TPN+EN total — the old
                line paired a TPN-only numerator with a TPN+EN per-kg (F6). */}
            <td style={td}>Energy (TPN) <strong>{f0(calc.tpnKcal)}</strong> kcal = <strong>{wtKg ? f0(calc.tpnKcal / wtKg) : "—"}</strong> kcal/kg
              {calc.enKcal > 0 && <> · total incl. EN <strong>{f0(calc.kcalKg)}</strong> kcal/kg</>}</td>
          </tr>
          <tr>
            <td style={td}>Na⁺ <strong>{f(calc.naKg*(wtKg||0),2)}</strong> mEq = <strong>{f(calc.naKg,2)}</strong> mEq/kg</td>
            <td style={td}>K⁺ <strong>{f(calc.kKg*(wtKg||0),2)}</strong> mEq = <strong>{f(calc.kKg,2)}</strong> mEq/kg</td>
            <td style={td}>Mg²⁺ <strong>{f(mgPerKg*D.MG_MG_PER_MEQ*(wtKg||0),1)}</strong> mg = <strong>{f(mgPerKg*D.MG_MG_PER_MEQ,2)}</strong> mg/kg
              {mgPerKg > 0 && <> ({f(mgPerKg,2)} mEq/kg)</>}</td>
          </tr>
          <tr>
            <td style={td}>Ca²⁺ <strong>{f0(caPerKg*(wtKg||0))}</strong> mg = <strong>{f0(caPerKg)}</strong> mg/kg</td>
            <td style={td}>Phosphate <strong>{f0(calc.pTotal_mg)}</strong> mg</td>
            <td style={td}>Osmolarity <strong>{f0(calc.osm)}</strong> mOsm/L</td>
          </tr>
        </tbody></table>

        {/* Summary bar */}
        <div style={{ marginTop:6, padding:"4px 8px", border:"1px solid #ccc", fontSize:10, background:"#fafafa" }}>
          GIR {f(calc.gir,1)} mg/kg/min · Protein {f(calc.proteinKg,2)} g/kg/d · Energy {f0(calc.kcalKg)} kcal/kg/d ·
          Na {f(calc.naKg,2)} mEq/kg · Ca:P {f(calc.caP,2)}:1 (TPN+EN) · Osm {f0(calc.osm)} mOsm/L
        </div>

        {/* Changes vs the previous order — the pharmacist's fastest cross-check */}
        {orderChanges && (
          <div style={{ marginTop:6, padding:"4px 8px", border:"1px dashed #999", fontSize:9.5 }}>
            <strong>เปลี่ยนแปลงจากคำสั่ง DOL {previousDol ?? "ก่อนหน้า"}:</strong>{" "}
            {orderChanges.length === 0 ? "ไม่มีการเปลี่ยนแปลง"
              : orderChanges.map(c => `${c.label} ${c.from}→${c.to}${c.unit ? " " + c.unit : ""}`).join(" · ")}
          </div>
        )}
      </div>
      </>)}

      {/* Provenance footer — which values produced the figures above, and
          which Daily_Log row they came from. Deliberately small and last:
          it is for the person reconciling an order after the fact, not for
          the person signing it. The parent only renders this form after a
          successful save, so every printable order has a backing row. */}
      <div style={{ marginTop:3, paddingTop:2, borderTop:"1px solid #ccc",
        fontSize:8, color:"#555", display:"flex", justifyContent:"space-between" }}>
        <span>NeoFeed · constants {D.CONSTANTS_VERSION} · app {D.appVersion()}</span>
        <span>entry {entryId || "(unsaved)"} · printed {printedAt}</span>
      </div>
    </div>
  );
}

window.Calculator = Calculator;
