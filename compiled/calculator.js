"use strict";
const { useState, useMemo } = React;
const D = window.NEOFEED_DATA;
const S = D.KCMH_STOCK;
const fmt = (n, d = 1) => n === Infinity ? "!!" : D.displayNum(n, d);
const roundMl = (n) => Number(D.displayNum(n, 1));
const roundWholeMl = (n) => Number(D.displayNum(n, 0));
const RELEASE_CHECK_MS = 5e3;
const RELEASE_FRESH_MS = 6e4;
const RELEASE_REFRESH_MS = 45e3;
const RELEASE_BEHIND_TEXT = "NeoFeed ออกรุ่นใหม่แล้ว แท็บนี้ยังเป็นรุ่นเก่า ยังไม่ได้ Submit กดโหลดหน้าใหม่ แล้วกด Submit อีกครั้ง";
const RELEASE_PRINT_TEXT = "NeoFeed ออกรุ่นใหม่แล้ว แท็บนี้ยังเป็นรุ่นเก่า พิมพ์ใบสั่งไม่ได้ กดโหลดหน้าใหม่ แล้วเปิด order อีกครั้ง";
const OPEN_ORDER_GONE_TEXT = "order นี้ถูกแก้หรือลบจากเครื่องอื่นแล้ว พิมพ์ฉบับนี้ไม่ได้ กลับไปที่รายชื่อแล้วเปิด order ใหม่";
const RELEASE_SENT_TEXT = "order ที่เพิ่ง Submit ส่งจากแท็บรุ่นเก่า ห้อง TPN จะไม่รับ กดโหลดหน้าใหม่ แล้วเปิด order กด Submit อีกครั้ง";
async function tabIsBehindRelease() {
  if (typeof fetch !== "function") return null;
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), RELEASE_CHECK_MS) : null;
  try {
    const res = await fetch("compiled/tpn-room-version.js", { cache: "no-store", ...ctrl ? { signal: ctrl.signal } : {} });
    if (!res || !res.ok) return null;
    return D.tabDiffersFromServed(await res.text());
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("beforeprint", () => {
    document.querySelectorAll("#print-form, .print-batch-sheet").forEach((sheet) => D.fitPrintSheet(sheet));
  });
}
const kRedIsMax = (lim) => !!lim.hardMax && lim.red >= lim.hardMax;
const kBagLimitParts = (lim, redWord) => [
  kRedIsMax(lim) ? null : `${redWord} ${lim.red}`,
  lim.hardMax ? `max ${lim.hardMax}` : null
].filter(Boolean);
function sortClinicalAlerts(items) {
  const priority = { crit: 0, warn: 1, info: 2 };
  return items.map((alert, index) => ({ alert, index })).sort((a, b) => (priority[a.alert.level] ?? 3) - (priority[b.alert.level] ?? 3) || a.index - b.index).map(({ alert }) => alert);
}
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
    ...src.noDrain === true ? { noDrain: true } : {},
    // null = no route chosen yet: an infant's first order starts that way and
    // cannot be submitted with a bag until Peripheral or Central is pressed
    // (Pp, 2026-10-21). Only a row saved before then has no route key at all,
    // and it was ordered and printed as Central, so it reopens as Central.
    route: src.route === null ? null : src.route ?? "central",
    // "No TPN" ticked in Step 3 (Pp, 2026-11-01): the day has no bag and no
    // lipid. An absent key reads as unticked here; for a submitted row saved
    // before then with no bag and no lipid, withLegacyNoTpn sets it first.
    noTpn: src.noTpn === true,
    totalTPN_mL: src.totalTPN_mL ?? 0,
    deadVol_mL: src.deadVol_mL ?? 0,
    // Only on an order whose dead space was typed for a ward of สก. (deadVolFor); no other row gains a key.
    ...src.deadVolFor ? { deadVolFor: String(src.deadVolFor) } : {},
    // Only on an order written on a ward that tries the calculation (trialOrder below; D.trialWard).
    ...src.trialOrder === true ? { trialOrder: true } : {},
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
    suppFeType: src.suppFeType ?? "FE_FERDEK"
  };
}
const typedKey = (inputs) => calcInputKey({ ...inputs, trialOrder: void 0 });
function calcInputKey(inputs) {
  return JSON.stringify(inputs, Object.keys(inputs || {}).sort());
}
function newOrderDeadVol(src, patient) {
  if (window.NEOFEED_DATA.deadVolPending(patient)) return 0;
  const v = src?.deadVolFor ? 0 : Number(src?.deadVol_mL);
  return v > 0 ? v : window.NEOFEED_DATA.defaultDeadVolFor(patient);
}
function bagRouteFrom(src) {
  return Number(src?.totalTPN_mL) > 0 ? src.route : null;
}
function withLegacyNoTpn(entry, src) {
  const ci = entry?.calcInput;
  if (!src || !ci || typeof ci !== "object" || Object.prototype.hasOwnProperty.call(ci, "noTpn")) return src;
  return window.NEOFEED_DATA.orderIsNoTpn(entry) ? { ...src, noTpn: true } : src;
}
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
  ["suppMTV", "Munti-vim", ""]
];
function describeOrderValue(key, v) {
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (key === "enType2" && v == null) return "none";
  if (key === "enType" || key === "enType2") return (window.NEOFEED_DATA.EN_DB[v]?.label || v).split(" (")[0];
  if (key === "aaProduct") return window.NEOFEED_DATA.KCMH_STOCK[v]?.label || v;
  if (key === "mgPerKg" && typeof v === "number") return window.NEOFEED_DATA.displayNum(v * window.NEOFEED_DATA.MG_MG_PER_MEQ, 2);
  if (key === "glycophosP" && typeof v === "number" && isFinite(v)) return window.NEOFEED_DATA.displayNum(v, 4);
  if (typeof v === "number" && isFinite(v)) return String(Number(v.toPrecision(12)));
  if (v == null) return "—";
  return String(v);
}
const feed2Given = (o) => Number(o.enVol2) * Number(o.enFreq2) > 0;
function diffOrderInputs(prev, cur) {
  const out = [];
  for (const [key, label, unit] of ORDER_DIFF_FIELDS) {
    let a = prev[key], b = cur[key];
    if (key === "enType2") {
      a = feed2Given(prev) ? a : null;
      b = feed2Given(cur) ? b : null;
    }
    if (a === b) continue;
    if (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1e-9) continue;
    out.push({ label, from: describeOrderValue(key, a), to: describeOrderValue(key, b), unit });
  }
  return out;
}
const NURSE_SUBMIT_TEXT = "ใบสั่งนี้ต้องให้แพทย์ตรวจและกด Submit ใหม่ พยาบาลบันทึกได้เฉพาะ I/O";
const orderKeyWithoutIo = (inputs) => calcInputKey({ ...inputs, ioInput: 0, ioOutput: 0, drainContent: 0, ioUseTpnWt: false, noDrain: false });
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
  ["kBag", "K⁺ in bag", "mEq/L", 0, (x) => x.calc.kMeqPerL]
];
const printedFigureText = (v, d) => isFinite(v) && v > 0 ? window.NEOFEED_DATA.displayNum(v, d) : "—";
function printedFiguresOf(x) {
  const out = {};
  for (const [key, , , d, get] of PRINTED_FIGURES) out[key] = printedFigureText(get(x), d);
  return out;
}
const STORED_FIGURES = [
  ["fluid", "Fluid", "mL/kg/d", 1, (c) => c.totalFluidPerKg],
  ["gir", "GIR", "mg/kg/min", 1, (c) => c.gir],
  ["pro", "Protein", "g/kg/d", 2, (c) => c.proteinKg],
  ["kcal", "Energy", "kcal/kg/d", 0, (c) => c.kcalKg],
  ["na", "Na", "mEq/kg/d", 2, (c) => c.naTotalDelivered],
  ["k", "K", "mEq/kg/d", 2, (c) => c.kTotalDelivered],
  ["ca", "Ca", "mg/kg/d", 0, (c) => c.caKg],
  ["p", "P", "mg/kg/d", 0, (c) => c.pKg],
  ["enVolPerKg", "EN", "mL/kg/d", 1, (c) => c.enVolPerKg]
];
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
const STORED_ORDER_FIELDS = [
  "dol",
  "weight",
  "fluid",
  "gir",
  "pro",
  "kcal",
  "na",
  "k",
  "ca",
  "p",
  "enVolPerKg",
  "route",
  "suppMTV",
  "suppVitD_IU",
  "suppCa_mg",
  "suppCaType",
  "suppPO4_mmol",
  "suppPO4Type",
  "suppFe_mg",
  "suppFeType"
];
function storedOrderWithIo(saved, e) {
  const out = { ts: e.ts, status: e.status, ioInput: e.ioInput, ioOutput: e.ioOutput, drainContent: e.drainContent };
  for (const k of STORED_ORDER_FIELDS) out[k] = saved?.[k] !== void 0 ? saved[k] : e[k];
  const ci = e.calcInput || {};
  out.calcInput = {
    ...saved?.calcInput || {},
    ioInput: ci.ioInput,
    ioOutput: ci.ioOutput,
    drainContent: ci.drainContent,
    ioUseTpnWt: ci.ioUseTpnWt === true ? true : void 0,
    noDrain: ci.noDrain === true ? true : void 0,
    savedAt: ci.savedAt,
    orderBy: ci.orderBy,
    orderRev: ci.orderRev,
    orderAt: ci.orderAt
  };
  out.constantsVersion = saved?.calcInput?.constantsVersion || saved?.constantsVersion || "";
  out.ruleSet = e.ruleSet;
  out.appVersion = saved?.appVersion || "";
  out.printJson = null;
  return out;
}
const heldChangeLine = (c) => `${c.label} ${c.from} → ${c.to}${c.unit ? " " + c.unit : ""}`;
const DRAFT_MAX_AGE_MS = 72 * 60 * 60 * 1e3;
const draftStorageKey = (sessionId, dateStr) => `neofeed_draft_${sessionId}_${dateStr}`;
const CALC_STATE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
function draftOwnerOf(userEmail, userLabel) {
  const email = String(userEmail || "").trim() || (String(userLabel || "").match(/([^\s()<>]+@[^\s()<>]+)/) || [])[1] || "";
  return email.toLowerCase();
}
function savedByOf(entry) {
  const email = String(entry?.calcInput?.orderBy || entry?.lastModifiedBy || entry?.submittedBy || "").trim();
  const label = String(entry?.calcInput?.savedByLabel || "").trim();
  return label && email && draftOwnerOf("", label) === email.toLowerCase() ? label : email;
}
function savedAtLabelOf(at) {
  return at && isFinite(Date.parse(at)) ? new Date(at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
}
const isPendingEntryId = (id) => /^(local_)?tmp_/.test(String(id || ""));
function savedDosingWeightOf(entry) {
  const ci = entry?.calcInput || {};
  const num = (v) => {
    const x = Number(v);
    return isFinite(x) ? x : 0;
  };
  if (num(ci.tpnWtG) > 0) return { g: num(ci.tpnWtG), exact: true };
  const dexG = num(ci.totalTPN_mL) * num(ci.dexPct) / 100, gir = num(entry?.gir);
  if (dexG > 0 && gir > 0) return { g: dexG * 1e3 / (1440 * gir) * 1e3, exact: false };
  const enTotal = num(ci.enVol) * num(ci.enFreq) + num(ci.enVol2) * num(ci.enFreq2), enPerKg = num(entry?.enVolPerKg);
  if (enTotal > 0 && enPerKg > 0) return { g: enTotal / enPerKg * 1e3, exact: false };
  return null;
}
function savedFiguresVOf(entry) {
  const v = Number(entry?.calcInput?.printJsonV);
  return v > 0 ? v : null;
}
function WeightChoice({ today, last, diff, note, onToday, onLast, onEdit, onClose }) {
  const boxRef = React.useRef(null);
  React.useEffect(() => {
    boxRef.current?.focus();
  }, []);
  const pick = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, width: "100%", minHeight: 52, fontSize: 14.5, whiteSpace: "normal", textAlign: "left" };
  const g = { fontWeight: 700, fontSize: 17, whiteSpace: "nowrap" };
  return /* @__PURE__ */ React.createElement("div", { className: "modal-backdrop wt-choice", onClick: onClose, onKeyDown: (e) => {
    if (e.key === "Escape") onClose();
  } }, /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "modal-box",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "wt-choice-title",
      tabIndex: -1,
      ref: boxRef,
      style: { outline: "none" },
      onClick: (e) => e.stopPropagation()
    },
    /* @__PURE__ */ React.createElement("div", { className: "modal-head" }, /* @__PURE__ */ React.createElement("h2", { id: "wt-choice-title" }, "ใช้น้ำหนักไหนคิดใบสั่งนี้")),
    /* @__PURE__ */ React.createElement("div", { className: "modal-body", style: { display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5, lineHeight: 1.55 } }, /* @__PURE__ */ React.createElement("div", null, note && /* @__PURE__ */ React.createElement("div", null, note), today.name, " ", diff > 0 ? "มากกว่า" : "น้อยกว่า", "น้ำหนักที่ใช้คิดครั้งก่อน ", /* @__PURE__ */ React.createElement("b", { className: "num" }, fmt(Math.abs(diff) * 100, 0), "%")), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn wt-today", style: pick, onClick: onToday }, /* @__PURE__ */ React.createElement("span", null, today.name), /* @__PURE__ */ React.createElement("span", { className: "num", style: g }, fmt(today.g, 0), " g")), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn wt-last", style: pick, onClick: onLast }, /* @__PURE__ */ React.createElement("span", null, "น้ำหนักที่ใช้คิดครั้งก่อน", last.dol ? ` (DOL ${last.dol})` : ""), /* @__PURE__ */ React.createElement("span", { className: "num", style: g }, fmt(last.g, 0), " g")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-2)" } }, diff > 0 ? note ? "" : "ถ้าเด็กบวม ให้เลือกน้ำหนักที่ใช้คิดครั้งก่อน" : "ถ้าไม่แน่ใจว่าชั่งถูก ให้ชั่งใหม่ก่อน")),
    /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn wt-edit", onClick: onEdit }, "แก้ Current weight"))
  ));
}
function NumField({
  label,
  unit,
  value,
  onChange,
  step = 1,
  min = 0,
  hint,
  name,
  required = false,
  seedZero = false,
  onBlankChange
}) {
  const typedRef = React.useRef(false);
  const shown = (v) => v || (seedZero || typedRef.current) && v === 0 ? String(v) : "";
  const [raw, setRaw] = React.useState(() => shown(value));
  const focusedRef = React.useRef(false);
  React.useEffect(() => {
    if (focusedRef.current) return;
    setRaw(shown(value));
  }, [value, seedZero]);
  React.useEffect(() => {
    if (!required || !onBlankChange || !name) return;
    onBlankChange(name, raw.trim() === "");
  }, [raw, required, name, onBlankChange]);
  const handle = (e) => {
    let s = e.target.value.replace(/[^0-9.]/g, "");
    const firstDot = s.indexOf(".");
    if (firstDot !== -1) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
    typedRef.current = s !== "";
    setRaw(s);
    let v = parseFloat(s);
    if (isNaN(v)) v = 0;
    if (min !== void 0 && v < min) v = min;
    onChange(v);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, label, unit && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("wbr", null), /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(", unit, ")"))), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      inputMode: "decimal",
      className: "inp num",
      value: raw,
      placeholder: "0",
      onChange: handle,
      onFocus: (e) => {
        focusedRef.current = true;
        e.target.select();
      },
      onBlur: () => {
        focusedRef.current = false;
        setRaw(shown(value));
      }
    }
  ), hint && /* @__PURE__ */ React.createElement("div", { className: "field-hint", style: { fontSize: 10.5, color: "var(--ink-3)", marginTop: 2 } }, hint));
}
function Chk({ label, value, onChange, hint }) {
  return /* @__PURE__ */ React.createElement("label", { className: "chk-label", style: { display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 10px", borderRadius: 6, background: value ? "var(--brand-bg)" : "var(--bg-2)", border: `1px solid ${value ? "var(--brand-line)" : "var(--line-2)"}`, cursor: "pointer", fontSize: 13 } }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: value, onChange: (e) => onChange(e.target.checked), style: { marginTop: 2, width: 18, height: 18, flexShrink: 0 } }), /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 500, color: value ? "var(--brand-2)" : "var(--ink)" } }, label), hint && /* @__PURE__ */ React.createElement("span", { className: "chk-hint", style: { display: "block", color: "var(--ink-3)", marginTop: 2, fontSize: 11 } }, hint)));
}
function EnFeedPicker({ value, onChange }) {
  const atAny = D.enProductOf(value);
  const at = atAny && !atAny.product.hidden ? atAny : null;
  const offered = D.EN_PRODUCTS.filter((p) => !p.hidden);
  const groups = [...new Set(offered.map((p) => p.group))];
  const [dropped, setDropped] = React.useState(null);
  const pickProduct = (id) => {
    const p = offered.find((x) => x.id === id);
    if (!p) return;
    const same = atAny && p.strengths.find(([oz]) => oz === atAny.kcalOz);
    const next = same || p.strengths[0];
    setDropped(atAny && !same ? { from: atAny.kcalOz, to: next[0], milk: p.label, key: next[1] } : null);
    onChange(next[1]);
  };
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "en-picker", style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 } }, /* @__PURE__ */ React.createElement("div", { className: "field", style: { gridColumn: "span 2" } }, /* @__PURE__ */ React.createElement("label", null, "Feed type"), /* @__PURE__ */ React.createElement("select", { className: "sel en-product", value: at ? at.product.id : "", onChange: (e) => pickProduct(e.target.value) }, !at && /* @__PURE__ */ React.createElement("option", { value: "" }, D.EN_DB[value]?.label || value), groups.map((g) => /* @__PURE__ */ React.createElement("optgroup", { key: g, label: g }, offered.filter((p) => p.group === g).map((p) => /* @__PURE__ */ React.createElement("option", { key: p.id, value: p.id }, p.label)))))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "kcal/oz"), /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "sel en-strength",
      value,
      onChange: (e) => onChange(e.target.value),
      disabled: !!at && at.product.strengths.length === 1,
      title: at && at.product.strengths.length === 1 ? `${at.product.label}: ${at.kcalOz} kcal/oz เสมอ` : void 0
    },
    (at ? at.product.strengths : [["—", value]]).map(([oz, k]) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, oz))
  ), /* @__PURE__ */ React.createElement("div", { className: "field-hint", style: { fontSize: 10.5, color: "var(--ink-3)", marginTop: 2 } }, fmt(D.EN_DB[value]?.kcal, 0), " kcal/100 mL"))), dropped && dropped.key === value && /* @__PURE__ */ React.createElement("div", { className: "en-strength-changed", role: "status", style: { fontSize: 11.5, fontWeight: 600, color: "var(--warn-ink)", marginTop: 4 } }, "kcal/oz ", dropped.from, " → ", dropped.to, ": ", dropped.milk, " ไม่มี ", dropped.from, " kcal/oz — ตรวจ kcal/oz ก่อน Submit"));
}
const EN_NO_FEED = { kcal: 0, pro: 0, fat: 0, cho: 0, na: 0, k: 0, ca: 0, p: 0, osm: null, lf: false };
const EN_FEED_BOX = { padding: 10, border: "1px solid var(--line)", borderRadius: 8 };
const EN_FEED_TITLE = { fontSize: 11, fontWeight: 700, color: "var(--brand-2)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 };
function EnFeedDay({ mlPerDay, wtKg }) {
  return /* @__PURE__ */ React.createElement("div", { className: "en-feed-day", style: { fontSize: 11, color: "var(--ink-3)", marginTop: 4 } }, "= ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(mlPerDay, 1)), " mL/day · ", /* @__PURE__ */ React.createElement("span", { className: "num" }, wtKg > 0 ? fmt(mlPerDay / wtKg, 0) : "—"), " mL/kg/d");
}
const ZONE_SAMPLES = 120;
function meterZones(statusAt, m) {
  const zones = [];
  const cell = (i) => (i + 0.5) / ZONE_SAMPLES * m;
  let start = 0, prev = statusAt(cell(0));
  for (let i = 1; i < ZONE_SAMPLES; i++) {
    const s = statusAt(cell(i));
    if (s === prev) continue;
    let lo = cell(i - 1), hi = cell(i);
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (statusAt(mid) === prev) lo = mid;
      else hi = mid;
    }
    zones.push({ from: start, to: hi, status: prev });
    start = hi;
    prev = s;
  }
  zones.push({ from: start, to: m, status: prev });
  return zones;
}
function Meter({ value, target, max, optimal, statusAt }) {
  const m = max || target[1] * 1.6;
  const pct = (v) => Math.min(100, Math.max(0, v / m * 100));
  const zones = meterZones(statusAt || ((v) => D.rangeStatus(v, target)), m);
  return /* @__PURE__ */ React.createElement("div", { className: "meter" }, /* @__PURE__ */ React.createElement("div", { className: "meter-track" }, zones.map((z, i) => /* @__PURE__ */ React.createElement(
    "div",
    {
      key: i,
      className: `zone z-${z.status}`,
      style: { left: `${pct(z.from)}%`, width: `${pct(z.to) - pct(z.from)}%` }
    }
  )), optimal && /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "zone z-best",
      title: `Optimal: ${optimal[0]}–${optimal[1]}`,
      style: { left: `${pct(optimal[0])}%`, width: `${pct(optimal[1]) - pct(optimal[0])}%` }
    }
  )), Number.isFinite(value) && value !== 0 && /* @__PURE__ */ React.createElement("div", { className: "needle", style: { left: `${pct(value)}%` } }));
}
function statusWord(status, value, target) {
  if (status !== "warn" && status !== "crit") return null;
  const v = typeof value === "number" && !Number.isNaN(value) ? value : null;
  const lo = target && Number.isFinite(target[0]) ? target[0] : null;
  const hi = target && Number.isFinite(target[1]) ? target[1] : null;
  const below = v !== null && lo !== null && v < lo;
  const above = v !== null && hi !== null && v > hi;
  if (status === "crit") return below ? "Critical low" : above ? "Critical high" : "Critical";
  return below ? "Low" : above ? "High" : "Caution";
}
function Tile({ label, value, unit, decimals = 1, target, status, max, optimal, statusAt }) {
  const display = fmt(value, decimals);
  const word = statusWord(status, value, target);
  const shape = window.STATUS_ICON && window.STATUS_ICON[status];
  return /* @__PURE__ */ React.createElement("div", { className: `metric s-${status}` }, /* @__PURE__ */ React.createElement("div", { className: "metric-top" }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, label), word && /* @__PURE__ */ React.createElement("span", { className: `stat-chip s-${status}` }, shape && /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true", style: { display: "inline-flex" } }, /* @__PURE__ */ React.createElement(Icon, { name: shape, size: 13, stroke: 2.2 })), word)), /* @__PURE__ */ React.createElement("div", { className: "val" }, display, /* @__PURE__ */ React.createElement("span", { className: "u" }, unit)), target && /* @__PURE__ */ React.createElement(Meter, { value: value || 0, target, max, optimal, statusAt }), target && /* @__PURE__ */ React.createElement("div", { className: "target" }, /* @__PURE__ */ React.createElement("span", null, "Range"), /* @__PURE__ */ React.createElement("span", { className: "range" }, Number.isFinite(target[1]) ? `${target[0]}–${target[1]}` : `≥ ${target[0]}`), optimal && /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ok-ink)", marginLeft: 8, fontSize: 10 } }, "▮ optimal ", optimal[0], "–", optimal[1])));
}
const FLUID_TONE = {
  ok: { bg: "var(--ok-bg)", line: "var(--ok-line)", ink: "var(--ok)" },
  left: { bg: "var(--brand-bg)", line: "var(--brand-line)", ink: "var(--brand-2)" },
  warn: {
    bg: "linear-gradient(180deg, var(--warn-bg), var(--surface) 75%)",
    line: "var(--warn-line)",
    ink: "var(--warn-ink)",
    stripe: "var(--warn)"
  },
  crit: { bg: "var(--crit-bg)", line: "var(--crit)", ink: "var(--crit)" }
};
function MiniReadout({ label, value, unit, fontSize = 13, color = "var(--ink)" }) {
  return /* @__PURE__ */ React.createElement("div", { style: { padding: "6px 10px", background: "var(--bg-2)", borderRadius: 4, display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)" } }, label), /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 600, fontSize, color } }, value, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10, color: "var(--ink-3)", marginLeft: 3 } }, unit)));
}
function SaltRow({ label, note, perKg, onChange, wtKg, unit = "mEq/kg/d", mlPerKg = 0 }) {
  const [raw, setRaw] = React.useState(perKg ? String(perKg) : "");
  const focusedRef = React.useRef(false);
  React.useEffect(() => {
    if (focusedRef.current) return;
    setRaw(perKg ? String(perKg) : "");
  }, [perKg]);
  const handle = (e) => {
    let s = e.target.value.replace(/[^0-9.]/g, "");
    const fd = s.indexOf(".");
    if (fd !== -1) s = s.slice(0, fd + 1) + s.slice(fd + 1).replace(/\./g, "");
    setRaw(s);
    let v = parseFloat(s);
    if (isNaN(v)) v = 0;
    if (v < 0) v = 0;
    onChange(v);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "salt-row-grid", style: { display: "grid", gridTemplateColumns: "1.6fr 1fr 90px", gap: 10, alignItems: "center", padding: "6px 0", borderBottom: "1px dashed var(--line-2)" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink)", fontWeight: 500 } }, label), note && /* @__PURE__ */ React.createElement("div", { className: "salt-note", style: { fontSize: 11, color: "var(--ink-3)" } }, note)), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      inputMode: "decimal",
      className: "inp num",
      style: { height: 44 },
      value: raw,
      placeholder: "0",
      onChange: handle,
      onFocus: (e) => {
        focusedRef.current = true;
        e.target.select();
      },
      onBlur: () => {
        focusedRef.current = false;
      }
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textAlign: "right" } }, wtKg > 0 && perKg > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--ink)", fontWeight: 600, fontSize: 12 } }, "= ", fmt(perKg * wtKg, 1)), " ", unit.replace("/kg/d", "/d").replace("/kg", ""), mlPerKg > 0 && /* @__PURE__ */ React.createElement("div", { className: "salt-ml" }, /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--ink)", fontWeight: 600, fontSize: 12 } }, "= ", fmt(mlPerKg * wtKg, 2)), " mL/d")) : /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-4)", fontSize: 10 } }, perKg > 0 ? `${perKg} ${unit.split("/")[0]}/kg` : "—")));
}
function Calculator({
  patient,
  entries,
  dol: dolProp,
  editEntry,
  baselineEntry,
  previousEntry,
  logDate,
  userLabel,
  userEmail,
  onLog,
  onUpdate,
  onPublish,
  onSaved,
  onOrderDate,
  onDelete,
  centerPoint,
  scratch,
  autoPrint = null,
  requestPrint = null,
  nursing = [],
  ordersReadOnly = false,
  nurseAccount = false,
  onOpenGrowth = null
}) {
  const [newOrderDate, setNewOrderDate] = useState(() => D.todayLocal());
  const orderDateKey = editEntry ? D.normalizeDateStr(editEntry.ts) || D.todayLocal() : logDate || newOrderDate;
  const orderDayRolledOver = !scratch && !editEntry && !logDate && newOrderDate !== D.todayLocal();
  const dol = orderDayRolledOver ? D.dolAtDate(patient, newOrderDate) : dolProp;
  const RT = D.ruleTablesFor(patient);
  React.useEffect(() => {
    onOrderDate?.(orderDateKey);
  }, [orderDateKey]);
  const orderIsToday = !editEntry && !logDate && !orderDayRolledOver;
  const weightAsOfDol = orderIsToday ? void 0 : dol;
  const draftOwner = draftOwnerOf(userEmail, userLabel);
  const [curWtG, setCurWtG] = useState(0);
  const bwG = patient?.bw || 0;
  const [tpnWtOverrideG, setTpnWtOverrideG] = useState(0);
  const recordedWeight = D.currentWeight(patient, entries, weightAsOfDol);
  const standInWtG = scratch || curWtG > 0 ? 0 : Number(recordedWeight?.w) || bwG;
  const calcFromWtG = curWtG > 0 ? curWtG : standInWtG;
  const autoWtG = bwG > 0 && calcFromWtG > 0 && calcFromWtG < bwG ? bwG : calcFromWtG;
  const [priorWt, setPriorWt] = useState(null);
  const priorWtG = scratch ? 0 : priorWt?.g || 0;
  const holdDiff = priorWtG > 0 && curWtG > 0 ? (autoWtG - priorWtG) / priorWtG : 0;
  const farFromPrior = (diff) => Number(Math.abs(diff).toPrecision(12)) > D.TPN_WT_HOLD_DIFF;
  const priorIsFar = farFromPrior(holdDiff);
  const [todayTaken, setTodayTaken] = useState(false);
  const [wtKeptFor, setWtKeptFor] = useState(0);
  const [wtBoxOn, setWtBoxOn] = useState(false);
  const [wtAskClosed, setWtAskClosed] = useState(false);
  const takeToday = () => {
    setTpnWtOverrideG(autoWtG);
    setTodayTaken(true);
    setWtKeptFor(0);
  };
  const typeCurWt = (v) => {
    if (todayTaken) {
      setTpnWtOverrideG(0);
      setTodayTaken(false);
    }
    setWtKeptFor(0);
    setCurWtG(v);
  };
  const prefillWtG = priorWtG > 0 && (priorIsFar || !(curWtG > 0)) ? priorWtG : autoWtG;
  const wtG = tpnWtOverrideG > 0 ? tpnWtOverrideG : prefillWtG;
  const tpnWtHeld = priorIsFar && wtG === priorWtG;
  const wtChoiceDue = !ordersReadOnly && !nurseAccount && tpnWtHeld && Number(Math.abs(holdDiff).toPrecision(12)) > D.TPN_WT_ASK_DIFF && wtKeptFor !== autoWtG;
  const wtAskOpen = wtChoiceDue && !wtBoxOn && !wtAskClosed;
  const wtBoxFocus = {
    onFocus: () => {
      setWtBoxOn(true);
      setWtAskClosed(false);
    },
    onBlur: () => setWtBoxOn(false)
  };
  const automaticWtG = curWtG > 0 ? autoWtG : prefillWtG;
  const tpnWtManual = wtG !== automaticWtG;
  const tpnWtToSave = curWtG > 0 ? tpnWtManual ? wtG : 0 : tpnWtOverrideG;
  const usingBirthWeight = !tpnWtManual && wtG === bwG && calcFromWtG > 0 && calcFromWtG < bwG;
  const weightIsRecorded = !!recordedWeight && curWtG > 0 && Math.round(curWtG) === Math.round(recordedWeight.w);
  const weightSourceHint = standInWtG > 0 ? priorWtG > 0 && wtG === priorWtG ? `= น้ำหนักที่ใช้คิดครั้งก่อน${priorWt.dol ? ` (DOL ${priorWt.dol})` : ""}` : recordedWeight ? `= น้ำหนักล่าสุด (DOL ${recordedWeight.dol})` : "= birth weight" : !weightIsRecorded ? "= น้ำหนักที่กรอกในใบสั่งนี้" : recordedWeight.src === "measured" ? `= น้ำหนักที่ชั่ง (DOL ${recordedWeight.dol})` : `= น้ำหนักในคำสั่ง DOL ${recordedWeight.dol}`;
  const lastWeightHint = editEntry || scratch || !recordedWeight ? void 0 : `ล่าสุด ${fmt(recordedWeight.w, 0)} g (DOL ${recordedWeight.dol})`;
  const heldName = autoWtG !== curWtG ? "birth weight" : orderDateKey === D.todayLocal() ? "น้ำหนักวันนี้" : `น้ำหนัก DOL ${dol}`;
  const wtKg = wtG / 1e3;
  const IO_FIELD_KEYS = /* @__PURE__ */ new Set(["ioInput", "ioOutput", "drainContent"]);
  const REQUIRED_FIELDS = [
    { key: "fluidTargetPerKg", label: "Target fluid" },
    { key: "otherIV_mL", label: "Other IV" },
    { key: "drug_mL", label: "Drug volume" },
    { key: "curWtG", label: "Current weight" },
    { key: "tpnWtG", label: "TPN calc. weight" },
    { key: "ioInput", label: "Input" },
    { key: "ioOutput", label: "Urine output" },
    { key: "drainContent", label: "Drain content" }
  ].filter((f) => !((centerPoint || scratch) && IO_FIELD_KEYS.has(f.key))).filter(() => !scratch).filter(() => !ordersReadOnly);
  const [blankFields, setBlankFields] = useState(() => new Set(REQUIRED_FIELDS.map((f) => f.key)));
  const reportBlank = React.useCallback((key, isBlank) => {
    setBlankFields((prev) => {
      if (prev.has(key) === isBlank) return prev;
      const next = new Set(prev);
      if (isBlank) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  const [noDrain, setNoDrain] = useState(false);
  const [drainGen, setDrainGen] = useState(0);
  const drainHistory = React.useMemo(
    () => D.drainEverEntered([...Array.isArray(entries) ? entries : [], editEntry, baselineEntry, previousEntry].filter(Boolean), orderDateKey),
    [entries, editEntry, baselineEntry, previousEntry, orderDateKey]
  );
  const drainRequired = drainHistory && !noDrain;
  const blankRequired = REQUIRED_FIELDS.filter((f) => (blankFields.has(f.key) || f.key === "curWtG" && !(curWtG > 0)) && !(f.key === "drainContent" && !drainRequired));
  const seededZeros = React.useMemo(() => {
    const keys = /* @__PURE__ */ new Set();
    if (!editEntry) return keys;
    const ci = editEntry.calcInput || {};
    const recorded = (v) => v !== void 0 && v !== null && v !== "";
    const weight = ci.curWtG ?? ci.wtG ?? editEntry.weight;
    const carried = {
      fluidTargetPerKg: ci.fluidTargetPerKg,
      otherIV_mL: ci.otherIV_mL,
      drug_mL: ci.drug_mL,
      curWtG: weight,
      tpnWtG: weight
    };
    const draftBlank = new Set(Array.isArray(ci.blankFields) ? ci.blankFields : []);
    Object.keys(carried).forEach((k) => {
      if (recorded(carried[k]) && !draftBlank.has(k)) keys.add(k);
    });
    ["ioInput", "ioOutput", "drainContent"].forEach((k) => {
      if (draftBlank.has(k)) return;
      if (k === "drainContent" && ci.noDrain === true) return;
      if (recorded(ci[k]) || recorded(editEntry[k]) && Number(editEntry[k]) !== 0) keys.add(k);
    });
    return keys;
  }, [editEntry]);
  const [nursingApplied, setNursingApplied] = useState(null);
  const seedsZero = (key) => seededZeros.has(key) || !!nursingApplied?.keys?.has(key);
  const releaseNursingKey = (key) => setNursingApplied((prev) => {
    if (!prev?.keys?.has(key)) return prev;
    const keys = new Set(prev.keys);
    keys.delete(key);
    return keys.size ? { ...prev, keys } : null;
  });
  const [ioGen, setIoGen] = useState(0);
  const nursingServed = Array.isArray(nursing);
  const [fluidTargetPerKg, setFluidTargetPerKg] = useState(0);
  const [otherIV_mL, setOtherIV_mL] = useState(0);
  const [drug_mL, setDrug_mL] = useState(0);
  const [ioInput, setIoInput] = useState(0);
  const [ioInputTouched, setIoInputTouched] = useState(false);
  const ioInputTouchedRef = React.useRef(false);
  const markIoInputTouched = (v) => {
    ioInputTouchedRef.current = v;
    setIoInputTouched(v);
  };
  const [ioOutput, setIoOutput] = useState(0);
  const [drainContent, setDrainContent] = useState(0);
  const [route, setRoute] = useState("central");
  const [noTpn, setNoTpn] = useState(false);
  const [ioUseTpnWt, setIoUseTpnWt] = useState(false);
  const noTpnStash = React.useRef(null);
  const noTpnOn = noTpn && !centerPoint;
  const [totalTPN_mL, setTotalTPN_mL] = useState(0);
  const [deadVol_mL, setDeadVol_mL] = useState(0);
  const [deadVolFor, setDeadVolFor] = useState("");
  const typeDeadVol = (v) => {
    setDeadVol_mL(v);
    setDeadVolFor(D.deadVolPending(patient) ? D.patientWard(patient) : "");
  };
  const [dexPct, setDexPct] = useState(0);
  const [aaPerKg, setAaPerKg] = useState(0);
  const [aaProduct, setAaProduct] = useState("aminoven10");
  const [lipidPerKg, setLipidPerKg] = useState(0);
  const [lipidDripHours, setLipidDripHours] = useState(24);
  const setLipidHoursTyped = (h) => {
    const r = Math.round(h * 10) / 10;
    if (r >= 1) setLipidDripHours(Math.min(r, D.PUMP_MAX_HOURS));
  };
  const [naCl, setNaCl] = useState(0);
  const [naAcet, setNaAcet] = useState(0);
  const [glycophosP, setGlycophosP] = useState(0);
  const [glycophosBy, setGlycophosBy] = useState("na");
  const glycophosPerMl = glycophosBy === "p" ? S.glycophos.pMgPerMl : S.glycophos.naMeqPerMl;
  const glycophosTyped = Number(D.displayNum(glycophosP * glycophosPerMl, 3)) || 0;
  const setGlycophosTyped = (v) => setGlycophosP(v / glycophosPerMl);
  React.useEffect(() => {
    setGlycophosBy("na");
  }, [patient?.sessionId, editEntry]);
  const [kCl, setKCl] = useState(0);
  const [k2hpo4, setK2HPO4] = useState(0);
  const [mgPerKg, setMgPerKg] = useState(0);
  const [caPerKg, setCaPerKg] = useState(0);
  const [extraP_mg_kg, setExtraP_mg_kg] = useState(0);
  const [enType, setEnType] = useState("BM_20");
  const [enVol, setEnVol] = useState(0);
  const [enFreq, setEnFreq] = useState(0);
  const [enType2, setEnType2] = useState("BM_20");
  const [enVol2, setEnVol2] = useState(0);
  const [enFreq2, setEnFreq2] = useState(0);
  const [showFeed2, setShowFeed2] = useState(false);
  const [isMEN, setIsMEN] = useState(false);
  const [inclSoluvit, setInclSoluvit] = useState(true);
  const [inclPeditrace, setInclPeditrace] = useState(true);
  const [znPerKg, setZnPerKg] = useState(0);
  const [inclAddamel, setInclAddamel] = useState(false);
  const [heparinUmL, setHeparinUmL] = useState(1);
  const [suppVitD, setSuppVitD] = useState(0);
  const [suppCa, setSuppCa] = useState(0);
  const [suppCaType, setSuppCaType] = useState("CA_CACO3_350");
  const [suppPO4, setSuppPO4] = useState(0);
  const [suppPO4Type, setSuppPO4Type] = useState("PO4_PHOSPHATE");
  const [suppMTV, setSuppMTV] = useState(false);
  const [suppFerdek, setSuppFerdek] = useState(0);
  const [suppFeType, setSuppFeType] = useState("FE_FERDEK");
  const [openSteps, setOpenSteps] = useState(/* @__PURE__ */ new Set([1]));
  const roundLipidToWholeMl = () => {
    const dose = D.lipidDoseAtWholeMl(lipidPerKg, wtKg, { hours: lipidDripHours, vitalipidMl: calc.vitalipidVol });
    if (dose == null) return;
    const mlNow = Number(D.displayNum(lipidPerKg * wtKg / D.KCMH_STOCK.smof20.gPerMl, 1));
    const mlNew = Number(D.displayNum(dose * wtKg / D.KCMH_STOCK.smof20.gPerMl, 1));
    if (dose === lipidPerKg) {
      showToast(Number.isInteger(mlNow) ? `Lipid ${D.displayNum(mlNow, 1)} mL/day เป็น mL เต็มแล้ว` : `Lipid ${D.displayNum(mlNow, 1)} mL/day ต่ำกว่า 0.5 mL — ไม่ปัด`, "info");
      return;
    }
    setLipidPerKg(dose);
    showToast(`Lipid ${D.displayNum(mlNow, 1)} → ${D.displayNum(mlNew, 1)} mL/day · 20% lipid ${D.displayNum(lipidPerKg, 4)} → ${D.displayNum(dose, 4)} g/kg/d`, "info");
  };
  const tickNoTpn = (on) => {
    const fields = [
      ["TPN volume", totalTPN_mL, setTotalTPN_mL],
      ["Dextrose", dexPct, setDexPct],
      ["Amino acid", aaPerKg, setAaPerKg],
      ["20% lipid", lipidPerKg, setLipidPerKg],
      ["20% NaCl", naCl, setNaCl],
      ["Na acetate", naAcet, setNaAcet],
      ["Glycophos", glycophosP, setGlycophosP],
      ["KCl", kCl, setKCl],
      ["K₂HPO₄", k2hpo4, setK2HPO4],
      ["MgSO₄", mgPerKg, setMgPerKg],
      ["Ca gluconate", caPerKg, setCaPerKg],
      ["ZnSO₄", znPerKg, setZnPerKg]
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
  const [prefilledFrom, setPrefilledFrom] = useState(null);
  const [savedEntryId, setSavedEntryId] = useState(editEntry?.entryId || null);
  const [savedLastModified, setSavedLastModified] = useState(editEntry?.lastModified || null);
  const [savedStatus, setSavedStatus] = useState(editEntry ? D.isDraftEntry(editEntry) ? "draft" : "submitted" : null);
  const saverOf = (e) => {
    const by = String(e?.calcInput?.orderBy || "").trim().toLowerCase();
    if (by) return by;
    const p = String(e?.submittedBy || "").trim().toLowerCase(), ab = String(e?.lastModifiedBy || "").trim().toLowerCase();
    return !ab || ab === p ? p : e ? "(unknown)" : "";
  };
  const [savedSaver, setSavedSaver] = useState(() => saverOf(editEntry));
  const [savedHadTpn, setSavedHadTpn] = useState(() => !!editEntry && D.orderHadTpn(editEntry));
  const [savedTrial, setSavedTrial] = useState(() => D.isTrialOrder(editEntry));
  const [savedAtRoom, setSavedAtRoom] = useState(() => D.isRoomOrder(editEntry));
  const [savedReplacesTpn, setSavedReplacesTpn] = useState(() => editEntry?.calcInput?.replacesTpn === true);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(!!editEntry?.published);
  const [publishing, setPublishing] = useState(false);
  const [conflict, setConflict] = useState(null);
  const [releaseBehind, setReleaseBehind] = useState(null);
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
  React.useEffect(() => {
    if (!centerPoint && !scratch) readRelease();
  }, []);
  React.useEffect(() => {
    if (centerPoint || scratch) return void 0;
    const refresh = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const r = releaseRead.current;
      if (!r.pending && Date.now() - (r.at || 0) >= RELEASE_REFRESH_MS) readRelease();
    };
    const timer = setInterval(refresh, RELEASE_REFRESH_MS);
    const onShow = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  const conflictRef = React.useRef(null);
  React.useEffect(() => {
    if (!conflict) return;
    showToast("ยังไม่ได้บันทึก — order นี้ถูกแก้จากเครื่องอื่น ดูแถบสีแดงด้านบน แล้วกดโหลดข้อมูลล่าสุด", "error");
    const el = conflictRef.current;
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center" });
  }, [conflict]);
  const [savedKey, setSavedKey] = useState(null);
  const [savedOrderKey, setSavedOrderKey] = useState(null);
  const [prefillKey, setPrefillKey] = useState(null);
  const [savedMeta, setSavedMeta] = useState(null);
  const [critOverride, setCritOverride] = useState(editEntry?.calcInput?.critOverride || null);
  const [savedGrowthSkip, setSavedGrowthSkip] = useState(editEntry?.calcInput?.growthSkip || null);
  const [growthSkipTyped, setGrowthSkipTyped] = useState(null);
  const [critReasonTyped, setCritReasonTyped] = useState("");
  const [growthReasonTyped, setGrowthReasonTyped] = useState("");
  const [draftOffer, setDraftOffer] = useState(null);
  const [savedDosingWt, setSavedDosingWt] = useState(null);
  const [savedCalcVersion, setSavedCalcVersion] = useState(null);
  const [savedFiguresV, setSavedFiguresV] = useState(() => savedFiguresVOf(editEntry));
  const fluidMidpoint = (weightG) => {
    const r = RT.TARGETS.fluid(dol, weightG || patient?.bw || 1e3, patient?.bw);
    return r[0];
  };
  const dosedOn = (e) => {
    const ci = e?.calcInput || {};
    const g = Number(ci.tpnWtG) || Number(ci.tpnWtOverrideG) || Math.max(Number(ci.curWtG ?? ci.wtG ?? e?.weight) || 0, 0);
    return g > 0 ? { g: Number(ci.tpnWtG) || Number(ci.tpnWtOverrideG) ? g : Math.max(g, bwG), dol: e.entryId || e.ts ? D.entryDol(patient, e) : null } : null;
  };
  const draftWeights = (src, prior) => {
    const cur = Number(src.curWtG) || 0, typed = Number(src.tpnWtOverrideG) || 0;
    const auto = bwG > 0 && cur < bwG ? bwG : cur;
    if (!prior || !(cur > 0) || !farFromPrior((auto - prior.g) / prior.g)) return { ...src, tpnWtOverrideG: typed };
    if (typed === prior.g) return { ...src, tpnWtOverrideG: 0 };
    return typed === 0 || typed === auto ? { ...src, tpnWtOverrideG: auto, todayTaken: true } : src;
  };
  const applyCalcInput = (src, fallbackWeight, ioTouched = true, fallbackFluid) => {
    const n = normalizeCalcInput(src, fallbackWeight, fallbackFluid);
    setTodayTaken(src.todayTaken === true);
    setWtKeptFor(0);
    setWtAskClosed(false);
    setWtBoxOn(false);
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
  const withEntryIO = (entry) => {
    const src = { ...entry?.calcInput || {} };
    if (entry?.ioInput != null) src.ioInput = entry.ioInput;
    if (entry?.ioOutput != null) src.ioOutput = entry.ioOutput;
    if (entry?.drainContent != null) src.drainContent = entry.drainContent;
    return withLegacyNoTpn(entry, src);
  };
  const applyNursingIO = (dateKey) => {
    if (!nursingServed) return false;
    setIoGen((g) => g + 1);
    const rec = D.nursingRecordOn(nursing, dateKey);
    const dropped = (key) => !!nursingApplied?.keys?.has(key);
    const keys = /* @__PURE__ */ new Set();
    const intake = rec ? D.nursingIntakeMl(rec) : null;
    if (intake != null) {
      setIoInput(intake);
      markIoInputTouched(true);
      keys.add("ioInput");
    } else if (dropped("ioInput")) markIoInputTouched(false);
    if (rec?.urineMl != null) {
      setIoOutput(Number(rec.urineMl));
      keys.add("ioOutput");
    } else if (dropped("ioOutput")) setIoOutput(0);
    if (rec?.drainMl != null) {
      setDrainContent(Number(rec.drainMl));
      keys.add("drainContent");
      if (Number(rec.drainMl) > 0) setNoDrain(false);
    } else if (dropped("drainContent")) setDrainContent(0);
    if (!keys.size) {
      setNursingApplied(null);
      return false;
    }
    const partialIntake = intake == null && (rec.ivInMl != null || rec.enInMl != null);
    setNursingApplied({ date: D.normalizeDateStr(rec.ts), keys, rec, partialIntake });
    return true;
  };
  const formIdentity = `${patient?.sessionId || "?"}·${orderDateKey}·${editEntry?.entryId || "new"}`;
  React.useEffect(() => {
    if (centerPoint || scratch) return;
    try {
      const now = Date.now(), doomed = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        const maxAge = k.startsWith("neofeed_draft_") ? DRAFT_MAX_AGE_MS : k.startsWith("neofeed_calc_") ? CALC_STATE_MAX_AGE_MS : 0;
        if (!maxAge) continue;
        let at = NaN;
        try {
          at = Date.parse(JSON.parse(localStorage.getItem(k))?.savedAt || "");
        } catch {
        }
        if (!isFinite(at) || now - at > maxAge) doomed.push(k);
      }
      doomed.forEach((k) => localStorage.removeItem(k));
    } catch {
    }
  }, []);
  React.useEffect(() => {
    if (scratch) {
      applyCalcInput({ deadVol_mL: D.defaultDeadVolFor(null), route: null }, 0, false, 0);
      setSavedKey(null);
      setSavedOrderKey(null);
      setPrefilledFrom(null);
      setDraftOffer(null);
      return;
    }
    if (!patient?.sessionId) return;
    setNursingApplied(null);
    const openedOn = D.todayLocal();
    if (!editEntry && !logDate) setNewOrderDate(openedOn);
    const dateKey = editEntry ? D.normalizeDateStr(editEntry.ts) || openedOn : logDate || openedOn;
    setSavedEntryId(editEntry?.entryId || null);
    setSavedLastModified(editEntry?.lastModified || null);
    setSavedStatus(editEntry ? D.isDraftEntry(editEntry) ? "draft" : "submitted" : null);
    setSavedSaver(saverOf(editEntry));
    setSavedHadTpn(!!editEntry && D.orderHadTpn(editEntry));
    setSavedReplacesTpn(editEntry?.calcInput?.replacesTpn === true);
    setSavedTrial(D.isTrialOrder(editEntry));
    setSavedAtRoom(D.isRoomOrder(editEntry));
    setPublished(!!editEntry?.published);
    setConflict(null);
    setCritOverride(editEntry?.calcInput?.critOverride || null);
    setSavedGrowthSkip(editEntry?.calcInput?.growthSkip || null);
    setGrowthSkipTyped(null);
    setCritReasonTyped("");
    setGrowthReasonTyped("");
    setSavedMeta(editEntry ? {
      by: savedByOf(editEntry),
      at: editEntry.calcInput?.orderAt || editEntry.lastModified || "",
      revision: Number(editEntry.calcInput?.orderRev) || editEntry.revisionNumber || 1
    } : null);
    setSavedDosingWt(editEntry ? savedDosingWeightOf(editEntry) : null);
    setSavedCalcVersion(editEntry ? D.savedCalcVersionOf(editEntry) : null);
    setSavedFiguresV(savedFiguresVOf(editEntry));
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
    } catch {
    }
    if (editEntry) {
      const saved = withEntryIO(editEntry);
      let src = { ...saved, route: bagRouteFrom(saved) };
      const prior = D.isDraftEntry(editEntry) ? dosedOn(previousEntry) : null;
      setPriorWt(prior);
      if (prior) src = draftWeights({ ...src, curWtG: src.curWtG ?? src.wtG ?? editEntry.weight }, prior);
      if (D.isDraftEntry(editEntry) && !(Number(src.curWtG ?? src.wtG ?? editEntry.weight) > 0)) {
        const w = D.hasDolAnchor(patient) && (patient.weights || []).find((m) => Number(m?.w) > 0 && Number(m.dol) === D.dolAtDate(patient, dateKey));
        src.curWtG = w ? Number(w.w) : 0;
      }
      const n = applyCalcInput(src, editEntry.weight, true, fluidMidpoint(src.curWtG ?? src.wtG ?? editEntry.weight));
      setSavedKey(calcInputKey(n));
      setSavedOrderKey(orderKeyWithoutIo(n));
      setPrefilledFrom(null);
      return;
    }
    setSavedKey(null);
    setSavedOrderKey(null);
    const NEW_DAY_IO = { ioInput: 0, ioOutput: 0, drainContent: 0, noDrain: false };
    const orderDol = D.dolAtDate(patient, dateKey);
    const todays = D.hasDolAnchor(patient) && (patient.weights || []).find((w) => Number(w?.w) > 0 && Number(w.dol) === orderDol);
    const boxWeight = todays ? Number(todays.w) : 0;
    if (baselineEntry) {
      const base = { ...withEntryIO(baselineEntry), ...NEW_DAY_IO };
      const src = {
        ...base,
        deadVol_mL: newOrderDeadVol(base, patient),
        deadVolFor: "",
        route: bagRouteFrom(base)
      };
      const baselineWeight = src.curWtG ?? src.wtG ?? baselineEntry.weight;
      const recorded2 = D.currentWeight(patient, entries, weightAsOfDol);
      const startWeight = recorded2 ? recorded2.w : baselineWeight;
      setPriorWt(dosedOn(baselineEntry));
      applyCalcInput({ ...src, curWtG: boxWeight, tpnWtOverrideG: 0 }, 0, false, fluidMidpoint(startWeight));
      setPrefilledFrom({
        dol: D.entryDol(patient, baselineEntry),
        baseline: true,
        ...todays && Math.round(boxWeight) !== Math.round(baselineWeight) ? { weightFrom: { dol: orderDol, w: boxWeight }, weightWas: baselineWeight } : {}
      });
      return;
    }
    let restored = null;
    if (!logDate && !centerPoint) {
      try {
        const raw = localStorage.getItem(`neofeed_calc_${patient.sessionId}`);
        if (raw) restored = JSON.parse(raw);
        const at = Date.parse(restored?.savedAt || "");
        if (restored && (!isFinite(at) || Date.now() - at > CALC_STATE_MAX_AGE_MS)) {
          restored = null;
          localStorage.removeItem(`neofeed_calc_${patient.sessionId}`);
        }
      } catch {
      }
    }
    const recorded = D.currentWeight(patient, entries, weightAsOfDol);
    const wtDefault = recorded?.w ?? restored?.curWtG ?? restored?.wtG ?? patient.bw ?? 0;
    const fresh = restored ? { ...restored, ...NEW_DAY_IO } : {};
    setPriorWt(null);
    applyCalcInput({ ...fresh, route: bagRouteFrom(fresh), curWtG: boxWeight, tpnWtOverrideG: 0, deadVol_mL: newOrderDeadVol(fresh, patient), deadVolFor: "" }, 0, false, fluidMidpoint(wtDefault));
    if (restored?.savedAt) {
      setPrefilledFrom({ savedAt: restored.savedAt });
    } else {
      setPrefilledFrom(null);
    }
  }, [patient?.sessionId, editEntry]);
  const aaChoices = centerPoint || scratch ? ["aminoven10"] : D.aaProductsFor(patient);
  const aaStockKey = aaChoices.includes(aaProduct) ? aaProduct : aaChoices[0];
  const onTrialWard = !centerPoint && !scratch && D.trialWard(patient);
  const realSubmitted = !!savedEntryId && savedAtRoom;
  const keepsMark = !!savedEntryId && (savedTrial && orderDateKey < D.todayLocal() || nurseAccount && !(savedStatus === "draft" && savedSaver === draftOwner));
  const trialOrder = keepsMark ? savedTrial : onTrialWard && !realSubmitted;
  const trialToSubmit = savedTrial && !!savedEntryId && orderDateKey >= D.todayLocal() && !onTrialWard && !centerPoint && !scratch;
  const showsRealNote = onTrialWard && realSubmitted;
  const previousReal = D.isTrialOrder(previousEntry) && !trialOrder ? null : previousEntry;
  const currentInputs = () => normalizeCalcInput({
    curWtG,
    tpnWtOverrideG,
    fluidTargetPerKg,
    otherIV_mL,
    drug_mL,
    ioInput,
    ioOutput,
    drainContent,
    ioUseTpnWt,
    noDrain,
    route,
    noTpn: noTpnOn,
    totalTPN_mL,
    deadVol_mL,
    deadVolFor,
    trialOrder,
    dexPct,
    aaPerKg,
    aaProduct: aaStockKey,
    lipidPerKg,
    lipidDripHours,
    naCl,
    naAcet,
    glycophosP,
    kCl,
    k2hpo4,
    mgPerKg,
    caPerKg,
    extraP_mg_kg,
    enType,
    enVol,
    enFreq,
    enType2,
    enVol2,
    enFreq2,
    isMEN,
    inclSoluvit,
    inclPeditrace,
    znPerKg,
    inclAddamel,
    heparinUmL,
    suppVitD,
    suppCa,
    suppCaType,
    suppPO4,
    suppPO4Type,
    suppMTV,
    suppFerdek,
    suppFeType
  });
  const inputsToKeep = () => ({ ...currentInputs(), tpnWtOverrideG: tpnWtToSave });
  const captureState = () => ({ ...inputsToKeep(), dol, savedAt: (/* @__PURE__ */ new Date()).toISOString() });
  const liveInputs = currentInputs();
  const formKey = calcInputKey(liveInputs);
  const dirty = savedKey === null || formKey !== savedKey;
  const pendingSave = isPendingEntryId(savedEntryId);
  const userKey = typedKey({ ...liveInputs, ioInput: ioInputTouched ? ioInput : null });
  const userEdited = prefillKey !== null && userKey !== prefillKey && formKey !== savedKey;
  const writeDraft = (inputs) => {
    if (centerPoint || scratch || ordersReadOnly || !patient?.sessionId) return;
    try {
      localStorage.setItem(
        draftStorageKey(patient.sessionId, orderDateKey),
        JSON.stringify({
          ...inputs,
          dol,
          savedAt: (/* @__PURE__ */ new Date()).toISOString(),
          by: draftOwner,
          baseLastModified: savedLastModified || null
        })
      );
    } catch {
    }
  };
  const draftWritten = React.useRef(null);
  React.useEffect(() => {
    const key = draftStorageKey(patient?.sessionId, orderDateKey);
    if (!userEdited) {
      if (draftWritten.current === key && userKey === prefillKey) {
        if (formKey === savedKey) clearDraft();
        else writeDraft(inputsToKeep());
      }
      draftWritten.current = null;
      return;
    }
    draftWritten.current = key;
    writeDraft(inputsToKeep());
  }, [userKey, userEdited]);
  const clearDraft = () => {
    if (centerPoint || scratch || ordersReadOnly || !patient?.sessionId) return;
    try {
      localStorage.removeItem(draftStorageKey(patient.sessionId, orderDateKey));
    } catch {
    }
  };
  const draftIsStale = !!(draftOffer && editEntry && (draftOffer.baseLastModified || null) !== (editEntry.lastModified || null));
  const restoreDraft = () => {
    if (!draftOffer) return;
    setNursingApplied(null);
    const typed = draftOffer.curWtG > 0 ? draftWeights(draftOffer, priorWt) : { ...draftOffer, curWtG, tpnWtOverrideG: draftOffer.tpnWtOverrideG || tpnWtOverrideG, todayTaken: !draftOffer.tpnWtOverrideG && todayTaken };
    const n = applyCalcInput(typed, curWtG, true, fluidTargetPerKg);
    const nAutoG = Math.max(n.curWtG, bwG);
    const nHeld = priorWtG > 0 && n.curWtG > 0 && !(n.tpnWtOverrideG > 0) && farFromPrior((nAutoG - priorWtG) / priorWtG);
    writeDraft({ ...n, tpnWtOverrideG: nHeld ? priorWtG : n.tpnWtOverrideG });
    setDraftOffer(null);
  };
  const orderChanges = useMemo(() => {
    if (!previousEntry?.calcInput) return null;
    return diffOrderInputs(normalizeCalcInput(withLegacyNoTpn(previousEntry, previousEntry.calcInput), previousEntry.weight, 0), { ...liveInputs, tpnWtOverrideG: tpnWtToSave });
  }, [previousEntry, formKey, tpnWtToSave]);
  const toggleStep = (n) => setOpenSteps((prev) => {
    const next = new Set(prev);
    next.has(n) ? next.delete(n) : next.add(n);
    return next;
  });
  const enFeeds = useMemo(() => [
    { key: enType, mlPerDay: enVol * enFreq },
    { key: enType2, mlPerDay: centerPoint ? 0 : enVol2 * enFreq2 }
  ], [enType, enVol, enFreq, enType2, enVol2, enFreq2, !centerPoint]);
  const hasFeed2 = enFeeds[1].mlPerDay > 0;
  const twoFeeds = hasFeed2 && enFeeds[0].mlPerDay > 0;
  const enCopyLine = (k, v, n, ml) => `${D.EN_DB[k]?.label} | ${v} mL × ${n} feeds = ${fmt(ml, 2)} mL/day`;
  const showFeed2Ui = showFeed2 && !centerPoint;
  const removeFeed2 = () => {
    setShowFeed2(false);
    setEnType2("BM_20");
    setEnVol2(0);
    setEnFreq2(0);
  };
  const calc = useMemo(() => {
    if (!wtKg) {
      const en0 = D.enMixPer100mL(enFeeds) || EN_NO_FEED;
      const sv0 = {
        naCl: 0,
        naAcet: 0,
        glycophos: 0,
        kCl: 0,
        k2hpo4: 0,
        ca: 0,
        mg: 0,
        heparin: 0,
        znso4: 0,
        aa: 0,
        lipidSMOF: 0
      };
      return {
        wtKg: 0,
        totalTPN_mL,
        lipidVol: 0,
        lipidBagVol: 0,
        vitalipidVol: 0,
        enVolTotal: 0,
        enVolPerKg: 0,
        enKcal: 0,
        enCounted: 0,
        en: en0,
        useEnteralTargets: false,
        enFeedKg: { kcal: 0, pro: 0, na: 0, k: 0, ca: 0, p: 0 },
        aaStockKey,
        prescribedFluid: 0,
        totalFluidPerKg: 0,
        remaining: 0,
        gir: 0,
        dexG: 0,
        aaG: 0,
        lipidG: 0,
        naKg: 0,
        kKg: 0,
        caKg: 0,
        pKg: 0,
        caP: 0,
        caFromEN: 0,
        pFromEN: 0,
        naTotalDelivered: 0,
        kTotalDelivered: 0,
        proteinKg: 0,
        lipidKgTotal: 0,
        kcalKg: 0,
        totalKcal: 0,
        tpnKcal: 0,
        kcalProtPct: 0,
        kcalFatPct: 0,
        kcalChoPct: 0,
        npeN: 0,
        peRatio: 0,
        osm: 300,
        pTotal_mg: 0,
        p_glycophos: 0,
        p_k2hpo4: 0,
        na_glycophos: 0,
        isMEN,
        d50wVol: 0,
        soluvitVol: 0,
        peditrace_vol: 0,
        solVol: sv0,
        componentVol: 0,
        wfiVol: 0,
        dexGPerKg: 0,
        kMeqPerL: 0,
        preparedVol: D.preparedVolFor(totalTPN_mL, deadVol_mL),
        deadVol_mL,
        overfill: 1,
        factor: 0,
        deliveredFrac: 1,
        dexG_bag: 0,
        aaG_bag: 0,
        bag: { na_mEq: 0, k_mEq: 0, ca_mg: 0, mg_mEq: 0, p_mg: 0, heparin_units: 0 },
        znPeditrace_mg: 0,
        znSO4_mg: 0,
        znSO4_bag_mg: 0,
        znTotal_mg: 0
      };
    }
    const preparedVol = D.preparedVolFor(totalTPN_mL, deadVol_mL);
    const overfill = totalTPN_mL > 0 ? preparedVol / totalTPN_mL : 1;
    const factor = wtKg * overfill;
    const deliveredFrac = overfill > 0 ? 1 / overfill : 1;
    const aaG = aaPerKg * wtKg;
    const aaG_bag = aaPerKg * factor;
    const lipidG = lipidPerKg * wtKg;
    const lipidVol = lipidG / 0.2;
    const vitalipidVol = lipidPerKg > 0 ? Math.max(1, Math.floor(Math.min(4 * wtKg, 10) + 1e-9)) : 0;
    const lipidBagVol = lipidVol + vitalipidVol;
    const dexG = totalTPN_mL * dexPct / 100;
    const dexG_bag = preparedVol * dexPct / 100;
    const gir = dexG * 1e3 / (1440 * wtKg);
    const na_glycophos = glycophosP * S.glycophos.naMeqPerMl;
    const p_glycophos = glycophosP * wtKg * S.glycophos.pMgPerMl;
    const p_k2hpo4 = k2hpo4 * wtKg * S.k2hpo4.pMgPerKMeq;
    const pTotal_mg = p_glycophos + p_k2hpo4 + extraP_mg_kg * wtKg;
    const naKg = naCl + naAcet + na_glycophos;
    const kKg = kCl + k2hpo4;
    const pKg_tpn = pTotal_mg / wtKg;
    const en = D.enMixPer100mL(enFeeds) || EN_NO_FEED;
    const enVolTotal = enFeeds.reduce((s, f) => s + f.mlPerDay, 0);
    const enVolPerKg = enVolTotal / wtKg;
    const enCounted = isMEN ? 0 : enVolTotal;
    const enKcal = enCounted / 100 * en.kcal;
    const enProteinG = enCounted / 100 * en.pro;
    const enLipidG = enCounted / 100 * en.fat;
    const useEnteralTargets = D.fullEnReached(
      { mlKg: enCounted / wtKg, kcalKg: enKcal / wtKg, proKg: enProteinG / wtKg },
      { fullMlKg: D.FULL_EN_ML_KG, fraction: D.FULL_EN_NEEDS_FRACTION }
    );
    const enFeedKg = {
      kcal: enVolTotal / 100 * en.kcal / wtKg,
      pro: enVolTotal / 100 * en.pro / wtKg,
      na: enVolTotal / 100 * en.na / wtKg,
      k: enVolTotal / 100 * en.k / wtKg,
      ca: enVolTotal / 100 * en.ca / wtKg,
      p: enVolTotal / 100 * en.p / wtKg
    };
    const targetFluid_mLd = fluidTargetPerKg * wtKg;
    const prescribedFluid = totalTPN_mL + lipidBagVol + otherIV_mL + drug_mL + enCounted;
    const remaining = targetFluid_mLd - prescribedFluid;
    const totalFluidPerKg = prescribedFluid / wtKg;
    const dexKcal = dexG * 3.4;
    const aaKcal = aaG * 4;
    const lipidKcal = lipidG * D.LIPID_IV_KCAL_PER_G;
    const tpnKcal = dexKcal + aaKcal + lipidKcal;
    const totalKcal = tpnKcal + enKcal;
    const kcalKg = totalKcal / wtKg;
    const totalProteinG = aaG + enProteinG;
    const proteinKg = totalProteinG / wtKg;
    const totalLipidG = lipidG + enLipidG;
    const lipidKgTotal = totalLipidG / wtKg;
    const kcalCho = (dexKcal + enCounted / 100 * en.cho * 4) / wtKg;
    const kcalPro = (aaKcal + enProteinG * 4) / wtKg;
    const kcalFat = (lipidKcal + enLipidG * 9) / wtKg;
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
    const totalCaMg_combined = (caPerKg + caFromEN) * wtKg;
    const totalPMg_combined = pTotal_mg + pFromEN * wtKg;
    const caP = totalPMg_combined > 0 ? totalCaMg_combined / totalPMg_combined : totalCaMg_combined > 0 ? Infinity : 0;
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
    const soluvitVol = inclSoluvit && totalTPN_mL > 0 ? roundMl(D.vitaminMlPerDay("soluvit", wtKg) * overfill) : 0;
    const peditrace_vol = inclPeditrace && totalTPN_mL > 0 ? roundMl(D.vitaminMlPerDay("peditrace", wtKg) * overfill) : 0;
    const znPeditrace_mg = inclPeditrace && totalTPN_mL > 0 ? D.vitaminMlPerDay("peditrace", wtKg) * S.peditrace.znMgPerMl : 0;
    const znSO4_mg = znPerKg * wtKg;
    const znSO4_bag_mg = znPerKg * factor;
    const znTotal_mg = znPeditrace_mg + znSO4_mg;
    const solVol = {
      naCl: naCl > 0 ? roundMl(naCl * factor / S.naCl.naMeqPerMl) : 0,
      // 20% NaCl
      naAcet: naAcet > 0 ? roundMl(naAcet * factor / S.naAcetate.naMeqPerMl) : 0,
      // Na Acetate
      glycophos: roundMl(glycophosP * factor),
      // 1 mL = 1 mmol P
      kCl: kCl > 0 ? roundMl(kCl * factor / S.kCl.kMeqPerMl) : 0,
      // KCl
      k2hpo4: k2hpo4 > 0 ? roundMl(k2hpo4 * factor / S.k2hpo4.kMeqPerMl) : 0,
      // K₂HPO₄
      ca: caPerKg > 0 ? roundMl(caPerKg * factor / S.caGluconate.caMgPerMl) : 0,
      // 10% Ca gluconate
      mg: mgPerKg > 0 ? roundMl(mgPerKg * factor / S.mgso4_10.mgMeqPerMl) : 0,
      // 10% MgSO₄
      // Heparin is dosed per mL of bag (sheet G51 = F51 × G7), so prepared volume
      heparin: heparinUmL > 0 ? roundMl(heparinUmL * preparedVol / S.heparin.unitsPerMl) : 0,
      znso4: znPerKg > 0 ? roundMl(znSO4_bag_mg / S.znso4.znMgPerMl) : 0,
      // ZnSO₄, mg elemental Zn ÷ mg/mL
      aa: roundWholeMl(aaG_bag / S[aaStockKey].gPerMl),
      // amino acid, chosen stock (aaStockKey), whole mL
      lipidSMOF: roundMl(lipidG / S.smof20.gPerMl)
      // separate syringe — no overfill
    };
    const bag = {
      na_mEq: (naCl + naAcet + glycophosP * S.glycophos.naMeqPerMl) * factor,
      k_mEq: (kCl + k2hpo4) * factor,
      ca_mg: caPerKg * factor,
      mg_mEq: mgPerKg * factor,
      p_mg: (glycophosP * S.glycophos.pMgPerMl + k2hpo4 * S.k2hpo4.pMgPerKMeq + extraP_mg_kg) * factor,
      heparin_units: heparinUmL * preparedVol
    };
    const componentHundredths = Math.round((d50wVol + solVol.aa + solVol.naCl + solVol.naAcet + solVol.glycophos + solVol.k2hpo4 + solVol.kCl + solVol.mg + solVol.ca + soluvitVol + peditrace_vol + solVol.znso4 + solVol.heparin) * 100);
    const componentVol = Math.round(componentHundredths / 10) / 10;
    const wfiExact = parseFloat((Number(D.displayNum(preparedVol, 1)) - componentVol).toFixed(1));
    const wfiVol = wfiExact < 0 ? wfiExact : roundWholeMl(wfiExact);
    const dexGPerKg = dexG / wtKg;
    const kMeqPerL = preparedVol > 0 ? bag.k_mEq / (preparedVol / 1e3) : 0;
    const osmIn = {
      // returned too: Step 3's osmolarity working shows these inputs (NF-12)
      dexPct,
      aaPct: aaG > 0 && totalTPN_mL > 0 ? aaG / totalTPN_mL * 100 : 0,
      naMeqPerL: totalTPN_mL > 0 ? naKg * wtKg / (totalTPN_mL / 1e3) : 0,
      kMeqPerL,
      caMgPerL: totalTPN_mL > 0 ? caPerKg * wtKg / (totalTPN_mL / 1e3) : 0,
      // elemental Ca mg/L
      mgMeqPerL: totalTPN_mL > 0 ? mgPerKg * wtKg / (totalTPN_mL / 1e3) : 0
      // Mg mEq/L
    }, osm = D.estimateOsmolarity(osmIn);
    return {
      wtKg,
      totalTPN_mL,
      lipidVol,
      lipidBagVol,
      vitalipidVol,
      enVolTotal,
      enVolPerKg,
      enKcal,
      enCounted,
      en,
      useEnteralTargets,
      enFeedKg,
      aaStockKey,
      enProteinG,
      prescribedFluid,
      totalFluidPerKg,
      remaining,
      gir,
      dexG,
      aaG,
      lipidG,
      dexKcal,
      aaKcal,
      lipidKcal,
      naKg,
      kKg,
      caKg: caPerKg + caFromEN,
      pKg: pKg_tpn + pFromEN,
      caP,
      caFromEN,
      pFromEN,
      naTotalDelivered: naKg + naFromEN,
      kTotalDelivered: kKg + kFromEN,
      proteinKg,
      lipidKgTotal,
      kcalKg,
      totalKcal,
      tpnKcal,
      kcalProtPct,
      kcalFatPct,
      kcalChoPct,
      npeN,
      peRatio,
      osm,
      osmIn,
      pTotal_mg,
      p_glycophos,
      p_k2hpo4,
      na_glycophos,
      isMEN,
      d50wVol,
      soluvitVol,
      peditrace_vol,
      solVol,
      componentVol,
      wfiVol,
      dexGPerKg,
      kMeqPerL,
      // Prepared-vs-delivered (the Factor)
      preparedVol,
      deadVol_mL,
      overfill,
      factor,
      deliveredFrac,
      dexG_bag,
      aaG_bag,
      bag,
      znPeditrace_mg,
      znSO4_mg,
      znSO4_bag_mg,
      znTotal_mg
    };
  }, [
    wtG,
    wtKg,
    fluidTargetPerKg,
    otherIV_mL,
    drug_mL,
    totalTPN_mL,
    deadVol_mL,
    dexPct,
    aaPerKg,
    aaStockKey,
    lipidPerKg,
    naCl,
    naAcet,
    glycophosP,
    kCl,
    k2hpo4,
    mgPerKg,
    caPerKg,
    extraP_mg_kg,
    enFeeds,
    isMEN,
    // `route` is a dependency since 2026-11-16: the D50W mL reads it (a
    // peripheral bag never rounds up past the peripheral dextrose limit). Until
    // then the memo never read it, and it was left out so a central/peripheral
    // toggle did not recompute it.
    route,
    inclSoluvit,
    inclPeditrace,
    znPerKg,
    heparinUmL
  ]);
  React.useEffect(() => {
    if (ioInputTouchedRef.current) return;
    setIoInput(Number(D.displayNum(calc.prescribedFluid, 0)) || 0);
  }, [calc.prescribedFluid, ioInputTouched]);
  const ioDivisor = D.ioDivisorG(patient, dol, curWtG, entries, ioUseTpnWt ? wtG : null);
  const ioDivisorGVal = ioDivisor.g;
  const ioDivisorKg = ioDivisorGVal ? ioDivisorGVal / 1e3 : null;
  const ioInputPerKg = ioDivisorKg ? ioInput / ioDivisorKg : null;
  const ioOutputPerKgH = ioDivisorKg ? ioOutput / ioDivisorKg / 24 : null;
  const ioDrainPerKg = ioDivisorKg ? drainContent / ioDivisorKg : null;
  const ioBalance = ioInput - ioOutput - drainContent;
  const nursingForDate = nursingServed && !centerPoint && !scratch && !editEntry ? D.nursingRecordOn(nursing, orderDateKey) : null;
  const nursingTaken = (r) => r ? [D.nursingIntakeMl(r), r.urineMl ?? null, r.drainMl ?? null].join("|") : "";
  const nursingChanged = !!nursingApplied && nursingServed && !editEntry && nursingTaken(D.nursingRecordOn(nursing, nursingApplied.date)) !== nursingTaken(nursingApplied.rec);
  const mineral = useMemo(() => {
    const ratio = (ca, p) => p > 0 ? ca / p : ca > 0 ? Infinity : 0;
    const tpnCa = caPerKg, tpnP = calc.pTotal_mg > 0 && wtKg > 0 ? calc.pTotal_mg / wtKg : 0;
    const enCa = calc.caFromEN, enP = calc.pFromEN;
    const oralCa = suppCa, oralP = suppPO4;
    const ivCa = tpnCa + enCa, ivP = tpnP + enP;
    const totCa = ivCa + oralCa, totP = ivP + oralP;
    return {
      tpnCa,
      tpnP,
      tpnCaP: ratio(tpnCa, tpnP),
      enCa,
      enP,
      oralCa,
      oralP,
      oralCaP: ratio(oralCa, oralP),
      ivCa,
      ivP,
      ivCaP: ratio(ivCa, ivP),
      totCa,
      totP,
      totCaP: ratio(totCa, totP),
      hasOral: oralCa > 0 || oralP > 0,
      hasIV: ivCa > 0 || ivP > 0
    };
  }, [caPerKg, suppCa, suppPO4, wtKg, calc.pTotal_mg, calc.caFromEN, calc.pFromEN]);
  const stepStatus = {
    1: fluidTargetPerKg > 0 && Math.abs(calc.remaining) < 20 ? "done" : "partial",
    // "No TPN" ticked: Step 3 is answered, and Step 4 has no bag to fill.
    2: noTpnOn ? "done" : totalTPN_mL > 0 && dexPct > 0 && aaPerKg > 0 ? "done" : totalTPN_mL > 0 || dexPct > 0 || aaPerKg > 0 ? "partial" : "empty",
    3: naCl + naAcet + glycophosP + kCl + caPerKg + mgPerKg > 0 || noTpnOn ? "done" : "empty",
    4: "done",
    // vitamins/TE always defaulted
    5: calc.useEnteralTargets || calc.enVolPerKg >= D.FULL_EN_ML_KG ? "done" : calc.enVolPerKg > 0 ? "partial" : "empty"
  };
  const useEN = calc.useEnteralTargets;
  const T = useEN ? RT.ENTERAL_TARGETS : RT.TPN_TARGETS;
  const tFluid = RT.TARGETS.fluid(dol, wtG, patient?.bw);
  const tGir = RT.TARGETS.gir();
  const tPro = T.protein(dol);
  const tKcal = T.kcal(dol);
  const tLip = T.lipid(dol);
  const tNa = T.na(dol, wtG, patient?.bw, patient?.ga);
  const tK = T.k(dol, wtG, patient?.bw, patient?.ga);
  const tCa = T.ca(dol, wtG, patient?.bw, patient?.ga);
  const tP = T.p(dol, wtG, patient?.bw, patient?.ga);
  const tCaP = RT.TARGETS.caP(dol, wtG, patient?.bw, patient?.ga);
  const tZn = calc.wtKg > 0 && totalTPN_mL > 0 && !useEN ? D.znTargetFor(wtG, patient?.bw, patient?.ga) : null;
  const znPerKgTotal = calc.wtKg > 0 ? D.gradeNum(calc.znTotal_mg / calc.wtKg) : 0;
  const znAdd = tZn ? D.znTopUp(tZn, calc.znPeditrace_mg / calc.wtKg, znPerKgTotal) : 0;
  const znLow = !!tZn && znPerKgTotal < tZn[0];
  const znHigh = !!tZn && znPerKgTotal > tZn[1];
  const znMgPerL = totalTPN_mL > 0 ? D.gradeNum(calc.znTotal_mg / totalTPN_mL * 1e3) : 0;
  const znAddMgPerL = znAdd > 0 ? D.gradeNum((calc.znPeditrace_mg + znAdd * calc.wtKg) / totalTPN_mL * 1e3) : 0;
  const mgMgPerKg = mgPerKg > 0 ? Number(D.displayNum(mgPerKg * D.MG_MG_PER_MEQ, 2)) : 0;
  const setMgFromMg = (mg) => setMgPerKg(Number((mg / D.MG_MG_PER_MEQ).toFixed(10)));
  const tMg = RT.TARGETS.mg(dol, wtG, patient?.bw, patient?.ga);
  const tNPE = RT.TARGETS.npePerGAA();
  const tPE = RT.TARGETS.peRatio();
  const sFluid = D.rangeStatus(calc.totalFluidPerKg, tFluid);
  const fluidTone = Math.abs(calc.remaining) < 1 ? "ok" : calc.remaining < -10 ? "crit" : calc.remaining <= -1 ? "warn" : "left";
  const PRO_HARD = { hardHi: D.PROTEIN_HARD_HI };
  const girStatusAt = (v) => D.girStatus(v);
  const proStatusAt = (v) => D.rangeStatus(v, tPro, PRO_HARD);
  const sGir = girStatusAt(calc.gir);
  const sPro = proStatusAt(calc.proteinKg);
  const kcalStatusAt = (v) => D.rangeStatus(v, tKcal, { hardHi: D.KCAL_HARD_HI });
  const sKcal = kcalStatusAt(calc.kcalKg);
  const sLip = D.rangeStatus(calc.lipidKgTotal, tLip);
  const sNa = D.rangeStatus(calc.naTotalDelivered, tNa);
  const sK = D.rangeStatus(calc.kTotalDelivered, tK);
  const sCa = D.rangeStatus(calc.caKg, tCa);
  const sP = D.rangeStatus(calc.pKg, tP);
  const caPTpnOnly = dol <= D.FIRST_DAYS_LAST_DOL;
  const caPNoPAnywhere = mineral.totCa > 0 && !(mineral.totP > 0);
  const caPNoPCrit = caPNoPAnywhere && !(dol >= 1 && dol <= D.CAP_NO_P_GRACE_DOL);
  const caPTpnStatus = !isFinite(mineral.tpnCaP) && mineral.tpnCaP > 0 ? caPNoPCrit ? "crit" : "warn" : D.caPStatus(mineral.tpnCaP, dol, wtG, patient?.bw, patient?.ga);
  const sCaP = caPTpnOnly ? caPTpnStatus : D.caPStatus(calc.caP, dol, wtG, patient?.bw, patient?.ga);
  const mgStatusAt = (v) => D.rangeStatus(v, tMg, { hardLo: D.MG_MEQ_HABIT_MG });
  const sMg = mgStatusAt(mgMgPerKg);
  const sTotCa = D.rangeStatus(mineral.totCa, tCa);
  const sTotP = D.rangeStatus(mineral.totP, tP);
  const sTotCaP = caPTpnOnly ? caPNoPCrit ? "crit" : caPNoPAnywhere ? "warn" : "empty" : D.caPStatus(mineral.totCaP, dol, wtG, patient?.bw, patient?.ga);
  const sNPE = D.rangeStatus(calc.npeN, tNPE);
  const sPE = D.rangeStatus(calc.peRatio, tPE);
  const kLim = D.kBagLimitsFor(route);
  const kRouteLabel = route === "central" ? "central" : "peripheral";
  const kGrade = (v) => isFinite(v) ? Number(v.toPrecision(12)) : v;
  const kMeqPerLGraded = kGrade(calc.kMeqPerL);
  const kConcStatusAt = (v) => D.rangeStatus(kGrade(v), [0, kLim.warn], { hardHi: kLim.red });
  const sKConc = kConcStatusAt(calc.kMeqPerL);
  const kBarMax = kLim.hardMax > kLim.red ? kLim.hardMax : kLim.red * 1.5;
  const osmStatusAt = (v) => route !== "central" ? Number(D.displayNum(v, 0)) >= D.OSM_PERIPHERAL_MAX ? "crit" : "ok" : "ok";
  const sOsm = osmStatusAt(calc.osm);
  const tpnPump = D.pumpRate(totalTPN_mL, 24);
  const lipidPump = D.pumpRate(calc.lipidBagVol, lipidDripHours);
  const lipidGrade = D.lipidRateGrade(lipidPerKg, calc.lipidBagVol, lipidDripHours);
  const lipidGkgh = lipidGrade.gkgh;
  const pumpHoursText = (pump) => pump ? `${fmt(pump.hours, 1)} h` : "—";
  const sLipidGkgh = lipidGrade.status;
  const tpnOver = D.tpnOverDelivery(totalTPN_mL);
  const enVolFull = calc.useEnteralTargets ? Math.min(calc.enVolPerKg, D.FULL_EN_ML_KG) : D.FULL_EN_ML_KG;
  const enVolStatusAt = (v) => v >= enVolFull ? "ok" : v > 0 ? "warn" : "ok";
  const ivLipidKg = wtKg > 0 ? calc.lipidG / wtKg : 0;
  const ivKKg = calc.kKg;
  const ivNpeN = calc.aaG > 0 ? (calc.tpnKcal - calc.aaG * 4) / calc.aaG : null;
  const hardLip = D.rangeStatus(ivLipidKg, tLip, { hardHi: D.LIPID_IV_HARD_HI }) === "crit";
  const hardK = D.rangeStatus(ivKKg, tK, { hardHi: D.K_IV_HARD_HI }) === "crit";
  const critLowNPE = ivNpeN !== null && ivNpeN < D.NPE_IV_CRIT_LO;
  const withTotal = (iv, total, d, unit) => Math.abs(total - iv) >= 0.5 * Math.pow(10, -d) ? ` · total incl. EN ${fmt(total, d)} ${unit}` : "";
  const vsLimit = (v, limit, d) => {
    while (d < 3 && fmt(v, d) === fmt(limit, d)) d++;
    return fmt(v, d);
  };
  const ivRef = "Hard limit · TPN (IV) portion";
  const bagIngredientsWithoutVolume = totalTPN_mL > 0 ? [] : [
    [aaPerKg, "Amino acid"],
    [dexPct, "Dextrose"],
    [naCl, "20% NaCl"],
    [naAcet, "Na acetate"],
    [glycophosP, "Glycophos"],
    [kCl, "KCl"],
    [k2hpo4, "K₂HPO₄"],
    [mgPerKg, "MgSO₄"],
    [caPerKg, "Ca gluconate"],
    [znPerKg, "ZnSO₄"]
  ].filter(([v]) => v > 0).map(([, label]) => label);
  const zeroVolumeBag = bagIngredientsWithoutVolume.length > 0;
  const kOverMax = kLim.hardMax != null && kMeqPerLGraded > kLim.hardMax;
  const kOverMaxText = `K⁺ ในถุง ${fmt(calc.kMeqPerL, 0)} mEq/L เกินค่าสูงสุด ${kLim.hardMax} mEq/L ของสาย ${kRouteLabel} — เพิ่มปริมาตรหรือลด K`;
  const bagOverBottle = calc.totalTPN_mL > 0 && Number(D.displayNum(calc.preparedVol, 1)) > D.TPN_BOTTLE_MAX_ML;
  const bagOverBottleText = `ถุง TPN ต้องเตรียม ${fmt(calc.preparedVol, 1)} mL เกินขวดใหญ่สุด ${D.TPN_BOTTLE_MAX_ML} mL ของห้อง TPN — ลดปริมาตรหรือ dead space`;
  const feed1Given = enFeeds[0].mlPerDay > 0;
  const feedsPerDay = (feed1Given ? enFreq : 0) + (hasFeed2 ? enFreq2 : 0);
  const feedsOverMax = feedsPerDay > D.EN_FEEDS_PER_DAY_MAX;
  const oneFeedName = feed1Given ? "Feed 1" : "Feed 2";
  const feedsOverMaxText = twoFeeds ? `Feed 1 + Feed 2 รวม ${fmt(feedsPerDay, 1)} มื้อ/วัน เกิน ${D.EN_FEEDS_PER_DAY_MAX} มื้อ (q3h; q4h = 6 มื้อ) — ลดจำนวนมื้อของนมชนิดใดชนิดหนึ่ง` : `${oneFeedName} ${fmt(feedsPerDay, 1)} มื้อ/วัน เกิน ${D.EN_FEEDS_PER_DAY_MAX} มื้อ (q3h; ยังไม่มีนโยบายกินทุก 2 ชม.) — ลดจำนวนมื้อ`;
  const feedsNotWhole = twoFeeds && (!Number.isInteger(enFreq) || !Number.isInteger(enFreq2));
  const feedsIrregular = feedsNotWhole || twoFeeds && !Number.isInteger(Number((24 / feedsPerDay).toPrecision(12)));
  const feedsIrregularText = feedsNotWhole ? `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} มื้อ/วัน — จำนวนมื้อต้องเป็นจำนวนเต็ม` : `Feed 1 + Feed 2 รวม ${fmt(feedsPerDay, 1)} มื้อ/วัน ไม่ลงตัวกับทุก ชม. เท่ากัน — รวมได้ 8 (q3h), 6 (q4h), 4 (q6h), 3 (q8h) หรือ 2 (q12h) มื้อ เช่น 4 + 4, 6 + 2, 3 + 3`;
  const feedFreqHint = (n) => !twoFeeds ? `q${fmt(24 / Math.max(n, 1), 0)}h` : feedsIrregular || feedsOverMax ? "" : `${fmt(n, 1)} of ${fmt(feedsPerDay, 1)} feeds · q${fmt(24 / feedsPerDay, 1)}h`;
  const feedsUnknown = D.enFeedsUnknown(enFeeds);
  const feedUnknown = feedsUnknown.length > 0;
  const feedUnknownText = `นม ${feedsUnknown.join(", ")} ไม่อยู่ในรายการนมของ NeoFeed — เลือกชนิดนมใหม่ที่ Step 2`;
  const stocksAtZeroMl = calc.totalTPN_mL > 0 ? [
    [calc.dexG_bag > 0, calc.d50wVol, "D50W"],
    [aaPerKg > 0, calc.solVol.aa, "Amino acid"],
    [naCl > 0, calc.solVol.naCl, "20% NaCl"],
    [naAcet > 0, calc.solVol.naAcet, "Na acetate"],
    [glycophosP > 0, calc.solVol.glycophos, "Glycophos"],
    [kCl > 0, calc.solVol.kCl, "KCl"],
    [k2hpo4 > 0, calc.solVol.k2hpo4, "K₂HPO₄"],
    [mgPerKg > 0, calc.solVol.mg, "MgSO₄ 10%"],
    [caPerKg > 0, calc.solVol.ca, "Ca gluconate"],
    [znPerKg > 0, calc.solVol.znso4, "ZnSO₄"],
    [heparinUmL > 0, calc.solVol.heparin, "Heparin"]
  ].filter(([ordered, ml]) => ordered && ml === 0).map(([, , label]) => label) : [];
  const stockAtZeroMl = stocksAtZeroMl.length > 0;
  const stockAtZeroMlText = `${stocksAtZeroMl.join(", ")} ปัดแล้วเหลือ 0 mL ห้อง TPN ตวงไม่ได้ — ปรับขนาดยา หรือเอาออกจากถุง`;
  const bagOrdered = calc.totalTPN_mL > 0 || zeroVolumeBag;
  const deadVolOld = deadVol_mL > 0 && deadVolFor !== (D.deadVolPending(patient) ? D.patientWard(patient) : "");
  const deadVolMissing = !nurseAccount && bagOrdered && (deadVolOld || !(deadVol_mL > 0) && D.deadVolPending(patient)) && !centerPoint && !scratch;
  const missingFields = deadVolMissing ? [...blankRequired, { key: "deadVol_mL", label: "ปริมาตรคาสาย (Step 3)" }] : blankRequired;
  const bagOverfull = bagOrdered && calc.wfiVol < 0;
  const bagOverfullText = `ส่วนประกอบรวม ${fmt(calc.componentVol, 1)} mL เกินถุง ${fmt(calc.preparedVol, 1)} mL ไป ${fmt(Math.abs(calc.wfiVol), 1)} mL ห้อง TPN ผสมไม่ได้ — เพิ่มปริมาตร TPN หรือลดขนาดยา`;
  const bagCannotBeMade = bagOverBottle || bagOverfull;
  const bagCannotBeMadeText = bagOverBottle && bagOverfull ? `ใส่ถุงไม่ได้: ถุง TPN ต้องเตรียม ${fmt(calc.preparedVol, 1)} mL เกินขวดใหญ่สุด ${D.TPN_BOTTLE_MAX_ML} mL และส่วนประกอบรวม ${fmt(calc.componentVol, 1)} mL เกินถุงไป ${fmt(Math.abs(calc.wfiVol), 1)} mL — ลดขนาดยา และลด dead space หรือปริมาตรให้ไม่เกิน ${D.TPN_BOTTLE_MAX_ML} mL` : `ใส่ถุงไม่ได้: ${bagOverBottle ? bagOverBottleText : bagOverfullText}`;
  const routeMissing = route == null && !noTpnOn && (bagOrdered || !!centerPoint);
  const routeMissingText = `ยังไม่ได้เลือก route ของ TPN — กด Peripheral หรือ Central ที่ Step 3 ก่อน${centerPoint ? "บันทึก" : " Submit"}`;
  const noTpnUnticked = !noTpnOn && !centerPoint && !scratch && !bagOrdered && !(lipidPerKg > 0);
  const noTpnUntickedText = `คำสั่งนี้ไม่มี TPN — ติ๊ก "No TPN" ที่ Step 3 ก่อน Submit`;
  const [tpnWtLo, tpnWtHi] = D.TPN_WT_RANGE_G;
  const tpnWtOutOfRange = wtG > 0 && (wtG < tpnWtLo || wtG > tpnWtHi);
  const tpnWtOutOfRangeText = `TPN calc. weight ${fmt(wtG, 0)} g อยู่นอกช่วง ${tpnWtLo}–${tpnWtHi} g — ตรวจว่าพิมพ์ถูกหลัก`;
  const tpnWtDiff = tpnWtManual && automaticWtG > 0 ? Math.abs(wtG - automaticWtG) / automaticWtG : 0;
  const tpnWtFar = !tpnWtOutOfRange && Number(tpnWtDiff.toPrecision(12)) > D.TPN_WT_MANUAL_MAX_DIFF;
  const growthGateOn = !centerPoint && !scratch;
  const growthNeed = growthGateOn && orderDateKey === D.todayLocal() ? D.weeklyGrowthMissing(patient) : null;
  const growthHeldForPrint = growthGateOn && D.growthDayHolds(patient, orderDateKey, savedGrowthSkip);
  const growthSkipShown = [growthSkipTyped, savedGrowthSkip].find((sk) => D.growthSkipCovers(sk, growthNeed?.dol, orderDateKey)) || null;
  const growthStop = growthHeldForPrint && !growthSkipShown && !(nurseAccount && !ordersReadOnly);
  const growthMissingText = growthNeed ? `${growthNeed.missing.join(" และ ")} ของสัปดาห์นี้ (วัดล่าสุดเกิน ${D.GROWTH_FRESH_DAYS} วัน)` : "";
  const submitStops = [
    [tpnWtOutOfRange, "CR-WT-RANGE"],
    [routeMissing, "CR-ROUTE-REQUIRED"],
    [noTpnUnticked, "CR-NO-TPN-TICK"],
    [zeroVolumeBag, "CR-BAG-NO-VOLUME"],
    [kOverMax, "CR-K-BAG-MAX"],
    [bagOverBottle, "CR-BOTTLE-MAX"],
    [stockAtZeroMl, "CR-STOCK-ZERO"],
    [bagOverfull, "CR-BAG-OVERFULL"],
    [feedsOverMax, "CR-EN-FEEDS-MAX"],
    [feedsIrregular, "CR-EN-FEEDS-SCHEDULE"],
    [feedUnknown, "CR-EN-FEED-UNKNOWN"],
    [growthStop, "CR-GROWTH-WEEKLY"]
  ].filter(([holds]) => holds).map(([, id]) => id);
  const alerts = [];
  if (tpnWtOutOfRange) alerts.push({ level: "crit", title: "TPN calc. weight out of range", body: `${fmt(wtG, 0)} g — NeoFeed takes ${tpnWtLo}–${tpnWtHi} g, so this order cannot be saved. Check the digits.`, ref: "Pp, 2026-10-08" });
  else if (tpnWtFar) alerts.push({ level: "crit", title: "TPN calc. weight far from automatic", body: `${fmt(wtG, 0)} g ${tpnWtHeld ? "kept from the last order" : "typed"}, automatic ${fmt(automaticWtG, 0)} g (${wtG > automaticWtG ? "+" : "−"}${fmt(tpnWtDiff * 100, 0)} %, more than ${fmt(D.TPN_WT_MANUAL_MAX_DIFF * 100, 0)} %). Every dose and mL on this order is computed from ${fmt(wtG, 0)} g — check the digits.`, ref: "Pp, 2026-10-08" });
  const dexOverMax = calc.dexGPerKg > D.MAX_DEXTROSE_G_KG;
  if (calc.totalTPN_mL > 0 && (sGir === "crit" || dexOverMax)) alerts.push({
    level: "crit",
    noPrintAck: true,
    title: "GIR critically high",
    body: sGir === "crit" ? `${vsLimit(calc.gir, D.GIR_HARD_HI, 1)} mg/kg/min — above ${D.GIR_HARD_HI} (dextrose ${vsLimit(calc.dexGPerKg, D.MAX_DEXTROSE_G_KG, 1)} g/kg/d, max ${D.MAX_DEXTROSE_G_KG} g/kg/d). Lower dextrose % or bag volume.` : `Dextrose ${vsLimit(calc.dexGPerKg, D.MAX_DEXTROSE_G_KG, 1)} g/kg/d — above the ${D.MAX_DEXTROSE_G_KG} g/kg/d max (glucose ${fmt(D.MAX_DEXTROSE_G_KG / D.girToGPerKg(1), 1)} mg/kg/min); GIR ${fmt(calc.gir, 2)} mg/kg/min. Lower dextrose % or bag volume.`,
    ref: "ESPGHAN 2018 (Mesotten R 5.4)"
  });
  if (critLowNPE) alerts.push({ level: "crit", noReason: true, title: "NPE:AA critically low", body: `NPE:AA IV ${vsLimit(ivNpeN, D.NPE_IV_CRIT_LO, 0)} kcal/g AA < ${D.NPE_IV_CRIT_LO} (TPN only) — พลังงานที่ไม่ใช่โปรตีนน้อยเกินไปเมื่อเทียบกับ amino acid ที่ให้ (สีแดง ไม่ต้องใส่เหตุผล)${withTotal(ivNpeN, calc.npeN, 0, "kcal/g")}.`, ref: `TPN team, 2026-10-25 · ${ivRef}` });
  const tileRef = useEN ? "ESPGHAN 2022 (enteral)" : "ESPGHAN 2018 (parenteral)";
  const pushTile = (status, name, value, decimals, target, unit, critNote, ref = tileRef) => {
    if (status === "crit") alerts.push({
      level: "crit",
      noPrintAck: true,
      title: `${name} critically out of range`,
      body: `${fmt(value, decimals)} ${unit} — ${critNote || `target ${target[0]}–${target[1]} ${unit}`}.`,
      ref
    });
  };
  pushTile(sPro, "Protein", calc.proteinKg, 1, tPro, "g/kg/d", `above the ${D.PROTEIN_HARD_HI} g/kg/d hard limit`);
  pushTile(sKcal, "Energy", calc.kcalKg, 0, tKcal, "kcal/kg/d");
  const lipidDoseText = `Lipid IV ${vsLimit(ivLipidKg, D.LIPID_IV_HARD_HI, 1)} g/kg/d > ${D.LIPID_IV_HARD_HI} g/kg/d hard limit (TPN lipid only)${withTotal(ivLipidKg, calc.lipidKgTotal, 1, "g/kg/d")}`;
  const lipidRateCrit = sLipidGkgh === "crit";
  if (hardLip) {
    if (!lipidRateCrit) alerts.push({
      level: "crit",
      noPrintAck: true,
      title: "Lipid critically out of range",
      body: `${lipidDoseText}.`,
      ref: ivRef
    });
  } else pushTile(sLip, "Lipid", calc.lipidKgTotal, 1, tLip, "g/kg/d");
  pushTile(sNa, "Sodium", calc.naTotalDelivered, 1, tNa, "mEq/kg/d");
  const kDoseText = `K IV ${vsLimit(ivKKg, D.K_IV_HARD_HI, 1)} mEq/kg/d > ${D.K_IV_HARD_HI} mEq/kg/d hard limit (TPN only)${withTotal(ivKKg, calc.kTotalDelivered, 1, "mEq/kg/d")}`;
  const kConcLine = kOverMax || kMeqPerLGraded > kLim.red;
  if (hardK) {
    if (!kConcLine) alerts.push({
      level: "crit",
      noPrintAck: true,
      title: "Potassium critically out of range",
      body: `${kDoseText}.`,
      ref: ivRef
    });
  } else pushTile(sK, "Potassium", calc.kTotalDelivered, 1, tK, "mEq/kg/d");
  if (sMg === "crit") alerts.push({
    level: "crit",
    noPrintAck: true,
    title: `Magnesium below ${D.MG_MEQ_HABIT_MG} mg/kg/d: พิมพ์เป็น mEq หรือเปล่า`,
    body: `${fmt(mgMgPerKg, 2)} mg/kg/d — ช่องนี้รับ mg/kg/d (1 mEq = ${fmt(D.MG_MG_PER_MEQ, 2)} mg); target ${tMg[0]}–${tMg[1]} mg/kg/d.`,
    ref: "Pp, 2026-10-29 · ESPGHAN 2018 (parenteral)"
  });
  else pushTile(sMg, "Magnesium", mgMgPerKg, 2, tMg, "mg/kg/d", null, "ESPGHAN 2018 (parenteral)");
  const glycoNaKg = Number((glycophosP * S.glycophos.naMeqPerMl).toPrecision(12));
  const glycoPMgKg = Number((glycophosP * S.glycophos.pMgPerMl).toPrecision(12));
  if (glycoNaKg >= D.GLYCO_NA_HABIT_MEQ) alerts.push({
    level: "crit",
    title: `Glycophos ${D.GLYCO_NA_HABIT_MEQ} mEq Na/kg/d or more: พิมพ์เป็น mg P หรือเปล่า`,
    body: `Glycophos ${fmt(glycoNaKg, 2)} mEq Na/kg/d = P ${fmt(glycoPMgKg, 0)} mg/kg/d = ${fmt(glycophosP, 2)} mL/kg/d — ` + (glycophosBy === "p" ? "ช่อง P รับ mg P/kg/d (15–60); ตรวจว่าพิมพ์เกินหรือเปล่า" : "ช่อง Na รับ mEq Na/kg/d (1–4); ถ้าตั้งใจสั่งเป็น P กดปุ่ม P แล้วใส่ mg P/kg/d"),
    ref: "Pp, 2026-11-06"
  });
  else if (glycophosBy === "p" && glycoPMgKg > 0 && glycoPMgKg < D.GLYCO_P_HABIT_MG) alerts.push({
    level: "crit",
    title: `Glycophos below ${D.GLYCO_P_HABIT_MG} mg P/kg/d: พิมพ์เป็น mEq Na หรือเปล่า`,
    body: `Glycophos P ${fmt(glycoPMgKg, 1)} mg/kg/d = Na ${fmt(glycoNaKg, 2)} mEq/kg/d — ช่อง P รับ mg P/kg/d (15–60); ถ้าตั้งใจสั่งเป็น Na กดปุ่ม Na แล้วใส่ mEq Na/kg/d`,
    ref: "Pp, 2026-11-06"
  });
  if (calc.totalTPN_mL > 0 && !(aaPerKg > 0)) alerts.push({
    level: "crit",
    noPrintAck: true,
    title: "Amino acid not ordered",
    body: `ถุง TPN ${fmt(calc.totalTPN_mL, 0)} mL/d แต่ amino acid 0 g/kg/d — ตั้งใจไม่ให้ใช่ไหม ถ้าไม่ใช่ ใส่ขนาดที่ Step 3`,
    ref: "Pp, 2026-10-21"
  });
  if (mineral.hasOral) {
    pushTile(sTotCa, "Calcium (total incl. oral)", mineral.totCa, 0, tCa, "mg/kg/d");
    pushTile(sTotP, "Phosphate (total incl. oral)", mineral.totP, 0, tP, "mg/kg/d");
  } else {
    pushTile(sCa, "Calcium", calc.caKg, 0, tCa, "mg/kg/d");
    pushTile(sP, "Phosphorus", calc.pKg, 0, tP, "mg/kg/d");
  }
  const caPStatus = caPTpnOnly ? caPNoPCrit ? "crit" : sCaP : mineral.hasOral ? sTotCaP : sCaP;
  const caPValue = caPTpnOnly && sCaP !== "crit" ? mineral.tpnCaP : mineral.hasOral ? mineral.totCaP : calc.caP;
  const caPScope = caPTpnOnly ? " (TPN)" : mineral.hasOral ? " (รวม oral supp)" : "";
  if (caPStatus === "crit") alerts.push({ level: "crit", noPrintAck: true, title: `Ca:P ratio${mineral.hasOral ? " (รวม oral supp)" : ""} — ไม่มี P`, body: `Ca ${fmt(mineral.hasOral ? mineral.totCa : calc.caKg, 0)} mg/kg/d แต่ P = 0 — เสี่ยง metabolic bone disease / สั่ง phosphate ร่วมด้วย.`, ref: "ESPGHAN 2018" });
  if (isMEN && calc.enVolPerKg > D.MEN_MAX_ML_KG) alerts.push({
    level: "crit",
    noPrintAck: true,
    title: "MEN ticked above trophic volume",
    body: `EN ${fmt(calc.enVolPerKg, 0)} mL/kg/d is above the ${D.MEN_MAX_ML_KG} mL/kg/d trophic ceiling, and a MEN feed counts toward neither fluid nor nutrition. ถ้าเพิ่มนมแล้ว ให้เอาเครื่องหมาย MEN ออก.`,
    ref: `Feeding Advancement · MEF ${D.ESPGHAN_TARGETS.en.advancement.mef[0]}–${D.MEN_MAX_ML_KG} mL/kg/d`
  });
  const noTpnOnIv = noTpnOn && otherIV_mL > 0;
  if (noTpnOnIv && calc.wtKg > 0) alerts.push({
    level: "info",
    title: "No TPN on IV fluid",
    body: `No TPN, Other IV ${fmt(otherIV_mL / calc.wtKg, 0)} mL/kg/d: ตรวจว่ายังให้ IV อยู่ ถ้าหยุดแล้วให้ใส่ Other IV 0`,
    ref: "Pp, 2026-11-24"
  });
  const noTpnEnMin = D.noTpnEnMinPerKg(dol, wtG, patient?.bw);
  const enCountedPerKg = calc.wtKg > 0 ? calc.enCounted / calc.wtKg : 0;
  const noTpnEnLow = noTpnOn && !noTpnOnIv && calc.wtKg > 0 && Number(enCountedPerKg.toPrecision(12)) < noTpnEnMin;
  const noTpnEnBasis = noTpnEnMin < D.NO_TPN_EN_MIN_ML_KG ? `fluid requirement DOL ${dol} ${tFluid[0]}–${tFluid[1]} mL/kg/d` : `เกณฑ์ ${D.NO_TPN_EN_MIN_ML_KG} mL/kg/d`;
  if (noTpnEnLow) alerts.push({
    level: "crit",
    noPrintAck: true,
    title: D.NO_TPN_FEEDS_LOW_TITLE,
    body: `No TPN แต่นมที่นับได้ ${vsLimit(enCountedPerKg, noTpnEnMin, 0)} mL/kg/d ต่ำกว่า ${fmt(noTpnEnMin, 0)} mL/kg/d (${noTpnEnBasis})${isMEN && calc.enVolTotal > 0 ? " · นม MEN ไม่นับ" : ""} — ตรวจว่าหยุด TPN ได้แล้ว หรือยังต้องให้ TPN / IV fluid.`,
    ref: "Pp, 2026-11-01"
  });
  if (bagOrdered && sOsm === "crit") alerts.push({ level: "crit", title: "Osmolarity > peripheral limit", body: `${fmt(calc.osm, 0)} mOsm/L — a peripheral line takes under ${D.OSM_PERIPHERAL_MAX} mOsm/L; switch to central.`, ref: "KCMH TPN form" });
  const noTpnPlanGap = fluidTargetPerKg - enCountedPerKg;
  const noTpnPlanLow = noTpnOn && !noTpnOnIv && calc.wtKg > 0 && fluidTargetPerKg > 0 && !noTpnEnLow && Number(noTpnPlanGap.toPrecision(12)) > D.NO_TPN_PLAN_GAP_ML_KG;
  if (noTpnPlanLow) alerts.push({
    level: "crit",
    noPrintAck: true,
    title: "No TPN: feeds well below the fluid plan",
    body: `No TPN · plan ${fmt(fluidTargetPerKg, 0)} mL/kg/d แต่นมที่นับได้ ${vsLimit(enCountedPerKg, fluidTargetPerKg - D.NO_TPN_PLAN_GAP_ML_KG, 0)} mL/kg/d (ขาด ${vsLimit(noTpnPlanGap, D.NO_TPN_PLAN_GAP_ML_KG, 0)} mL/kg/d)${isMEN && calc.enVolTotal > 0 ? " · นม MEN ไม่นับ" : ""} — ลืมสั่ง TPN หรือเปล่า?`,
    ref: "Pp, 2026-11-01"
  });
  if ((calc.totalTPN_mL > 0 || noTpnOn && !noTpnEnLow && !noTpnPlanLow) && Math.abs(calc.totalFluidPerKg - fluidTargetPerKg) > 20) alerts.push({ level: "info", title: "Fluid: prescribed ≠ target", body: `Prescribed ${fmt(calc.totalFluidPerKg, 0)} vs plan ${fluidTargetPerKg} mL/kg/d — attending discretion`, ref: "Plan" });
  if (tpnOver) alerts.push({ level: "info", title: "TPN rate gives more than ordered", body: `${fmt(tpnPump.rate, 1)} mL/hr for 24 h gives ${fmt(tpnOver.givenMl, 1)} mL, ${fmt(tpnOver.extraMl, 1)} mL (${tpnOver.pct} %) more than the ${fmt(totalTPN_mL, 1)} mL ordered, from the bag's dead space. Glucose and every additive run ${tpnOver.pct} % above the figures shown.`, ref: "Pp, 2026-11-10" });
  const kDoseToo = hardK ? ` Also ${kDoseText}.` : "";
  if (kOverMax) alerts.push({ level: "crit", title: "K⁺ above the maximum", body: `${fmt(calc.kMeqPerL, 0)} mEq/L in the bag — the most a ${kRouteLabel} line may carry is ${kLim.hardMax} mEq/L, so this order cannot be saved. Increase volume or reduce K.${kDoseToo}`, ref: hardK ? `TPN team, 2026-09-28 · ${ivRef}` : "TPN team, 2026-09-28" });
  else if (kMeqPerLGraded > kLim.red) alerts.push({ level: "crit", title: hardK ? "K⁺ dose and bag concentration too high" : "K⁺ concentration too high", body: `${fmt(calc.kMeqPerL, 0)} mEq/L in the bag — above ${kLim.red} mEq/L for a ${kRouteLabel} line. Increase volume or reduce K.${kDoseToo}`, ref: hardK ? `TPN team, 2026-09-28 · ${ivRef}` : "TPN team, 2026-09-28" });
  if (lipidRateCrit) alerts.push({ level: "crit", title: hardLip ? "Lipid dose and rate above the limit" : "Lipid rate above the ceiling", body: `${fmt(lipidGkgh, 2)} g/kg/h over ${pumpHoursText(lipidPump)} — ceiling ${D.LIPID_GKGH.max} g/kg/h. Give it over more hours or lower the dose.${hardLip ? ` Also ${lipidDoseText}.` : ""}`, ref: hardLip ? `TPN team, 2026-09-28 · ${ivRef}` : "TPN team, 2026-09-28" });
  if (D.gradeNum(calc.znTotal_mg) > D.MAX_ZN_MG_DAY) alerts.push({ level: "crit", noPrintAck: true, title: `Zinc total above ${D.MAX_ZN_MG_DAY} mg/day`, body: `Zn ${fmt(calc.znTotal_mg, 2)} mg/day (Peditrace ${fmt(calc.znPeditrace_mg, 2)} + ZnSO₄ ${fmt(calc.znSO4_mg, 2)}) — max ${D.MAX_ZN_MG_DAY} mg/day.`, ref: "KCMH TPN team" });
  if (bagCannotBeMade) alerts.push({
    level: "crit",
    title: "Bag cannot be made (ใส่ถุงไม่ได้)",
    body: (bagOverBottle && bagOverfull ? `${fmt(calc.preparedVol, 1)} mL to prepare is above the TPN room's largest bottle, ${D.TPN_BOTTLE_MAX_ML} mL, and its components total ${fmt(calc.componentVol, 1)} mL, over the bag by ${fmt(Math.abs(calc.wfiVol), 1)} mL (WFI below 0). Lower a dose, and lower the dead space or the volume until the bag is ${D.TPN_BOTTLE_MAX_ML} mL or less.` : bagOverBottle ? `${fmt(calc.preparedVol, 1)} mL to prepare — the TPN room's largest bottle is ${D.TPN_BOTTLE_MAX_ML} mL. Lower the volume or the dead space.` : `Components total ${fmt(calc.componentVol, 1)} mL but the prepared bag is only ${fmt(calc.preparedVol, 1)} mL — over by ${fmt(Math.abs(calc.wfiVol), 1)} mL (WFI below 0). Raise the volume or lower a dose.`) + " This order cannot be submitted.",
    ref: [bagOverBottle && "TPN team, 2026-10-25", bagOverfull && "Pp, 2026-10-28 · WFI q.s."].filter(Boolean).join(" · ")
  });
  if (feedUnknown) alerts.push({ level: "crit", title: "Feed not in the formulary", body: `${feedsUnknown.join(", ")}: no composition in EN_DB, so its energy, protein and minerals cannot be counted — this order cannot be submitted.`, ref: "PR review (Vera), 2026-10-28" });
  if (feedsIrregular) alerts.push({ level: "crit", title: "Two feeds off a regular schedule", body: feedsNotWhole ? `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} feeds a day — each feed's feeds a day must be a whole number. This order cannot be submitted.` : `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} = ${fmt(feedsPerDay, 1)} feeds a day — two feeds share one schedule, and 24 h ÷ ${fmt(feedsPerDay, 1)} is not whole hours (8 is q3h, 6 q4h, 4 q6h, 3 q8h, 2 q12h). This order cannot be submitted.`, ref: "Pp, 2026-10-28" });
  if (feedsOverMax) alerts.push({ level: "crit", title: `Feeds above ${D.EN_FEEDS_PER_DAY_MAX} a day`, body: twoFeeds ? `Feed 1 ${fmt(enFreq, 1)} + Feed 2 ${fmt(enFreq2, 1)} = ${fmt(feedsPerDay, 1)} feeds a day — two feeds share one schedule, at most ${D.EN_FEEDS_PER_DAY_MAX} (q3h; q4h is 6), so this order cannot be submitted.` : `${oneFeedName} ${fmt(feedsPerDay, 1)} feeds a day (q${fmt(24 / feedsPerDay, 1)}h) — at most ${D.EN_FEEDS_PER_DAY_MAX} (q3h); the ward has no q2h policy, so this order cannot be submitted.`, ref: twoFeeds ? "Pp, 2026-10-28" : "Pp, 2026-11-20" });
  if (stockAtZeroMl) alerts.push({ level: "crit", title: "Stock rounds to 0 mL", body: `${stocksAtZeroMl.join(", ")}: prints as 0 mL (under 0.05 mL at one decimal, or under 0.5 mL where the stock is drawn up in whole mL: the amino acid, and D50W in a bag with dead space), so this order cannot be submitted. Raise the dose or take it out of the bag.`, ref: "Pp, 2026-10-27" });
  if (calc.totalTPN_mL > 0 && heparinUmL > D.HEPARIN_USUAL_MAX_U_ML) alerts.push({
    level: "crit",
    noPrintAck: true,
    title: "Heparin above the usual dose",
    body: `Heparin ${fmt(heparinUmL, 2)} U/mL — ปกติ 0.5–${D.HEPARIN_USUAL_MAX_U_ML} U/mL ตรวจว่าพิมพ์ถูกหลัก`,
    ref: "TPN team, 2026-10-25"
  });
  const dosingWeightChanged = !!savedDosingWt && wtG > 0 && (savedDosingWt.exact ? Math.abs(savedDosingWt.g - wtG) > 0.01 : Math.abs(savedDosingWt.g - wtG) > Math.max(1, wtG * 5e-3));
  const calcMoved = !!savedEntryId && savedCalcVersion !== D.CONSTANTS_VERSION;
  const uncoveredCritical = alerts.filter((a) => a.level === "crit" && !a.noReason).map((a) => a.title).filter((t) => !(critOverride?.alerts || []).includes(t));
  const isDraftSaved = !!savedEntryId && savedStatus === "draft";
  const daysSinceOrder = D.daysBetweenDateStr(orderDateKey, D.todayLocal());
  const figuresMissing = !centerPoint && !!savedEntryId && !isDraftSaved && calc.totalTPN_mL > 0 && savedFiguresV !== D.STICKER_SCHEMA_VERSION && daysSinceOrder !== null && daysSinceOrder >= -1 && daysSinceOrder <= 0;
  const noTpnNoPrintText = "No TPN — ไม่มีใบสั่ง TPN ให้พิมพ์";
  const tpnStoppedToday = noTpnOn && D.orderHadTpn(previousReal);
  const replacesTpn = savedReplacesTpn || savedStatus === "submitted" && !!savedEntryId && savedHadTpn && !savedTrial;
  const tpnCancelledToday = noTpnOn && replacesTpn;
  const daysToOrder = D.daysBetweenDateStr(D.todayLocal(), orderDateKey);
  const revisingForRoom = (dirty || calcMoved || dosingWeightChanged || uncoveredCritical.length > 0 || growthStop) && !scratch && !centerPoint && !ordersReadOnly && savedStatus === "submitted" && !savedTrial && !trialOrder && (savedHadTpn || bagOrdered) && (daysToOrder === 0 || daysToOrder === 1);
  const noTpnSheet = noTpnOn && (tpnStoppedToday || tpnCancelledToday);
  const orderSettled = !!savedEntryId && !dirty && !pendingSave && !routeMissing && !noTpnUnticked && !zeroVolumeBag && !kOverMax && !bagOverBottle && !bagOverfull && !stockAtZeroMl && !feedsOverMax && !feedsIrregular && !feedUnknown && !tpnWtOutOfRange && !dosingWeightChanged && !calcMoved && uncoveredCritical.length === 0 && !isDraftSaved;
  const printable = orderSettled && (!noTpnOn || noTpnSheet);
  const redAlertTitles = [...new Set(alerts.filter((a) => a.level === "crit" && !a.noReason && !a.noPrintAck).map((a) => a.title))];
  const printAckKey = `${savedEntryId || ""}|${savedMeta?.at || ""}`;
  const [printAcks, setPrintAcks] = useState({ key: "", titles: [] });
  const ackedNow = printAcks.key === printAckKey ? printAcks.titles : [];
  const unackedRed = redAlertTitles.filter((t) => !ackedNow.includes(t));
  const togglePrintAck = (t) => setPrintAcks({
    key: printAckKey,
    titles: ackedNow.includes(t) ? ackedNow.filter((x) => x !== t) : [...ackedNow, t]
  });
  const testInfant = D.isTestSession(patient?.sessionId);
  const testOrder = testInfant || trialOrder || trialToSubmit;
  const TEST_NO_PRINT_TEXT = "คนไข้ทดสอบพิมพ์ใบสั่งไม่ได้ ใช้ทดลองบันทึกเท่านั้น";
  const TRIAL_SUBMIT_TEXT = "order นี้แค่ลองคำนวณไว้ ยังไม่ถึงห้อง TPN ตรวจแล้วกด Submit ใหม่";
  const TRIAL_NO_PRINT_TEXT = trialToSubmit ? TRIAL_SUBMIT_TEXT : !onTrialWard ? "order นี้ลองคำนวณไว้เมื่อวันก่อน ไม่ถึงห้อง TPN และพิมพ์ไม่ได้" : "วอร์ดนี้ลองคำนวณได้อย่างเดียว order ไม่ถึงห้อง TPN และพิมพ์ไม่ได้";
  const releaseHoldsPrint = !!releaseBehind && !centerPoint && !scratch;
  const openOrderGone = !!savedEntryId && !centerPoint && !scratch && Array.isArray(entries) && !entries.some((e) => e && e.entryId === savedEntryId);
  const printReady = printable && unackedRed.length === 0 && !testOrder && !releaseHoldsPrint && !openOrderGone && !growthHeldForPrint;
  const growthPrintText = `วันจันทร์ยังไม่มี ${growthMissingText} — กรอกที่หน้า Growth chart หรือ Submit ใหม่พร้อมเหตุผลที่วัดไม่ได้ ก่อนพิมพ์`;
  const printAckText = `ติ๊กรับทราบค่าวิกฤตทุกข้อก่อนพิมพ์ (${unackedRed.length} ข้อ): ${unackedRed.join(" · ")}`;
  const zeroVolumeText = `ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง: ${bagIngredientsWithoutVolume.join(", ")} — ลบส่วนประกอบ หรือ${noTpnOn ? 'เอาติ๊ก "No TPN" ออกแล้วใส่ปริมาตร' : centerPoint ? "ใส่ปริมาตร" : 'ใส่ปริมาตร หรือถ้าวันนี้ไม่มี TPN ติ๊ก "No TPN" ที่ Step 3'}`;
  const printBlockMessage = (before) => pendingSave ? `รายการนี้ยังบันทึกไม่เสร็จ (กำลังบันทึก…) — รอสักครู่แล้วเปิดใหม่${before}` : isDraftSaved && !dirty ? `เป็นแบบร่าง — กรอกให้ครบทุกช่องแล้วกด Submit${before}` : routeMissing ? `ยังไม่ได้เลือก route ของ TPN — เลือกที่ Step 3 แล้วบันทึก${before}` : noTpnUnticked ? `คำสั่งนี้ไม่มี TPN — ติ๊ก "No TPN" ที่ Step 3 แล้วบันทึก${before}` : zeroVolumeBag ? `${zeroVolumeText} แล้วบันทึก${before}` : kOverMax ? `${kOverMaxText} แล้วบันทึก${before}` : bagCannotBeMade ? `${bagCannotBeMadeText} แล้วบันทึก${before}` : stockAtZeroMl ? `${stockAtZeroMlText} แล้วบันทึก${before}` : feedsIrregular ? `${feedsIrregularText} แล้วบันทึก${before}` : feedsOverMax ? `${feedsOverMaxText} แล้วบันทึก${before}` : feedUnknown ? `${feedUnknownText} แล้วบันทึก${before}` : tpnWtOutOfRange ? `${tpnWtOutOfRangeText} แล้วบันทึก${before}` : dirty ? `มีการแก้ไขที่ยังไม่ได้บันทึก — กดบันทึก${before}` : dosingWeightChanged ? `น้ำหนักที่ใช้คำนวณเปลี่ยนไปหลังบันทึก (birth weight แก้ไข) — ตรวจสอบและบันทึกใหม่${before}` : calcMoved ? `NeoFeed ปรับการคำนวณหลังคำสั่งนี้ถูกบันทึก — ตัวเลขบางรายการเปลี่ยน ตรวจสอบและบันทึกใหม่${before}` : uncoveredCritical.length > 0 ? `มีค่าวิกฤตที่ยังไม่ได้ระบุเหตุผล — บันทึกพร้อมเหตุผล${before}` : "";
  const printBlockToast = testInfant ? TEST_NO_PRINT_TEXT : trialOrder ? TRIAL_NO_PRINT_TEXT : trialToSubmit ? TRIAL_SUBMIT_TEXT : openOrderGone ? OPEN_ORDER_GONE_TEXT : releaseHoldsPrint ? RELEASE_PRINT_TEXT : !printable ? printBlockMessage("ก่อนพิมพ์") : growthHeldForPrint ? growthPrintText : unackedRed.length > 0 ? printAckText : "";
  const nurseIoOnly = nurseAccount && !ordersReadOnly && !scratch && !centerPoint;
  const sameOrderByDoctorNow = !nurseIoOnly && !!savedEntryId && (savedStatus === "submitted" || published) && savedOrderKey !== null && orderKeyWithoutIo(liveInputs) === savedOrderKey && savedCalcVersion === D.CONSTANTS_VERSION && !dosingWeightChanged && uncoveredCritical.length === 0;
  const criticalToConfirm = nurseIoOnly || sameOrderByDoctorNow ? [] : sortClinicalAlerts(alerts).filter((a) => a.level === "crit" && !a.noReason);
  const critTitlesSeen = React.useRef([]);
  const critTitlesNow = criticalToConfirm.map((a) => a.title);
  React.useEffect(() => {
    if (critTitlesNow.some((t) => !critTitlesSeen.current.includes(t))) setCritReasonTyped("");
    critTitlesSeen.current = critTitlesNow;
  }, [critTitlesNow.join("")]);
  const nurseSubmitRefused = nurseIoOnly && (!savedEntryId || pendingSave || savedStatus !== "submitted" || savedOrderKey === null || orderKeyWithoutIo(liveInputs) !== savedOrderKey);
  const nurseHeldOrder = nurseIoOnly && savedStatus === "submitted" && !!savedEntryId && (calcMoved || dosingWeightChanged || uncoveredCritical.length > 0 || figuresMissing);
  const nurseDraftRefused = nurseIoOnly && !!savedEntryId && savedStatus === "draft" && !!savedSaver && savedSaver !== draftOwner && (savedOrderKey === null || orderKeyWithoutIo(liveInputs) !== savedOrderKey);
  const printedFigureInput = {
    calc,
    wtKg,
    totalTPN_mL,
    lipidPerKg,
    lipidDripHours,
    lipidPump: D.pumpRate(calc.lipidBagVol, lipidDripHours || 24),
    naCl,
    naAcet,
    kCl,
    k2hpo4,
    mgPerKg,
    caPerKg,
    znPerKg,
    inclSoluvit,
    inclPeditrace
  };
  const heldChanges = (calcMoved || dosingWeightChanged) && !pendingSave && editEntry ? heldFigureChanges(editEntry, printedFigureInput) : null;
  React.useEffect(() => {
    const ALL = /* @__PURE__ */ new Set([1, 2, 3, 4, 5, 6]);
    const handler = () => {
      if (centerPoint) {
        centerPoint.review();
        return;
      }
      if (scratch) {
        showToast("Calculator นี้ไม่ได้ผูกกับผู้ป่วย จึงพิมพ์ใบสั่ง TPN ไม่ได้ — เปิดจากผู้ป่วยเพื่อบันทึกและพิมพ์", "error");
        return;
      }
      if (testInfant) {
        showToast(TEST_NO_PRINT_TEXT, "error");
        return;
      }
      if (trialOrder) {
        showToast(TRIAL_NO_PRINT_TEXT, "error");
        return;
      }
      if (noTpnOn && !noTpnSheet) {
        showToast(noTpnNoPrintText, "info");
        return;
      }
      if (!savedEntryId) {
        showToast(ordersReadOnly ? "พิมพ์ได้เฉพาะคำสั่งที่แพทย์บันทึกแล้ว" : "กรุณาบันทึกคำสั่งให้สำเร็จก่อนพิมพ์", "error");
        return;
      }
      if (!printReady) {
        showToast(printBlockToast || "มีการแก้ไขที่ยังไม่ได้บันทึก — กดบันทึกก่อนพิมพ์", "error");
        return;
      }
      const printNow = () => {
        const flush = window.ReactDOM && typeof window.ReactDOM.flushSync === "function" ? window.ReactDOM.flushSync : (fn) => fn();
        flush(() => setOpenSteps(ALL));
        window.print();
        window.onafterprint = () => setOpenSteps(/* @__PURE__ */ new Set([1]));
      };
      const r = releaseRead.current;
      if (Date.now() - (r.at || 0) < RELEASE_FRESH_MS) {
        if (r.behind === true) {
          showToast(RELEASE_PRINT_TEXT, "error");
          return;
        }
        printNow();
        return;
      }
      releaseBeforePrint().then((behind) => {
        if (behind) {
          showToast(RELEASE_PRINT_TEXT, "error");
          return;
        }
        printNow();
      });
    };
    document.addEventListener("__neofeed_print", handler);
    return () => document.removeEventListener("__neofeed_print", handler);
  }, [savedEntryId, printReady, printBlockToast, noTpnOn, noTpnSheet, testOrder, trialOrder]);
  const autoPrintDone = React.useRef(null);
  const printBlockRef = React.useRef("");
  printBlockRef.current = printBlockToast && heldChanges && heldChanges.changes.length > 0 ? `${printBlockToast} (${heldChanges.changes.map(heldChangeLine).join(" · ")})` : printBlockToast;
  const autoAckAsked = React.useRef(null);
  React.useEffect(() => {
    if (!autoPrint || !requestPrint || autoPrintDone.current === autoPrint) return;
    const go = () => {
      autoPrintDone.current = autoPrint;
      requestPrint(printBlockRef.current);
    };
    if (printable && unackedRed.length > 0 && autoAckAsked.current !== autoPrint) {
      autoAckAsked.current = autoPrint;
      const yes = window.confirm(`${patient?.currentBed ? `เตียง ${D.bedLabelOf(patient.currentBed)} · ` : ""}คำสั่งนี้มีค่าวิกฤต ${redAlertTitles.length} ข้อ:
` + redAlertTitles.map((t2) => `• ${t2}`).join("\n") + "\n\nรับทราบทุกข้อและพิมพ์?");
      if (yes) {
        setPrintAcks({ key: printAckKey, titles: redAlertTitles });
        return;
      }
      go();
      setTimeout(() => {
        const box = typeof document !== "undefined" ? document.querySelector(".print-ack") : null;
        if (box && typeof box.scrollIntoView === "function") box.scrollIntoView({ block: "center" });
      }, 0);
      return;
    }
    if (printReady) {
      releaseBeforePrint().then((behind) => {
        if (!behind && autoPrintDone.current !== autoPrint) go();
      });
      return;
    }
    const t = setTimeout(go, 1500);
    return () => clearTimeout(t);
  }, [autoPrint, printReady, printable]);
  const releaseBehindNow = () => {
    const r = releaseRead.current;
    return r.pending || Date.now() - r.at < RELEASE_FRESH_MS ? r.behind === true : null;
  };
  const releaseBeforePrint = () => {
    if (centerPoint || scratch) return Promise.resolve(false);
    const r = releaseRead.current;
    if (r.pending) return r.pending.then((behind) => behind === true);
    if (Date.now() - r.at < RELEASE_FRESH_MS) return Promise.resolve(r.behind === true);
    return readRelease().then((behind) => behind === true);
  };
  const releaseBehindForSubmit = (setBusy) => {
    const now = releaseBehindNow();
    if (now !== null) return now;
    setBusy(true);
    return readRelease().then((behind) => {
      setBusy(false);
      return behind === true;
    });
  };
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
  const focusReasonBox = (id) => {
    const el = typeof document !== "undefined" ? document.getElementById(id) : null;
    if (!el) return;
    if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center" });
    el.focus();
  };
  const saveWriteSent = React.useRef(false);
  const saveSafely = (asDraft) => {
    saveWriteSent.current = false;
    handleSave(asDraft).catch(() => {
      setSaving(false);
      showToast(saveWriteSent.current ? "ไม่ทราบผลการบันทึก — แอปขัดข้องหลังส่งข้อมูล ตรวจรายการก่อนกดส่งซ้ำ" : "ยังไม่ได้บันทึก — แอปขัดข้องระหว่างบันทึก ลองกดอีกครั้ง ถ้ายังไม่ได้ให้ Submit จากคอมพิวเตอร์และแจ้งผู้ดูแลระบบ", "error");
    });
  };
  const handleSave = async (asDraft = false) => {
    asDraft = asDraft === true;
    if (saving) return;
    if (scratch) return;
    if (ordersReadOnly) return;
    if (!asDraft && nurseSubmitRefused) {
      showToast(NURSE_SUBMIT_TEXT, "error");
      return;
    }
    if (asDraft && nurseDraftRefused) {
      showToast(NURSE_SUBMIT_TEXT, "error");
      return;
    }
    const releaseInFlight = !asDraft && !centerPoint && !!releaseRead.current.pending;
    const releaseRefuses = () => {
      if (asDraft || centerPoint) return false;
      const refuse = (behind2) => {
        if (behind2) refuseBehindRelease();
        return !!behind2;
      };
      const behind = releaseBehindForSubmit(setSaving);
      return behind === true || behind === false ? refuse(behind) : behind.then(refuse);
    };
    let growthSkipNew = null;
    if (!asDraft && growthStop) {
      const reason = growthReasonTyped.trim() || window.prompt(
        `วันจันทร์: ยังไม่มี ${growthMissingText}

ไปวัดแล้วกรอกที่หน้า Growth chart ก่อน (กด Cancel) หรือถ้าวันนี้วัดไม่ได้ ให้ระบุเหตุผล เช่น ไม่ stable, on HFOV, กำลังทำหัตถการ (เก็บไว้กับคำสั่งนี้ ไม่พิมพ์ลงใบสั่ง · ห้ามใส่ชื่อหรือ HN):`,
        ""
      );
      if (reason == null || !String(reason).trim()) {
        showToast(`ยังไม่ได้ Submit — วันจันทร์ต้องมี ${growthMissingText} หรือเหตุผลที่วัดไม่ได้ (พิมพ์ในช่องเหตุผลเหนือปุ่ม Submit)`, "error");
        focusReasonBox("growth-reason-input");
        return;
      }
      growthSkipNew = { reason: String(reason).trim().slice(0, 200), dol: growthNeed.dol, at: (/* @__PURE__ */ new Date()).toISOString() };
      setGrowthSkipTyped(growthSkipNew);
    }
    const growthSkipSent = growthSkipNew || growthSkipShown || savedGrowthSkip || null;
    const growthSkipUnsaved = growthSkipSent !== savedGrowthSkip;
    const lockFirst = !asDraft && !centerPoint && !nurseIoOnly && !!onPublish && !!savedEntryId && savedStatus === "submitted" && !published;
    if (lockFirst && !dirty && orderSettled && !figuresMissing && !growthSkipUnsaved) {
      let stop = releaseRefuses();
      if (stop !== true && stop !== false) stop = await stop;
      if (stop) return;
      setSaving(true);
      saveWriteSent.current = true;
      const res2 = await onPublish(savedEntryId, savedLastModified, { quiet: true });
      setSaving(false);
      if (res2.conflict) {
        setConflict(res2.current);
        return;
      }
      if (!res2.ok) return;
      setPublished(true);
      onSaved && onSaved();
      return;
    }
    if (tpnWtOutOfRange) {
      setOpenSteps((prev) => new Set(prev).add(1));
      showToast(tpnWtOutOfRangeText, "error");
      return;
    }
    if (!asDraft && missingFields.length > 0) {
      setOpenSteps((prev) => new Set(prev).add(blankRequired.length > 0 ? 1 : 3));
      showToast(`ยังกรอกไม่ครบ — ต้องกรอก: ${missingFields.map((f) => f.label).join(", ")}`, "error");
      return;
    }
    if (!asDraft && wtChoiceDue) {
      setWtBoxOn(false);
      setWtAskClosed(false);
      return;
    }
    if (!asDraft && routeMissing) {
      setOpenSteps((prev) => new Set(prev).add(2));
      showToast(routeMissingText, "error");
      return;
    }
    if (!asDraft && noTpnUnticked) {
      setOpenSteps((prev) => new Set(prev).add(2));
      showToast(noTpnUntickedText, "error");
      return;
    }
    if (pendingSave) {
      showToast("รายการนี้ยังบันทึกไม่เสร็จ (กำลังบันทึก…) — รอสักครู่แล้วเปิดใหม่", "error");
      return;
    }
    if (!asDraft && zeroVolumeBag) {
      setOpenSteps((prev) => new Set(prev).add(2).add(3));
      showToast(zeroVolumeText, "error");
      return;
    }
    if (!asDraft && kOverMax) {
      setOpenSteps((prev) => new Set(prev).add(3));
      showToast(kOverMaxText, "error");
      return;
    }
    if (!asDraft && bagCannotBeMade) {
      setOpenSteps((prev) => {
        const next = new Set(prev).add(2);
        if (bagOverBottle) next.add(1);
        if (bagOverfull) next.add(3);
        return next;
      });
      showToast(bagCannotBeMadeText, "error");
      return;
    }
    if (!asDraft && stockAtZeroMl) {
      setOpenSteps((prev) => new Set(prev).add(2).add(3));
      showToast(stockAtZeroMlText, "error");
      return;
    }
    if (!asDraft && feedsIrregular) {
      setOpenSteps((prev) => new Set(prev).add(5));
      showToast(feedsIrregularText, "error");
      return;
    }
    if (!asDraft && feedsOverMax) {
      setOpenSteps((prev) => new Set(prev).add(5));
      showToast(feedsOverMaxText, "error");
      return;
    }
    if (!asDraft && feedUnknown) {
      setOpenSteps((prev) => new Set(prev).add(5));
      showToast(feedUnknownText, "error");
      return;
    }
    const sameOrderByDoctor = !asDraft && sameOrderByDoctorNow;
    const ioOnlyByDoctor = sameOrderByDoctor && !growthSkipUnsaved;
    const critical = asDraft ? [] : criticalToConfirm;
    let override = (nurseIoOnly || sameOrderByDoctor) && !asDraft ? critOverride : null;
    if (critical.length > 0) {
      const reason = critReasonTyped.trim() || window.prompt(
        `มีค่าวิกฤต ${critical.length} รายการ:
• ${critical.map((a) => a.title).join("\n• ")}

ยืนยันการสั่งหรือไม่? — แพทย์ยืนยันคำสั่งโดยระบุเหตุผลทางคลินิก (จะพิมพ์ลงใบสั่ง TPN · ห้ามใส่ชื่อหรือ HN):`,
        ""
      );
      if (reason == null || !String(reason).trim()) {
        showToast("ยังไม่ได้บันทึก — มีค่าวิกฤต ต้องระบุเหตุผลก่อน (พิมพ์ในช่องเหตุผลเหนือปุ่ม Submit)", "error");
        focusReasonBox("crit-reason-input");
        return;
      }
      override = { reason: String(reason).trim().slice(0, 300), alerts: critical.map((a) => a.title), at: (/* @__PURE__ */ new Date()).toISOString() };
    }
    {
      let stop = releaseRefuses();
      if (stop !== true && stop !== false) stop = await stop;
      if (stop) return;
    }
    const keyAtSave = formKey;
    const ioOnlyOnOthers = nurseIoOnly && !!savedEntryId && !!savedSaver && savedSaver !== draftOwner;
    const nextOrderRev = !savedEntryId || savedTrial && !trialOrder ? 1 : (savedMeta?.revision || 1) + ((savedStatus === "submitted" || published) && !ioOnlyByDoctor ? 1 : 0);
    const orderKeyAtSave = orderKeyWithoutIo(liveInputs);
    const dosingWtAtSave = wtG;
    if (centerPoint) {
      setSaving(true);
      try {
        const result = await centerPoint.save({
          dol,
          wtG,
          wtKg,
          curWtG,
          usingBirthWeight,
          route,
          orderDate: logDate,
          dexPct,
          totalTPN_mL,
          aaPerKg,
          lipidPerKg,
          lipidDripHours,
          naCl,
          naAcet,
          glycophosP,
          kCl,
          k2hpo4,
          mgPerKg,
          caPerKg,
          inclSoluvit,
          inclPeditrace,
          inclAddamel,
          heparinUmL,
          calc,
          suppVitD,
          suppCa,
          suppCaType,
          suppPO4,
          suppPO4Type,
          suppMTV,
          suppFerdek,
          suppFeType,
          mineral,
          enType,
          enVol,
          enFreq,
          critOverride: override
        });
        setSavedEntryId(result.sourceRecordId);
        setSavedLastModified(result.recordedAt);
        setSavedKey(keyAtSave);
        setSavedOrderKey(orderKeyAtSave);
        setCritOverride(override);
        setSavedDosingWt({ g: dosingWtAtSave, exact: true });
        setSavedCalcVersion(D.CONSTANTS_VERSION);
      } catch (error) {
        centerPoint.failed?.(error);
        showToast("บันทึกไป Center Point ไม่สำเร็จ กรุณาตรวจสถานะและลองใหม่", "error");
      } finally {
        setSaving(false);
      }
      return;
    }
    try {
      localStorage.setItem(`neofeed_calc_${patient.sessionId}`, JSON.stringify(captureState()));
    } catch {
    }
    const _suppPayload = {
      suppMTV: suppMTV ? 1 : 0,
      suppVitD_IU: suppVitD > 0 && wtKg > 0 ? Number(D.displayNum(suppVitD * wtKg, 0)) : 0,
      suppCa_mg: suppCa > 0 && wtKg > 0 ? Number(D.displayNum(suppCa * wtKg, 0)) : 0,
      suppCaType: suppCa > 0 ? suppCaType : "",
      suppPO4_mmol: suppPO4 > 0 && wtKg > 0 ? parseFloat((suppPO4 * wtKg / 31).toFixed(2)) : 0,
      suppPO4Type: suppPO4 > 0 ? suppPO4Type : "",
      suppFe_mg: suppFerdek > 0 && wtKg > 0 ? parseFloat((suppFerdek * wtKg).toFixed(1)) : 0,
      suppFeType: suppFerdek > 0 ? suppFeType : ""
    };
    const figures = D.stickerFigures({
      calc,
      dol,
      orderDate: orderDateKey,
      dexPct,
      naCl,
      naAcet,
      kCl,
      mgPerKg,
      caPerKg,
      heparinUmL,
      inclAddamel,
      critOverride: override
    });
    const entry = {
      dol,
      weight: curWtG,
      fluid: calc.totalFluidPerKg,
      gir: calc.gir,
      pro: calc.proteinKg,
      kcal: calc.kcalKg,
      na: calc.naTotalDelivered,
      k: calc.kTotalDelivered,
      ca: calc.caKg,
      p: calc.pKg,
      enVolPerKg: calc.enVolPerKg,
      // Intake/Output card — raw mL/day, entered directly. Per-kg/rate figures
      // (e.g. urine mL/kg/h) are re-derived on display from these plus
      // D.ioDivisorG, never stored, so they stay correct if weights are
      // edited later.
      ioInput,
      ioOutput,
      drainContent,
      // Route reflects what was actually delivered, not just the IV-access toggle —
      // a fully-weaned-to-EN day (totalTPN_mL === 0) must not be logged as "TPN ...".
      // A draft whose route is not chosen yet logs plain "TPN" (still parenteral
      // to isParenteralEntry); a submitted bag always has a route (routeMissing).
      // With no weight anywhere there is no calc, so its feeds are read as typed.
      route: calc.totalTPN_mL > 0 ? route === "central" ? "TPN central" : route === "peripheral" ? "TPN peripheral" : "TPN" : calc.enVolPerKg > 0 || !(wtKg > 0) && enVol * enFreq + enVol2 * enFreq2 > 0 ? "Enteral only" : "NPO",
      status: asDraft ? "draft" : "submitted",
      ..._suppPayload,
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
      calcInput: {
        ...captureState(),
        tpnWtG: dosingWtAtSave > 0 ? dosingWtAtSave : "",
        constantsVersion: D.CONSTANTS_VERSION,
        stops: growthSkipNew ? submitStops.filter((id) => id !== "CR-GROWTH-WEEKLY") : submitStops,
        // printedFigures: every figure the front sheet prints, as printed, so a
        // later release that moves one can say which (heldFigureChanges). Not an
        // input either.
        printedFigures: printedFiguresOf(printedFigureInput),
        // Whose order this stays, on a nurse's I/O-only save: the server writes the
        // stored values whatever is sent; these keep the ward's copy right until the
        // next sync. Not inputs.
        ...ioOnlyOnOthers ? {
          orderBy: savedSaver === "(unknown)" ? String(editEntry?.submittedBy || "").toLowerCase() : savedSaver,
          orderRev: savedMeta?.revision || 1,
          orderAt: savedMeta?.at || ""
        } : { orderRev: nextOrderRev },
        ...figures ? { printJsonV: figures.v } : {},
        // replacesTpn: this row replaces a submitted order of its day that had
        // TPN (replacesTpn above). Not an input — normalizeCalcInput ignores it.
        ...replacesTpn ? { replacesTpn: true } : {},
        ...userLabel ? { savedByLabel: userLabel } : {},
        ...override ? { critOverride: override } : {},
        // growthSkip: why the weekly length or HC is not in (growthStop). Not an input.
        ...growthSkipSent ? { growthSkip: growthSkipSent } : {},
        // Which required boxes were blank — they reopen blank (seededZeros).
        ...asDraft ? { blankFields: [.../* @__PURE__ */ new Set([...blankRequired.map((f) => f.key), ...blankFields.has("drainContent") && !noDrain && REQUIRED_FIELDS.some((f) => f.key === "drainContent") ? ["drainContent"] : []])] } : {}
      },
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
      ts: editEntry ? editEntry.ts : logDate || newOrderDate
    };
    const sent = ioOnlyOnOthers && editEntry ? storedOrderWithIo(editEntry, entry) : entry;
    setSaving(true);
    saveWriteSent.current = true;
    const res = savedEntryId ? await onUpdate(savedEntryId, savedLastModified, sent) : await onLog(sent);
    setSaving(false);
    if (res.conflict) {
      if (dirty) writeDraft(inputsToKeep());
      setConflict(res.current);
      return;
    }
    if (!res.ok) return;
    if (releaseInFlight) warnIfSentBehind();
    if (res.revised) {
      setSavedEntryId(res.entryId);
      setPublished(false);
    } else {
      if (!savedEntryId) setSavedEntryId(res.entryId);
    }
    setSavedLastModified(res.lastModified);
    setSavedStatus(asDraft ? "draft" : "submitted");
    setSavedSaver((prev) => nurseIoOnly && prev && prev !== draftOwner ? prev : draftOwner);
    setSavedHadTpn(D.orderHadTpn(entry));
    setSavedReplacesTpn(replacesTpn);
    setSavedTrial(D.isTrialOrder(sent));
    setSavedAtRoom(D.isRoomOrder(sent));
    setSavedKey(keyAtSave);
    setSavedOrderKey(orderKeyAtSave);
    if (!ioOnlyOnOthers) {
      setCritOverride(override);
      setSavedGrowthSkip(growthSkipSent);
      setCritReasonTyped("");
      setGrowthReasonTyped("");
      setSavedDosingWt({ g: dosingWtAtSave, exact: true });
      setSavedCalcVersion(D.CONSTANTS_VERSION);
      setSavedFiguresV(figures ? figures.v : null);
    }
    const storedRev = Number(res.orderRev) > 0 ? Number(res.orderRev) : null;
    const keptRev = storedRev != null ? storedRev === (savedMeta?.revision || 1) && !!savedEntryId && !(savedTrial && !trialOrder) : ioOnlyOnOthers || ioOnlyByDoctor;
    if (!keptRev) setSavedMeta({
      by: userLabel || "",
      at: res.lastModified || (/* @__PURE__ */ new Date()).toISOString(),
      revision: storedRev ?? nextOrderRev
    });
    clearDraft();
    setDraftOffer(null);
    if (!asDraft && onPublish && !nurseIoOnly) {
      const lockId = res.revised ? res.entryId : savedEntryId || res.entryId;
      const pub = await onPublish(lockId, res.lastModified, { quiet: true });
      if (pub.ok) setPublished(true);
      else if (!pub.conflict) showToast("บันทึกแล้ว แต่ล็อกคำสั่งไม่สำเร็จ ลองกด Submit อีกครั้ง", "error");
    }
    if (!D.ENABLE_PUBLISH_GATE) onSaved && onSaved();
  };
  const handlePublish = async () => {
    if (!savedEntryId || published || publishing) return;
    if (!printable) {
      showToast(printBlockMessage("ก่อนส่ง"), "error");
      return;
    }
    if (!centerPoint) {
      let behind = releaseBehindForSubmit(setPublishing);
      if (behind !== true && behind !== false) behind = await behind;
      if (behind) {
        refuseBehindRelease();
        return;
      }
    }
    setPublishing(true);
    const res = await onPublish(savedEntryId, savedLastModified);
    setPublishing(false);
    if (res.conflict) {
      setConflict(res.current);
      return;
    }
    if (!res.ok) return;
    setPublished(true);
    onSaved && onSaved();
  };
  const handleDelete = () => {
    if (!savedEntryId || pendingSave || !onDelete) return;
    const ts = editEntry?.ts || logDate;
    const label = `DOL ${dol}${ts ? ` (${window.NEOFEED_FMT_DATE?.(ts) || ts})` : ""}`;
    const submitted = published || savedStatus === "submitted" && !!editEntry;
    const ask = submitted ? `ลบคำสั่ง ${label} ใช่หรือไม่? คำสั่งนี้ Submit แล้ว จะลบทุกฉบับของคำสั่งนี้ รวมฉบับแก้ไขก่อนหน้า ถ้าเภสัชได้ใบสั่งไปแล้ว ต้องแจ้งเภสัชเอง การลบนี้ไม่สามารถย้อนกลับได้` : `ลบบันทึก ${label} ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`;
    window.NEOFEED_ASK.askThen(ask, () => onDelete({ entryId: savedEntryId, dol, ts }));
  };
  return /* @__PURE__ */ React.createElement(React.Fragment, null, wtAskOpen && /* @__PURE__ */ React.createElement(
    WeightChoice,
    {
      today: { name: heldName, g: autoWtG },
      last: priorWt,
      diff: holdDiff,
      note: autoWtG === curWtG ? "" : `น้ำหนัก DOL ${dol} (${fmt(curWtG, 0)} g) ยังไม่ถึง birth weight เลยเทียบจาก birth weight`,
      onToday: takeToday,
      onLast: () => setWtKeptFor(autoWtG),
      onClose: () => setWtAskClosed(true),
      onEdit: () => {
        setWtAskClosed(true);
        setOpenSteps((prev) => new Set(prev).add(1));
        setTimeout(() => document.querySelector(".s1-curwt input")?.focus(), 0);
      }
    }
  ), releaseBehind && /* @__PURE__ */ React.createElement("div", { role: "alert", className: "release-behind", style: {
    padding: "10px 12px",
    background: "var(--crit-bg)",
    border: "1px solid var(--crit-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--crit)",
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--crit)" }), releaseBehind.on === "sent" ? /* @__PURE__ */ React.createElement("span", null, RELEASE_SENT_TEXT) : releaseBehind.on === "submit" ? /* @__PURE__ */ React.createElement("span", null, "NeoFeed ออกรุ่นใหม่แล้ว แต่แท็บนี้ยังเป็นรุ่นเก่า order นี้ยังไม่ได้ Submit และยังไม่ถึงห้อง TPN กดโหลดหน้าใหม่ แล้วกด Submit อีกครั้ง", releaseBehind.draft && " ที่กรอกไว้เก็บเป็นร่างแล้ว กู้คืนได้หลังโหลด") : /* @__PURE__ */ React.createElement("span", null, "NeoFeed ออกรุ่นใหม่แล้ว แต่แท็บนี้ยังเป็นรุ่นเก่า กดโหลดหน้าใหม่ก่อนกรอก order ถ้ากด Submit จากแท็บนี้ order จะไม่ถึงห้อง TPN"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm primary", onClick: () => window.location.reload() }, "โหลดหน้าใหม่"))), conflict && /* @__PURE__ */ React.createElement("div", { ref: conflictRef, className: "save-conflict", style: {
    padding: "10px 12px",
    background: "var(--crit-bg)",
    border: "1px solid var(--crit-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--crit)",
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--crit)" }), /* @__PURE__ */ React.createElement("span", null, "รายการนี้ถูกแก้ไขจาก", conflict.lastModifiedBy ? ` ${conflict.lastModifiedBy}` : "เครื่องอื่น", ' หลังจากหน้านี้เปิดขึ้นมา — ข้อมูลที่คุณกรอกยังอยู่ครบ กด "โหลดข้อมูลล่าสุด" เพื่อดูของใหม่ก่อนบันทึกทับ (ข้อมูลที่กรอกเก็บเป็นร่างไว้ — กู้คืนได้หลังโหลด)'), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => setConflict(null) }, "แก้ไขต่อ"), /* @__PURE__ */ React.createElement("button", { className: "btn sm primary", onClick: () => window.location.reload() }, "โหลดข้อมูลล่าสุด"))), draftOffer && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "10px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--warn)",
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--warn)" }), /* @__PURE__ */ React.createElement("span", null, "มีข้อมูลที่กรอกค้างไว้แต่ยังไม่ได้บันทึก", draftOffer.savedAt ? ` (เมื่อ ${new Date(draftOffer.savedAt).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}${draftOffer.by ? ` · โดย ${draftOffer.by}` : ""})` : "", draftIsStale && /* @__PURE__ */ React.createElement("strong", null, " · ร่างนี้เก่ากว่าฉบับที่บันทึกล่าสุด — กู้คืนแล้วตรวจกับฉบับล่าสุดก่อนบันทึก"), " ", "— กู้คืนเพื่อบันทึกต่อ หรือทิ้งไป"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => {
    clearDraft();
    setDraftOffer(null);
  } }, "ทิ้ง"), /* @__PURE__ */ React.createElement("button", { className: "btn sm primary", onClick: restoreDraft }, "กู้คืน"))), editEntry && !conflict && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "8px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    boxShadow: "inset 4px 0 0 var(--warn)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12,
    color: "var(--warn-ink)",
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--warn)" }), /* @__PURE__ */ React.createElement("span", null, "กำลังแก้ไขบันทึก DOL ", /* @__PURE__ */ React.createElement("strong", null, dol), " (", window.NEOFEED_FMT_DATE?.(editEntry.ts) || editEntry.ts, ") — บันทึกเพื่ออัปเดตรายการเดิม ไม่สร้างรายการใหม่")), orderDayRolledOver && !conflict && /* @__PURE__ */ React.createElement("div", { role: "status", style: {
    padding: "8px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--warn)",
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--warn)" }), /* @__PURE__ */ React.createElement("span", null, "คำสั่งนี้เป็นของวันที่ ", /* @__PURE__ */ React.createElement("strong", null, window.NEOFEED_FMT_DATE?.(newOrderDate) || newOrderDate), " (DOL ", /* @__PURE__ */ React.createElement("strong", null, dol), ") — เปิดไว้ตั้งแต่ก่อนเที่ยงคืน และจะบันทึกเป็นของวันนั้น")), !editEntry && logDate && !conflict && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "8px 12px",
    background: "var(--brand-bg)",
    border: "1px solid var(--brand-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12,
    color: "var(--brand-2)",
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--brand-2)" }), /* @__PURE__ */ React.createElement("span", null, "กำลังบันทึกย้อนหลังสำหรับวันที่ ", /* @__PURE__ */ React.createElement("strong", null, window.NEOFEED_FMT_DATE?.(logDate) || logDate), " (DOL ", /* @__PURE__ */ React.createElement("strong", null, dol), ")")), (trialOrder || showsRealNote || trialToSubmit) && !conflict && /* @__PURE__ */ React.createElement("div", { role: "note", className: "calc-trial", style: {
    padding: "10px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 13,
    color: "var(--warn-ink)",
    lineHeight: 1.5
  } }, trialToSubmit ? /* @__PURE__ */ React.createElement("strong", null, TRIAL_SUBMIT_TEXT) : trialOrder ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, "ลองคำนวณเท่านั้น order ไม่ถึงห้อง TPN"), " ", onTrialWard ? "บันทึกและ Submit ได้ แต่พิมพ์ไม่ได้ ถ้าจะสั่ง TPN จริง ใช้วิธีเดิมของวอร์ด" : "order ของวันก่อน แก้ได้ แต่พิมพ์ไม่ได้") : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, "order นี้สั่งจริงไว้ตั้งแต่ก่อนย้ายวอร์ด"), " ห้อง TPN ยังเห็นอยู่ ถ้าแก้หรือหยุด TPN ให้โทรบอกห้อง TPN ด้วย")), !scratch && !(curWtG > 0) && !conflict && /* @__PURE__ */ React.createElement("div", { role: "status", className: "calc-no-weight", style: {
    padding: "8px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--warn)",
    lineHeight: 1.5,
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement("span", { style: { flex: "none", display: "inline-flex" } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--warn)" })), /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("strong", null, "ยังไม่ได้ใส่น้ำหนัก DOL ", dol), " ", centerPoint ? "ใส่ Current weight ใน Step 1 ก่อนบันทึก" : /* @__PURE__ */ React.createElement(React.Fragment, null, wtG > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, "ตอนนี้คิดจาก TPN calc. weight ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(wtG, 0)), " g ไปก่อน "), "เก็บเป็น draft ได้ แต่ก่อน Submit หรือพิมพ์ ต้องชั่งแล้วใส่ Current weight และเช็กตัวเลขอีกรอบ"))), !editEntry && prefilledFrom && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "8px 12px",
    background: "var(--brand-bg)",
    border: "1px solid var(--brand-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12,
    color: "var(--brand-2)",
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--brand-2)" }), /* @__PURE__ */ React.createElement("span", null, prefilledFrom.baseline ? /* @__PURE__ */ React.createElement(React.Fragment, null, "ดึงข้อมูลจากบันทึกล่าสุด (DOL ", /* @__PURE__ */ React.createElement("strong", null, prefilledFrom.dol), ") มาเป็นค่าตั้งต้น — ตรวจสอบและปรับก่อนบันทึก", prefilledFrom.weightFrom && /* @__PURE__ */ React.createElement(React.Fragment, null, " ", "ส่วน Current weight ใช้ค่าที่ชั่งไว้ตอน DOL ", prefilledFrom.weightFrom.dol, " คือ ", /* @__PURE__ */ React.createElement("strong", null, prefilledFrom.weightFrom.w, " g"), !tpnWtHeld && /* @__PURE__ */ React.createElement(React.Fragment, null, " แทนน้ำหนักในบันทึกเดิม ", prefilledFrom.weightWas, " g"))) : /* @__PURE__ */ React.createElement(React.Fragment, null, "Prefilled from previous submission (saved ", /* @__PURE__ */ React.createElement("strong", null, window.NEOFEED_FMT_DATE?.(D.normalizeDateStr(new Date(prefilledFrom.savedAt))) || D.normalizeDateStr(new Date(prefilledFrom.savedAt))), ") — review and adjust before submitting today.")), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn sm",
      style: { marginLeft: "auto", padding: "3px 10px", flex: "none", whiteSpace: "nowrap" },
      onClick: () => setPrefilledFrom(null)
    },
    "Dismiss"
  )), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 6, marginBottom: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => setOpenSteps(/* @__PURE__ */ new Set([1, 2, 3, 4, 5, 6])) }, "Open all"), /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => setOpenSteps(/* @__PURE__ */ new Set()) }, "Close all")), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h clickable", onClick: () => toggleStep(1) }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Step 1 · Fluid plan", !openSteps.has(1) && /* @__PURE__ */ React.createElement("div", { className: "step-summary" }, /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, fluidTargetPerKg, " mL/kg/d"), /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, fmt(fluidTargetPerKg * wtKg, 0), " mL/day"), Math.abs(calc.remaining) > 5 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip", style: { color: "var(--warn)" } }, fmt(Math.abs(calc.remaining), 0), " mL ", calc.remaining < 0 ? "over" : "left")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("div", { className: `step-dot ${stepStatus[1]}` }), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)" } }, openSteps.has(1) ? "▲" : "▼"))), /* @__PURE__ */ React.createElement(StepBody, { open: openSteps.has(1) }, /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { className: "s1-grid", style: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr)) minmax(min-content, 1fr)", gap: 12, alignItems: "stretch" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Target fluid",
      unit: "mL/kg/d",
      value: fluidTargetPerKg,
      onChange: setFluidTargetPerKg,
      step: 5,
      key: `${formIdentity}·fluidTargetPerKg`,
      name: "fluidTargetPerKg",
      required: true,
      seedZero: seedsZero("fluidTargetPerKg"),
      onBlankChange: reportBlank,
      hint: `= ${fmt(fluidTargetPerKg * wtKg, 0)} mL/d`
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [60, 80, 100, 120, 150], current: fluidTargetPerKg, onSelect: setFluidTargetPerKg })), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Other IV",
      unit: "mL/d",
      value: otherIV_mL,
      onChange: setOtherIV_mL,
      step: 1,
      key: `${formIdentity}·otherIV_mL`,
      name: "otherIV_mL",
      required: true,
      seedZero: seedsZero("otherIV_mL"),
      onBlankChange: reportBlank,
      hint: `= ${fmt(otherIV_mL / wtKg, 1)} mL/kg/d`
    }
  ), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Drug volume",
      unit: "mL/d",
      value: drug_mL,
      onChange: setDrug_mL,
      step: 1,
      key: `${formIdentity}·drug_mL`,
      name: "drug_mL",
      required: true,
      seedZero: seedsZero("drug_mL"),
      onBlankChange: reportBlank,
      hint: `= ${fmt(drug_mL / wtKg, 1)} mL/kg/d`
    }
  ), /* @__PURE__ */ React.createElement("div", { className: "s1-curwt", ...wtBoxFocus }, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Current weight",
      unit: "g",
      value: curWtG,
      onChange: typeCurWt,
      step: 5,
      key: `${formIdentity}·curWtG`,
      name: "curWtG",
      required: true,
      seedZero: seedsZero("curWtG"),
      onBlankChange: reportBlank,
      hint: lastWeightHint
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "s1-tpnwt", ...wtBoxFocus }, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "TPN calc. weight",
      unit: "g",
      value: wtG,
      step: 5,
      key: `${formIdentity}·tpnWtG`,
      name: "tpnWtG",
      required: true,
      seedZero: seedsZero("tpnWtG"),
      onBlankChange: reportBlank,
      onChange: (v) => {
        setTpnWtOverrideG(v === prefillWtG ? 0 : v);
        setTodayTaken(curWtG > 0 && v > 0 && v !== prefillWtG && v === autoWtG);
      },
      hint: tpnWtHeld ? /* @__PURE__ */ React.createElement("span", { className: "one-line" }, "= น้ำหนักที่ใช้คิดครั้งก่อน", priorWt.dol ? ` (DOL ${priorWt.dol})` : "") : tpnWtManual ? `⚠ แก้เอง · อัตโนมัติ = ${fmt(automaticWtG, 0)} g` : usingBirthWeight ? "= birth weight (not yet regained)" : wtG > 0 ? /* @__PURE__ */ React.createElement("span", { className: "one-line" }, weightSourceHint) : "—"
    }
  ))), tpnWtHeld && /* @__PURE__ */ React.createElement("div", { className: "tpn-wt-held", role: "status", style: { marginTop: 10, fontSize: 12, color: tpnWtFar || tpnWtOutOfRange ? "var(--crit)" : "var(--warn)", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", lineHeight: 1.5 } }, /* @__PURE__ */ React.createElement("span", null, autoWtG === curWtG ? heldName : `น้ำหนัก DOL ${dol} ยังไม่ถึง birth weight ต้องคิดที่ birth weight`, " ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 600 } }, fmt(autoWtG, 0)), " g ", holdDiff > 0 ? "มากกว่า" : "น้อยกว่า", "น้ำหนักที่ใช้คิดครั้งก่อน ", fmt(Math.abs(holdDiff) * 100, 0), "% ตอนนี้ยังคิดจาก ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 600 } }, fmt(wtG, 0)), " g ", holdDiff > 0 ? "ถ้าไม่ได้บวม ให้เปลี่ยนมาใช้" : "ถ้าชั่งถูกแล้ว ให้เปลี่ยนมาใช้", heldName), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { fontSize: 12, padding: "3px 10px" },
      onClick: takeToday
    },
    "ใช้",
    heldName,
    " ",
    fmt(autoWtG, 0),
    " g"
  )), tpnWtManual && !tpnWtHeld && /* @__PURE__ */ React.createElement("div", { className: "tpn-wt-manual", style: { marginTop: 10, fontSize: 11.5, color: tpnWtFar || tpnWtOutOfRange ? "var(--crit)" : "var(--warn)", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("span", null, "TPN calc. weight ถูกแก้เป็น ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 600 } }, fmt(wtG, 0)), " g — ทุก dose/target ด้านล่างคิดจากค่านี้ (อัตโนมัติ = ", fmt(automaticWtG, 0), " g)"), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { fontSize: 11.5, padding: "3px 10px" },
      onClick: () => {
        if (prefillWtG === automaticWtG) setTpnWtOverrideG(0);
        else takeToday();
      }
    },
    "ใช้ค่าอัตโนมัติ"
  ))))), !centerPoint && !scratch && /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Intake / Output"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { className: "s1-grid", style: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, alignItems: "stretch" } }, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Input",
      unit: "mL/d",
      value: ioInput,
      step: 1,
      key: `${formIdentity}·ioInput·${ioGen}`,
      name: "ioInput",
      required: true,
      seedZero: seedsZero("ioInput"),
      onBlankChange: reportBlank,
      onChange: (v) => {
        markIoInputTouched(true);
        releaseNursingKey("ioInput");
        setIoInput(v);
      },
      hint: `(${fmt(ioInputPerKg, 1)} mL/kg/d)`
    }
  ), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Urine output",
      unit: "mL/d",
      value: ioOutput,
      step: 1,
      key: `${formIdentity}·ioOutput·${ioGen}`,
      name: "ioOutput",
      required: true,
      seedZero: seedsZero("ioOutput"),
      onBlankChange: reportBlank,
      onChange: (v) => {
        releaseNursingKey("ioOutput");
        setIoOutput(v);
      },
      hint: `(${fmt(ioOutputPerKgH, 2)} mL/kg/h)`
    }
  ), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Drain content",
      unit: "mL/d",
      value: drainContent,
      step: 1,
      onChange: (v) => {
        releaseNursingKey("drainContent");
        setDrainContent(v);
        if (v > 0) setNoDrain(false);
      },
      key: `${formIdentity}·drainContent·${ioGen}·${drainGen}`,
      name: "drainContent",
      required: true,
      seedZero: seedsZero("drainContent") || noDrain,
      onBlankChange: reportBlank,
      hint: `(${fmt(ioDrainPerKg, 1)} mL/kg/d)`
    }
  )), drainHistory && !ordersReadOnly && /* @__PURE__ */ React.createElement("label", { className: "no-drain-tick", style: {
    marginTop: 8,
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 11.5,
    color: "var(--ink-3)",
    cursor: "pointer",
    justifyContent: "flex-end"
  } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "checkbox",
      name: "noDrain",
      checked: noDrain,
      style: { width: 15, height: 15 },
      onChange: (e) => {
        const on = e.target.checked;
        setNoDrain(on);
        if (on) {
          releaseNursingKey("drainContent");
          setDrainContent(0);
        }
        setDrainGen((g) => g + 1);
      }
    }
  ), "ไม่มี drain วันนี้"), (ioInput > 0 || ioOutput > 0 || drainContent > 0) && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 10, fontSize: 11.5, color: "var(--ink-3)" } }, "Balance ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 600, color: "var(--ink-2)" } }, ioBalance >= 0 ? "+" : "", fmt(ioBalance, 0)), " mL/d", ioDivisorGVal != null && /* @__PURE__ */ React.createElement(React.Fragment, null, " · divisor ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(ioDivisorGVal, 0)), " g", ioDivisor.source === "tpn" ? " (TPN calc. weight)" : ioDivisor.source === "birth" ? " (birth weight)" : ioDivisor.source === "today" ? " (today)" : " (previous day)")), /* @__PURE__ */ React.createElement("label", { className: "io-tpn-wt", style: {
    marginTop: 10,
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 12.5,
    color: "var(--ink-2)",
    cursor: "pointer",
    minHeight: 36
  } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "checkbox",
      name: "ioUseTpnWt",
      checked: ioUseTpnWt,
      onChange: (e) => setIoUseTpnWt(e.target.checked),
      style: { width: 18, height: 18 }
    }
  ), "I/O ใช้น้ำหนักคำนวณ TPN", wtG > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " (", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(wtG, 0)), " g)")), nursingApplied && /* @__PURE__ */ React.createElement("div", { className: "nursing-prefill-note", style: { marginTop: 8, fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 } }, "เติมจากบันทึกพยาบาล · ยอด 24 ชม. ปิดยอดเช้า ", window.NEOFEED_FMT_DATE?.(nursingApplied.date) || nursingApplied.date, " ", "(", [nursingApplied.keys.has("ioInput") && "Input", nursingApplied.keys.has("ioOutput") && "Urine", nursingApplied.keys.has("drainContent") && "Drain"].filter(Boolean).join(" · "), ") — แก้ได้", nursingApplied.partialIntake && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ", /* @__PURE__ */ React.createElement("strong", null, "Input ไม่ได้เติม: บันทึก IV หรือ นม/EN ไม่ครบ"))), nursingChanged && /* @__PURE__ */ React.createElement("div", { className: "nursing-prefill-changed", role: "alert", style: {
    marginTop: 8,
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    fontSize: 12,
    color: "var(--warn-ink)",
    fontWeight: 600
  } }, nursingForDate ? "พยาบาลแก้ยอด I/O นี้หลังเติมแล้ว" : "บันทึก I/O ที่ใช้เติมถูกลบแล้ว", /* @__PURE__ */ React.createElement("button", { className: "btn sm nursing-prefill-apply", onClick: () => applyNursingIO(nursingApplied.date) }, nursingForDate ? "ใช้ยอดล่าสุด" : "ล้างยอดที่เติมไว้")), !nursingApplied && nursingForDate && nursingTaken(nursingForDate) !== "||" && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn sm nursing-prefill-apply",
      style: { marginTop: 8 },
      onClick: () => applyNursingIO(orderDateKey)
    },
    "ใช้ยอด I/O จากบันทึกพยาบาล (ปิดยอดเช้า ",
    window.NEOFEED_FMT_DATE?.(orderDateKey) || orderDateKey,
    ")"
  ))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h clickable", onClick: () => toggleStep(5) }, /* @__PURE__ */ React.createElement(Icon, { name: "milk", size: 14, color: "var(--brand)" }), "Step 2 · Enteral feeding", !openSteps.has(5) && calc.enVolPerKg > 0 && /* @__PURE__ */ React.createElement("div", { className: "step-summary" }, /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, fmt(calc.enVolPerKg, 0), " mL/kg/d"), enFeeds.filter((f) => f.mlPerDay > 0).map((f, i) => /* @__PURE__ */ React.createElement("span", { key: i, className: "step-summary-chip" }, D.EN_DB[f.key]?.label?.split(" — ")[0])), calc.en?.lf && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip", style: { color: "var(--ok)", display: "inline-flex", alignItems: "center", gap: 3 } }, "LF ", /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 12, stroke: 2.4 })), calc.useEnteralTargets && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip", style: { color: "var(--ok)", display: "inline-flex", alignItems: "center", gap: 3 } }, "Full EN ", /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 12, stroke: 2.4 }))), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("div", { className: `step-dot ${stepStatus[5]}` }), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)" } }, openSteps.has(5) ? "▲" : "▼"))), /* @__PURE__ */ React.createElement(StepBody, { open: openSteps.has(5) }, /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(TwoCol, null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "en-feed en-feed-1", style: showFeed2Ui ? EN_FEED_BOX : void 0 }, showFeed2Ui && /* @__PURE__ */ React.createElement("div", { className: "en-feed-title", style: EN_FEED_TITLE }, "Feed 1"), /* @__PURE__ */ React.createElement(EnFeedPicker, { value: enType, onChange: setEnType }), /* @__PURE__ */ React.createElement("div", { className: "en-fields-row", style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 10 } }, /* @__PURE__ */ React.createElement(NumField, { label: "Volume", unit: "mL/feed", value: enVol, onChange: setEnVol, step: 0.5 }), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Frequency",
      unit: "feeds/d",
      value: enFreq,
      onChange: setEnFreq,
      step: 1,
      hint: feedFreqHint(enFreq)
    }
  ), !showFeed2Ui && /* @__PURE__ */ React.createElement("div", { className: "field en-men-col" }, /* @__PURE__ */ React.createElement("label", { style: { visibility: "hidden" } }, "MEN"), /* @__PURE__ */ React.createElement(
    Chk,
    {
      label: "MEN (trophic)",
      value: isMEN,
      onChange: setIsMEN,
      hint: "Not counted in fluid or nutrient totals"
    }
  ))), showFeed2Ui && /* @__PURE__ */ React.createElement(EnFeedDay, { mlPerDay: enFeeds[0].mlPerDay, wtKg })), showFeed2Ui ? /* @__PURE__ */ React.createElement("div", { className: "en-feed en-feed-2", style: { ...EN_FEED_BOX, marginTop: 10 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } }, /* @__PURE__ */ React.createElement("div", { className: "en-feed-title", style: EN_FEED_TITLE }, "Feed 2"), /* @__PURE__ */ React.createElement("button", { className: "btn sm en-feed-remove", style: { marginLeft: "auto" }, onClick: removeFeed2 }, "Remove feed 2")), /* @__PURE__ */ React.createElement(EnFeedPicker, { value: enType2, onChange: setEnType2 }), /* @__PURE__ */ React.createElement("div", { className: "en-fields-row", style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 10 } }, /* @__PURE__ */ React.createElement(NumField, { label: "Volume", unit: "mL/feed", value: enVol2, onChange: setEnVol2, step: 0.5 }), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Frequency",
      unit: "feeds/d",
      value: enFreq2,
      onChange: setEnFreq2,
      step: 1,
      hint: feedFreqHint(enFreq2)
    }
  )), /* @__PURE__ */ React.createElement(EnFeedDay, { mlPerDay: enFeeds[1].mlPerDay, wtKg })) : !centerPoint && /* @__PURE__ */ React.createElement("button", { className: "btn sm en-feed-add", style: { marginTop: 8 }, onClick: () => setShowFeed2(true) }, "+ Add a second feed (นมชนิดที่ 2)"), showFeed2Ui && twoFeeds && /* @__PURE__ */ React.createElement(
    "div",
    {
      className: `en-feeds-total${feedsOverMax || feedsIrregular ? " over" : ""}`,
      role: feedsOverMax || feedsIrregular ? "alert" : void 0,
      style: { marginTop: 8, fontSize: 12, fontWeight: 600, color: feedsOverMax || feedsIrregular ? "var(--crit)" : "var(--ink-2)" }
    },
    "Feed 1 + 2 = ",
    /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(feedsPerDay, 1)),
    " feeds/d",
    feedsIrregular ? feedsNotWhole ? " — จำนวนมื้อต้องเป็นจำนวนเต็ม บันทึกไม่ได้" : " — ไม่ลงตัวกับทุก ชม. เท่ากัน (8, 6, 4, 3 หรือ 2 มื้อ/วัน) บันทึกไม่ได้" : /* @__PURE__ */ React.createElement(React.Fragment, null, feedsPerDay > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " · q", fmt(24 / feedsPerDay, 1), "h"), feedsOverMax ? ` — เกิน ${D.EN_FEEDS_PER_DAY_MAX} มื้อ/วัน (q3h) บันทึกไม่ได้` : ` (max ${D.EN_FEEDS_PER_DAY_MAX})`)
  ), showFeed2Ui && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement(
    Chk,
    {
      label: "MEN (trophic)",
      value: isMEN,
      onChange: setIsMEN,
      hint: "Both feeds — not counted in fluid or nutrient totals"
    }
  )), calc.useEnteralTargets && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "8px 10px",
    background: "var(--ok-bg)",
    border: "1px solid var(--ok-line)",
    borderRadius: 6,
    fontSize: 11.5,
    color: "var(--ok)",
    marginTop: 8,
    fontWeight: 600,
    display: "flex",
    alignItems: "center",
    gap: 6
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 14, stroke: 2.4 }), "Full EN (≥", D.FULL_EN_ML_KG, " mL/kg/d, or ≥", D.FULL_EN_NEEDS_FRACTION * 100, "% of enteral energy and protein) — wean PN · ESPGHAN 2022 EN targets active"), /* @__PURE__ */ React.createElement("div", { className: "en-delivered", style: { marginTop: 10, padding: 10, background: "var(--bg-2)", borderRadius: 6 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8, marginBottom: 6 } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05 } }, "Delivered per kg from EN"), twoFeeds && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, fontWeight: 600, color: "var(--ink-2)" } }, "feeds 1 + 2"), isMEN && calc.enVolTotal > 0 && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, fontWeight: 600, color: "var(--brand-2)" } }, "MEN — not counted in totals")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 12, fontSize: 11.5, color: "var(--ink-2)", flexWrap: "nowrap", overflowX: "auto" } }, [
    ["kcal", calc.enFeedKg.kcal, 0],
    ["pro", calc.enFeedKg.pro, 1],
    ["Na", calc.enFeedKg.na, 1],
    ["K", calc.enFeedKg.k, 1],
    ["Ca", calc.enFeedKg.ca, 0],
    ["P", calc.enFeedKg.p, 0]
  ].map(([lab, v, d]) => /* @__PURE__ */ React.createElement("span", { key: lab, style: { whiteSpace: "nowrap" } }, lab, " ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 600, color: isMEN ? "var(--ink-3)" : "var(--ink)" } }, fmt(v, d))))), calc.enVolTotal > 0 && /* @__PURE__ */ React.createElement(MilkAssumption, { keys: enFeeds.filter((f) => f.mlPerDay > 0).map((f) => f.key) }))), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, /* @__PURE__ */ React.createElement(Tile, { label: "EN volume", value: calc.enVolPerKg, unit: " mL/kg/d", target: [D.FULL_EN_ML_KG, D.ESPGHAN_TARGETS.en.advancement.maxVol], status: enVolStatusAt(calc.enVolPerKg), statusAt: enVolStatusAt, decimals: 0, max: 210 }), (() => {
    const avail = fluidTargetPerKg * wtKg - totalTPN_mL - calc.lipidBagVol - otherIV_mL - drug_mL;
    const availKg = wtKg > 0 ? avail / wtKg : 0;
    const over = avail < 0;
    return /* @__PURE__ */ React.createElement("div", { style: {
      padding: "10px 12px",
      background: over ? "var(--crit-bg)" : "var(--brand-bg)",
      border: `1px solid ${over ? "var(--crit-line)" : "var(--brand-line)"}`,
      borderRadius: 8,
      position: "relative",
      overflow: "hidden"
    } }, /* @__PURE__ */ React.createElement("div", { style: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      width: 3,
      background: over ? "var(--crit)" : "var(--brand)"
    } }), /* @__PURE__ */ React.createElement("div", { style: {
      fontSize: 10,
      color: "var(--ink-3)",
      fontWeight: 600,
      textTransform: "uppercase",
      letterSpacing: "0.04em",
      marginBottom: 4
    } }, "Remaining fluid for EN"), /* @__PURE__ */ React.createElement("div", { className: "num", style: {
      fontSize: 26,
      fontWeight: 500,
      lineHeight: 1.1,
      color: over ? "var(--crit)" : "var(--brand-2)"
    } }, over ? "0" : fmt(avail, 0), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 4, fontWeight: 400 } }, "mL/day")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", marginTop: 2 } }, over ? /* @__PURE__ */ React.createElement("span", { style: { color: "var(--crit)", fontWeight: 600 } }, "IV เกินแผนสารน้ำ ", fmt(Math.abs(avail), 0), " mL") : /* @__PURE__ */ React.createElement("span", null, "= ", fmt(availKg, 0), " mL/kg/d")));
  })(), calc.useEnteralTargets && /* @__PURE__ */ React.createElement(Tile, { label: "Protein : Energy", value: calc.peRatio, unit: " g/100kcal", target: tPE, status: sPE, decimals: 1, max: 5 })))))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h clickable step2-card-h", onClick: () => toggleStep(2) }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Step 3 · TPN macronutrients", !noTpnOn && /* @__PURE__ */ React.createElement("span", { className: "step2-ctrl", style: { display: "flex", alignItems: "center", gap: 8, marginLeft: 10 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "seg", style: { padding: 1 } }, /* @__PURE__ */ React.createElement("button", { className: route === "peripheral" ? "on" : "", onClick: () => setRoute("peripheral") }, "Peripheral"), /* @__PURE__ */ React.createElement("button", { className: route === "central" ? "on" : "", onClick: () => setRoute("central") }, "Central")), route == null && /* @__PURE__ */ React.createElement("span", { className: "route-missing", style: { fontSize: 11, fontWeight: 700, color: "var(--crit)" } }, "ยังไม่ได้เลือก route"), /* @__PURE__ */ React.createElement("span", { style: {
    padding: "2px 10px",
    borderRadius: 999,
    fontFamily: "IBM Plex Mono,monospace",
    fontSize: 11,
    fontWeight: 600,
    /* ok is deliberately NOT green (Praew, 2026-09-23: "ปกติให้เป็นเทา
       เหลือสีเฉพาะตอนผิดปกติ") — an in-range osmolarity is the common
       case, and colouring it spends the ward's attention on the state
       that needs none. warn/crit keep their status colours. */
    background: sOsm === "crit" ? "var(--crit-bg)" : sOsm === "warn" ? "var(--warn-bg)" : "var(--bg-2)",
    color: sOsm === "crit" ? "var(--crit)" : sOsm === "warn" ? "var(--warn)" : "var(--ink-2)"
  } }, "Osm ", fmt(calc.osm, 0), " mOsm/L", sOsm === "crit" && /* @__PURE__ */ React.createElement(
    "span",
    {
      title: `${D.OSM_PERIPHERAL_MAX} mOsm/L or more on a peripheral line`,
      style: { display: "inline-flex", verticalAlign: "-2px", marginLeft: 4 }
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 13, stroke: 2.2 })
  ))), !openSteps.has(2) && totalTPN_mL > 0 && /* @__PURE__ */ React.createElement("div", { className: "step-summary" }, /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, fmt(totalTPN_mL, 0), " mL/d"), calc.overfill > 1.001 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "prep ", fmt(calc.preparedVol, 0), " mL · ×", fmt(calc.overfill, 2)), /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, tpnPump ? fmt(tpnPump.rate, 1) : "—", " mL/hr"), calc.gir > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "GIR ", fmt(calc.gir, 1)), aaPerKg > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "AA ", aaPerKg), lipidPerKg > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Lip ", lipidPump ? fmt(lipidPump.rate, 1) : "—", " mL/hr")), /* @__PURE__ */ React.createElement("div", { className: "step3-right", style: { display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" } }, !centerPoint && /* @__PURE__ */ React.createElement(
    "label",
    {
      className: "chk-label no-tpn-chk",
      onClick: (e) => e.stopPropagation(),
      style: {
        display: "flex",
        alignItems: "center",
        gap: 5,
        padding: "5px 9px",
        borderRadius: 6,
        cursor: "pointer",
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: "nowrap",
        background: noTpnOn ? "var(--brand-bg)" : "var(--surface)",
        border: `1px solid ${noTpnOn ? "var(--brand-line)" : "var(--line-2)"}`,
        color: noTpnOn ? "var(--brand-2)" : "var(--ink-2)"
      }
    },
    /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "checkbox",
        checked: noTpnOn,
        onChange: (e) => tickNoTpn(e.target.checked),
        style: { width: 16, height: 16, margin: 0 }
      }
    ),
    "No TPN"
  ), /* @__PURE__ */ React.createElement("div", { className: `step-dot ${stepStatus[2]}` }), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)" } }, openSteps.has(2) ? "▲" : "▼"))), /* @__PURE__ */ React.createElement(StepBody, { open: openSteps.has(2) }, /* @__PURE__ */ React.createElement("div", { className: "card-b", style: { display: "flex", flexDirection: "column", gap: 12 } }, noTpnOn ? null : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: { border: "1.5px solid var(--brand-line)", borderRadius: 8, overflow: "hidden" } }, /* @__PURE__ */ React.createElement("div", { style: {
    background: "var(--brand-bg)",
    padding: "6px 12px",
    fontSize: 11,
    fontWeight: 700,
    color: "var(--brand-2)",
    display: "flex",
    alignItems: "center",
    gap: 6
  } }, "TPN Aqueous Pump"), /* @__PURE__ */ React.createElement("div", { style: { padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "grid", gridTemplateColumns: "minmax(0,1fr) 28px minmax(0,1fr)", gap: 8, alignItems: "start" } }, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Volume",
      unit: "mL/day",
      value: totalTPN_mL,
      onChange: setTotalTPN_mL,
      step: 1,
      hint: totalTPN_mL > 0 ? `= ${fmt(totalTPN_mL / wtKg, 0)} mL/kg/d` : ""
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 5, alignItems: "center" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, visibility: "hidden" } }, " "), /* @__PURE__ */ React.createElement("div", { style: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    fontSize: 18,
    color: "var(--ink-3)",
    lineHeight: 1
  } }, "↔")), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Rate",
      unit: "mL/hr",
      value: tpnPump ? tpnPump.rate : 0,
      onChange: (r) => setTotalTPN_mL(parseFloat((r * 24).toFixed(2))),
      step: 0.1,
      hint: totalTPN_mL > 0 ? `= ${tpnOver ? fmt(totalTPN_mL, 1) : fmt(totalTPN_mL, 0)} mL/day${tpnOver ? ` · 24 ชม. ได้ ${fmt(tpnOver.givenMl, 1)} mL เกิน ${fmt(tpnOver.extraMl, 1)} mL (${tpnOver.pct}%)` : ""}` : "ใส่ rate pump"
    }
  )), /* @__PURE__ */ React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignItems: "start" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "ปริมาตรคาสาย (dead space)",
      unit: "mL/day",
      value: deadVol_mL,
      onChange: typeDeadVol,
      step: 1,
      hint: `${deadVolOld ? "ค่านี้มาจากวอร์ดก่อนย้าย กรอกค่าของวอร์ดนี้" : deadVol_mL > 0 ? "stays in the line" : D.deadVolPending(patient) ? "วอร์ดนี้ยังไม่มีค่าตั้งต้น ต้องกรอกเอง" : "0 = no overfill"}${D.defaultDeadVolFor(patient) > 0 ? ` · ${D.wardLabelsStartingAt(D.defaultDeadVolFor(patient)).join("/")} starts at ${D.defaultDeadVolFor(patient)}` : ""}`
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [30, 50, 100], current: deadVolOld ? null : deadVol_mL, onSelect: typeDeadVol })), /* @__PURE__ */ React.createElement("div", { style: { padding: "8px 10px", background: "var(--bg-2)", borderRadius: 6, fontSize: 12 } }, /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.04em" } }, "Prepared (เตรียมจริง)"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontWeight: 700, fontSize: 15, color: "var(--ink)" } }, fmt(calc.preparedVol, 1), " mL/day"), /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, marginTop: 1 } }, "delivered ", fmt(totalTPN_mL, 1), " mL", deadVol_mL > 0 && totalTPN_mL > 0 ? ` + ${fmt(deadVol_mL, 1)}, ปัดขึ้นหลักสิบ` : ""))), /* @__PURE__ */ React.createElement("div", { className: "dex-gir-row", style: { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10, alignItems: "start" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Dextrose final",
      unit: "%",
      value: dexPct,
      onChange: setDexPct,
      step: 0.5,
      hint: dexPct > 0 ? `${fmt(calc.dexGPerKg, 1)} g/kg/d (max ${D.MAX_DEXTROSE_G_KG})` : ""
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [5, 7.5, 10, 12.5, 15], current: dexPct, onSelect: setDexPct, suffix: "%" }), calc.d50wVol > 0 && route !== "central" && dexPct > D.DEX_PERIPHERAL_MAX_PCT && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4, padding: "4px 8px", background: "var(--brand-bg)", borderRadius: 4, fontSize: 11 } }, /* @__PURE__ */ React.createElement("span", { style: { color: "var(--crit)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4, verticalAlign: "bottom" } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 13, stroke: 2.2 }), "Central only!"))), /* @__PURE__ */ React.createElement("div", { className: `gir-readout s-${sGir}`, style: {
    background: `linear-gradient(180deg,${sGir === "crit" ? "var(--crit-bg)" : sGir === "warn" ? "var(--warn-bg)" : "var(--ok-bg)"},#fff 70%)`,
    border: `1.5px solid ${sGir === "crit" ? "var(--crit-line)" : sGir === "warn" ? "var(--warn-line)" : "var(--ok-line)"}`,
    borderRadius: 8,
    padding: "8px 12px",
    position: "relative",
    overflow: "hidden"
  } }, /* @__PURE__ */ React.createElement("div", { style: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    background: sGir === "crit" ? "var(--crit)" : sGir === "warn" ? "var(--warn)" : "var(--ok)"
  } }), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--ink-3)", fontWeight: 600, letterSpacing: "0.04em" } }, "GIR"), /* @__PURE__ */ React.createElement("div", { className: "num", style: {
    fontSize: 26,
    fontWeight: 500,
    lineHeight: 1.1,
    color: sGir === "crit" ? "var(--crit)" : sGir === "warn" ? "var(--warn)" : "var(--ok)"
  } }, fmt(calc.gir, 1), /* @__PURE__ */ React.createElement("wbr", null), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 4, fontWeight: 400 } }, "mg/kg/min")), /* @__PURE__ */ React.createElement(Meter, { value: calc.gir || 0, target: tGir, max: 16, optimal: RT.TARGETS.girTarget(), statusAt: girStatusAt }), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--ink-3)", marginTop: 2 } }, "target ", RT.TARGETS.girTarget().join("–"), " · max ", D.GIR_HARD_HI))), /* @__PURE__ */ React.createElement("div", { className: "s2-aa-row", style: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: 8,
    alignItems: "center",
    padding: "8px 10px",
    background: "var(--bg-2)",
    borderRadius: 6
  } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(NumField, { label: aaStockKey === "aminoven10" ? S.aminoven10.short : `Amino acid (${S[aaStockKey].short})`, unit: "g/kg/d", value: aaPerKg, onChange: setAaPerKg, step: 0.1 }), /* @__PURE__ */ React.createElement(PresetChips, { values: [1.5, 2, 2.5, 3, 3.5], current: aaPerKg, onSelect: setAaPerKg }), aaChoices.length > 1 && /* @__PURE__ */ React.createElement("div", { className: "aa-product", style: { display: "flex", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, color: "var(--ink-3)" } }, "Product"), /* @__PURE__ */ React.createElement("div", { className: "seg", style: { padding: 1 } }, aaChoices.map((k) => /* @__PURE__ */ React.createElement("button", { key: k, className: aaStockKey === k ? "on" : "", onClick: () => setAaProduct(k) }, S[k].short)))), S[aaStockKey].caution && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--warn)", fontWeight: 600, marginTop: 2, display: "flex", alignItems: "flex-start", gap: 4 } }, /* @__PURE__ */ React.createElement("span", { style: { display: "inline-flex", marginTop: 1 } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 12, stroke: 2.2 })), S[aaStockKey].caution))), (totalTPN_mL > 0 || zeroVolumeBag) && /* @__PURE__ */ React.createElement("div", { style: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 8,
    padding: "8px 10px",
    borderRadius: 6,
    background: calc.wfiVol < 0 ? "var(--crit-bg)" : "var(--bg-2)",
    border: calc.wfiVol < 0 ? "1.5px solid var(--crit-line)" : "1px solid var(--line-2)"
  } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.04em" } }, "Components"), /* @__PURE__ */ React.createElement("div", { className: "num", style: {
    fontWeight: 600,
    fontSize: 15,
    color: calc.wfiVol < 0 ? "var(--crit)" : void 0
  } }, fmt(calc.componentVol, 1), " mL")), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.04em" } }, "Bag total (prepared)"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontWeight: 600, fontSize: 15 } }, fmt(calc.preparedVol, 1), " mL")), calc.wfiVol < 0 && /* @__PURE__ */ React.createElement("div", { style: { gridColumn: "1 / -1", fontSize: 11, color: "var(--crit)", fontWeight: 600, display: "flex", alignItems: "center", gap: 5 } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 13, stroke: 2.2 }), "Components exceed the bag by ", fmt(Math.abs(calc.wfiVol), 1), " mL — cannot be compounded.")))), /* @__PURE__ */ React.createElement("div", { style: { border: "1.5px solid var(--warn-line)", borderRadius: 8, overflow: "hidden" } }, /* @__PURE__ */ React.createElement("div", { style: {
    background: "var(--warn-bg)",
    padding: "6px 12px",
    fontSize: 11,
    fontWeight: 700,
    color: "var(--warn-ink)",
    display: "flex",
    alignItems: "center",
    gap: 6
  } }, "Lipid Pump — separate pump"), /* @__PURE__ */ React.createElement("div", { style: { padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 } }, /* @__PURE__ */ React.createElement("div", { style: {
    background: "linear-gradient(180deg,var(--warn-bg),#fff 70%)",
    border: "1.5px solid var(--warn-line)",
    borderRadius: 8,
    padding: "10px 14px",
    position: "relative",
    overflow: "hidden",
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10
  } }, /* @__PURE__ */ React.createElement("div", { style: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: "var(--warn)" } }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--ink-3)", fontWeight: 600, letterSpacing: "0.04em" } }, "PUMP RATE"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 30, fontWeight: 700, lineHeight: 1.15, color: "var(--warn-ink)" } }, lipidPump ? fmt(lipidPump.rate, 1) : "—", /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)", marginLeft: 5, fontWeight: 400 } }, "mL/hr")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", marginTop: 1 } }, fmt(calc.lipidBagVol, 1), " mL/day · ", /* @__PURE__ */ React.createElement("span", { className: "lipid-pump-hours" }, "infusion ", pumpHoursText(lipidPump))), lipidPerKg > 0 && /* @__PURE__ */ React.createElement("div", { className: `lipid-gkgh s-${sLipidGkgh}`, style: {
    fontSize: 12,
    fontWeight: 600,
    marginTop: 2,
    color: sLipidGkgh === "crit" ? "var(--crit)" : sLipidGkgh === "warn" ? "var(--warn-ink)" : "var(--ink-2)"
  } }, "= ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(lipidGkgh, 2)), " g/kg/h", /* @__PURE__ */ React.createElement("span", { className: "lipid-ceiling", style: { fontWeight: 400, color: "var(--ink-3)", marginLeft: 6 } }, "เพดาน ", D.LIPID_GKGH.max))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(NumField, { label: "Infuse over", unit: "h", value: lipidDripHours, onChange: setLipidHoursTyped, step: 1, hint: `1–${D.PUMP_MAX_HOURS} h` }), /* @__PURE__ */ React.createElement("div", { className: "seg", style: { padding: 1 } }, [16, 20, 24].map((h) => /* @__PURE__ */ React.createElement("button", { key: h, className: lipidDripHours === h ? "on" : "", onClick: () => setLipidDripHours(h) }, h, "h"))))), /* @__PURE__ */ React.createElement("div", { className: "s2-lip-row", style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, alignItems: "center" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(NumField, { label: "20% lipid", unit: "g/kg/d", value: lipidPerKg, onChange: setLipidPerKg, step: 0.1 }), /* @__PURE__ */ React.createElement(PresetChips, { values: [0.5, 1, 2, 3, 4], current: lipidPerKg, onSelect: setLipidPerKg })), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "lipid-vol-round",
      onClick: roundLipidToWholeMl,
      disabled: !(lipidPerKg > 0 && wtKg > 0),
      title: "แตะเพื่อปัดเป็น mL เต็ม แล้วคำนวณ g/kg/d ย้อนกลับ",
      style: {
        padding: "8px 10px",
        background: "var(--bg-2)",
        borderRadius: 6,
        fontSize: 12,
        border: "none",
        textAlign: "left",
        font: "inherit",
        color: "inherit",
        width: "100%",
        cursor: lipidPerKg > 0 && wtKg > 0 ? "pointer" : "default"
      }
    },
    /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.04em" } }, "Lipid volume"),
    /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontWeight: 700, fontSize: 15, color: "var(--ink)" } }, lipidPerKg > 0 ? fmt(calc.solVol.lipidSMOF, 1) : "—", " mL/day"),
    /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, marginTop: 1 } }, lipidPerKg > 0 ? `${fmt(calc.lipidG, 1)} g/day` : "", lipidPerKg > 0 && wtKg > 0 && /* @__PURE__ */ React.createElement("span", { style: { marginLeft: 6, color: "var(--brand-2)", fontWeight: 600 } }, "= ", fmt(lipidPerKg * 5, 1), " mL/kg/d")),
    lipidPerKg > 0 && wtKg > 0 && !Number.isInteger(calc.solVol.lipidSMOF) && /* @__PURE__ */ React.createElement("div", { className: "lipid-vol-round-hint", style: { color: "var(--brand-2)", fontSize: 10, marginTop: 2 } }, "แตะเพื่อปัดเป็น mL เต็ม")
  ), /* @__PURE__ */ React.createElement("div", { style: { padding: "8px 10px", background: "var(--bg-2)", borderRadius: 6, fontSize: 12 } }, /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.04em" } }, "+ Vitalipid N"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontWeight: 700, fontSize: 15, color: "var(--ink)" } }, fmt(calc.vitalipidVol, 1), " mL/day"), /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", fontSize: 10, marginTop: 1 } }, "4 mL/kg (max 10)")))))), /* @__PURE__ */ React.createElement("div", { className: "metric-tiles-4", style: { display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 8 } }, /* @__PURE__ */ React.createElement(Tile, { label: "Energy (total)", value: calc.kcalKg, unit: " kcal/kg/d", target: tKcal, status: sKcal, statusAt: kcalStatusAt, decimals: 0, max: 180 }), /* @__PURE__ */ React.createElement(Tile, { label: "Protein", value: calc.proteinKg, unit: " g/kg/d", target: tPro, status: sPro, statusAt: proStatusAt, decimals: 1, max: 5.5 }), /* @__PURE__ */ React.createElement(Tile, { label: "Lipid (total)", value: calc.lipidKgTotal, unit: " g/kg/d", target: tLip, status: sLip, decimals: 1, max: 7 }), /* @__PURE__ */ React.createElement(Tile, { label: "NPC : Protein", value: calc.npeN, unit: " kcal/g AA", target: tNPE, status: sNPE, decimals: 0, max: 60 }), /* @__PURE__ */ React.createElement(Tile, { label: "Osmolarity", value: calc.osm, unit: " mOsm/L", target: route !== "central" ? [0, D.OSM_PERIPHERAL_MAX] : null, status: sOsm, statusAt: osmStatusAt, decimals: 0, max: 1100 })), isMEN && calc.enVolTotal > 0 && /* @__PURE__ */ React.createElement("div", { className: "men-note", style: { fontSize: 11.5, color: "var(--ink-2)", padding: "6px 10px", background: "var(--bg-2)", borderRadius: 6 } }, "นม MEN (trophic) ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(calc.enVolPerKg, 0)), " mL/kg/d ไม่นับในค่ารวม — Energy, Protein, Lipid ด้านบน และ Na K Ca P ใน Step 4"), calc.wtKg > 0 && /* @__PURE__ */ React.createElement(
    ShowWorking,
    {
      calc,
      route,
      wtG,
      dol,
      dexPct,
      aaPerKg,
      feeds: enFeeds,
      tGir,
      tKcal,
      tPro,
      useEN,
      vsLimit
    }
  )))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h clickable", onClick: () => toggleStep(3) }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Step 4 · Electrolytes", !openSteps.has(3) && naCl + kCl + caPerKg + glycophosP > 0 && /* @__PURE__ */ React.createElement("div", { className: "step-summary" }, naCl > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Na ", fmt(calc.naKg, 1), " mEq/kg"), kCl > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "K ", fmt(calc.kKg, 1), " mEq/kg"), caPerKg > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Ca ", caPerKg, " mg/kg"), glycophosP > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "P ", fmt(glycophosP, 4), " mL/kg Glycophos")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("div", { className: `step-dot ${stepStatus[3]}` }), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)" } }, openSteps.has(3) ? "▲" : "▼"))), /* @__PURE__ */ React.createElement(StepBody, { open: openSteps.has(3) }, /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(TwoCol, null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05, marginBottom: 4 } }, "Na (mEq/kg)"), /* @__PURE__ */ React.createElement(SaltRow, { label: S.naCl.label, note: `${S.naCl.naMeqPerMl} mEq Na/mL`, perKg: naCl, onChange: setNaCl, wtKg }), /* @__PURE__ */ React.createElement(PresetChips, { values: [1, 2, 3, 4], current: naCl, onSelect: setNaCl }), calc.solVol.naCl > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", paddingLeft: 2, marginTop: 1, marginBottom: 3 } }, fmt(naCl, 1), " mEq Na/kg/d = ", fmt(naCl / S.naCl.naMeqPerMl, 2), " mL/kg/d"), /* @__PURE__ */ React.createElement(SaltRow, { label: S.naAcetate.label, note: `metabolic acidosis · ${S.naAcetate.naMeqPerMl} mEq Na/mL${S.naAcetate.acetateMeqPerMl ? ` · acetate ${S.naAcetate.acetateMeqPerMl} mEq/mL` : ""}`, perKg: naAcet, onChange: setNaAcet, wtKg }), /* @__PURE__ */ React.createElement(PresetChips, { values: [1, 2, 3, 4], current: naAcet, onSelect: setNaAcet }), calc.solVol.naAcet > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", paddingLeft: 2, marginTop: 1, marginBottom: 3 } }, fmt(naAcet, 1), " mEq Na/kg/d = ", fmt(naAcet / S.naAcetate.naMeqPerMl, 2), " mL/kg/d", S.naAcetate.acetateMeqPerMl ? ` · acetate ${fmt(naAcet / S.naAcetate.naMeqPerMl * S.naAcetate.acetateMeqPerMl, 1)} mEq/kg/d` : ""), /* @__PURE__ */ React.createElement(
    SaltRow,
    {
      key: glycophosBy,
      label: /* @__PURE__ */ React.createElement(React.Fragment, null, "Glycophos® (ใส่เป็น ", glycophosBy === "p" ? "P" : "Na", ")", /* @__PURE__ */ React.createElement("span", { className: "seg glycophos-by", style: { padding: 1, marginLeft: 8, display: "inline-flex", verticalAlign: "middle" } }, /* @__PURE__ */ React.createElement("button", { type: "button", className: glycophosBy === "na" ? "on" : "", onClick: () => setGlycophosBy("na") }, "Na"), /* @__PURE__ */ React.createElement("button", { type: "button", className: glycophosBy === "p" ? "on" : "", onClick: () => setGlycophosBy("p") }, "P"))),
      note: glycophosBy === "p" ? `ใส่ mg P/kg · P ${S.glycophos.pMgPerMl} mg/mL (1 mmol) · ${S.glycophos.naMeqPerMl} mEq Na/mL` : `ใส่ mEq Na/kg · ${S.glycophos.naMeqPerMl} mEq Na/mL · P ${S.glycophos.pMgPerMl} mg/mL (1 mmol)`,
      perKg: glycophosTyped,
      onChange: setGlycophosTyped,
      wtKg,
      unit: glycophosBy === "p" ? "mg P/kg" : "mEq Na/kg"
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: glycophosBy === "p" ? [15, 30, 45, 60] : [1, 2, 3, 4], current: glycophosTyped, onSelect: setGlycophosTyped }), /* @__PURE__ */ React.createElement("div", { className: "glycophos-p", style: { fontSize: 11.5, fontWeight: 700, color: glycophosP > 0 ? "var(--brand-2)" : "var(--ink-3)", paddingLeft: 2, marginTop: 1 } }, glycophosBy === "p" ? /* @__PURE__ */ React.createElement(React.Fragment, null, "→ Na ", fmt(glycophosP * S.glycophos.naMeqPerMl, 2), " mEq/kg/d · P ", fmt(glycophosP, 2), " mmol/kg/d") : /* @__PURE__ */ React.createElement(React.Fragment, null, "→ P ", fmt(glycophosP, 2), " mmol/kg/d = ", fmt(glycophosP * S.glycophos.pMgPerMl, 0), " mg/kg/d")), glycophosP > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", paddingLeft: 2, marginTop: 1, marginBottom: 3 } }, glycophosBy === "p" ? /* @__PURE__ */ React.createElement(React.Fragment, null, "P ", fmt(glycophosP * S.glycophos.pMgPerMl, 1), " mg/kg/d = ", fmt(glycophosP, 2), " mL/kg/d · Na ", fmt(glycophosP * S.glycophos.naMeqPerMl, 2), " mEq/kg/d") : /* @__PURE__ */ React.createElement(React.Fragment, null, fmt(glycophosP * S.glycophos.naMeqPerMl, 1), " mEq Na/kg/d = ", fmt(glycophosP, 2), " mL/kg/d · P ", fmt(glycophosP * S.glycophos.pMgPerMl, 0), " mg/kg/d")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05, margin: "12px 0 4px" } }, "K (mEq/kg)"), /* @__PURE__ */ React.createElement(SaltRow, { label: S.kCl.label, note: `${S.kCl.kMeqPerMl} mEq K/mL`, perKg: kCl, onChange: setKCl, wtKg }), /* @__PURE__ */ React.createElement(PresetChips, { values: [1, 2, 3, 4], current: kCl, onSelect: setKCl }), calc.solVol.kCl > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", paddingLeft: 2, marginTop: 1, marginBottom: 3 } }, fmt(kCl, 1), " mEq K/kg/d = ", fmt(kCl / S.kCl.kMeqPerMl, 2), " mL/kg/d"), /* @__PURE__ */ React.createElement(SaltRow, { label: "K₂HPO₄", note: `${S.k2hpo4.kMeqPerMl} mEq K/mL · P ${fmt(S.k2hpo4.pMgPerKMeq * S.k2hpo4.kMeqPerMl, 1)} mg/mL`, perKg: k2hpo4, onChange: setK2HPO4, wtKg }), /* @__PURE__ */ React.createElement(PresetChips, { values: [1, 2, 3, 4], current: k2hpo4, onSelect: setK2HPO4 }), calc.solVol.k2hpo4 > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", paddingLeft: 2, marginTop: 1, marginBottom: 3 } }, fmt(k2hpo4, 1), " mEq K/kg/d = ", fmt(k2hpo4 / S.k2hpo4.kMeqPerMl, 2), " mL/kg/d · P ", fmt(k2hpo4 * S.k2hpo4.pMgPerKMeq, 0), " mg/kg/d"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.05, margin: "12px 0 4px" } }, "Mg (mg/kg) · Ca (mg/kg)"), /* @__PURE__ */ React.createElement(
    SaltRow,
    {
      label: "MgSO₄",
      unit: "mg/kg/d",
      note: `${fmt(S.mgso4_10.mgMeqPerMl * D.MG_MG_PER_MEQ, 2)} mg Mg/mL (${S.mgso4_10.mgMeqPerMl} mEq/mL)`,
      perKg: mgMgPerKg,
      onChange: setMgFromMg,
      wtKg
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [2.5, 5, 7.5], current: mgMgPerKg, onSelect: setMgFromMg }), mgPerKg > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", paddingLeft: 2, marginTop: 1, marginBottom: 3 } }, fmt(mgMgPerKg, 2), " mg Mg/kg/d = ", fmt(mgPerKg, 2), " mEq/kg/d"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, color: "var(--ink-3)" } }, "Vial 10%")), /* @__PURE__ */ React.createElement(SaltRow, { label: S.caGluconate.label, note: `Elemental Ca ${fmt(S.caGluconate.caMgPerMl, 1)} mg/mL · Ca:P ~1.7:1`, perKg: caPerKg, onChange: setCaPerKg, wtKg, unit: "mg/kg/d" }), /* @__PURE__ */ React.createElement(PresetChips, { values: [32, 60, 80, 100], current: caPerKg, onSelect: setCaPerKg })), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, /* @__PURE__ */ React.createElement(Tile, { label: "Sodium", value: calc.naTotalDelivered, unit: " mEq/kg/d", target: tNa, status: sNa, decimals: 1, max: 7 }), /* @__PURE__ */ React.createElement(Tile, { label: "Potassium", value: calc.kTotalDelivered, unit: " mEq/kg/d", target: tK, status: sK, decimals: 1, max: 4 }), /* @__PURE__ */ React.createElement(Tile, { label: "K⁺ in bag", value: calc.kMeqPerL, unit: " mEq/L", target: [0, kLim.warn], status: sKConc, statusAt: kConcStatusAt, decimals: 0, max: kBarMax }), /* @__PURE__ */ React.createElement("div", { className: "k-conc-ref", style: { marginTop: -4, fontSize: 10.5, textAlign: "right", color: "var(--ink-3)" } }, route ? kRouteLabel : "peripheral (no route yet)", ": ", [`amber > ${kLim.warn}`, ...kBagLimitParts(kLim, "red >")].join(" · "), " mEq/L"), /* @__PURE__ */ React.createElement(Tile, { label: "Magnesium", value: mgMgPerKg, unit: " mg/kg/d", target: tMg, status: sMg, statusAt: mgStatusAt, decimals: 2, max: 12 }), mgPerKg > 0 && /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "mg-mgkg",
      style: { marginTop: -4, fontSize: 10.5, textAlign: "right", color: "var(--ink-3)" },
      title: `ESPGHAN/ESPEN/ESPR/CSPEN 2018 (Mihatsch): preterm, first days ${D.ESPGHAN_TARGETS.pn.electrolytes.mg.dol1.join("–")} mmol (${RT.TPN_TARGETS.mg(1).map((v) => fmt(v, 1)).join("–")} mg)/kg/d; growing ${D.ESPGHAN_TARGETS.pn.electrolytes.mg.growing.join("–")} mmol (${RT.TPN_TARGETS.mg(D.FIRST_DAYS_LAST_DOL + 1).map((v) => fmt(v, 1)).join("–")} mg)/kg/d; term ${D.ESPGHAN_TARGETS.pn.electrolytes.mg.term.join("–")} mmol (${RT.TPN_TARGETS.mg(1, 3e3).map((v) => fmt(v, 1)).join("–")} mg)/kg/d · 1 mmol Mg = 2 mEq`
    },
    "= ",
    fmt(mgPerKg, 2),
    " mEq/kg/d · TPN only"
  ), /* @__PURE__ */ React.createElement(Tile, { label: "Calcium", value: calc.caKg, unit: " mg/kg/d", target: tCa, status: sCa, decimals: 0, max: 140 }), /* @__PURE__ */ React.createElement(Tile, { label: "Phosphorus", value: calc.pKg, unit: " mg/kg/d", target: tP, status: sP, decimals: 0, max: 90 }), /* @__PURE__ */ React.createElement(Tile, { label: caPTpnOnly ? "Ca:P ratio (TPN)" : "Ca:P ratio", value: caPTpnOnly ? mineral.tpnCaP : calc.caP, unit: ":1 (mass)", target: tCaP, status: sCaP, decimals: 2, max: 2.5 })))))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h clickable", onClick: () => toggleStep(4) }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14, color: "var(--brand)" }), "Step 5 · Vitamins · Trace Elements · Heparin", !openSteps.has(4) && /* @__PURE__ */ React.createElement("div", { className: "step-summary" }, calc.soluvitVol > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Soluvit ", S.soluvit.mlPerKg, " mL/kg"), calc.peditrace_vol > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Peditrace ", S.peditrace.mlPerKg, " mL/kg"), znPerKg > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "ZnSO₄ ", znPerKg, " mg Zn/kg"), znLow && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip zn-low-chip", style: { color: "var(--warn-ink)", background: "var(--warn-bg)" } }, "Zinc ", fmt(znPerKgTotal, 2), " · ยังไม่ถึงเป้า ", tZn.join("–"), " mg/kg/d"), znMgPerL > D.ZN_BAG_MAX_MG_L && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip zn-conc-chip", style: { color: "var(--warn-ink)", background: "var(--warn-bg)" } }, "Zinc ในถุง ", fmt(znMgPerL, 1), " mg/L · เกิน ", D.ZN_BAG_MAX_MG_L), /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Heparin ", heparinUmL, " U/mL")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("div", { className: `step-dot ${stepStatus[4]}` }), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)" } }, openSteps.has(4) ? "▲" : "▼"))), /* @__PURE__ */ React.createElement(StepBody, { open: openSteps.has(4) }, /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(TwoCol, null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "sub-h" }, "5. Multivitamin"), /* @__PURE__ */ React.createElement(
    Chk,
    {
      label: "Soluvit N® (water-soluble vitamins)",
      value: inclSoluvit,
      onChange: setInclSoluvit,
      hint: !inclSoluvit ? "Not included" : !(calc.soluvitVol > 0) ? "ไม่มีถุง TPN วันนี้ — ไม่ได้ให้" : `${S.soluvit.mlPerKg} mL/kg/day (max ${S.soluvit.maxMl} mL/day) · add to aqueous PN`
    }
  ), /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 14 } }, "6. Trace Elements"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, /* @__PURE__ */ React.createElement(
    Chk,
    {
      label: `Peditrace (Zn ${S.peditrace.znMgPerMl * 1e3} µg/mL)`,
      value: inclPeditrace,
      onChange: setInclPeditrace,
      hint: !inclPeditrace ? "Not included" : !(calc.peditrace_vol > 0) ? "ไม่มีถุง TPN วันนี้ — ไม่ได้ให้" : `${S.peditrace.mlPerKg} mL/kg/day (max ${S.peditrace.maxMl} mL/day) · add to aqueous PN`
    }
  ), !centerPoint && /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "ZnSO₄ (เพิ่มจาก Peditrace)",
      unit: "mg Zn/kg/d",
      value: znPerKg,
      onChange: setZnPerKg,
      step: 0.05,
      hint: znPerKg > 0 ? `elemental Zn · = ${fmt(calc.znSO4_mg, 2)} mg/day ถึงผู้ป่วย` : "elemental Zn · ไม่ให้เพิ่ม = เว้นว่าง"
    }
  ), (calc.znTotal_mg > 0 || znLow) && /* @__PURE__ */ React.createElement("div", { className: "zn-total", style: {
    fontSize: 12,
    padding: "6px 10px",
    borderRadius: 6,
    background: calc.znTotal_mg > D.MAX_ZN_MG_DAY ? "var(--crit-bg)" : "var(--bg-2)",
    color: calc.znTotal_mg > D.MAX_ZN_MG_DAY ? "var(--crit)" : "var(--ink-2)"
  } }, "Zinc รวม ", /* @__PURE__ */ React.createElement("strong", { className: "num" }, fmt(calc.znTotal_mg, 2), " mg/day"), " = ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(wtKg > 0 ? calc.znTotal_mg / wtKg : 0, 2)), " mg/kg/d", /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)" } }, "Peditrace ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(calc.znPeditrace_mg, 2)), " + ZnSO₄ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(calc.znSO4_mg, 2)), " · max ", D.MAX_ZN_MG_DAY, " mg/day"), tZn && /* @__PURE__ */ React.createElement("div", { className: "zn-target", style: { marginTop: 4, color: znLow || znHigh ? "var(--warn-ink)" : "var(--ink-2)" } }, "เป้า zinc ทาง PN (ไม่นับนม) เด็กเกิดก่อน ", D.PRETERM_GA_WK, " wk: ", /* @__PURE__ */ React.createElement("span", { className: "num" }, tZn.join("–")), " mg/kg/d", znLow ? " · ยังไม่ถึงเป้า" : znHigh ? " · เกินเป้า" : "", znLow && centerPoint ? " · packet ไม่มีช่อง ZnSO₄" : ""), znAdd > 0 && !centerPoint && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm zn-add", style: { marginTop: 6 }, onClick: () => setZnPerKg(znAdd) }, znPerKg > 0 ? "ปรับ ZnSO₄ เป็น" : "ใส่ ZnSO₄", " ", znAdd, " mg Zn/kg/d"), znAddMgPerL > D.ZN_BAG_MAX_MG_L && !centerPoint && znMgPerL <= D.ZN_BAG_MAX_MG_L && /* @__PURE__ */ React.createElement("div", { className: "zn-add-conc", style: { marginTop: 4, color: "var(--warn-ink)" } }, "ถ้าใส่เท่านี้ zinc ในถุงจะเป็น ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(znAddMgPerL, 1)), " mg/L เกิน ", D.ZN_BAG_MAX_MG_L, " mg/L เสี่ยงตกตะกอน ให้ใส่น้อยลงหรือเพิ่ม volume"), znMgPerL > D.ZN_BAG_MAX_MG_L && /* @__PURE__ */ React.createElement("div", { className: "zn-conc", style: { marginTop: 4, color: "var(--warn-ink)" } }, "Zinc ในถุง ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(znMgPerL, 1)), " mg/L เกิน ", D.ZN_BAG_MAX_MG_L, " mg/L เสี่ยงตกตะกอน ", znPerKg > 0 ? "ให้ลด ZnSO₄ หรือเพิ่ม volume" : "ให้เพิ่ม volume"))), /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 14 } }, "7. Heparin"), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Heparin",
      unit: "U/mL",
      value: heparinUmL,
      onChange: setHeparinUmL,
      step: 0.5,
      hint: `Normal 0.5–${D.HEPARIN_USUAL_MAX_U_ML} U/mL · total ${fmt(heparinUmL * calc.preparedVol, 0)} U/day`
    }
  )), /* @__PURE__ */ React.createElement("div", { style: { background: "var(--bg-2)", borderRadius: 8, padding: "16px", display: "flex", flexDirection: "column", gap: 8 } }, /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 0 } }, "Additives Summary"), /* @__PURE__ */ React.createElement(
    MiniReadout,
    {
      label: "Vitalipid N Infant (fat-sol.)",
      value: fmt(calc.vitalipidVol, 1),
      unit: "mL/day",
      color: "var(--brand-2)"
    }
  ), /* @__PURE__ */ React.createElement(
    MiniReadout,
    {
      label: "Soluvit N (water-sol.)",
      value: calc.soluvitVol > 0 ? S.soluvit.mlPerKg : "—",
      unit: calc.soluvitVol > 0 ? "mL/kg/day" : "",
      color: calc.soluvitVol > 0 ? "var(--brand-2)" : "var(--ink-3)"
    }
  ), /* @__PURE__ */ React.createElement(
    MiniReadout,
    {
      label: "Peditrace",
      value: calc.peditrace_vol > 0 ? S.peditrace.mlPerKg : "—",
      unit: calc.peditrace_vol > 0 ? "mL/kg/day" : "",
      color: calc.peditrace_vol > 0 ? "var(--brand-2)" : "var(--ink-3)"
    }
  ), /* @__PURE__ */ React.createElement(MiniReadout, { label: "Heparin", value: heparinUmL, unit: "U/mL" }), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8, padding: "8px 10px", borderRadius: 6, background: "var(--surface)", fontSize: 11, color: "var(--ink-3)", borderTop: "1px solid var(--line-2)" } }, "Vitalipid → ", /* @__PURE__ */ React.createElement("strong", null, "lipid bag"), /* @__PURE__ */ React.createElement("br", null), "Soluvit + Peditrace → ", /* @__PURE__ */ React.createElement("strong", null, "aqueous PN bag"), /* @__PURE__ */ React.createElement("br", null), "Heparin 0.5–", D.HEPARIN_USUAL_MAX_U_ML, " U/mL → ", /* @__PURE__ */ React.createElement("strong", null, "aqueous PN bag"))))))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h clickable", onClick: () => toggleStep(6) }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14, color: "var(--brand)" }), "Step 6 · Enteral Supplements", !openSteps.has(6) && (suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0) && /* @__PURE__ */ React.createElement("div", { className: "step-summary" }, suppVitD > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Vit D ", suppVitD, " IU/kg"), suppCa > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Ca ", suppCa, " mg/kg"), suppPO4 > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "PO₄ ", suppPO4, " mg/kg"), suppMTV && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "MTV ✓"), suppFerdek > 0 && /* @__PURE__ */ React.createElement("span", { className: "step-summary-chip" }, "Fe ", suppFerdek, " mg/kg")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" } }, /* @__PURE__ */ React.createElement("div", { className: `step-dot ${suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0 ? "done" : "empty"}` }), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink-3)" } }, openSteps.has(6) ? "▲" : "▼"))), /* @__PURE__ */ React.createElement(StepBody, { open: openSteps.has(6) }, /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { className: "guidelines-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "sub-h" }, "Multivitamin — Munti-vim Drop"), /* @__PURE__ */ React.createElement(
    Chk,
    {
      label: "Munti-vim Drop 1 mL/day",
      value: suppMTV,
      onChange: setSuppMTV,
      hint: "Vit D3 400 IU · Vit A 2000 IU · B1/B2/B3/B6/B12 · Vit C 40 mg · 1 mL/day · ให้พร้อมอาหาร"
    }
  ), /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 14 } }, "Iron (oral)"), /* @__PURE__ */ React.createElement("div", { className: "field", style: { marginBottom: 6 } }, /* @__PURE__ */ React.createElement("label", null, "ผลิตภัณฑ์"), /* @__PURE__ */ React.createElement("select", { className: "sel", style: { height: 38 }, value: suppFeType, onChange: (e) => setSuppFeType(e.target.value) }, Object.entries(D.SUPP_DB).filter(([, v]) => v.category === "fe").map(
    ([k, v]) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, v.label, " · ", v.fe_mg_per_ml, " mg elem Fe/mL")
  ))), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Iron",
      unit: "mg/kg/day elem Fe",
      value: suppFerdek,
      onChange: setSuppFerdek,
      step: 0.5,
      hint: (() => {
        const prod = D.SUPP_DB[suppFeType];
        const totalMg = suppFerdek * wtKg;
        const vol = prod && totalMg > 0 ? totalMg / prod.fe_mg_per_ml : 0;
        return suppFerdek > 0 && wtKg > 0 ? `= ${fmt(totalMg, 1)} mg elem Fe/day · ${fmt(vol, 2)} mL/day (${prod?.label})` : `ESPGHAN 2022: ${D.ESPGHAN_TARGETS.en.fe.range.join("–")} mg/kg/day · เริ่มอายุ 2–4 สัปดาห์`;
      })()
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [2, 3, 4], current: suppFerdek, onSelect: setSuppFerdek })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "sub-h" }, "Calcium (oral)"), /* @__PURE__ */ React.createElement("div", { className: "field", style: { marginBottom: 6 } }, /* @__PURE__ */ React.createElement("label", null, "ผลิตภัณฑ์"), /* @__PURE__ */ React.createElement("select", { className: "sel", style: { height: 38 }, value: suppCaType, onChange: (e) => setSuppCaType(e.target.value) }, Object.entries(D.SUPP_DB).filter(([, v]) => v.category === "ca").map(
    ([k, v]) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, v.label, " — ", v.ca_mg_per_unit, " mg elem Ca/tab")
  ))), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "ปริมาณ elem Ca",
      unit: "mg/kg/day",
      value: suppCa,
      onChange: setSuppCa,
      step: 10,
      hint: (() => {
        const prod = D.SUPP_DB[suppCaType];
        const totalMg = suppCa * wtKg;
        const tabs = prod && totalMg > 0 ? totalMg / prod.ca_mg_per_unit : 0;
        return suppCa > 0 && wtKg > 0 ? `= ${fmt(totalMg, 0)} mg/day · ${fmt(tabs, 2)} tab/day (${prod?.label})` : `ESPGHAN 2022 target: ${RT.ENTERAL_TARGETS.ca().join("–")} mg/kg/day · ${D.SUPP_DB[suppCaType]?.note || ""}`;
      })()
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [50, 80, 100, 120], current: suppCa, onSelect: setSuppCa }), /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 14 } }, "Phosphate (oral)"), /* @__PURE__ */ React.createElement("div", { className: "field", style: { marginBottom: 6 } }, /* @__PURE__ */ React.createElement("label", null, "ผลิตภัณฑ์"), /* @__PURE__ */ React.createElement("select", { className: "sel", style: { height: 38 }, value: suppPO4Type, onChange: (e) => setSuppPO4Type(e.target.value) }, Object.entries(D.SUPP_DB).filter(([, v]) => v.category === "po4").map(
    ([k, v]) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, v.label, " · ", v.unitVol, " mL = ", fmt(v.po4_mg_per_ml * v.unitVol, 0), " mg P")
  ))), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "ปริมาณ elem P",
      unit: "mg/kg/day",
      value: suppPO4,
      onChange: setSuppPO4,
      step: 5,
      hint: (() => {
        const prod = D.SUPP_DB[suppPO4Type];
        const totalMg = suppPO4 * wtKg;
        const vol = prod && totalMg > 0 ? totalMg / prod.po4_mg_per_ml : 0;
        return suppPO4 > 0 && wtKg > 0 ? `= ${fmt(totalMg, 1)} mg/day (${fmt(totalMg / 31, 2)} mmol) · ${fmt(vol, 1)} mL/day (${prod?.label})` : `ESPGHAN 2022 target: ${D.ESPGHAN_TARGETS.en.p.range.join("–")} mmol/kg/day (~${D.ESPGHAN_TARGETS.en.p.mgPerKg.join("–")} mg/kg/day) · ${D.SUPP_DB[suppPO4Type]?.note || ""}`;
      })()
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [30, 40, 60], current: suppPO4, onSelect: setSuppPO4 }), suppCa > 0 && suppPO4 > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--warn)", marginTop: 3, display: "flex", alignItems: "flex-start", gap: 4 } }, /* @__PURE__ */ React.createElement("span", { style: { display: "inline-flex", marginTop: 1 } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 12, stroke: 2.2 })), "ให้ทั้ง Ca และ P — บริหารยาคนละเวลา หรือห่างกันอย่างน้อย 1 ชั่วโมง"), /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 14 } }, "Vitamin D drops"), /* @__PURE__ */ React.createElement(
    NumField,
    {
      label: "Vitamin D",
      unit: "IU/kg/day",
      value: suppVitD,
      onChange: setSuppVitD,
      step: 100,
      hint: suppVitD > 0 && wtKg > 0 ? `= ${fmt(suppVitD * wtKg, 0)} IU/day · ESPGHAN 2022: ${D.ESPGHAN_TARGETS.en.vitD.range.join("–")} IU/kg` : `ESPGHAN 2022: ${D.ESPGHAN_TARGETS.en.vitD.range.join("–")} IU/kg/day`
    }
  ), /* @__PURE__ */ React.createElement(PresetChips, { values: [400, 500, 600, 700], current: suppVitD, onSelect: setSuppVitD, suffix: " IU/kg" }), suppMTV && suppVitD > 0 && /* @__PURE__ */ React.createElement("div", { className: "vitd-total", style: { fontSize: 10.5, color: "var(--warn)", marginTop: 3, display: "flex", alignItems: "flex-start", gap: 4 } }, /* @__PURE__ */ React.createElement("span", { style: { display: "inline-flex", marginTop: 1 } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 12, stroke: 2.2 })), "Munti-vim มี D3 400 IU อยู่แล้ว — รวมเป็น ", fmt(suppVitD * wtKg + 400, 0), " IU/day"), (suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0) && /* @__PURE__ */ React.createElement("div", { style: {
    marginTop: 14,
    padding: "12px 14px",
    background: "var(--brand-bg)",
    border: "1px solid var(--brand-line)",
    borderRadius: 8
  } }, /* @__PURE__ */ React.createElement("div", { style: {
    fontSize: 11,
    color: "var(--ink-3)",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    marginBottom: 8
  } }, "Supplement order / day"), suppMTV && /* @__PURE__ */ React.createElement(MiniReadout, { label: "Munti-vim Drop", value: "1", unit: "mL/day", color: "var(--brand-2)" }), suppVitD > 0 && wtKg > 0 && /* @__PURE__ */ React.createElement(MiniReadout, { label: "Vitamin D", value: `${fmt(suppVitD * wtKg, 0)} IU`, unit: "/day", color: "var(--brand-2)" }), suppCa > 0 && wtKg > 0 && (() => {
    const prod = D.SUPP_DB[suppCaType];
    const tabs = prod ? suppCa * wtKg / prod.ca_mg_per_unit : 0;
    return /* @__PURE__ */ React.createElement(
      MiniReadout,
      {
        label: `Ca · ${prod?.label}`,
        value: `${fmt(suppCa * wtKg, 0)} mg`,
        unit: `→ ${fmt(tabs, 2)} tab/day`,
        color: "var(--brand-2)"
      }
    );
  })(), suppPO4 > 0 && wtKg > 0 && (() => {
    const prod = D.SUPP_DB[suppPO4Type];
    const vol = prod ? suppPO4 * wtKg / prod.po4_mg_per_ml : 0;
    return /* @__PURE__ */ React.createElement(
      MiniReadout,
      {
        label: `PO₄ · ${prod?.label}`,
        value: `${fmt(suppPO4 * wtKg, 1)} mg`,
        unit: `→ ${fmt(vol, 1)} mL/day`,
        color: "var(--brand-2)"
      }
    );
  })(), suppFerdek > 0 && wtKg > 0 && (() => {
    const prod = D.SUPP_DB[suppFeType];
    const vol = prod ? suppFerdek * wtKg / prod.fe_mg_per_ml : 0;
    return /* @__PURE__ */ React.createElement(
      MiniReadout,
      {
        label: `Fe · ${prod?.label}`,
        value: `${fmt(suppFerdek * wtKg, 1)} mg`,
        unit: `→ ${fmt(vol, 2)} mL/day`,
        color: "var(--brand-2)"
      }
    );
  })()))), (mineral.hasOral || mineral.hasIV) && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--line-2)" } }, /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 0, textTransform: "none", letterSpacing: "0.02em", fontSize: 12 } }, "สรุป Ca · PO₄ · Ca:P ratio"), /* @__PURE__ */ React.createElement("div", { style: { border: "1px solid var(--line-2)", borderRadius: 8, overflow: "hidden", marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", { style: {
    display: "grid",
    gridTemplateColumns: "1.3fr 1fr 1fr 0.9fr",
    gap: 6,
    padding: "7px 10px",
    background: "var(--bg-2)",
    fontSize: 10.5,
    color: "var(--ink-3)",
    fontWeight: 600,
    letterSpacing: "0.03em"
  } }, /* @__PURE__ */ React.createElement("span", null, "แหล่ง"), /* @__PURE__ */ React.createElement("span", { style: { textAlign: "right" } }, "Ca"), /* @__PURE__ */ React.createElement("span", { style: { textAlign: "right" } }, "PO₄"), /* @__PURE__ */ React.createElement("span", { style: { textAlign: "right" } }, "Ca:P")), /* @__PURE__ */ React.createElement(CaPRow, { label: "TPN (IV)", ca: mineral.tpnCa, p: mineral.tpnP, ratio: mineral.tpnCaP }), (mineral.enCa > 0 || mineral.enP > 0) && /* @__PURE__ */ React.createElement(CaPRow, { label: "EN (นม)", ca: mineral.enCa, p: mineral.enP, ratio: null }), /* @__PURE__ */ React.createElement(CaPRow, { label: "Oral supplement", ca: mineral.oralCa, p: mineral.oralP, ratio: mineral.oralCaP, highlight: true }), /* @__PURE__ */ React.createElement(CaPRow, { label: "รวมทั้งหมด", ca: mineral.totCa, p: mineral.totP, ratio: mineral.totCaP, total: true }), /* @__PURE__ */ React.createElement("div", { style: { padding: "6px 10px", fontSize: 10, color: "var(--ink-4)", background: "var(--bg-2)" } }, "หน่วย mg/kg/day (elemental) · Ca:P = mass ratio", !mineral.hasIV && " · ยังไม่มี Ca/PO₄ จาก TPN หรือนม")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", fontWeight: 600, marginBottom: 6 } }, "รวม TPN + EN + oral supplement · เทียบเป้าหมาย", /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 400, color: "var(--ink-4)" } }, " ", "(", calc.useEnteralTargets ? "ESPGHAN 2022 enteral" : "ESPGHAN 2018 parenteral", ")")), /* @__PURE__ */ React.createElement("div", { className: "capo4-tiles" }, /* @__PURE__ */ React.createElement(Tile, { label: "Calcium (total)", value: mineral.totCa, unit: " mg/kg/d", target: tCa, status: sTotCa, decimals: 0, max: 220 }), /* @__PURE__ */ React.createElement(Tile, { label: "Phosphate (total)", value: mineral.totP, unit: " mg/kg/d", target: tP, status: sTotP, decimals: 0, max: 130 }), /* @__PURE__ */ React.createElement(Tile, { label: "Ca:P ratio (total)", value: mineral.totCaP, unit: ":1 (mass)", target: caPTpnOnly ? null : tCaP, status: sTotCaP, decimals: 2, max: 2.5, exact: true })), mineral.oralCa > 0 && mineral.oralP === 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--warn)", marginTop: 8, display: "flex", alignItems: "flex-start", gap: 4 } }, /* @__PURE__ */ React.createElement("span", { style: { display: "inline-flex", marginTop: 1 } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 12, stroke: 2.2 })), "ให้ Ca ทางปากโดยไม่มี PO₄ — ตรวจสอบ ratio รวมก่อนสั่ง"))))), /* @__PURE__ */ React.createElement("div", { className: "fluid-remaining", style: {
    marginBottom: 14,
    padding: "10px 14px",
    borderRadius: 8,
    background: FLUID_TONE[fluidTone].bg,
    border: `1px solid ${FLUID_TONE[fluidTone].line}`,
    boxShadow: FLUID_TONE[fluidTone].stripe ? `inset 3px 0 0 ${FLUID_TONE[fluidTone].stripe}` : void 0,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 18,
    rowGap: 4
  } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", fontWeight: 500, textTransform: "uppercase", letterSpacing: 0.05 } }, fluidTone === "warn" || fluidTone === "crit" ? "สารน้ำเกินแผน" : "Remaining"), /* @__PURE__ */ React.createElement("div", { className: "num", style: {
    fontSize: 26,
    fontWeight: 500,
    color: FLUID_TONE[fluidTone].ink,
    letterSpacing: "-0.02em"
  } }, calc.remaining >= 0 ? "" : "+", fmt(Math.abs(calc.remaining), 1), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 12, color: "var(--ink-3)", marginLeft: 4 } }, "mL/d ", calc.remaining < 0 ? "over" : "left")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)" } }, "Plan ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(fluidTargetPerKg * wtKg, 0)), " · Prescribed ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(calc.prescribedFluid, 0)), " mL/d")), /* @__PURE__ */ React.createElement("div", { className: "calc-bottom", style: { display: "grid", gridTemplateColumns: "1fr 1fr 280px", gap: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14, color: "var(--brand)" }), "Energy distribution", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, fmt(calc.kcalKg, 0), " kcal/kg/d")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(KcalBar, { cho: calc.kcalChoPct, pro: calc.kcalProtPct, fat: calc.kcalFatPct }), /* @__PURE__ */ React.createElement("div", { className: "kcal-legend", style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", marginTop: 14, gap: 10 } }, /* @__PURE__ */ React.createElement(KcalLegend, { color: "oklch(75% 0.13 80)", label: "CHO", pct: calc.kcalChoPct, target: "45–55%" }), /* @__PURE__ */ React.createElement(KcalLegend, { color: "oklch(55% 0.13 155)", label: "Protein", pct: calc.kcalProtPct, target: "10–15%" }), /* @__PURE__ */ React.createElement(KcalLegend, { color: "oklch(60% 0.11 25)", label: "Fat", pct: calc.kcalFatPct, target: "35–45%" })), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 12, borderTop: "1px solid var(--line-2)", paddingTop: 10, display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--ink-3)" } }, /* @__PURE__ */ React.createElement("span", null, "TPN ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--ink)" } }, fmt(calc.tpnKcal, 0))), /* @__PURE__ */ React.createElement("span", null, "EN ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--ink)" } }, fmt(calc.enKcal, 0)), isMEN && calc.enVolTotal > 0 && /* @__PURE__ */ React.createElement("span", { style: { marginLeft: 4 } }, "(MEN — not counted)")), /* @__PURE__ */ React.createElement("span", null, "EN share ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--ink)" } }, calc.totalKcal > 0 ? fmt(calc.enKcal / calc.totalKcal * 100, 0) : 0, "%"))))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "bell", size: 14, color: "var(--brand)" }), "Active alerts", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, alerts.length, " flagged")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, alerts.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "alert-row info" }, /* @__PURE__ */ React.createElement("div", { className: "ico" }, /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 12, color: "#fff" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "title" }, "No safety flags"), /* @__PURE__ */ React.createElement("div", { className: "body" }, "Nothing to confirm. A tile in amber is outside its target range."))) : sortClinicalAlerts(alerts).map(
    (a, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: `alert-row ${a.level}` }, /* @__PURE__ */ React.createElement("div", { className: "ico" }, a.level === "crit" ? "!" : "!"), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ React.createElement("div", { className: "title" }, a.title), /* @__PURE__ */ React.createElement("div", { className: "body" }, a.body), /* @__PURE__ */ React.createElement("div", { className: "meta" }, "Ref: ", a.ref)))
  ))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: scratch ? "calc" : "save", size: 14, color: "var(--brand)" }), " ", scratch ? "ผลคำนวณ · คัดลอก" : "Save Order"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, scratch && /* @__PURE__ */ React.createElement("div", { className: "scratch-note", role: "note", style: {
    fontSize: 11.5,
    lineHeight: 1.55,
    marginBottom: 10,
    padding: "8px 10px",
    borderRadius: 6,
    background: "var(--warn-bg)",
    color: "var(--warn)",
    border: "1px solid var(--warn-line)"
  } }, /* @__PURE__ */ React.createElement("strong", { style: { fontWeight: 700 } }, "Calculator — ไม่บันทึกลง Google Sheets"), /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 400 } }, "ไม่ผูกกับผู้ป่วยรายใด ไม่มีใน Daily log และไม่พิมพ์ใบสั่ง TPN — ปิดหน้านี้แล้วตัวเลขทั้งหมดจะหายไป")), ordersReadOnly && /* @__PURE__ */ React.createElement("div", { className: "nurse-readonly-note", role: "note", style: {
    fontSize: 11.5,
    lineHeight: 1.55,
    marginBottom: 10,
    padding: "8px 10px",
    borderRadius: 6,
    background: "var(--bg-2)",
    color: "var(--ink-2)",
    border: "1px solid var(--line)"
  } }, /* @__PURE__ */ React.createElement("strong", { style: { fontWeight: 700 } }, "พยาบาล: ใช้ Calculator คำนวณได้ — บันทึกและ Submit ใบสั่งทำโดยแพทย์"), /* @__PURE__ */ React.createElement("div", null, "บันทึก I/O ประจำวันที่ Dashboard › I/O ประจำวัน · พิมพ์ได้เฉพาะคำสั่งที่แพทย์บันทึกแล้ว")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginBottom: 10 } }, /* @__PURE__ */ React.createElement("span", { className: "num" }, scratch ? "ไม่ผูกกับผู้ป่วย" : D.patientName(patient) || "—"), " · DOL ", /* @__PURE__ */ React.createElement("span", { className: "num" }, dol), " · ", curWtG > 0 ? `${curWtG}g` : `ยังไม่ได้ใส่น้ำหนัก${standInWtG > 0 ? ` (คิดจาก ${wtG}g)` : ""}`, curWtG > 0 && usingBirthWeight && /* @__PURE__ */ React.createElement(React.Fragment, null, " (calc. at birth weight ", wtG, "g)"), curWtG > 0 && tpnWtManual && /* @__PURE__ */ React.createElement(React.Fragment, null, " (calc. weight ", tpnWtHeld ? "kept from the last order" : "set manually", ": ", wtG, "g)"), " · ", route === "central" ? "Central" : route === "peripheral" ? "Peripheral" : "no route"), !centerPoint && !scratch && savedEntryId && savedMeta?.by && /* @__PURE__ */ React.createElement("div", { className: "saved-by", style: { fontSize: 11.5, color: "var(--ink-3)", marginBottom: 10 } }, "บันทึกโดย ", /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-2)", fontWeight: 600 } }, savedMeta.by), " · ", savedAtLabelOf(savedMeta.at)), trialOrder && !testInfant && /* @__PURE__ */ React.createElement("div", { className: "trial-no-print", style: { fontSize: 11.5, color: "var(--warn)", fontWeight: 600, marginBottom: 8 } }, "● ", TRIAL_NO_PRINT_TEXT), testInfant && !centerPoint && !scratch && /* @__PURE__ */ React.createElement("div", { className: "test-no-print", style: { fontSize: 11.5, color: "var(--warn)", fontWeight: 600, marginBottom: 8 } }, "● ", TEST_NO_PRINT_TEXT), savedEntryId && dirty && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--warn)", fontWeight: 600, marginBottom: 8 } }, "● มีการแก้ไขที่ยังไม่ได้บันทึก", trialOrder ? "" : " — พิมพ์ได้หลังบันทึก"), !centerPoint && (!noTpnOn || noTpnSheet) && savedEntryId && !dirty && !printable && !routeMissing && !noTpnUnticked && !zeroVolumeBag && !kOverMax && !bagOverBottle && !bagOverfull && !stockAtZeroMl && !feedsOverMax && !feedsIrregular && !feedUnknown && !tpnWtOutOfRange && /* @__PURE__ */ React.createElement("div", { className: "print-blocked", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, "● ", printBlockMessage("ก่อนพิมพ์"), !pendingSave && dosingWeightChanged && /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 400 } }, "บันทึกไว้ที่ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(savedDosingWt.g, 0)), " g · ตอนนี้ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmt(wtG, 0)), " g"), !pendingSave && !dosingWeightChanged && uncoveredCritical.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 400 } }, uncoveredCritical.join(" · ")), heldChanges && /* @__PURE__ */ React.createElement("div", { className: "held-changes", style: { fontWeight: 400, color: "var(--ink)", marginTop: 4 } }, heldChanges.changes.length > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600 } }, "ตัวเลขที่เปลี่ยน (เดิม → ใหม่) ตรวจก่อนบันทึกใหม่"), /* @__PURE__ */ React.createElement("ul", { style: { margin: "2px 0 0", paddingLeft: 18 } }, heldChanges.changes.map((c) => /* @__PURE__ */ React.createElement("li", { key: c.label + c.unit }, c.label, " ", /* @__PURE__ */ React.createElement("span", { className: "num" }, c.from), " → ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontWeight: 700 } }, c.to), c.unit ? ` ${c.unit}` : "")))) : /* @__PURE__ */ React.createElement("div", null, heldChanges.basis === "printed" ? "ตัวเลข TPN บนใบสั่งนี้ไม่เปลี่ยน" : "ตัวเลขที่เทียบได้ไม่เปลี่ยน"))), printable && (releaseHoldsPrint || openOrderGone) && /* @__PURE__ */ React.createElement("div", { className: "print-blocked print-held-elsewhere", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, "● ", openOrderGone ? OPEN_ORDER_GONE_TEXT : RELEASE_PRINT_TEXT), previousEntry && /* @__PURE__ */ React.createElement("div", { className: "order-changes", style: { fontSize: 11.5, marginBottom: 10, padding: "8px 10px", background: "var(--bg-2)", borderRadius: 6 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 } }, "เปลี่ยนแปลงจากคำสั่งก่อนหน้า (DOL ", D.entryDol(patient, previousEntry), ")"), !orderChanges ? /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)" } }, "คำสั่งก่อนหน้าไม่มีข้อมูลละเอียดให้เปรียบเทียบ") : orderChanges.length === 0 ? /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)" } }, "ไม่มีการเปลี่ยนแปลง") : /* @__PURE__ */ React.createElement("table", { className: "order-changes-table", style: { borderCollapse: "collapse", maxWidth: "100%" } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", { style: { fontSize: 10.5, color: "var(--ink-3)" } }, /* @__PURE__ */ React.createElement("th", { scope: "col", style: { textAlign: "left", fontWeight: 600, padding: "2px 10px 4px 0" } }, "รายการ"), /* @__PURE__ */ React.createElement("th", { scope: "col", style: { textAlign: "right", fontWeight: 600, padding: "2px 4px 4px" } }, "เดิม"), /* @__PURE__ */ React.createElement("th", { "aria-hidden": "true", style: { padding: 0 } }), /* @__PURE__ */ React.createElement("th", { scope: "col", style: { textAlign: "left", fontWeight: 600, padding: "2px 4px 4px" } }, "ใหม่"), /* @__PURE__ */ React.createElement("th", { scope: "col", style: { textAlign: "left", fontWeight: 600, padding: "2px 0 4px 6px" } }, "หน่วย"))), /* @__PURE__ */ React.createElement("tbody", null, orderChanges.map((c) => /* @__PURE__ */ React.createElement("tr", { key: c.label, style: { borderTop: "1px solid var(--line)" } }, /* @__PURE__ */ React.createElement("td", { style: { padding: "4px 10px 4px 0", color: "var(--ink)" } }, c.label), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "4px", textAlign: "right", color: "var(--ink-2)" } }, c.from), /* @__PURE__ */ React.createElement("td", { "aria-hidden": "true", style: { padding: "4px 10px", color: "var(--ink-3)" } }, "→"), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "4px", textAlign: "left", color: "var(--ink)", fontWeight: 700 } }, c.to), /* @__PURE__ */ React.createElement("td", { style: { padding: "4px 0 4px 6px", color: "var(--ink-3)", whiteSpace: "nowrap" } }, c.unit)))))), /* @__PURE__ */ React.createElement("div", { className: "calc-save-bar" }, scratch && /* @__PURE__ */ React.createElement("button", { className: "btn", style: { width: "100%", marginBottom: 8 }, onClick: () => {
    if (!(wtKg > 0)) {
      showToast("ใส่น้ำหนักก่อน จึงจะคัดลอกผลคำนวณได้", "error");
      return;
    }
    const stepDisplayNumber = { 1: 1, 2: 3, 3: 4 };
    const incomplete = Object.entries(stepStatus).filter(([n, s]) => s === "empty" && ["1", "2", "3"].includes(n)).map(([n]) => `Step ${stepDisplayNumber[n]}`);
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
        `FLUID: Target ${fluidTargetPerKg} mL/kg/d = ${fmt(fluidTargetPerKg * calc.wtKg, 0)} mL/day`,
        `  TPN aqueous: ${fmt(totalTPN_mL, 1)} mL/day delivered → Rate ${tpnPump ? fmt(tpnPump.rate, 1) : "—"} mL/hr over 24 h`,
        calc.overfill > 1.001 ? `  PREPARE:     ${fmt(calc.preparedVol, 1)} mL/day (+${fmt(deadVol_mL, 1)} mL ปริมาตรคาสาย, ปัดขึ้นหลักสิบ) · Factor ${fmt(calc.factor, 3)} = ${fmt(calc.wtKg, 2)} kg × ${fmt(calc.overfill, 3)}` : `  PREPARE:     ${fmt(calc.preparedVol, 1)} mL/day (no overfill)`,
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
        naCl > 0 ? `  ${S.naCl.label}:    ${naCl} mEq/kg → ${fmt(naCl * calc.factor, 1)} mEq → ${calc.solVol.naCl} mL` : "",
        naAcet > 0 ? `  Na Acetate:   ${naAcet} mEq/kg → ${fmt(naAcet * calc.factor, 1)} mEq → ${calc.solVol.naAcet} mL${S.naAcetate.acetateMeqPerMl ? ` (acetate ${fmt(naAcet * calc.factor / S.naAcetate.naMeqPerMl * S.naAcetate.acetateMeqPerMl, 1)} mEq)` : ""}` : "",
        glycophosP > 0 ? `  Glycophos®:   ${fmt(glycophosP, 4)} mL/kg → ${calc.solVol.glycophos} mL (Na ${fmt(glycophosP * S.glycophos.naMeqPerMl * calc.factor, 1)} mEq | P ${fmt(glycophosP * S.glycophos.pMgPerMl * calc.factor, 0)} mg)` : "",
        `  Total Na:     ${fmt(calc.bag.na_mEq, 1)} mEq in bag = ${fmt(calc.naKg, 1)} mEq/kg/d delivered`,
        kCl > 0 ? `  KCl (${S.kCl.kMeqPerMl} mEq/mL): ${kCl} mEq/kg → ${fmt(kCl * calc.factor, 1)} mEq → ${calc.solVol.kCl} mL` : "",
        k2hpo4 > 0 ? `  K2HPO4:       ${k2hpo4} mEq/kg → ${fmt(k2hpo4 * calc.factor, 1)} mEq → ${calc.solVol.k2hpo4} mL (P ${fmt(k2hpo4 * S.k2hpo4.pMgPerKMeq * calc.factor, 0)} mg)` : "",
        `  Total K:      ${fmt(calc.bag.k_mEq, 1)} mEq in bag = ${fmt(calc.kKg, 1)} mEq/kg/d delivered (${fmt(calc.kMeqPerL, 0)} mEq/L; ${kBagLimitParts(kLim, "confirm above").join(", ")} ${route ? `on a ${kRouteLabel} line` : "peripheral limits, no route chosen"})`,
        // The quick calc copies whatever is on screen, so its text says
        // when K⁺ is over the maximum, as an over-full bag's does.
        kOverMax ? `  !! K⁺ ${fmt(calc.kMeqPerL, 0)} mEq/L IS ABOVE THE ${kLim.hardMax} mEq/L MAXIMUM — cannot be ordered` : "",
        caPerKg > 0 ? `  Ca-gluconate: ${caPerKg} mg/kg → ${fmt(caPerKg * calc.factor, 0)} mg → ${calc.solVol.ca} mL` : "",
        mgPerKg > 0 ? `  MgSO4 10%:    ${fmt(mgMgPerKg, 2)} mg/kg (${fmt(mgPerKg, 2)} mEq) → ${fmt(mgPerKg * D.MG_MG_PER_MEQ * calc.factor, 1)} mg (${fmt(mgPerKg * calc.factor, 2)} mEq) → ${calc.solVol.mg} mL` : "",
        calc.caP > 0 ? `  Ca:P ratio:   ${isFinite(calc.caP) ? fmt(calc.caP, 2) : "!! (Ca ordered, P = 0)"}:1 (mass, TPN+EN)` : "",
        `──────────────────────────────`,
        inclSoluvit ? `Soluvit N:      ${calc.soluvitVol} mL/day → aqueous bag${calc.overfill > 1.001 ? ` (× Factor — delivers ${fmt(calc.soluvitVol * calc.deliveredFrac, 2)} mL)` : ""}` : "",
        inclPeditrace ? `Peditrace:      ${calc.peditrace_vol} mL/day → aqueous bag${calc.overfill > 1.001 ? ` (× Factor — delivers ${fmt(calc.peditrace_vol * calc.deliveredFrac, 2)} mL)` : ""}` : "",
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
          `    Total ${fmt(calc.enVolTotal, 2)} mL/day (${fmt(calc.enVolPerKg, 0)} mL/kg/d) · ${fmt(feedsPerDay, 1)} feeds/d${feedsIrregular || feedsOverMax ? "" : ` q${fmt(24 / feedsPerDay, 1)}h`}${isMEN ? " [MEN — not counted in fluid or nutrition]" : ""}`
        ].join("\n") : "",
        feedsIrregular || feedsOverMax ? `  !! ${feedsIrregular ? "TWO FEEDS OFF A REGULAR SCHEDULE" : `${twoFeeds ? "TWO FEEDS" : "FEEDS"} ABOVE ${D.EN_FEEDS_PER_DAY_MAX} A DAY`} — cannot be ordered` : "",
        calc.enVolPerKg > 0 ? "" : "EN: None",
        `──────────────────────────────`,
        suppVitD > 0 || suppCa > 0 || suppPO4 > 0 || suppMTV || suppFerdek > 0 ? `ENTERAL SUPPLEMENTS:` : `SUPPLEMENTS: None`,
        suppMTV ? `  Munti-vim Drop: 1 mL/day  (D3 400 IU · Vit A 2000 IU)` : "",
        suppVitD > 0 && wtKg > 0 ? `  Vit D: ${suppVitD} IU/kg/d = ${fmt(suppVitD * wtKg, 0)} IU/day` : "",
        suppCa > 0 && wtKg > 0 ? `  Ca oral (${D.SUPP_DB[suppCaType]?.label}): ${suppCa} mg/kg/d = ${fmt(suppCa * wtKg, 0)} mg/day → ${fmt(suppCa * wtKg / (D.SUPP_DB[suppCaType]?.ca_mg_per_unit || 1), 2)} tab/day` : "",
        suppPO4 > 0 && wtKg > 0 ? `  PO₄ oral (${D.SUPP_DB[suppPO4Type]?.label}): ${suppPO4} mg/kg/d = ${fmt(suppPO4 * wtKg, 1)} mg/day → ${fmt(suppPO4 * wtKg / (D.SUPP_DB[suppPO4Type]?.po4_mg_per_ml || 1), 1)} mL/day` : "",
        suppFerdek > 0 && wtKg > 0 ? `  Fe oral (${D.SUPP_DB[suppFeType]?.label}): ${suppFerdek} mg/kg/d = ${fmt(suppFerdek * wtKg, 1)} mg/day → ${fmt(suppFerdek * wtKg / (D.SUPP_DB[suppFeType]?.fe_mg_per_ml || 1), 2)} mL/day` : "",
        mineral.hasOral || mineral.hasIV ? `──────────────────────────────` : "",
        mineral.hasOral || mineral.hasIV ? `Ca · PO₄ · Ca:P (mg/kg/d elemental):` : "",
        mineral.tpnCa > 0 || mineral.tpnP > 0 ? `  TPN (IV):         Ca ${fmt(mineral.tpnCa, 0)} | P ${fmt(mineral.tpnP, 0)} | ${mineral.tpnCaP > 0 ? fmt(mineral.tpnCaP, 2) + ":1" : "—"}` : "",
        mineral.enCa > 0 || mineral.enP > 0 ? `  EN (นม):          Ca ${fmt(mineral.enCa, 0)} | P ${fmt(mineral.enP, 0)}` : "",
        mineral.hasOral ? `  Oral supplement:  Ca ${fmt(mineral.oralCa, 0)} | P ${fmt(mineral.oralP, 0)} | ${mineral.oralCaP > 0 ? fmt(mineral.oralCaP, 2) + ":1" : "—"}` : "",
        mineral.hasOral || mineral.hasIV ? `  TOTAL:            Ca ${fmt(mineral.totCa, 0)} | P ${fmt(mineral.totP, 0)} | ${mineral.totCaP > 0 ? fmt(mineral.totCaP, 2) + ":1" : "—"} (target ${tCaP[0]}–${tCaP[1]}:1)` : "",
        `──────────────────────────────`,
        `SUMMARY: Protein ${fmt(calc.proteinKg, 1)} g/kg | Energy ${fmt(calc.kcalKg, 0)} kcal/kg | GIR ${fmt(calc.gir, 1)} mg/kg/min`,
        `Na ${fmt(calc.naTotalDelivered, 1)} mEq/kg | Ca ${fmt(calc.caKg, 0)} mg/kg | P ${fmt(calc.pKg, 0)} mg/kg  (TPN+EN — see Ca·PO₄ block above for total)`,
        `══ NeoFeed · Calculator · ESPGHAN 2018/2022 · ไม่ได้บันทึก ══`
      ].filter((l) => l !== "").join("\n");
      navigator.clipboard.writeText(lines).then(() => showToast("คัดลอกผลคำนวณแล้ว")).catch(() => showToast("Copy failed — try again"));
    };
    if (incomplete.length > 0) window.NEOFEED_ASK.askThen(`${incomplete.join(", ")} ยังไม่ได้กรอก
คัดลอกผลคำนวณต่อไปหรือไม่?`, copy);
    else copy();
  } }, "คัดลอกผลคำนวณ"), missingFields.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--crit)", marginBottom: 8, lineHeight: 1.5 } }, "ยังกรอกไม่ครบ (", missingFields.length, ") — ต้องกรอก", deadVolMissing ? "ช่องเหล่านี้" : `ทุกช่องใน Step 1${centerPoint ? "" : " และ Intake / Output"}`, " ก่อน", centerPoint ? "บันทึก" : " Submit (บันทึกร่างไว้ก่อนได้)", ":", /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600 } }, missingFields.map((f) => f.label).join(" · "))), routeMissing && !ordersReadOnly && /* @__PURE__ */ React.createElement("div", { className: "route-missing-save", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, routeMissingText), noTpnUnticked && !ordersReadOnly && /* @__PURE__ */ React.createElement("div", { className: "no-tpn-unticked", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, noTpnUntickedText), growthNeed && (growthHeldForPrint && !growthSkipShown ? /* @__PURE__ */ React.createElement("div", { className: "growth-gate", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, "วันจันทร์ยังไม่มี ", growthMissingText, " — ", nurseAccount ? "พิมพ์ไม่ได้จนกว่าจะกรอกที่หน้า Growth chart" : "Submit และพิมพ์ไม่ได้จนกว่าจะกรอกที่หน้า Growth chart หรือระบุเหตุผลที่วัดไม่ได้ตอนกด Submit", !nurseAccount && !ordersReadOnly && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4 } }, /* @__PURE__ */ React.createElement("label", { htmlFor: "growth-reason-input", style: { display: "block", fontWeight: 600, marginBottom: 2 } }, "เหตุผลที่วันนี้วัดไม่ได้ (เก็บไว้กับคำสั่ง ไม่พิมพ์ลงใบสั่ง · ห้ามใส่ชื่อหรือ HN)"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      id: "growth-reason-input",
      className: "growth-reason-input",
      rows: 2,
      maxLength: 200,
      value: growthReasonTyped,
      onChange: (e) => setGrowthReasonTyped(e.target.value),
      placeholder: "เช่น ไม่ stable, on HFOV, กำลังทำหัตถการ",
      style: { width: "100%", boxSizing: "border-box", fontSize: 16, fontWeight: 400, color: "var(--ink, #000)" }
    }
  )), onOpenGrowth && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4 } }, /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", style: { minHeight: 36 }, onClick: onOpenGrowth }, "ไปกรอก Length / HC"))) : growthSkipShown ? /* @__PURE__ */ React.createElement("div", { className: "growth-gate-skip", role: "note", style: { fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, "วันนี้ไม่ได้วัด ", growthMissingText, ": ", growthSkipShown.reason, growthSkipShown !== savedGrowthSkip ? " (ยังไม่ได้บันทึก)" : "") : null), zeroVolumeBag && /* @__PURE__ */ React.createElement("div", { className: "zero-volume-bag", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, zeroVolumeText, " — บันทึก/พิมพ์ไม่ได้"), kOverMax && /* @__PURE__ */ React.createElement("div", { className: "k-over-max", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, kOverMaxText, " — บันทึก/พิมพ์ไม่ได้"), bagCannotBeMade && /* @__PURE__ */ React.createElement("div", { className: "bag-cannot-be-made", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, bagCannotBeMadeText, " — บันทึก/พิมพ์ไม่ได้"), stockAtZeroMl && /* @__PURE__ */ React.createElement("div", { className: "stock-at-zero-ml", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, stockAtZeroMlText, " — บันทึก/พิมพ์ไม่ได้"), feedsIrregular && /* @__PURE__ */ React.createElement("div", { className: "feeds-irregular", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, feedsIrregularText, " — บันทึก/พิมพ์ไม่ได้"), feedsOverMax && /* @__PURE__ */ React.createElement("div", { className: "feeds-over-max", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, feedsOverMaxText, " — บันทึก/พิมพ์ไม่ได้"), feedUnknown && /* @__PURE__ */ React.createElement("div", { className: "feed-unknown", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, feedUnknownText, " — บันทึก/พิมพ์ไม่ได้"), tpnWtOutOfRange && /* @__PURE__ */ React.createElement("div", { className: "tpn-wt-out-of-range", role: "alert", style: { fontSize: 11.5, color: "var(--crit)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, tpnWtOutOfRangeText, " — บันทึก/พิมพ์ไม่ได้ (รวมแบบร่าง)"), isDraftSaved && !dirty && /* @__PURE__ */ React.createElement("div", { className: "draft-note", style: { fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8 } }, "● บันทึกเป็นแบบร่าง", trialOrder ? "" : " — ยังพิมพ์ไม่ได้ จนกว่าจะกรอกครบและกด Submit"), !scratch && !ordersReadOnly && !nurseAccount && criticalToConfirm.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "crit-reason-box", style: { border: "1px solid var(--crit-line)", borderRadius: 6, padding: "6px 8px", marginBottom: 8 } }, /* @__PURE__ */ React.createElement("label", { htmlFor: "crit-reason-input", style: { display: "block", fontSize: 12, fontWeight: 600, color: "var(--crit)", marginBottom: 4, lineHeight: 1.4 } }, "เหตุผลยืนยันค่าวิกฤต: ", critTitlesNow.join(" · "), /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontWeight: 400 } }, "พิมพ์ลงใบสั่ง TPN · ห้ามใส่ชื่อหรือ HN")), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      id: "crit-reason-input",
      className: "crit-reason-input",
      rows: 2,
      maxLength: 300,
      value: critReasonTyped,
      onChange: (e) => setCritReasonTyped(e.target.value),
      placeholder: "เหตุผลทางคลินิก เช่น hydrops ใช้ dry weight",
      style: { width: "100%", boxSizing: "border-box", fontSize: 16 }
    }
  )), !scratch && !centerPoint && !ordersReadOnly && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn save-draft",
      style: { width: "100%", marginBottom: 8 },
      disabled: saving || pendingSave || tpnWtOutOfRange || savedStatus === "submitted" && !!savedEntryId,
      title: savedStatus === "submitted" && savedEntryId ? "Submit แล้ว — แก้ไขแล้วกด Submit อีกครั้ง" : "บันทึกไว้ก่อน แม้ยังกรอกไม่ครบ — พิมพ์ไม่ได้จนกว่าจะ Submit",
      onClick: () => saveSafely(true)
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14 }),
    " ",
    saving ? "กำลังบันทึก..." : "Save draft (บันทึกร่าง)"
  ), figuresMissing && !scratch && !ordersReadOnly && !nurseIoOnly && /* @__PURE__ */ React.createElement("div", { className: "sticker-figures-missing", style: { fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8 } }, "ยังไม่มีตัวเลขสติกเกอร์ — กด Submit อีกครั้ง"), (nurseSubmitRefused || nurseHeldOrder) && /* @__PURE__ */ React.createElement("div", { className: "nurse-doctor-submits", role: "note", style: { fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, NURSE_SUBMIT_TEXT), revisingForRoom && !nurseIoOnly && /* @__PURE__ */ React.createElement("div", { className: "revise-phone-note", style: { fontSize: 11.5, color: "var(--warn-ink)", fontWeight: 600, marginBottom: 8, lineHeight: 1.5 } }, growthStop && !dirty && !calcMoved && !dosingWeightChanged && uncoveredCritical.length === 0 ? "Submit แล้ว — ใส่เหตุผลแล้วจะเป็นฉบับใหม่ ตัวเลขเท่าเดิม โทรแจ้งห้อง TPN ด้วย" : "Submit แล้ว — แก้ไขแล้วกด Submit อีกครั้ง และโทรแจ้งห้อง TPN ด้วย"), !centerPoint && !scratch && printable && !trialOrder && redAlertTitles.length > 0 && /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "print-ack",
      role: "group",
      "aria-label": "ติ๊กรับทราบค่าวิกฤตก่อนพิมพ์",
      style: { border: "1px solid var(--crit-line)", borderRadius: 6, padding: "6px 8px", marginBottom: 8, fontSize: 12 }
    },
    /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, color: "var(--crit)", marginBottom: 4 } }, "รับทราบค่าวิกฤตก่อนพิมพ์ (", redAlertTitles.length - unackedRed.length, "/", redAlertTitles.length, ")"),
    redAlertTitles.map((t) => /* @__PURE__ */ React.createElement("label", { key: t, style: { display: "flex", gap: 6, alignItems: "flex-start", lineHeight: 1.4, cursor: "pointer" } }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: ackedNow.includes(t), onChange: () => togglePrintAck(t) }), /* @__PURE__ */ React.createElement("span", null, t)))
  ), !scratch && !ordersReadOnly && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn primary",
      style: { width: "100%" },
      disabled: saving || missingFields.length > 0 || routeMissing || noTpnUnticked || zeroVolumeBag || kOverMax || bagOverBottle || bagOverfull || stockAtZeroMl || feedsOverMax || feedsIrregular || feedUnknown || tpnWtOutOfRange || pendingSave || !centerPoint && published && !dirty && orderSettled && !figuresMissing && !growthStop || nurseIoOnly && !dirty,
      onClick: () => saveSafely(false)
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 14, color: "#fff" }),
    " ",
    saving ? "กำลังบันทึก..." : centerPoint ? "บันทึก" : "Submit"
  ), D.ENABLE_PUBLISH_GATE && !centerPoint && !scratch && !ordersReadOnly && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn primary",
      style: { width: "100%", marginTop: 8 },
      disabled: !savedEntryId || published || publishing || !printable,
      onClick: handlePublish
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 14, color: "#fff" }),
    publishing ? "กำลังส่ง..." : published ? "ส่งแล้ว" : "Submit"
  ), savedEntryId && !pendingSave && onDelete && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { width: "100%", marginTop: 8, color: "var(--crit)", borderColor: "var(--crit-line)" },
      onClick: handleDelete
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "trash", size: 14, color: "var(--crit)" }),
    " ลบบันทึกนี้"
  ))))), printReady && !centerPoint && !scratch && /* @__PURE__ */ React.createElement(
    PrintOrderForm,
    {
      printAcks: redAlertTitles.map((t) => ({ title: t, ticked: ackedNow.includes(t) })),
      targets: { na: tNa, k: tK, ca: tCa, p: tP, mg: tMg, source: tileRef },
      savedMeta,
      critOverride,
      orderChanges: previousReal ? orderChanges : null,
      previousDol: previousReal ? D.entryDol(patient, previousReal) : null,
      noTpnSheet,
      patient,
      dol,
      wtG,
      wtKg,
      curWtG,
      usingBirthWeight,
      tpnWtManual,
      autoWtG,
      route,
      orderDate: editEntry?.ts || logDate || newOrderDate,
      dexPct,
      totalTPN_mL,
      entryId: savedEntryId,
      published: D.ENABLE_PUBLISH_GATE ? published : true,
      aaPerKg,
      lipidPerKg,
      lipidDripHours,
      naCl,
      naAcet,
      glycophosP,
      kCl,
      k2hpo4,
      mgPerKg,
      caPerKg,
      inclSoluvit,
      inclPeditrace,
      znPerKg,
      inclAddamel,
      heparinUmL,
      calc,
      suppVitD,
      suppCa,
      suppCaType,
      suppPO4,
      suppPO4Type,
      suppMTV,
      suppFerdek,
      suppFeType,
      mineral
    }
  ));
}
function ElecRow({ label, note, values, current, onSelect, wtKg, unit = "mEq/kg", solVol }) {
  const active = current > 0;
  return /* @__PURE__ */ React.createElement("div", { style: {
    display: "grid",
    gridTemplateColumns: "140px 1fr auto",
    gap: 10,
    alignItems: "center",
    padding: "8px 0",
    borderBottom: "1px dashed var(--line-2)"
  } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink)", fontWeight: 500 } }, label), note && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--ink-3)" } }, note)), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" } }, /* @__PURE__ */ React.createElement(
    "button",
    {
      className: `preset-chip${current === 0 ? " active" : ""}`,
      style: { fontSize: 11, padding: "3px 9px", opacity: current === 0 ? 1 : 0.5 },
      onClick: () => onSelect(0)
    },
    "—"
  ), values.map((v) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: v,
      className: `preset-chip${current === v ? " active" : ""}`,
      style: { fontSize: 11, padding: "3px 9px" },
      onClick: () => onSelect(current === v ? 0 : v)
    },
    v
  )), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10, color: "var(--ink-3)", marginLeft: 2 } }, unit)), /* @__PURE__ */ React.createElement("div", { style: { textAlign: "right", minWidth: 90 } }, active ? /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 12, fontWeight: 600, color: "var(--ink)" } }, "= ", fmt(current * wtKg, 1), " ", /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10, color: "var(--ink-3)" } }, unit.replace("/kg", ""), "/d")), solVol > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--brand-2)", fontWeight: 600 } }, "→ ", solVol, " mL/day")) : /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-4)" } }, "—")));
}
function PresetChips({ values, current, onSelect, suffix = "" }) {
  return /* @__PURE__ */ React.createElement("div", { className: "preset-chips" }, values.map((v) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: v,
      className: `preset-chip${current === v ? " active" : ""}`,
      onClick: () => onSelect(v)
    },
    v,
    suffix
  )));
}
function CaPRow({ label, ca, p, ratio, highlight, total }) {
  const dim = ca === 0 && p === 0;
  return /* @__PURE__ */ React.createElement("div", { style: {
    display: "grid",
    gridTemplateColumns: "1.3fr 1fr 1fr 0.9fr",
    gap: 6,
    padding: "8px 10px",
    alignItems: "baseline",
    borderTop: "1px solid var(--line-2)",
    background: total ? "var(--surface)" : highlight ? "var(--bg-2)" : "transparent",
    fontWeight: total ? 600 : 400
  } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11.5, color: total ? "var(--brand-2)" : "var(--ink-3)" } }, label), /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontSize: 12.5, textAlign: "right", color: dim ? "var(--ink-4)" : "var(--ink)" } }, fmt(ca, 0)), /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontSize: 12.5, textAlign: "right", color: dim ? "var(--ink-4)" : "var(--ink)" } }, fmt(p, 0)), /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontSize: 12.5, textAlign: "right", color: dim ? "var(--ink-4)" : "var(--ink)" } }, ratio === null ? "—" : ratio > 0 ? `${fmt(ratio, 2)}` : "—"));
}
function StepBody({ open, children }) {
  return /* @__PURE__ */ React.createElement("div", { className: `accordion-body${open ? " open" : ""}` }, /* @__PURE__ */ React.createElement("div", { className: "accordion-inner" }, children));
}
function TwoCol({ children }) {
  return /* @__PURE__ */ React.createElement("div", { className: "two-col", style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) 280px", gap: 14 } }, children);
}
function KcalBar({ cho, pro, fat }) {
  return /* @__PURE__ */ React.createElement("div", { style: { height: 22, borderRadius: 6, overflow: "hidden", display: "flex", border: "1px solid var(--line)" } }, /* @__PURE__ */ React.createElement("div", { style: { width: `${cho}%`, background: "oklch(75% 0.13 80)" } }), /* @__PURE__ */ React.createElement("div", { style: { width: `${pro}%`, background: "oklch(55% 0.13 155)" } }), /* @__PURE__ */ React.createElement("div", { style: { width: `${fat}%`, background: "oklch(60% 0.11 25)" } }));
}
function KcalLegend({ color, label, pct, target }) {
  return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--ink-3)" } }, /* @__PURE__ */ React.createElement("span", { style: { width: 10, height: 10, background: color, borderRadius: 2 } }), label), /* @__PURE__ */ React.createElement("div", { style: { fontFamily: "IBM Plex Mono, monospace", fontWeight: 500, fontSize: 16, marginTop: 2 } }, fmt(pct, 0), "%"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)" } }, target));
}
const BM_ASSUMED_FEEDS = { BM_20: false, BM_HMF_24: true, FBM_INF_MIX: true, BM_PFP_22: false, BM_PFP_24: false, BM_PFP_27: false };
function WorkVal({ k, v, d = 2, t }) {
  return /* @__PURE__ */ React.createElement("span", { className: "num", "data-v": k }, t ?? fmt(v, d));
}
function MilkAssumption({ keys }) {
  const bmKeys = keys.filter((k) => k in BM_ASSUMED_FEEDS);
  const donor = keys.includes("DONOR_BM") ? D.EN_DB.DONOR_BM : null;
  if (bmKeys.length === 0 && !donor) return null;
  const bm = D.EN_DB.BM_20, bmh = D.EN_DB.BM_HMF_24;
  const hmfG = D.EN_HMF_PROTEIN_G_PER_DOSE;
  const hmfKcal = D.EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN.kcal * hmfG;
  const quiet = { color: "var(--ink-3)" };
  return /* @__PURE__ */ React.createElement("div", { className: "en-milk-assumption", "data-rule": "CR-U-BREASTMILK", style: {
    marginTop: 8,
    paddingTop: 6,
    borderTop: "1px dashed var(--line-2)",
    fontSize: 11,
    color: "var(--ink-2)",
    lineHeight: 1.5
  } }, bmKeys.length > 0 && /* @__PURE__ */ React.createElement("div", null, "นมแม่ที่ใช้คำนวณ ต่อ 100 mL: protein ", /* @__PURE__ */ React.createElement(WorkVal, { k: "bm.pro", v: bm.pro }), " g · ", /* @__PURE__ */ React.createElement(WorkVal, { k: "bm.kcal", v: bm.kcal, d: 1 }), " kcal", /* @__PURE__ */ React.createElement("span", { style: quiet }, " · ", bm.source)), donor && /* @__PURE__ */ React.createElement("div", null, "Donor milk ที่ใช้คำนวณ ต่อ 100 mL: true protein ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dbm.pro", v: donor.pro }), " g · ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dbm.kcal", v: donor.kcal, d: 1 }), " kcal", /* @__PURE__ */ React.createElement("span", { style: quiet }, " · ", donor.source)), bmKeys.some((k) => BM_ASSUMED_FEEDS[k]) && /* @__PURE__ */ React.createElement("div", null, "HMF ที่เติมต่อ 100 mL: protein +", /* @__PURE__ */ React.createElement(WorkVal, { k: "hmf.pro", v: hmfG }), " g · +", /* @__PURE__ */ React.createElement(WorkVal, { k: "hmf.kcal", v: hmfKcal, d: 1 }), " kcal รวมเป็น ", /* @__PURE__ */ React.createElement(WorkVal, { k: "bmhmf.pro", v: bmh.pro }), " g · ", /* @__PURE__ */ React.createElement(WorkVal, { k: "bmhmf.kcal", v: bmh.kcal, d: 1 }), " kcal", /* @__PURE__ */ React.createElement("span", { style: quiet }, " · ", bmh.source.replace(/^BM_20 \+ /, ""))), bmKeys.includes("FBM_INF_MIX") && /* @__PURE__ */ React.createElement("div", { style: quiet }, D.EN_DB.FBM_INF_MIX.note), /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600 } }, bmKeys.length > 0 ? "นมแม่จริงแต่ละคนมีโปรตีนและพลังงานไม่เท่ากัน ค่านี้มาจากแหล่งอ้างอิง ไม่ได้วัดจากนมของแม่คนนี้" : "Donor milk แต่ละ pool มีโปรตีนและพลังงานไม่เท่ากัน ค่านี้มาจากแหล่งอ้างอิง ไม่ได้วัดจากนมขวดนี้"));
}
const WORKING_LINES = [["gir", "GIR"], ["osm", "Osmolarity"], ["kcal", "Energy"], ["protein", "Protein"]];
function ShowWorking(props) {
  const [open, setOpen] = useState(() => /* @__PURE__ */ new Set());
  const flip = (id) => setOpen((s) => {
    const next = new Set(s);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  return /* @__PURE__ */ React.createElement("div", { className: "calc-working", style: { display: "flex", flexDirection: "column", gap: 6 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)" } }, "ที่มาของตัวเลข"), WORKING_LINES.map(([id, label]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: id,
      type: "button",
      className: `btn sm working-toggle${open.has(id) ? " on" : ""}`,
      "data-working": id,
      "aria-expanded": open.has(id),
      onClick: () => flip(id)
    },
    label,
    " ",
    /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true" }, open.has(id) ? "▲" : "▼")
  ))), WORKING_LINES.filter(([id]) => open.has(id)).map(([id]) => /* @__PURE__ */ React.createElement(WorkingPanel, { key: id, id, ...props })));
}
function WorkRow({ label, children }) {
  return /* @__PURE__ */ React.createElement("div", { style: { display: "grid", gridTemplateColumns: "84px minmax(0, 1fr)", gap: 8 } }, /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)" } }, label), /* @__PURE__ */ React.createElement("span", null, children));
}
function WorkingPanel({ id, calc, route, wtG, dol, dexPct, aaPerKg, feeds, tGir, tKcal, tPro, useEN, vsLimit }) {
  const en = calc.en;
  const given = feeds.filter((f) => f.mlPerDay > 0);
  const noBag = !(calc.totalTPN_mL > 0);
  const aboutFeed = (key) => {
    const row = D.EN_DB[key];
    if (!row) return `${key}: not in the feed list`;
    return `${row.label} · ${row.unsourced ? "No source" : `Source: ${row.source}`}${key in BM_ASSUMED_FEEDS || key === "DONOR_BM" ? " (CR-U-BREASTMILK)" : ""}`;
  };
  const band = useEN ? `เป้าหมาย enteral เพราะนมที่นับได้ถึง ${D.FULL_EN_ML_KG} mL/kg/d หรือให้ energy และ protein ถึง ${D.FULL_EN_NEEDS_FRACTION * 100}% ของเป้า enteral (CR-U-SWITCH)` : `เป้าหมาย PN ของ DOL ${dol} (CR-U-SWITCH)`;
  const kgRow = /* @__PURE__ */ React.createElement(React.Fragment, null, "kg = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "wtG", v: wtG, d: 0 }), " g ÷ 1,000, TPN calc. weight (CR-U-DOSING-WEIGHT)");
  const feedRow = (n, unit, total, k) => {
    if (given.length === 0) return /* @__PURE__ */ React.createElement(React.Fragment, null, "ไม่มีนม: ", /* @__PURE__ */ React.createElement(WorkVal, { k, v: total }), " ", unit);
    if (calc.isMEN) return /* @__PURE__ */ React.createElement(React.Fragment, null, "นม MEN (trophic) ", /* @__PURE__ */ React.createElement(WorkVal, { k: "enGiven", v: calc.enVolTotal, d: 1 }), " mL/day ไม่นับในค่ารวม: นับ ", /* @__PURE__ */ React.createElement(WorkVal, { k, v: total }), " ", unit);
    if (given.length === 1) return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(WorkVal, { k: "enMl", v: calc.enCounted, d: 1 }), " mL × ", /* @__PURE__ */ React.createElement(WorkVal, { k: "enPer100", v: en[n] }), " ", unit, "/100 mL ÷ 100 = ", /* @__PURE__ */ React.createElement(WorkVal, { k, v: total }), " ", unit, " · ", aboutFeed(given[0].key));
    return /* @__PURE__ */ React.createElement(React.Fragment, null, given.map((f, i) => {
      const per100 = D.EN_DB[f.key]?.[n] ?? 0;
      return /* @__PURE__ */ React.createElement("div", { key: i }, "Feed ", i + 1, ": ", /* @__PURE__ */ React.createElement(WorkVal, { k: `enMl${i + 1}`, v: f.mlPerDay, d: 1 }), " mL × ", /* @__PURE__ */ React.createElement(WorkVal, { k: `enPer100_${i + 1}`, v: per100 }), " ", unit, "/100 mL ÷ 100 = ", /* @__PURE__ */ React.createElement(WorkVal, { k: `${k}${i + 1}`, v: f.mlPerDay * per100 / 100 }), " ", unit, " · ", aboutFeed(f.key));
    }), /* @__PURE__ */ React.createElement("div", null, "รวม ", /* @__PURE__ */ React.createElement(WorkVal, { k, v: total }), " ", unit));
  };
  const box = {
    padding: "8px 10px",
    background: "var(--bg-2)",
    borderRadius: 6,
    fontSize: 11.5,
    color: "var(--ink-2)",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    lineHeight: 1.45
  };
  const title = { fontWeight: 600, color: "var(--ink)" };
  if (id === "gir") return /* @__PURE__ */ React.createElement("div", { className: "working-panel", "data-working": "gir", style: box }, /* @__PURE__ */ React.createElement("div", { style: title }, "GIR = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "result", t: vsLimit(calc.gir, D.GIR_HARD_HI, 1) }), " mg/kg/min"), /* @__PURE__ */ React.createElement(WorkRow, { label: "สูตร" }, "GIR (mg/kg/min) = dextrose (g/day) × 1,000 ÷ (1,440 × kg)"), /* @__PURE__ */ React.createElement(WorkRow, { label: "ค่าที่ใช้" }, "dextrose = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "tpnMl", v: calc.totalTPN_mL }), " mL ที่ให้จริง × ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dexPct", v: dexPct }), " % ÷ 100 = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dexG", v: calc.dexG }), " g/day · ", kgRow), /* @__PURE__ */ React.createElement(WorkRow, { label: "แปลงหน่วย" }, "g → mg × 1,000 · ต่อวัน → ต่อนาที ÷ 1,440 · ไม่นับ dead space เพราะไม่ถึงตัวเด็ก (CR-U-FACTOR)"), /* @__PURE__ */ React.createElement(WorkRow, { label: "เกณฑ์" }, "ปกติ ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.lo", v: tGir[0] }), "–", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hi", v: tGir[1] }), " นอกช่วงเป็นสีเหลือง · เกิน ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hard", v: D.GIR_HARD_HI }), " เป็น critical · CR-GIR-MAX · CR-U-GIR", noBag && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ไม่มีถุง TPN วันนี้ เลยไม่ตรวจ GIR")));
  if (id === "osm") {
    const o = calc.osmIn || {};
    const caMeq = (o.caMgPerL || 0) / 20;
    const peripheral = route !== "central";
    return /* @__PURE__ */ React.createElement("div", { className: "working-panel", "data-working": "osm", style: box }, /* @__PURE__ */ React.createElement("div", { style: title }, "Osmolarity = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "result", v: calc.osm, d: 0 }), " mOsm/L"), /* @__PURE__ */ React.createElement(WorkRow, { label: "สูตร" }, "mOsm/L = 50 × dextrose % + 100 × AA % + 2 × Na + 2 × K + 1.4 × Ca + 1 × Mg (Na K Ca Mg เป็น mEq/L)"), /* @__PURE__ */ React.createElement(WorkRow, { label: "ค่าที่ใช้" }, "dextrose ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dexPct", v: o.dexPct }), " % → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "t.dex", v: 50 * o.dexPct, d: 1 }), " · AA ", /* @__PURE__ */ React.createElement(WorkVal, { k: "aaPct", v: o.aaPct }), " % → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "t.aa", v: 100 * o.aaPct, d: 1 }), " · Na ", /* @__PURE__ */ React.createElement(WorkVal, { k: "na", v: o.naMeqPerL, d: 1 }), " mEq/L → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "t.na", v: 2 * o.naMeqPerL, d: 1 }), " · K ", /* @__PURE__ */ React.createElement(WorkVal, { k: "k", v: o.kMeqPerL, d: 1 }), " mEq/L → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "t.k", v: 2 * o.kMeqPerL, d: 1 }), " · Ca ", /* @__PURE__ */ React.createElement(WorkVal, { k: "caMg", v: o.caMgPerL, d: 0 }), " mg/L = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "caMeq", v: caMeq, d: 1 }), " mEq/L → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "t.ca", v: 1.4 * caMeq, d: 1 }), " · Mg ", /* @__PURE__ */ React.createElement(WorkVal, { k: "mgMg", v: (o.mgMeqPerL || 0) * D.MG_MG_PER_MEQ, d: 1 }), " mg/L = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "mg", v: o.mgMeqPerL }), " mEq/L → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "t.mg", v: o.mgMeqPerL, d: 1 })), /* @__PURE__ */ React.createElement(WorkRow, { label: "แปลงหน่วย" }, "AA % = AA g ÷ mL ที่ให้จริง × 100 · Na Ca Mg ต่อลิตร = ต่อ kg × kg ÷ ลิตรที่ให้จริง (mL ÷ 1,000) · K = K ในถุง ÷ ลิตรของถุงที่เตรียม ได้ค่าเท่ากัน · Ca mg ÷ 20 = mEq · Mg mg ÷ ", fmt(D.MG_MG_PER_MEQ, 2), " = mEq"), /* @__PURE__ */ React.createElement(WorkRow, { label: "เกณฑ์" }, peripheral ? /* @__PURE__ */ React.createElement(React.Fragment, null, route === "peripheral" ? "peripheral" : "ยังไม่เลือก route เลยตรวจแบบ peripheral", ": ตั้งแต่ ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hard", v: D.OSM_PERIPHERAL_MAX, d: 0 }), " mOsm/L ขึ้นไปเป็น critical ตัดสินจากเลขจำนวนเต็มที่พิมพ์") : /* @__PURE__ */ React.createElement(React.Fragment, null, "central: ไม่มีเพดาน"), " ", "· CR-OSM-PERIPH · CR-U-OSM", noBag && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ไม่มีถุง TPN วันนี้")));
  }
  if (id === "kcal") return /* @__PURE__ */ React.createElement("div", { className: "working-panel", "data-working": "kcal", style: box }, /* @__PURE__ */ React.createElement("div", { style: title }, "Energy = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "result", t: vsLimit(calc.kcalKg, D.KCAL_HARD_HI, 0) }), " kcal/kg/d"), /* @__PURE__ */ React.createElement(WorkRow, { label: "สูตร" }, "kcal/kg/d = (3.4 × dextrose g + 4 × AA g + ", D.LIPID_IV_KCAL_PER_G, " × lipid g + kcal จากนม) ÷ kg"), /* @__PURE__ */ React.createElement(WorkRow, { label: "ค่าที่ใช้" }, "dextrose ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dexG", v: calc.dexG }), " g → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "dexKcal", v: calc.dexKcal, d: 1 }), " kcal · AA ", /* @__PURE__ */ React.createElement(WorkVal, { k: "aaG", v: calc.aaG }), " g → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "aaKcal", v: calc.aaKcal, d: 1 }), " kcal · 20% lipid ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lipidG", v: calc.lipidG }), " g → ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lipidKcal", v: calc.lipidKcal, d: 1 }), " kcal"), /* @__PURE__ */ React.createElement(WorkRow, { label: "นม" }, feedRow("kcal", "kcal", calc.enKcal, "enKcal")), /* @__PURE__ */ React.createElement(WorkRow, { label: "แปลงหน่วย" }, "นมคิดต่อ 100 mL เลย ÷ 100 · ", kgRow, " · CR-U-ENERGY"), /* @__PURE__ */ React.createElement(WorkRow, { label: "เกณฑ์" }, /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.lo", v: tKcal[0] }), "–", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hi", v: tKcal[1] }), " kcal/kg/d, ", band, " · เกิน ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hard", v: D.KCAL_HARD_HI, d: 0 }), " เป็น critical · CR-TGT-KCAL · CR-KCAL-MAX"));
  return /* @__PURE__ */ React.createElement("div", { className: "working-panel", "data-working": "protein", style: box }, /* @__PURE__ */ React.createElement("div", { style: title }, "Protein = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "result", t: vsLimit(calc.proteinKg, D.PROTEIN_HARD_HI, 1) }), " g/kg/d"), /* @__PURE__ */ React.createElement(WorkRow, { label: "สูตร" }, "g/kg/d = (AA g + protein จากนม g) ÷ kg"), /* @__PURE__ */ React.createElement(WorkRow, { label: "ค่าที่ใช้" }, "AA ", /* @__PURE__ */ React.createElement(WorkVal, { k: "aaPerKg", v: aaPerKg }), " g/kg/d × ", /* @__PURE__ */ React.createElement(WorkVal, { k: "wtG", v: wtG, d: 0 }), " g ÷ 1,000 = ", /* @__PURE__ */ React.createElement(WorkVal, { k: "aaG", v: calc.aaG }), " g"), /* @__PURE__ */ React.createElement(WorkRow, { label: "นม" }, feedRow("pro", "g", calc.enProteinG, "enProG")), /* @__PURE__ */ React.createElement(WorkRow, { label: "แปลงหน่วย" }, "นมคิดต่อ 100 mL เลย ÷ 100 · ", kgRow), /* @__PURE__ */ React.createElement(WorkRow, { label: "เกณฑ์" }, /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.lo", v: tPro[0] }), "–", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hi", v: tPro[1] }), " g/kg/d, ", band, " · เกิน ", /* @__PURE__ */ React.createElement(WorkVal, { k: "lim.hard", v: D.PROTEIN_HARD_HI }), " เป็น critical นับ TPN กับนมรวมกัน · CR-TGT-PROTEIN · CR-PROTEIN-MAX"));
}
function PrintOrderForm({
  patient,
  dol,
  wtG,
  wtKg,
  curWtG,
  usingBirthWeight,
  tpnWtManual,
  autoWtG,
  route,
  orderDate,
  dexPct,
  totalTPN_mL,
  entryId,
  aaPerKg,
  lipidPerKg,
  lipidDripHours,
  naCl,
  naAcet,
  glycophosP,
  kCl,
  k2hpo4,
  mgPerKg,
  caPerKg,
  inclSoluvit,
  inclPeditrace,
  znPerKg,
  inclAddamel,
  heparinUmL,
  calc,
  suppVitD,
  suppCa,
  suppCaType,
  suppPO4,
  suppPO4Type,
  suppMTV,
  suppFerdek,
  suppFeType,
  mineral,
  published,
  targets,
  savedMeta,
  critOverride,
  orderChanges,
  previousDol,
  noTpnSheet,
  printAcks = []
}) {
  const rng = (r) => r ? `${r[0]}–${r[1]}` : "—";
  const caPBand = D.ruleTablesFor(patient).TARGETS.caP(dol, wtG, patient?.bw, patient?.ga);
  const tgtNote = targets ? `NeoFeed target DOL ${dol} · ${targets.source}` : "";
  const savedAtLabel = savedAtLabelOf(savedMeta?.at);
  const f = (n, d = 1) => isFinite(n) && n > 0 ? D.displayNum(n, d) : "—";
  const printLipidPump = D.pumpRate(calc.lipidBagVol, lipidDripHours || 24);
  const f0 = (n) => f(n, 0);
  const fSigned = (n, d = 1) => D.displayNum(n, d);
  const normalizedOrderDate = D.normalizeDateStr(orderDate) || D.todayLocal();
  const orderDateLabel = (/* @__PURE__ */ new Date(`${normalizedOrderDate}T12:00:00`)).toLocaleDateString("th-TH", { year: "numeric", month: "2-digit", day: "2-digit" });
  const printedAt = (/* @__PURE__ */ new Date()).toLocaleDateString("th-TH", { year: "numeric", month: "2-digit", day: "2-digit" });
  const chk = (v) => v ? "☑" : "☐";
  const td = { border: "1px solid #999", padding: "1.5px 6px", verticalAlign: "top", fontSize: 10 };
  const tdr = { ...td, textAlign: "right" };
  const tdh = { ...td, background: "#f0f0f0", fontWeight: 600, textAlign: "center" };
  const tdGroup = { ...td, fontWeight: 700, background: "#fafafa" };
  const tdRx = (on) => on ? { ...td, fontWeight: 700 } : { ...td, color: "#555" };
  const plain = { fontWeight: 400 };
  const note = { fontSize: 9, color: "#555", fontWeight: 400 };
  const bag = totalTPN_mL > 0;
  const aaKey = calc.aaStockKey || "aminoven10";
  const orals = [
    suppMTV && /* @__PURE__ */ React.createElement("span", { key: "mtv" }, chk(true), " Munti-vim Drop ", /* @__PURE__ */ React.createElement("strong", null, "1"), " mL/day"),
    suppVitD > 0 && /* @__PURE__ */ React.createElement("span", { key: "vd" }, chk(true), " Vitamin D drops ", /* @__PURE__ */ React.createElement("strong", null, suppVitD), " IU/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f0(suppVitD * (wtKg || 0))), " IU/day"),
    suppCa > 0 && /* @__PURE__ */ React.createElement("span", { key: "ca" }, chk(true), " Ca oral (", D.SUPP_DB[suppCaType]?.label, ") ", /* @__PURE__ */ React.createElement("strong", null, suppCa), " mg/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f0(suppCa * (wtKg || 0))), " mg → ", f(suppCa * (wtKg || 0) / (D.SUPP_DB[suppCaType]?.ca_mg_per_unit || 1), 2), " tab/day"),
    suppPO4 > 0 && /* @__PURE__ */ React.createElement("span", { key: "po4" }, chk(true), " PO₄ oral (", D.SUPP_DB[suppPO4Type]?.label, ") ", /* @__PURE__ */ React.createElement("strong", null, suppPO4), " mg/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f0(suppPO4 * (wtKg || 0))), " mg → ", f(suppPO4 * (wtKg || 0) / (D.SUPP_DB[suppPO4Type]?.po4_mg_per_ml || 1), 1), " mL/day"),
    suppFerdek > 0 && /* @__PURE__ */ React.createElement("span", { key: "fe" }, chk(true), " Fe oral (", D.SUPP_DB[suppFeType]?.label, ") ", /* @__PURE__ */ React.createElement("strong", null, suppFerdek), " mg/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f(suppFerdek * (wtKg || 0), 1)), " mg → ", f(suppFerdek * (wtKg || 0) / (D.SUPP_DB[suppFeType]?.fe_mg_per_ml || 1), 2), " mL/day")
  ].filter(Boolean);
  const AA_CHOICES = [
    ["aminoven10", "10% Aminoven infant / PED AMINE"],
    [null, "10% Amiparen"],
    [null, "8% Aminoleban"],
    [null, "7% Nephrosteril"],
    ["aminoplasmal15", "15% Aminoplasmal"]
  ];
  const inCritBox = !!critOverride || printAcks.length > 0;
  const signRow = /* @__PURE__ */ React.createElement("div", { className: "print-sign", style: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "4px 12px",
    marginTop: inCritBox ? 18 : 14,
    flexWrap: inCritBox ? "wrap" : void 0
  } }, /* @__PURE__ */ React.createElement("div", null, "แพทย์ ", /* @__PURE__ */ React.createElement("span", { className: "print-doctor" }, ".............................................................."), " (ลงนาม)"), inCritBox && /* @__PURE__ */ React.createElement("div", { className: "print-sign-id" }, "NeoFeed ID: ", /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 700 } }, patient?.sessionId || "—"), " · ", noTpnSheet ? "วันที่สั่ง" : "วันที่ให้ TPN", ": ", /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 700 } }, orderDateLabel)), /* @__PURE__ */ React.createElement("div", null, "รหัส ................................"));
  return (
    // data-session-id and data-entry-id name the order on this sheet, so the
    // ward's Print ทั้งหมด can check each sheet it collects is the order it
    // opened (app.jsx CalculatorView) before it goes into the one print job.
    /* @__PURE__ */ React.createElement("div", { id: "print-form", "data-session-id": patient?.sessionId || "", "data-entry-id": entryId || "", style: { position: "relative", fontFamily: "'IBM Plex Sans','Sarabun',serif", fontSize: 10.5, color: "#000", padding: "0 2mm", display: "none" } }, !published && /* @__PURE__ */ React.createElement("div", { "aria-hidden": "true", style: {
      position: "absolute",
      top: "45%",
      left: "50%",
      transform: "translate(-50%, -50%) rotate(-30deg)",
      fontSize: 44,
      fontWeight: 800,
      color: "rgba(200,0,0,0.28)",
      letterSpacing: 4,
      whiteSpace: "nowrap",
      pointerEvents: "none",
      zIndex: 10
    } }, "รอผลแลป"), (savedMeta?.revision || 1) > 1 && /* @__PURE__ */ React.createElement("div", { className: "print-revision", style: {
      position: "absolute",
      top: "4mm",
      right: "6mm",
      border: "1.5px solid #000",
      padding: "1px 6px",
      fontWeight: 700,
      fontSize: 11
    } }, "Revision · ฉบับที่ ", savedMeta.revision), /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", borderBottom: "2px solid #000", paddingBottom: 4, marginBottom: 3 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, fontSize: 13 } }, noTpnSheet ? "NO TPN — ORAL / STOP ORDER" : "PEDIATRIC PARENTERAL NUTRITION ORDER FORM"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11 } }, "กลุ่มงานเภสัชกรรม ร.พ.จุฬาลงกรณ์")), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", marginBottom: 4, fontSize: 10.5 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { width: "45%" } }, "ชื่อ: ", /* @__PURE__ */ React.createElement("strong", null, D.patientName(patient) || "—"), patient?.twinSuffix && /* @__PURE__ */ React.createElement("strong", null, " (Twin ", patient.twinSuffix, ")")), /* @__PURE__ */ React.createElement("td", { style: { width: "30%" } }, "NeoFeed ID: ", /* @__PURE__ */ React.createElement("strong", null, patient?.sessionId || "—")), /* @__PURE__ */ React.createElement("td", null, noTpnSheet ? /* @__PURE__ */ React.createElement(React.Fragment, null, "วันที่สั่ง: ", /* @__PURE__ */ React.createElement("strong", null, orderDateLabel)) : /* @__PURE__ */ React.createElement(React.Fragment, null, "วันที่ให้ TPN: ", /* @__PURE__ */ React.createElement("strong", null, orderDateLabel)))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { rowSpan: 3, style: { verticalAlign: "top" } }, /* @__PURE__ */ React.createElement("div", { className: "print-sticker-box", style: {
      width: "calc(62mm / var(--print-zoom, 1))",
      height: "calc(21mm / var(--print-zoom, 1))",
      border: "1px dashed #555",
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      color: "#888",
      fontSize: 10,
      lineHeight: 1.3
    } }, /* @__PURE__ */ React.createElement("div", null, "เขียนหรือติดสติกเกอร์"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 9 } }, "HN · AN"))), /* @__PURE__ */ React.createElement("td", { colSpan: 2 }, "อายุ: DOL ", /* @__PURE__ */ React.createElement("strong", null, dol), "   ตึก: ", /* @__PURE__ */ React.createElement("strong", null, D.bedLabelOf(patient?.currentBed) || "—"), "  Weight for calculation: ", /* @__PURE__ */ React.createElement("strong", null, f(wtKg, 2)), " Kg", usingBirthWeight && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 9, color: "#555" } }, " (birth weight — current ", curWtG, "g not yet regained)"), tpnWtManual && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 9, color: "#555" } }, " (กำหนดเอง — current ", curWtG, "g, อัตโนมัติ ", autoWtG, "g)"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: 2 }, "โรค: ", /* @__PURE__ */ React.createElement("strong", null, patient?.diagnosis || "—"), "   Indication for PN: ", /* @__PURE__ */ React.createElement("strong", null, patient?.pnIndication || "—"), /* @__PURE__ */ React.createElement("br", null), patient?.liverDysfunction ? /* @__PURE__ */ React.createElement("strong", null, "☑ Liver Dysfunction") : /* @__PURE__ */ React.createElement(React.Fragment, null, "☐ Liver Dysfunction"), "  ", patient?.renalDysfunction ? /* @__PURE__ */ React.createElement("strong", null, "☑ Renal Dysfunction") : /* @__PURE__ */ React.createElement(React.Fragment, null, "☐ Renal Dysfunction"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: 2, className: "print-route" }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 6 } }, /* @__PURE__ */ React.createElement("div", null, "Route of Delivery:"), " ", noTpnSheet ? /* @__PURE__ */ React.createElement("div", null, "— (No TPN)") : /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", null, route === "peripheral" ? /* @__PURE__ */ React.createElement("strong", null, "☑ Peripheral") : /* @__PURE__ */ React.createElement(React.Fragment, null, "☐ Peripheral"), " (<", D.OSM_PERIPHERAL_MAX, " mOsm/L)"), " ", /* @__PURE__ */ React.createElement("div", null, route === "central" ? /* @__PURE__ */ React.createElement("strong", null, "☑ Central") : /* @__PURE__ */ React.createElement(React.Fragment, null, "☐ Central")))))))), noTpnSheet ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "print-no-tpn print-tpn-stopped", style: { fontWeight: 700, border: "1.5px solid #000", padding: "4px 8px", margin: "4px 0", fontSize: 11 } }, "TPN stopped today"), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", marginTop: 4, fontSize: 10 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...td, fontWeight: 700 } }, "8. Other"), /* @__PURE__ */ React.createElement("td", { style: td }, orals.length === 0 ? "—" : orals.map((o, i) => /* @__PURE__ */ React.createElement("div", { key: i, style: plain }, o))))))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, borderBottom: "1px solid #000", marginBottom: 4 } }, "PARENTERAL NUTRITION FLUID:"), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", marginBottom: 4, fontSize: 10.5 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Total Volume"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("strong", null, f(totalTPN_mL, 1)), " mL (Delivered Vol.) / ", /* @__PURE__ */ React.createElement("strong", null, f(calc.preparedVol, 1)), " mL (Prepared Vol.) / Day", totalTPN_mL > 0 && wtKg > 0 && calc.osm > 0 && /* @__PURE__ */ React.createElement("span", { className: "print-osm", style: { fontSize: 9, color: "#333" } }, " · Bag osm ", fmt(calc.osm, 0), " mOsm/L"), totalTPN_mL > 0 && wtKg > 0 && calc.factor > 0 && /* @__PURE__ */ React.createElement("span", { className: "print-factor", style: { fontSize: 9, color: "#333" } }, " · Factor ", f(calc.factor, 3)))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Dextrose"), /* @__PURE__ */ React.createElement("td", null, "Final Conc. ", /* @__PURE__ */ React.createElement("strong", null, dexPct || "—", "%"), " = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.dexG_bag, 1)), " g. (ในถุง) = ", /* @__PURE__ */ React.createElement("strong", null, wtKg ? f(calc.dexGPerKg, 2) : "—"), " g/kg/d → ", /* @__PURE__ */ React.createElement("strong", null, f(calc.d50wVol, 1)), " mL (D50W)", totalTPN_mL > 0 && wtKg > 0 && calc.gir > 0 && /* @__PURE__ */ React.createElement("span", { className: "print-gir" }, " (GIR ", /* @__PURE__ */ React.createElement("strong", null, fmt(calc.gir, fmt(calc.gir, 1) === fmt(D.GIR_HARD_HI, 1) ? 2 : 1)), " mg/kg/min)"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { verticalAlign: "top" } }, "Amino acid"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "print-aa-picked", style: { display: "flex", gap: 12 } }, AA_CHOICES.filter(([key]) => key === aaKey).map(([key, label]) => /* @__PURE__ */ React.createElement("div", { key: label, style: { fontWeight: 700 } }, chk(true), " ", label)), /* @__PURE__ */ React.createElement("div", null, "= ", /* @__PURE__ */ React.createElement("strong", null, f(aaPerKg, 2)), " g/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.aa, 1)), " mL")), /* @__PURE__ */ React.createElement("div", { className: "print-aa-others", style: { display: "flex", flexWrap: "wrap", gap: "0 10px", color: "#555" } }, AA_CHOICES.filter(([key]) => key !== aaKey).map(([key, label]) => /* @__PURE__ */ React.createElement("div", { key: label }, chk(false), " ", label)), /* @__PURE__ */ React.createElement("div", null, "☐ Other ........")))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Lipid"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { style: lipidPerKg > 0 ? { fontWeight: 700 } : void 0 }, chk(lipidPerKg > 0), " 20% SMOF"), "  ", /* @__PURE__ */ React.createElement("span", { style: { color: "#555" } }, "☐ 20% Intralipid  ☐ 20% Clinoleic  ☐ Other (Specify) ...."), " = ", /* @__PURE__ */ React.createElement("strong", null, f(lipidPerKg, 3)), " g/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.lipidSMOF, 1)), " mL")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Fat soluble vitamin"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { style: calc.vitalipidVol > 0 ? { fontWeight: 700 } : void 0 }, chk(calc.vitalipidVol > 0), " Vitalipid N infant"), " = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.vitalipidVol, 1)), " mL")))), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", marginTop: 4, fontSize: 10 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", { style: tdh, rowSpan: 2 }, "Electrolyte"), /* @__PURE__ */ React.createElement("th", { style: tdh, colSpan: 2 }, "Prescribed"), /* @__PURE__ */ React.createElement("th", { style: tdh, rowSpan: 2 }, "Normal Requirement")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", { style: tdh }, "per kg"), /* @__PURE__ */ React.createElement("th", { style: tdh }, "total per day", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 400, fontSize: 9 } }, "(For Pharmacist Only — in bag, × Factor)")))), /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdGroup, colSpan: 3 }, "1. Na⁺"), /* @__PURE__ */ React.createElement("td", { style: td, rowSpan: 5 }, "Na ", rng(targets?.na), " mEq/kg/day", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 9, color: "#555" } }, tgtNote))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(naCl > 0) }, chk(naCl > 0), " NaCl"), /* @__PURE__ */ React.createElement("td", { style: tdr }, naCl > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, naCl), " mEq") : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, naCl > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(naCl * (calc.factor || 0), 1)), " mEq = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.naCl, 1)), " mL") : "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(naAcet > 0) }, chk(naAcet > 0), " Na Acetate"), /* @__PURE__ */ React.createElement("td", { style: tdr }, naAcet > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, naAcet), " mEq") : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, naAcet > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(naAcet * (calc.factor || 0), 1)), " mEq = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.naAcet, 1)), " mL") : "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(glycophosP > 0) }, chk(glycophosP > 0), " Disodium glycerophosphate", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: plain }, "(Na = ", S.glycophos.naMeqPerMl, " mEq/mL, P = ", S.glycophos.pMgPerMl, " mg/mL)")), /* @__PURE__ */ React.createElement("td", { style: tdr }, glycophosP > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(glycophosP, 4)), " mL", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: note }, "Na ", f(glycophosP * S.glycophos.naMeqPerMl, 2), " mEq · P ", f(glycophosP * S.glycophos.pMgPerMl, 3), " mg")) : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, glycophosP > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.glycophos, 1)), " mL") : "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...td, textAlign: "right" } }, "Total Na"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.naKg, 2)), " mEq"), /* @__PURE__ */ React.createElement("td", { style: tdr })), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdGroup, colSpan: 3 }, "2. K⁺"), /* @__PURE__ */ React.createElement("td", { style: td, rowSpan: 3 }, "K⁺ ", rng(targets?.k), " mEq/kg/day", /* @__PURE__ */ React.createElement("br", null), "P ", rng(targets?.p), " mg/kg/day", /* @__PURE__ */ React.createElement("br", null), "K⁺ in bag: ", kBagLimitParts(D.kBagLimitsFor(route), "confirm >").join(" · "), " mEq/L (", route === "central" ? "central" : route === "peripheral" ? "peripheral" : "no route", ")")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(k2hpo4 > 0) }, chk(k2hpo4 > 0), " K₂HPO₄", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: plain }, "(K ", S.k2hpo4.kMeqPerMl, " mEq/mL, P ", S.k2hpo4.pMgPerKMeq, " mg/mL)")), /* @__PURE__ */ React.createElement("td", { style: tdr }, k2hpo4 > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, "K ", /* @__PURE__ */ React.createElement("strong", null, k2hpo4), " mEq", /* @__PURE__ */ React.createElement("br", null), "P ", /* @__PURE__ */ React.createElement("strong", null, f(k2hpo4 * S.k2hpo4.pMgPerKMeq, 1)), " mg") : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, k2hpo4 > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(k2hpo4 * (calc.factor || 0), 1)), " mEq = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.k2hpo4, 1)), " mL") : "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...tdRx(kCl > 0), whiteSpace: "nowrap" } }, chk(kCl > 0), " KCl (", S.kCl.kMeqPerMl, " mEq/mL)", totalTPN_mL > 0 && wtKg > 0 && calc.kMeqPerL > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { className: "print-kbag", style: { fontSize: 9, color: "#333", fontWeight: 400 } }, " · K⁺ in bag ", fmt(calc.kMeqPerL, 1), " mEq/L (KCl + K₂HPO₄)"))), /* @__PURE__ */ React.createElement("td", { style: tdr }, kCl > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, kCl), " mEq") : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, kCl > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(kCl * (calc.factor || 0), 1)), " mEq = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.kCl, 1)), " mL") : "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(mgPerKg > 0) }, "3. Mg⁺⁺  ", chk(mgPerKg > 0), " 10% MgSO₄"), /* @__PURE__ */ React.createElement("td", { style: tdr }, mgPerKg > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(mgPerKg * D.MG_MG_PER_MEQ, 2)), " mg", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: note }, "(", f(mgPerKg, 2), " mEq)")) : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, mgPerKg > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(mgPerKg * D.MG_MG_PER_MEQ * (calc.factor || 0), 1)), " mg (", f(mgPerKg * (calc.factor || 0), 2), " mEq) = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.mg, 1)), " mL") : "—"), /* @__PURE__ */ React.createElement("td", { style: td }, "Mg ", rng(targets?.mg), " mg/kg/day")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(caPerKg > 0) }, "4. Ca⁺⁺  ", chk(caPerKg > 0), " Ca Gluconate"), /* @__PURE__ */ React.createElement("td", { style: tdr }, caPerKg > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, caPerKg), " mg") : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, caPerKg > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f0(caPerKg * (calc.factor || 0))), " mg = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.ca, 1)), " mL") : "—"), /* @__PURE__ */ React.createElement("td", { style: td }, "Ca ", rng(targets?.ca), " mg/kg/day (Ca:P ", caPBand[0], "–", caPBand[1], ":1 mass)")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdGroup, colSpan: 3 }, "5. Multivitamin"), /* @__PURE__ */ React.createElement("td", { style: td, rowSpan: 3 }, "Soluvit N ", S.soluvit.mlPerKg, " mL/kg/day (max ", S.soluvit.maxMl, " mL/day)")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(inclSoluvit && bag) }, chk(inclSoluvit), " Soluvit N"), /* @__PURE__ */ React.createElement("td", { style: tdr, colSpan: 2 }, /* @__PURE__ */ React.createElement("strong", null, inclSoluvit ? f(calc.soluvitVol, 1) : "—"), " mL/day")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(false) }, "☐ อื่นๆ ........"), /* @__PURE__ */ React.createElement("td", { style: tdr, colSpan: 2 })), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdGroup, colSpan: 3 }, "6. Trace Element"), /* @__PURE__ */ React.createElement("td", { style: td, rowSpan: 4 }, "Peditrace ", S.peditrace.mlPerKg, " mL/kg/day (max ", S.peditrace.maxMl, " mL/day)", /* @__PURE__ */ React.createElement("div", { style: { marginTop: 2 } }, "Zn รวม ", f(calc.znTotal_mg, 2), " mg/day", wtKg > 0 && calc.znTotal_mg > 0 ? ` (${f(calc.znTotal_mg / wtKg, 2)} mg/kg/d)` : "", " · max ", D.MAX_ZN_MG_DAY, " mg/day"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(inclPeditrace && bag) }, chk(inclPeditrace), " Peditrace (Zn ", S.peditrace.znMgPerMl * 1e3, " µg/mL)"), /* @__PURE__ */ React.createElement("td", { style: tdr, colSpan: 2 }, /* @__PURE__ */ React.createElement("strong", null, inclPeditrace ? f(calc.peditrace_vol, 1) : "—"), " mL/day")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(false) }, "☐ Addamel N (Zn 650 µg/mL)"), /* @__PURE__ */ React.createElement("td", { style: tdr, colSpan: 2 }, "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: tdRx(znPerKg > 0) }, chk(znPerKg > 0), " ZnSO₄ (Additional to the above) ", /* @__PURE__ */ React.createElement("span", { style: note }, "elemental Zn")), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, znPerKg > 0 ? znPerKg : "—"), " mg Zn/kg"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, znPerKg > 0 ? f(calc.znSO4_bag_mg, 2) : "—"), " mg Zn")), /* @__PURE__ */ React.createElement("tr", { className: "print-heparin" }, /* @__PURE__ */ React.createElement("td", { style: tdRx(heparinUmL > 0) }, "7. Heparin (", S.heparin.unitsPerMl, " unit/mL)"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, heparinUmL), " unit/mL"), /* @__PURE__ */ React.createElement("td", { style: tdr }, heparinUmL > 0 && bag ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.heparin, 1)), " mL") : "—"), /* @__PURE__ */ React.createElement("td", { style: td }, "0.5–", D.HEPARIN_USUAL_MAX_U_ML, " unit/mL")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...td, fontWeight: 700 } }, "8. Other"), /* @__PURE__ */ React.createElement("td", { style: td, colSpan: 3 }, orals.length === 0 ? "........" : orals.map((o, i) => /* @__PURE__ */ React.createElement("div", { key: i, style: plain }, o)))))), /* @__PURE__ */ React.createElement("div", { className: "print-lipid-rate", style: { marginTop: 3, fontSize: 10.5 } }, "Lipid pump rate: bag total ", /* @__PURE__ */ React.createElement("strong", null, f(calc.lipidBagVol, 1)), " mL = Rate ", /* @__PURE__ */ React.createElement("strong", null, printLipidPump ? f(printLipidPump.rate, 1) : "—"), " mL/hr, infusion ", /* @__PURE__ */ React.createElement("strong", null, printLipidPump ? f(printLipidPump.hours, 1) : "—"), " h", lipidPerKg > 0 && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 9.5 } }, " (= ", f(D.lipidGkghAt(lipidPerKg, calc.lipidBagVol, lipidDripHours || 24), 2), " g/kg/h)"))), inCritBox ? /* @__PURE__ */ React.createElement("div", { className: "print-crit-box", style: { border: "2px solid #c00", padding: "4px 8px 8px", marginTop: 3 } }, /* @__PURE__ */ React.createElement("div", { style: { color: "#c00", fontSize: 10.5, fontWeight: 700 } }, (() => {
      const acked = printAcks.filter((a) => a.ticked).length;
      const ackCount = printAcks.length > 0 ? /* @__PURE__ */ React.createElement("span", { className: "print-acks" }, "รับทราบก่อนพิมพ์ ", acked === printAcks.length ? "☑" : "☐", " ", acked, "/", printAcks.length, " ข้อ") : null;
      const unnamed = printAcks.filter((a) => !(critOverride?.alerts || []).includes(a.title));
      return /* @__PURE__ */ React.createElement(React.Fragment, null, critOverride && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "crit-confirmed" }, "✔ แพทย์ยืนยันคำสั่ง (ยืนยันพร้อมเหตุผลตอนบันทึก)", ackCount && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ", ackCount)), "⚠ สั่งทั้งที่มีค่าวิกฤต: ", critOverride.alerts.join("; "), /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 400, color: "#000" } }, "เหตุผล: ", critOverride.reason)), (!critOverride || unnamed.length > 0) && ackCount && /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 400, color: "#000" } }, !critOverride && ackCount, unnamed.map((a) => /* @__PURE__ */ React.createElement("span", { key: a.title, style: { marginLeft: 8 } }, a.ticked ? "☑" : "☐", " ", a.title))));
    })()), signRow) : signRow, !noTpnSheet && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "print-back", style: { breakBefore: "page", pageBreakBefore: "always", paddingTop: 4 } }, /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", borderBottom: "2px solid #000", paddingBottom: 4, marginBottom: 6 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, fontSize: 12 } }, "สำหรับเภสัชกร — รายละเอียดการผสม (ด้านหลังใบสั่ง)"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10 } }, D.patientName(patient) || "—", patient?.twinSuffix ? ` (Twin ${patient.twinSuffix})` : "", " · NeoFeed ID ", patient?.sessionId || "—", " · DOL ", dol, " · ตึก ", D.bedLabelOf(patient?.currentBed) || "—", " · วันที่ให้ TPN ", orderDateLabel)), /* @__PURE__ */ React.createElement("div", { className: "print-saved-by", style: { marginBottom: 6, fontSize: 10.5 } }, "บันทึกโดย ", /* @__PURE__ */ React.createElement("strong", null, savedMeta?.by || "—"), " (ผู้สั่ง — ติดต่อ) · เวลา ", /* @__PURE__ */ React.createElement("strong", null, savedAtLabel), " · ฉบับที่ ", /* @__PURE__ */ React.createElement("strong", null, savedMeta?.revision || 1)), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", marginBottom: 4, fontSize: 10.5 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Total Volume:"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("strong", null, f(totalTPN_mL, 1)), " mL delivered / ", /* @__PURE__ */ React.createElement("strong", null, f(calc.preparedVol, 1)), " mL prepared", calc.overfill > 1.001 && /* @__PURE__ */ React.createElement(React.Fragment, null, "  ·  ปริมาตรคาสาย ", /* @__PURE__ */ React.createElement("strong", null, f(calc.deadVol_mL, 1)), " mL, ปัดขึ้นหลักสิบ"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Factor:"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("strong", null, f(calc.factor, 3)), calc.overfill > 1.001 ? /* @__PURE__ */ React.createElement(React.Fragment, null, " = ", f(wtKg, 2), " kg × ", f(calc.overfill, 3), " (prepared ÷ delivered) — every per-kg dose is scaled by this") : /* @__PURE__ */ React.createElement(React.Fragment, null, " = weight (no overfill)"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { whiteSpace: "nowrap" } }, "Dextrose Final Conc."), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("strong", null, dexPct || "—", "%"), " = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.dexG_bag, 1)), " g in bag → ", /* @__PURE__ */ React.createElement("strong", null, f(calc.d50wVol, 1)), " mL (D50W)  ·  delivered ", /* @__PURE__ */ React.createElement("strong", null, f(calc.dexG, 1)), " g = ", /* @__PURE__ */ React.createElement("strong", null, wtKg ? f(calc.dexGPerKg, 2) : "—"), " g/kg/d  ", /* @__PURE__ */ React.createElement("span", { style: { fontSize: 9, color: "#555" } }, "(max ", D.MAX_DEXTROSE_G_KG, " g/kg/d)"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Amino acid"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("strong", null, "☑ ", S[aaKey]?.label || S.aminoven10.label), " = ", /* @__PURE__ */ React.createElement("strong", null, f(aaPerKg, 2)), " g/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.aaG_bag, 1)), " g in bag = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.aa, 1)), " mL")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", null, "Lipid"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("strong", null, "☑ 20% SMOF"), " = ", /* @__PURE__ */ React.createElement("strong", null, f(lipidPerKg, 3)), " g/kg/d = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.lipidSMOF, 1)), " mL    Vitalipid N infant = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.vitalipidVol, 1)), " mL")))), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", marginTop: 4, fontSize: 10 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", { style: tdh }, "Aqueous bag — stock"), /* @__PURE__ */ React.createElement("th", { style: tdh }, "in bag"), /* @__PURE__ */ React.createElement("th", { style: tdh }, "mL"))), /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "50% Dextrose (D50W)"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(calc.dexG_bag, 1), " g"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.d50wVol, 1)))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, S[aaKey]?.label || S.aminoven10.label), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(calc.aaG_bag, 1), " g"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.aa, 1)))), naCl > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, S.naCl.label), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(naCl * (calc.factor || 0), 1), " mEq"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.naCl, 1)))), naAcet > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Na Acetate"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(naAcet * (calc.factor || 0), 1), " mEq"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.naAcet, 1)))), glycophosP > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Disodium glycerophosphate"), /* @__PURE__ */ React.createElement("td", { style: tdr }, "Na ", f(glycophosP * S.glycophos.naMeqPerMl * (calc.factor || 0), 1), " mEq · P ", f0(glycophosP * S.glycophos.pMgPerMl * (calc.factor || 0)), " mg"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.glycophos, 1)))), kCl > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "KCl"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(kCl * (calc.factor || 0), 1), " mEq"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.kCl, 1)))), k2hpo4 > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "K₂HPO₄"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(k2hpo4 * (calc.factor || 0), 1), " mEq"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.k2hpo4, 1)))), mgPerKg > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "MgSO₄ 10%"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(mgPerKg * D.MG_MG_PER_MEQ * (calc.factor || 0), 1), " mg (", f(mgPerKg * (calc.factor || 0), 2), " mEq)"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.mg, 1)))), caPerKg > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "10% Ca Gluconate"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f0(caPerKg * (calc.factor || 0)), " mg"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.ca, 1)))), inclSoluvit && bag && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Soluvit N"), /* @__PURE__ */ React.createElement("td", { style: tdr }, calc.overfill > 1.001 ? `× Factor → delivers ${f(calc.soluvitVol * calc.deliveredFrac, 2)} mL (KCMH sheet G43: × actual weight)` : "no overfill"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.soluvitVol, 1)))), inclPeditrace && bag && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Peditrace"), /* @__PURE__ */ React.createElement("td", { style: tdr }, calc.overfill > 1.001 ? `× Factor → delivers ${f(calc.peditrace_vol * calc.deliveredFrac, 2)} mL (KCMH sheet G45: × actual weight)` : "no overfill"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.peditrace_vol, 1)))), znPerKg > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "ZnSO₄ (Zn ", S.znso4.znMgPerMl, " mg/mL)"), /* @__PURE__ */ React.createElement("td", { style: tdr }, f(calc.znSO4_bag_mg, 2), " mg Zn"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.znso4, 1)))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Heparin ", S.heparin.unitsPerMl, " unit/mL"), /* @__PURE__ */ React.createElement("td", { style: tdr }, bag ? `${fmt(heparinUmL * calc.preparedVol, 0)} unit` : "—"), /* @__PURE__ */ React.createElement("td", { style: tdr }, /* @__PURE__ */ React.createElement("strong", null, f(calc.solVol?.heparin, 1)))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...td, fontWeight: 700 } }, "Water for injection q.s."), /* @__PURE__ */ React.createElement("td", { style: tdr, colSpan: 2 }, "Components ", /* @__PURE__ */ React.createElement("strong", null, f(calc.componentVol, 1)), " mL + WFI ", /* @__PURE__ */ React.createElement("strong", { style: { color: calc.wfiVol < 0 ? "#c00" : "#000" } }, fSigned(calc.wfiVol, 1)), " mL", " →  ", /* @__PURE__ */ React.createElement("strong", null, f(calc.preparedVol, 1)), " mL prepared", calc.wfiVol < 0 && /* @__PURE__ */ React.createElement("div", { style: { color: "#c00", fontWeight: 700 } }, "เกินปริมาตรถุง ", f(Math.abs(calc.wfiVol), 1), " mL"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td, colSpan: 3 }, "K⁺ in bag ", fmt(calc.kMeqPerL, 0), " mEq/L (", kBagLimitParts(D.kBagLimitsFor(route), "confirm >").join(", "), ", ", route === "central" ? "central" : route === "peripheral" ? "peripheral" : "no route", ") · Osm ", bag && calc.osm ? fmt(calc.osm, 0) : "—", " mOsm/L · Lipid + Vitalipid are a separate syringe, not in this bag")))), mineral && (mineral.hasOral || mineral.hasIV) && /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", marginTop: 6, fontSize: 10 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...td, fontWeight: 700, background: "#f0f0f0", fontSize: 10.5 }, colSpan: 4 }, "Ca · PO₄ · Ca:P (mg/kg/day elemental)")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "TPN (IV)"), /* @__PURE__ */ React.createElement("td", { style: tdr }, "Ca ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.tpnCa))), /* @__PURE__ */ React.createElement("td", { style: tdr }, "PO₄ ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.tpnP))), /* @__PURE__ */ React.createElement("td", { style: td }, "Ca:P ", isFinite(mineral.tpnCaP) && mineral.tpnCaP > 0 ? `${fmt(mineral.tpnCaP, 2)}:1` : mineral.tpnCaP > 0 ? "!! (Ca, no P)" : "—", dol <= D.FIRST_DAYS_LAST_DOL ? ` (target ${caPBand[0]}–${caPBand[1]}:1, DOL 1–${D.FIRST_DAYS_LAST_DOL} TPN only)` : "")), (mineral.enCa > 0 || mineral.enP > 0) && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "EN (นม)"), /* @__PURE__ */ React.createElement("td", { style: tdr }, "Ca ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.enCa))), /* @__PURE__ */ React.createElement("td", { style: tdr }, "PO₄ ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.enP))), /* @__PURE__ */ React.createElement("td", { style: td }, "—")), mineral.hasOral && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Oral supplement"), /* @__PURE__ */ React.createElement("td", { style: tdr }, "Ca ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.oralCa))), /* @__PURE__ */ React.createElement("td", { style: tdr }, "PO₄ ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.oralP))), /* @__PURE__ */ React.createElement("td", { style: td }, "Ca:P ", isFinite(mineral.oralCaP) && mineral.oralCaP > 0 ? `${fmt(mineral.oralCaP, 2)}:1` : mineral.oralCaP > 0 ? "!! (Ca, no P)" : "—")), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...td, fontWeight: 700 } }, "รวมทั้งหมด"), /* @__PURE__ */ React.createElement("td", { style: tdr }, "Ca ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.totCa))), /* @__PURE__ */ React.createElement("td", { style: tdr }, "PO₄ ", /* @__PURE__ */ React.createElement("strong", null, f0(mineral.totP))), /* @__PURE__ */ React.createElement("td", { style: { ...td, fontWeight: 700 } }, "Ca:P ", isFinite(mineral.totCaP) && mineral.totCaP > 0 ? `${fmt(mineral.totCaP, 2)}:1` : mineral.totCaP > 0 ? "!! (Ca, no P)" : "—", " ", dol > D.FIRST_DAYS_LAST_DOL ? ` (target ${caPBand[0]}–${caPBand[1]}:1)` : "")))), /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, borderBottom: "1px solid #000", marginTop: 8, marginBottom: 4 } }, "องค์ประกอบที่ผู้ป่วยได้รับ / DELIVERED IN ", f(totalTPN_mL, 1), " mL", calc.overfill > 1.001 && /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 400, fontSize: 9.5 } }, "  (= bag × ", f(calc.deliveredFrac, 3), ")")), /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 10 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Dextrose ", /* @__PURE__ */ React.createElement("strong", null, f(calc.dexG, 1)), " g"), /* @__PURE__ */ React.createElement("td", { style: td }, "Amino acid ", /* @__PURE__ */ React.createElement("strong", null, f(calc.aaG, 1)), " g = ", /* @__PURE__ */ React.createElement("strong", null, f(aaPerKg, 2)), " g/kg"), /* @__PURE__ */ React.createElement("td", { style: td }, "Energy (TPN) ", /* @__PURE__ */ React.createElement("strong", null, f0(calc.tpnKcal)), " kcal = ", /* @__PURE__ */ React.createElement("strong", null, wtKg ? f0(calc.tpnKcal / wtKg) : "—"), " kcal/kg", calc.enKcal > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " · total incl. EN ", /* @__PURE__ */ React.createElement("strong", null, f0(calc.kcalKg)), " kcal/kg"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Na⁺ ", /* @__PURE__ */ React.createElement("strong", null, f(calc.naKg * (wtKg || 0), 2)), " mEq = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.naKg, 2)), " mEq/kg"), /* @__PURE__ */ React.createElement("td", { style: td }, "K⁺ ", /* @__PURE__ */ React.createElement("strong", null, f(calc.kKg * (wtKg || 0), 2)), " mEq = ", /* @__PURE__ */ React.createElement("strong", null, f(calc.kKg, 2)), " mEq/kg"), /* @__PURE__ */ React.createElement("td", { style: td }, "Mg²⁺ ", /* @__PURE__ */ React.createElement("strong", null, f(mgPerKg * D.MG_MG_PER_MEQ * (wtKg || 0), 1)), " mg = ", /* @__PURE__ */ React.createElement("strong", null, f(mgPerKg * D.MG_MG_PER_MEQ, 2)), " mg/kg", mgPerKg > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " (", f(mgPerKg, 2), " mEq/kg)"))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: td }, "Ca²⁺ ", /* @__PURE__ */ React.createElement("strong", null, f0(caPerKg * (wtKg || 0))), " mg = ", /* @__PURE__ */ React.createElement("strong", null, f0(caPerKg)), " mg/kg"), /* @__PURE__ */ React.createElement("td", { style: td }, "Phosphate ", /* @__PURE__ */ React.createElement("strong", null, f0(calc.pTotal_mg)), " mg"), /* @__PURE__ */ React.createElement("td", { style: td }, "Osmolarity ", /* @__PURE__ */ React.createElement("strong", null, f0(calc.osm)), " mOsm/L")))), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 6, padding: "4px 8px", border: "1px solid #ccc", fontSize: 10, background: "#fafafa" } }, "GIR ", f(calc.gir, 1), " mg/kg/min · Protein ", f(calc.proteinKg, 2), " g/kg/d · Energy ", f0(calc.kcalKg), " kcal/kg/d · Na ", f(calc.naKg, 2), " mEq/kg · Ca:P ", f(calc.caP, 2), ":1 (TPN+EN) · Osm ", f0(calc.osm), " mOsm/L"), orderChanges && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 6, padding: "4px 8px", border: "1px dashed #999", fontSize: 9.5 } }, /* @__PURE__ */ React.createElement("strong", null, "เปลี่ยนแปลงจากคำสั่ง DOL ", previousDol ?? "ก่อนหน้า", ":"), " ", orderChanges.length === 0 ? "ไม่มีการเปลี่ยนแปลง" : orderChanges.map((c) => `${c.label} ${c.from}→${c.to}${c.unit ? " " + c.unit : ""}`).join(" · ")))), /* @__PURE__ */ React.createElement("div", { style: {
      marginTop: 3,
      paddingTop: 2,
      borderTop: "1px solid #ccc",
      fontSize: 8,
      color: "#555",
      display: "flex",
      justifyContent: "space-between"
    } }, /* @__PURE__ */ React.createElement("span", null, "NeoFeed · constants ", D.CONSTANTS_VERSION, " · app ", D.appVersion()), /* @__PURE__ */ React.createElement("span", null, "entry ", entryId || "(unsaved)", " · printed ", printedAt)))
  );
}
window.Calculator = Calculator;
