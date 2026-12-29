"use strict";
const D_R = window.NEOFEED_DATA;
const rowA11y = (onActivate) => ({
  role: "button",
  tabIndex: 0,
  onKeyDown: (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onActivate();
    }
  }
});
function RegStatMark({ tone }) {
  const name = tone && window.STATUS_ICON && window.STATUS_ICON[tone];
  if (!name) return null;
  return /* @__PURE__ */ React.createElement("span", { className: "reg-stat-mark", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement(Icon, { name, size: 16, stroke: 2.2 }));
}
const WARD_RANK = Object.fromEntries(D_R.WARD_BED_RUNS.map((r, i) => [r.prefix, i]));
const bedSort = (a, b) => {
  const bedA = a.currentBed || "zzz";
  const bedB = b.currentBed || "zzz";
  const rank = (bed) => WARD_RANK[D_R.bedWard(bed)] ?? D_R.WARD_BED_RUNS.length;
  return rank(bedA) - rank(bedB) || bedA.localeCompare(bedB, void 0, { numeric: true, sensitivity: "base" });
};
function BedChip({ p, style, stacked }) {
  if (D_R.isParked(p)) {
    const title = `ย้ายออกจาก ${D_R.bedLabelOf(D_R.lastBed(p))} แล้ว — ยังไม่ได้เลือกเตียงใหม่`;
    if (stacked) {
      return /* @__PURE__ */ React.createElement("span", { className: "bed-chip bed-wait", style, title }, /* @__PURE__ */ React.createElement("span", { className: "chip warn" }, /* @__PURE__ */ React.createElement("span", { className: "d" }), "รอเตียง"), " ", /* @__PURE__ */ React.createElement("span", { className: "bed-wait-from" }, "จาก ", D_R.bedLabelOf(D_R.lastBed(p))));
    }
    return /* @__PURE__ */ React.createElement("span", { className: "bed-chip chip warn", style, title }, /* @__PURE__ */ React.createElement("span", { className: "d" }), "รอเตียง · จาก ", D_R.bedLabelOf(D_R.lastBed(p)));
  }
  return /* @__PURE__ */ React.createElement("span", { className: "bed-chip chip", style }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_R.bedLabelOf(p.currentBed || D_R.lastBed(p)));
}
function BedChipButton({ p, stacked, onOpen }) {
  const action = D_R.isParked(p) ? "เลือกเตียง" : "ย้ายเตียง";
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "chip-tap chip-tap-bed",
      "aria-haspopup": "dialog",
      "aria-label": `${action} ${D_R.patientName(p)}`.trim(),
      onClick: (e) => {
        e.stopPropagation();
        onOpen(p);
      }
    },
    /* @__PURE__ */ React.createElement(BedChip, { p, stacked })
  );
}
function StatusChipButton({ p, onOpen }) {
  const status = D_R.patientStatus(p);
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "chip chip-tap chip-unit" + (D_R.isOnUnit(p) ? " ok" : ""),
      "aria-haspopup": "dialog",
      "aria-label": `Status ${status} — เปลี่ยนสถานะ ${D_R.patientName(p)}`.trim(),
      onClick: (e) => {
        e.stopPropagation();
        onOpen(p);
      }
    },
    /* @__PURE__ */ React.createElement("span", { className: "d" }),
    status,
    /* @__PURE__ */ React.createElement("span", { className: "chip-caret", "aria-hidden": "true" }, "▾")
  );
}
function confirmStatusChange(patient, status, go) {
  if (status !== "Expired" || D_R.patientStatus(patient) === "Expired") {
    go();
    return;
  }
  const who = D_R.patientName(patient) || patient.sessionId;
  const bed = D_R.normalizeBed(patient.currentBed);
  window.NEOFEED_ASK.askThen(`ยืนยันบันทึก ${who}${bed ? ` (เตียง ${D_R.bedLabelOf(bed)})` : ""} เป็น Expired (เสียชีวิต) ใช่หรือไม่?
จะย้ายออกจากรายชื่อ ward`, go);
}
function LeftUnitBed({ p, style }) {
  const from = p.currentBed || D_R.lastBed(p);
  return /* @__PURE__ */ React.createElement("span", { className: "bed-chip bed-wait bed-left", style, title: `${D_R.patientStatus(p)} — ออกจาก unit แล้ว` }, /* @__PURE__ */ React.createElement("span", { className: "chip" }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_R.patientStatus(p)), " ", from && /* @__PURE__ */ React.createElement("span", { className: "bed-wait-from" }, "จาก ", D_R.bedLabelOf(from)));
}
const isActivePatient = D_R.isOnUnit;
const MULTIPLES_COUNT_TERM = { 2: "Twin", 3: "Triplet", 4: "Quadruplet" };
const MULTIPLES_LETTER_FALLBACK = { A: "Twin", B: "Twin", C: "Triplet", D: "Quadruplet" };
function multiplesLabel(p) {
  if (!p.twinSuffix) return null;
  const term = MULTIPLES_COUNT_TERM[p.multiplesCount] || MULTIPLES_LETTER_FALLBACK[p.twinSuffix] || "Multiple";
  return `${term} ${p.twinSuffix}`;
}
const otherWardName = () => D_R.TEST_AREA_OPEN ? "ทดสอบระบบ" : "ยังไม่ได้เลือกเตียง";
function wardTitle(ward) {
  if (ward === "other") return otherWardName();
  const w = D_R.wardByKey(ward);
  return w ? w.label : ward;
}
function TestTag({ p }) {
  if (!p || !D_R.isTestSession(p.sessionId)) return null;
  return /* @__PURE__ */ React.createElement(
    "span",
    {
      className: "chip warn",
      title: "คนไข้ทดสอบ เก็บในเครื่องนี้ ไม่บันทึกเข้าระบบ",
      style: { marginLeft: 6, fontSize: 10.5, verticalAlign: "middle" }
    },
    "TEST"
  );
}
function WardTile({ label, sub, list, log, today, onPick, trial = false }) {
  const needs = list.filter((p) => D_R.entryAskedOf(p, log[p.sessionId], today)).length;
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "ward-tile",
      onClick: onPick,
      style: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 6,
        padding: "22px 24px",
        borderRadius: 12,
        cursor: "pointer",
        textAlign: "left",
        width: "100%"
      }
    },
    /* @__PURE__ */ React.createElement("div", { style: { fontSize: 22, fontWeight: 600, color: "var(--brand-2)", letterSpacing: "-0.02em" } }, label),
    /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)" } }, sub),
    trial && /* @__PURE__ */ React.createElement("span", { className: "chip warn ward-trial" }, "ลองคำนวณ ไม่ส่งห้อง TPN"),
    /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 14, marginTop: 8, fontSize: 12.5 } }, /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontSize: 18, fontWeight: 600 } }, list.length), /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)" } }, " active")), /* @__PURE__ */ React.createElement("span", { style: { color: needs === 0 ? "var(--ok)" : "var(--crit)" } }, /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontSize: 18, fontWeight: 600 } }, needs), /* @__PURE__ */ React.createElement("span", null, " needs entry")))
  );
}
function PinArt() {
  return /* @__PURE__ */ React.createElement("svg", { width: "26", height: "26", viewBox: "0 0 32 32", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement("g", { transform: "rotate(28 16 16)", strokeLinecap: "round", strokeLinejoin: "round" }, /* @__PURE__ */ React.createElement("path", { className: "needle", d: "M16 21v8", fill: "none", strokeWidth: "2" }), /* @__PURE__ */ React.createElement("path", { className: "skirt", d: "M8.5 21c0-3.6 3.2-5.6 7.5-5.6s7.5 2 7.5 5.6c0 .8-.6 1.2-1.4 1.2H9.9c-.8 0-1.4-.4-1.4-1.2z", strokeWidth: "1.4" }), /* @__PURE__ */ React.createElement("circle", { className: "head", cx: "16", cy: "10", r: "7.6", strokeWidth: "1.4" }), /* @__PURE__ */ React.createElement("path", { className: "shine", d: "M11.6 8.2c.5-1.5 1.7-2.5 3.1-2.7", fill: "none", strokeWidth: "1.5" }), /* @__PURE__ */ React.createElement("path", { className: "face", d: "M13.4 10.2h.01M18.6 10.2h.01M14.2 12.4c.9 1 2.7 1 3.6 0", fill: "none", strokeWidth: "1.5" })));
}
function WardGateCell({ ward, label, sub, list, log, today, onPick, onPrintList, pinned = false, onPin }) {
  const logged = list.filter((p) => D_R.hasLogOnDate(log[p.sessionId], today)).length;
  return /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 } }, /* @__PURE__ */ React.createElement("div", { style: { position: "relative" } }, /* @__PURE__ */ React.createElement(WardTile, { label, sub, list, log, today, onPick, trial: !!(D_R.wardByKey(ward) || {}).trialOnly }), onPin && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: `ward-pin${pinned ? " is-on" : ""}`,
      "aria-pressed": pinned,
      onClick: () => onPin(ward),
      "aria-label": `Pin ${label} ไว้บนสุด`,
      title: pinned ? "กดอีกครั้งเพื่อเลิก pin" : "Pin ไว้บนสุด"
    },
    /* @__PURE__ */ React.createElement(PinArt, null)
  )), onPrintList && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "btn ward-print",
      onClick: () => onPrintList(ward),
      "aria-label": `Print order ${label} — submit แล้ว ${logged} ราย`
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14 }),
    " Print order",
    /* @__PURE__ */ React.createElement("span", { className: "ward-print-n" }, /* @__PURE__ */ React.createElement("span", { className: "num" }, logged), " ราย")
  ));
}
function heldWards(wards) {
  return D_R.WARDS.filter((w) => Array.isArray(wards) ? wards.includes(w.key) : !w.group);
}
const wardPinsKey = (email) => `neofeed_wardpins_${String(email || "").trim().toLowerCase()}`;
function readWardPins(email) {
  try {
    const v = JSON.parse(localStorage.getItem(wardPinsKey(email)) || "[]");
    return Array.isArray(v) ? [...new Set(v.filter((k) => D_R.wardByKey(k)))] : [];
  } catch {
    return [];
  }
}
function SkWards({ cells, active, needs, startOpen }) {
  const [open, setOpen] = React.useState(startOpen);
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ward-sk",
      "aria-expanded": open,
      onClick: () => setOpen((o) => !o),
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        alignSelf: "start",
        padding: "22px 24px",
        borderRadius: 12,
        border: "1px solid var(--line)",
        background: "none",
        color: "var(--ink-3)",
        font: "inherit",
        cursor: "pointer",
        textAlign: "left",
        width: "100%"
      }
    },
    /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontSize: 22, fontWeight: 600, color: "var(--brand-2)" } }, "สก."), /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontSize: 12, marginTop: 6 } }, `${cells.length} วอร์ด · ${active} active · `, /* @__PURE__ */ React.createElement("span", { style: { color: needs ? "var(--crit)" : "var(--ok)" } }, needs, " needs entry"))),
    /* @__PURE__ */ React.createElement(Icon, { name: open ? "chevronUp" : "chevronDown", size: 18 })
  ), open && cells);
}
function WardGate({ patients, log, today, onPick, onPrintList, wards = null, userEmail = "" }) {
  const [pins, setPins] = React.useState(() => readWardPins(userEmail));
  React.useEffect(() => {
    setPins(readWardPins(userEmail));
  }, [userEmail]);
  const togglePin = (ward) => {
    const now = readWardPins(userEmail);
    const next = pins.includes(ward) ? now.filter((k) => k !== ward) : [...now.filter((k) => k !== ward), ward];
    try {
      localStorage.setItem(wardPinsKey(userEmail), JSON.stringify(next));
    } catch {
    }
    setPins(next);
  };
  const groups = Object.fromEntries([...D_R.WARDS.map((w) => [w.key, []]), ["other", []]]);
  const active = patients.filter(isActivePatient);
  active.forEach((p) => groups[D_R.patientWard(p)].push(p));
  const tile = (ward) => ({ ward, list: groups[ward], log, today, onPick: () => onPick(ward), onPrintList });
  const mine = heldWards(wards);
  const pinned = pins.map((k) => mine.find((w) => w.key === k)).filter(Boolean);
  const rest = mine.filter((w) => !pinned.includes(w));
  const plain = rest.filter((w) => !w.group), sk = rest.filter((w) => w.group);
  const skList = sk.flatMap((w) => groups[w.key]);
  const cell = (w) => /* @__PURE__ */ React.createElement(
    WardGateCell,
    {
      key: w.key,
      label: w.label,
      sub: w.sub,
      ...tile(w.key),
      pinned: pinned.includes(w),
      onPin: userEmail ? togglePin : void 0
    }
  );
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head", style: { marginBottom: 16 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Ward"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, active.length, " active sessions · ", today))), mine.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "card ward-none", role: "status", style: { padding: "14px 16px", marginBottom: 14, maxWidth: 760, lineHeight: 1.55 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600 } }, "บัญชีนี้ยังไม่มีหอ"), /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-2)", fontSize: 13 } }, "แจ้ง admin ให้กำหนดหอในหน้า Admin แล้วจะเห็นผู้ป่วยของหอนั้น")), /* @__PURE__ */ React.createElement("div", { className: "ward-gate", style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, maxWidth: 760 } }, pinned.map(cell), plain.map(cell), sk.length > 0 && /* @__PURE__ */ React.createElement(
    SkWards,
    {
      cells: sk.map(cell),
      active: skList.length,
      startOpen: plain.length + pinned.length === 0,
      needs: skList.filter((p) => D_R.entryAskedOf(p, log[p.sessionId], today)).length
    }
  ), (D_R.TEST_AREA_OPEN || patients.some((p) => D_R.patientWard(p) === "other")) && /* @__PURE__ */ React.createElement(WardGateCell, { label: otherWardName(), sub: D_R.TEST_AREA_OPEN ? "ไม่มีเตียง · ไม่บันทึกเข้าระบบ" : "เลือกเตียงก่อนถึงจะสั่งได้", ...tile("other"), onPrintList: null })));
}
function NoTpnTag({ p, entries }) {
  if (!isActivePatient(p) || !D_R.latestOrderIsNoTpn(entries)) return null;
  const due = D_R.noTpnEntryDueOn(entries);
  const dueText = due ? ` · ครบกำหนดชั่งน้ำหนักและเช็กนม ${due.slice(8, 10)}/${due.slice(5, 7)}` : "";
  const dueNow = !!due && D_R.todayLocal() >= due && D_R.needsEntryOn(entries);
  return /* @__PURE__ */ React.createElement("span", { className: "log-badge is-no-tpn", title: `ใบสั่งล่าสุดไม่มี TPN${dueText}` }, "No TPN", dueNow ? " · ชั่งน้ำหนัก + เช็กนม" : "");
}
const wardTpnWards = () => [...D_R.WARDS.map((w) => [w.key, w.label]), ["other", otherWardName()]];
const WARD_TPN_RANK = { crit: 0, warn: 1 };
const wtpnNum = (v, dp) => v == null ? "—" : D_R.displayNum(v, dp);
const wtpnDayMonth = (d) => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—";
function wardTpnFlagText(f, r) {
  const A = D_R.WARD_AA_FLAG, S = D_R.PN_STOP_EN_ML_KG;
  switch (f.key) {
    // A No TPN order is AA 0 (Pp, 2026-11-17): its chip says PN stopped early.
    case "aa":
      return f.noTpn ? {
        text: `หยุด PN ตอน EN < ${A.enBelowMlKg}`,
        title: `preterm DOL ${A.fromDol}–${A.toDol}: คำสั่งล่าสุดเป็น No TPN แต่ EN ที่นับ ${wtpnNum(r.enCounted, 1)} mL/kg/d${r.men ? " (MEN ไม่นับ)" : ""} ยังต่ำกว่า ${A.enBelowMlKg} จึงไม่ได้ AA`
      } : {
        text: `AA < ${wtpnNum(A.belowGPerKg)}`,
        title: `preterm DOL ${A.fromDol}–${A.toDol} ที่ EN < ${A.enBelowMlKg} mL/kg/d: AA ในคำสั่งล่าสุด ${wtpnNum(r.aa)} g/kg/d`
      };
    case "lipid":
      return {
        text: `DOL ${D_R.WARD_LIPID_FLAG_DOL} ยังไม่มี lipid`,
        title: `preterm DOL ${D_R.WARD_LIPID_FLAG_DOL}: คำสั่งล่าสุด${f.noTpn ? "เป็น No TPN จึง" : ""}ไม่มี lipid`
      };
    case "gir": {
      const [lo] = D_R.TARGETS.gir();
      return f.low ? { text: `GIR ${wtpnNum(r.gir)} < ${lo}`, title: `GIR ในคำสั่งล่าสุดต่ำกว่า ${lo} mg/kg/min (แถบ GIR ของแอป)` } : { text: `GIR ${wtpnNum(r.gir)} > ${D_R.GIR_HARD_HI}`, title: `GIR ในคำสั่งล่าสุดเกิน ${D_R.GIR_HARD_HI} mg/kg/min (แถบ GIR ของแอป)` };
    }
    case "pnAfterEn":
      return {
        text: `EN ≥ ${f.stopAt} ยังมี PN`,
        title: `EN ${wtpnNum(r.en, 1)} mL/kg/d ถึงเกณฑ์หยุด PN ของ NICE แล้ว (${S.below} ใน GA < ${S.belowGaWk} wk, ${S.atOrAbove} ตั้งแต่ ${S.belowGaWk} wk) แต่คำสั่งล่าสุดยังมี PN หรือ lipid`
      };
    case "noTpn":
      return {
        text: "No TPN",
        title: `คำสั่งล่าสุดไม่มี TPN · คำสั่งล่าสุดที่มี TPN ${wtpnDayMonth(r.lastTpnDate)} · อยู่ในหน้านี้ถึง ${wtpnDayMonth(r.listedUntil)}`
      };
    case "ruleSet":
      if (r && D_R.isOlderChild(r.p)) return { text: "เด็กโต สั่ง TPN บนกระดาษ", title: D_R.OLDER_CHILD_NOTICE.title };
      return { text: "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของรายนี้", title: "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้ เลยไม่ได้ตรวจค่าให้" };
    default:
      return { text: f.key, title: "" };
  }
}
function WardTpnFlags({ r }) {
  if (!r.flags.length) return /* @__PURE__ */ React.createElement("span", { className: "chip" }, "ไม่มี flag");
  return r.flags.map((f) => {
    const { text, title } = wardTpnFlagText(f, r);
    return /* @__PURE__ */ React.createElement(
      "span",
      {
        key: f.key,
        className: `chip${f.level === "crit" ? " crit" : f.level === "warn" ? " warn" : ""}`,
        "data-flag": f.key,
        title
      },
      text
    );
  });
}
function wtpnCellCls(r, key) {
  const f = r.flags.find((x) => x.key === key);
  return !f ? "" : f.level === "crit" ? "wtpn-cell-crit" : "wtpn-cell-warn";
}
function wtpnSubmitted(r, today) {
  const at = r && r.submittedAt;
  const t = new Date(at);
  let date = D_R.normalizeDateStr(r && r.latest && r.latest.ts), time = "";
  if (at && !isNaN(t)) {
    const pad = (x) => String(x).padStart(2, "0");
    date = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
    time = ` ${pad(t.getHours())}:${pad(t.getMinutes())}`;
  }
  const ago = D_R.daysBetweenDateStr(date, today);
  const day = ago === 0 ? "วันนี้" : ago === 1 ? "เมื่อวาน" : wtpnDayMonth(date);
  return day + time;
}
function olderWho(p) {
  return { age: D_R.ageLabel(p.dob, D_R.todayLocal()) || "—", kg: D_R.kgLabel(p.bw) };
}
function WhoMeta({ p }) {
  if (D_R.isOlderChild(p)) {
    const o = olderWho(p);
    return /* @__PURE__ */ React.createElement("span", { className: "pmc-meta" }, /* @__PURE__ */ React.createElement("span", { className: "num" }, o.age), " · ", /* @__PURE__ */ React.createElement("span", { className: "num" }, o.kg), " kg");
  }
  return /* @__PURE__ */ React.createElement("span", { className: "pmc-meta" }, /* @__PURE__ */ React.createElement("span", { className: "num" }, D_R.fmtGA(p.ga)), " wk · ", /* @__PURE__ */ React.createElement("span", { className: "num" }, p.bw.toLocaleString()), " g");
}
function wtpnWho(p) {
  if (D_R.isOlderChild(p)) {
    const o = olderWho(p);
    return `อายุ ${o.age} · ${o.kg} kg`;
  }
  const admit = D_R.admissionDol(p);
  return `GA ${D_R.fmtGA(p.ga)} · BW ${Number(p.bw || 0).toLocaleString("en-US")} g${admit > 1 ? ` · admit DOL ${admit}` : ""}`;
}
function WardTpnPage({ patients = [], log = {}, ward: openWard, onSelect, wards = null }) {
  const today = D_R.useTodayLocal();
  const otherShown = D_R.TEST_AREA_OPEN || patients.some((p) => D_R.patientWard(p) === "other");
  const held = heldWards(wards).map((w) => w.key);
  const tabs = wardTpnWards().filter(([w]) => w === "other" ? otherShown : held.includes(w));
  const [ward, setWard] = React.useState(tabs.some(([w]) => w === openWard) ? openWard : tabs.length ? tabs[0][0] : "");
  const wardName = wardTitle(ward);
  const segRef = React.useRef(null);
  React.useEffect(() => {
    const seg = segRef.current, on = seg && seg.querySelector("button.on");
    if (!on || seg.scrollWidth <= seg.clientWidth) return;
    const a = on.getBoundingClientRect(), b = seg.getBoundingClientRect();
    seg.scrollLeft += a.left - b.left - (seg.clientWidth - a.width) / 2;
  }, [ward]);
  const rank = (r) => WARD_TPN_RANK[r.level] ?? (r.onTpn ? 2 : 3);
  const rows = D_R.wardTpnRows(patients, log, ward, today).sort((a, b) => rank(a) - rank(b) || bedSort(a.p, b.p));
  const onTpn = rows.filter((r) => r.onTpn).length;
  const toLook = rows.filter((r) => r.level === "crit" || r.level === "warn").length;
  const A = D_R.WARD_AA_FLAG, S = D_R.PN_STOP_EN_ML_KG;
  const open = (r) => onSelect && onSelect(r.sessionId);
  return /* @__PURE__ */ React.createElement("div", { className: "wtpn" }, /* @__PURE__ */ React.createElement("div", { className: "page-head", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "TPN ทั้งหอ", ward ? ` · ${wardName}` : ""), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "ทารก Active ที่คำสั่งล่าสุดมี TPN หรือหยุด TPN มาไม่เกิน ", D_R.WARD_TPN_RECENT_DAYS, " วัน · ค่าจากคำสั่ง Submit ล่าสุดของแต่ละคน")), /* @__PURE__ */ React.createElement("div", { className: "seg", ref: segRef, role: "group", "aria-label": "เลือก ward" }, tabs.map(([w, label]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: w,
      type: "button",
      className: ward === w ? "on" : "",
      "aria-pressed": ward === w,
      onClick: () => setWard(w)
    },
    label
  )))), /* @__PURE__ */ React.createElement("div", { className: "wtpn-tiles" }, /* @__PURE__ */ React.createElement("div", { className: "wtpn-tile" }, /* @__PURE__ */ React.createElement("div", { className: "v num" }, rows.length), /* @__PURE__ */ React.createElement("div", { className: "l" }, "ทารกในหน้านี้", /* @__PURE__ */ React.createElement("br", null), "ได้ TPN ", onTpn, " · หยุดแล้ว ", rows.length - onTpn)), /* @__PURE__ */ React.createElement("div", { className: "wtpn-tile" + (toLook > 0 ? " is-warn" : "") }, /* @__PURE__ */ React.createElement("div", { className: "v num" }, toLook), /* @__PURE__ */ React.createElement("div", { className: "l" }, "ต้องดูวันนี้", /* @__PURE__ */ React.createElement("br", null), "มี flag อย่างน้อย 1 ข้อ"))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-b" }, rows.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "wtpn-empty" }, ward ? `ยังไม่มีทารกที่ได้ TPN ใน ${wardName}` : "บัญชีนี้ยังไม่มีหอ") : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "patient-table wtpn-table" }, /* @__PURE__ */ React.createElement("table", { className: "tbl" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "เตียง"), /* @__PURE__ */ React.createElement("th", null, "ทารก"), /* @__PURE__ */ React.createElement("th", { className: "r" }, "DOL"), /* @__PURE__ */ React.createElement("th", { className: "r" }, "วัน PN"), /* @__PURE__ */ React.createElement("th", { className: "r" }, "AA", /* @__PURE__ */ React.createElement("span", { className: "th-unit" }, "g/kg/d")), /* @__PURE__ */ React.createElement("th", { className: "r" }, "Lipid", /* @__PURE__ */ React.createElement("span", { className: "th-unit" }, "g/kg/d")), /* @__PURE__ */ React.createElement("th", { className: "r" }, "GIR", /* @__PURE__ */ React.createElement("span", { className: "th-unit" }, "mg/kg/min")), /* @__PURE__ */ React.createElement("th", { className: "r" }, "EN", /* @__PURE__ */ React.createElement("span", { className: "th-unit" }, "mL/kg/d")), /* @__PURE__ */ React.createElement("th", null, "Flag"), /* @__PURE__ */ React.createElement("th", null, "Submit ล่าสุด"))), /* @__PURE__ */ React.createElement("tbody", null, rows.map((r) => /* @__PURE__ */ React.createElement(
    "tr",
    {
      key: r.sessionId,
      className: r.level === "crit" ? "is-crit" : r.level === "warn" ? "is-warn" : "",
      "data-sid": r.sessionId,
      onClick: () => open(r),
      ...rowA11y(() => open(r))
    },
    /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(BedChip, { p: r.p, stacked: true })),
    /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "wtpn-name" }, D_R.patientName(r.p) || "—", /* @__PURE__ */ React.createElement(TestTag, { p: r.p }), r.p.twinSuffix && /* @__PURE__ */ React.createElement("span", { className: "chip", style: { marginLeft: 6, fontSize: 11 } }, multiplesLabel(r.p))), /* @__PURE__ */ React.createElement("div", { className: "wtpn-sub" }, wtpnWho(r.p))),
    /* @__PURE__ */ React.createElement("td", { className: "r num" }, r.dol),
    /* @__PURE__ */ React.createElement("td", { className: "r num" }, wtpnNum(r.pnDay)),
    /* @__PURE__ */ React.createElement("td", { className: `r num ${wtpnCellCls(r, "aa")}` }, wtpnNum(r.aa)),
    /* @__PURE__ */ React.createElement("td", { className: `r num ${wtpnCellCls(r, "lipid")}` }, wtpnNum(r.lipid)),
    /* @__PURE__ */ React.createElement("td", { className: `r num ${wtpnCellCls(r, "gir")}` }, wtpnNum(r.gir)),
    /* @__PURE__ */ React.createElement("td", { className: `r num ${wtpnCellCls(r, "pnAfterEn")}` }, wtpnNum(r.en, 1), r.men ? " MEN" : ""),
    /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "wtpn-flags" }, /* @__PURE__ */ React.createElement(WardTpnFlags, { r }))),
    /* @__PURE__ */ React.createElement("td", { className: "wtpn-sub" }, wtpnSubmitted(r, today))
  ))))), /* @__PURE__ */ React.createElement("div", { className: "wtpn-cards" }, rows.map((r) => /* @__PURE__ */ React.createElement(
    "div",
    {
      key: r.sessionId,
      className: "wtpn-card" + (r.level === "crit" ? " is-crit" : r.level === "warn" ? " is-warn" : ""),
      "data-sid": r.sessionId,
      onClick: () => open(r),
      ...rowA11y(() => open(r))
    },
    /* @__PURE__ */ React.createElement("div", { className: "wtpn-card-top" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement(BedChip, { p: r.p }), " ", /* @__PURE__ */ React.createElement("span", { className: "wtpn-name" }, D_R.patientName(r.p) || "—"), /* @__PURE__ */ React.createElement(TestTag, { p: r.p })), /* @__PURE__ */ React.createElement("span", { className: "wtpn-sub" }, wtpnSubmitted(r, today))),
    /* @__PURE__ */ React.createElement("div", { className: "wtpn-sub" }, wtpnWho(r.p), " · DOL ", r.dol, r.pnDay ? ` · วัน PN ${r.pnDay}` : ""),
    /* @__PURE__ */ React.createElement("div", { className: "wtpn-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "wtpn-sub" }, "AA", /* @__PURE__ */ React.createElement("br", null), "g/kg/d"), /* @__PURE__ */ React.createElement("b", { className: wtpnCellCls(r, "aa") }, wtpnNum(r.aa))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "wtpn-sub" }, "Lipid", /* @__PURE__ */ React.createElement("br", null), "g/kg/d"), /* @__PURE__ */ React.createElement("b", { className: wtpnCellCls(r, "lipid") }, wtpnNum(r.lipid))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "wtpn-sub" }, "GIR", /* @__PURE__ */ React.createElement("br", null), "mg/kg/min"), /* @__PURE__ */ React.createElement("b", { className: wtpnCellCls(r, "gir") }, wtpnNum(r.gir))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "wtpn-sub" }, "EN", /* @__PURE__ */ React.createElement("br", null), "mL/kg/d"), /* @__PURE__ */ React.createElement("b", { className: wtpnCellCls(r, "pnAfterEn") }, wtpnNum(r.en, 1), r.men ? " MEN" : ""))),
    /* @__PURE__ */ React.createElement("div", { className: "wtpn-flags" }, /* @__PURE__ */ React.createElement(WardTpnFlags, { r }))
  )))), /* @__PURE__ */ React.createElement("div", { className: "wtpn-legend" }, /* @__PURE__ */ React.createElement("b", null, "Flag"), " บอกเรื่องที่คำสั่งวันนี้ยังแก้ได้ · AA < ", wtpnNum(A.belowGPerKg), ": preterm (GA < ", D_R.PRETERM_GA_WK, " wk) DOL ", A.fromDol, "–", A.toDol, " ที่ EN < ", A.enBelowMlKg, " mL/kg/d นับตาม DOL ของวันนี้ แม้ทารก admit ทีหลัง และนับคำสั่ง No TPN เป็น AA 0 (ESPGHAN 2018 PN, R 3.2) · DOL ", D_R.WARD_LIPID_FLAG_DOL, " ยังไม่มี lipid: preterm รวมคำสั่ง No TPN (ESPGHAN 2018 PN, R 4.2) · GIR เกิน ", D_R.GIR_HARD_HI, " แดง ต่ำกว่า ", D_R.TARGETS.gir()[0], " เหลือง ตามแถบ GIR ของแอป ไม่ขึ้น flag GIR ต่ำเมื่อนมที่นับได้เกินครึ่งของ fluid ทั้งวัน · EN ≥ เกณฑ์หยุด PN แต่ยังมี PN: ", S.below, " mL/kg/d ใน GA < ", S.belowGaWk, " wk และ ", S.atOrAbove, " ตั้งแต่ ", S.belowGaWk, " wk (NICE NG154 rec 1.8.2–1.8.3) · No TPN: คำสั่งล่าสุดไม่มี TPN อยู่ในหน้านี้ ", D_R.WARD_TPN_RECENT_DAYS, " วันนับจากคำสั่งล่าสุดที่มี TPN"), /* @__PURE__ */ React.createElement("div", { className: "wtpn-legend" }, "AA, lipid, GIR และ EN เป็นค่าที่สั่ง ไม่ใช่ค่าที่ทารกได้รับจริง · GIR นับเฉพาะ dextrose ทาง IV"))));
}
const TRIAL_RESUBMIT = "order นี้แค่ลองคำนวณไว้ ยังไม่ถึงห้อง TPN เปิดตรวจแล้วกด Submit ใหม่";
const RESUBMIT_HOW = "หมอเปิด order ดูตัวเลขที่เปลี่ยน กด Submit ใหม่";
const resubmitHowFor = (entry) => RESUBMIT_HOW + (D_R.isTrialOrder(entry) ? "" : D_R.orderHadTpn(entry) || D_R.orderCancelsTpn(entry) ? " แล้วโทรบอกห้อง TPN" : "");
function ResubmitTag({ p, entries, today }) {
  if (!isActivePatient(p)) return null;
  const trial = !D_R.trialWard(p) && [today, D_R.addDaysToDateStr(today, 1)].some((d) => todaysOrders(entries, d).some(D_R.isTrialOrder));
  if (trial) return /* @__PURE__ */ React.createElement("span", { className: "log-badge is-resubmit", title: TRIAL_RESUBMIT }, "ต้อง Submit ใหม่");
  const due = D_R.resubmitDue(entries, today);
  if (!due || D_R.isTrialOrder(due.entry)) return null;
  return /* @__PURE__ */ React.createElement(
    "span",
    {
      className: "log-badge is-resubmit",
      title: `order ${due.tomorrow ? "พรุ่งนี้" : "วันนี้"}บันทึกไว้ก่อน NeoFeed ปรับการคำนวณ ยังพิมพ์ไม่ได้ · ${resubmitHowFor(due.entry)}`
    },
    "ต้อง Submit ใหม่"
  );
}
const isPendingRow = (e) => /^(local_)?tmp_/.test(String(e?.entryId || ""));
function todaysOrders(entries, today) {
  return D_R.finalEntries(entries).filter((e) => D_R.normalizeDateStr(e.ts) === today);
}
function wardPrintableOrder(p, entries, ward, today) {
  if (!p || !isActivePatient(p) || D_R.patientWard(p) !== ward) return null;
  const orders = todaysOrders(entries, today);
  return orders.length === 1 && !isPendingRow(orders[0]) && !D_R.isTrialOrder(orders[0]) && D_R.orderPrints(orders[0], D_R.previousFinalEntry(entries, today)) && !D_R.orderHeldForResubmit(orders[0]) ? orders[0] : null;
}
function printSheetBasis(p, entries) {
  try {
    return p ? JSON.stringify([p, entries || []]) : "";
  } catch {
    return "";
  }
}
function WardPrintBatch({ batch, patients = [], log = {}, onBack }) {
  const wardName = wardTitle(batch.ward);
  const sheetsRef = React.useRef(null);
  const today = D_R.useTodayLocal();
  const stillOrder = ({ item, basis }, day) => {
    const p = patients.find((x) => x.sessionId === item.sessionId);
    const order = wardPrintableOrder(p, log[item.sessionId], batch.ward, day);
    return !!order && order.entryId === item.entryId && !!basis && basis === printSheetBasis(p, log[item.sessionId] || []);
  };
  const dayOver = today !== batch.day;
  const fresh = dayOver ? [] : batch.sheets.filter((s) => stillOrder(s, today));
  const changed = dayOver ? [] : batch.sheets.filter((s) => !fresh.includes(s));
  const freshKey = fresh.map(({ item }) => item.entryId).join("|");
  const [refused, setRefused] = React.useState("");
  React.useEffect(() => {
    const host = sheetsRef.current;
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    fresh.forEach(({ sheet }) => host.appendChild(sheet));
    return () => {
      while (host.firstChild) host.removeChild(host.firstChild);
    };
  }, [batch, freshKey]);
  const n = fresh.length;
  const print = () => {
    const now = D_R.todayLocal();
    if (now !== batch.day) {
      setRefused("day");
      return;
    }
    const host = sheetsRef.current;
    const inHost = host ? [...host.children].map((el) => el.getAttribute("data-entry-id")).join("|") : "";
    const nowKey = batch.sheets.filter((s) => stillOrder(s, now)).map(({ item }) => item.entryId).join("|");
    if (!host || inHost !== nowKey || !nowKey) {
      setRefused("changed");
      return;
    }
    setRefused("");
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };
  const autoPrinted = React.useRef(null);
  React.useEffect(() => {
    if (n === 0 || dayOver || changed.length > 0 || batch.skipped.length > 0 || autoPrinted.current === batch.token) return;
    autoPrinted.current = batch.token;
    print();
  }, [batch]);
  const held = [...batch.skipped, ...changed.map(({ item }) => ({ item, reason: "เปลี่ยนไปหลังเตรียมชุดพิมพ์ (ใบสั่งหรือข้อมูลผู้ป่วยถูกแก้ไข ลบ ย้าย หรือจำหน่าย)" }))];
  const dayOverNow = dayOver || refused === "day";
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head print-head", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", { style: { minWidth: 0 } }, /* @__PURE__ */ React.createElement("h1", null, "Print ทั้งหมด · ", wardName), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "พร้อมพิมพ์ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, dayOverNow ? 0 : n), " จาก ", /* @__PURE__ */ React.createElement("span", { className: "num" }, batch.total), " ใบ", !dayOverNow && held.length > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ข้าม ", /* @__PURE__ */ React.createElement("span", { className: "num" }, held.length), " ใบ")), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onBack, style: { fontSize: 12.5, marginTop: 10 } }, "← กลับไปรายการ")), n > 0 && !dayOverNow && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "btn primary print-all print-batch-go",
      onClick: print,
      "aria-label": `พิมพ์ ${n} ใบในครั้งเดียว`
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14, color: "#fff" }),
    " พิมพ์ ",
    /* @__PURE__ */ React.createElement("span", { className: "num" }, n),
    " ใบ"
  )), /* @__PURE__ */ React.createElement(PrinterHelp, null), /* @__PURE__ */ React.createElement("div", { className: "card print-batch-summary", style: { padding: "12px 14px", maxWidth: 760 } }, dayOverNow ? /* @__PURE__ */ React.createElement("div", { className: "print-batch-skipped", role: "alert" }, "วันเปลี่ยนแล้ว — ชุดพิมพ์นี้เป็นใบสั่งของ ", window.NEOFEED_FMT_DATE?.(batch.day) || batch.day, " จึงไม่พิมพ์ กลับไปรายการแล้วกด Print ทั้งหมดใหม่") : /* @__PURE__ */ React.createElement(React.Fragment, null, refused === "changed" && /* @__PURE__ */ React.createElement("div", { className: "print-batch-skipped", role: "alert" }, "รายการเปลี่ยนขณะกดพิมพ์ — ตรวจสอบรายการด้านล่างแล้วกดพิมพ์อีกครั้ง"), held.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "print-batch-skipped", role: "alert" }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, marginBottom: 4 } }, "ไม่ได้อยู่ในชุดพิมพ์นี้ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, held.length), " ใบ — เปิดจากรายการเพื่อตรวจสอบและพิมพ์ทีละใบ"), /* @__PURE__ */ React.createElement("ul", null, held.map(({ item, reason }) => /* @__PURE__ */ React.createElement("li", { key: item.entryId }, /* @__PURE__ */ React.createElement("strong", null, item.label || "ใบสั่ง"), " — ", reason)))), n > 0 ? /* @__PURE__ */ React.createElement("ul", { className: "print-batch-list" }, fresh.map(({ item }) => /* @__PURE__ */ React.createElement("li", { key: item.entryId }, "✓ ", item.label || "ใบสั่ง"))) : /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13, color: "var(--ink-3)" } }, "ไม่มีใบที่พิมพ์ได้ในชุดนี้"), n > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)", marginTop: 8 } }, "แพทย์ตรวจและลงนามในแต่ละใบก่อนส่งห้องยา"))), /* @__PURE__ */ React.createElement("div", { className: "print-batch", ref: sheetsRef }));
}
const WARD_PRINTER = {
  model: "HP Color LaserJet Pro MFP M479fnw",
  ssidHint: "HP216726"
};
function PrinterHelp({ onPrint = null }) {
  const [open, setOpen] = React.useState(false);
  const [n, setN] = React.useState(0);
  const body = { margin: "8px 0 10px", fontSize: 14, lineHeight: 1.65 };
  const steps = [
    {
      title: "1 เปิดใบสั่งไว้ก่อน",
      body: /* @__PURE__ */ React.createElement(React.Fragment, null, "เปิดใบสั่งที่จะพิมพ์ไว้ก่อน (บันทึกแล้ว ตรวจแล้ว) แล้วกด ", /* @__PURE__ */ React.createElement("strong", null, "Next"), " เพราะพอต่อ Wi-Fi เครื่องพิมพ์ มือถืออาจใช้ Wi-Fi ของ ward ไม่ได้")
    },
    {
      title: "2 ต่อ Wi-Fi เครื่องพิมพ์",
      body: /* @__PURE__ */ React.createElement(React.Fragment, null, "เปิด", /* @__PURE__ */ React.createElement("strong", null, "กล้องมือถือ"), " (ไม่ต้องสแกนในแอปนี้) สแกน ", /* @__PURE__ */ React.createElement("strong", null, "QR ที่ติดบนเครื่องพิมพ์"), " แล้วกดเชื่อมต่อ", /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", marginTop: 6, fontSize: 13 } }, "ถ้าไม่มี QR ให้เข้าเมนู Wi-Fi แล้วเลือกเครือข่ายที่ขึ้นต้นด้วย ", /* @__PURE__ */ React.createElement("strong", { className: "num" }, "DIRECT"), " และมี", " ", /* @__PURE__ */ React.createElement("strong", { className: "num" }, WARD_PRINTER.ssidHint), " รหัสอยู่ที่สติกเกอร์บนเครื่อง ถ้ามือถือเตือนว่าไม่มีอินเทอร์เน็ต ให้กดอยู่ต่อ"))
    },
    {
      title: "3 เปิดหน้าพิมพ์",
      body: /* @__PURE__ */ React.createElement(React.Fragment, null, "กดปุ่มด้านล่าง พอหน้าพิมพ์ของมือถือขึ้นมา ให้", /* @__PURE__ */ React.createElement("ol", { style: { margin: "6px 0 0", paddingLeft: 20 } }, /* @__PURE__ */ React.createElement("li", null, "เลือกเครื่อง ", /* @__PURE__ */ React.createElement("strong", null, "HP Color LaserJet…")), /* @__PURE__ */ React.createElement("li", null, "เปลี่ยน Paper size เป็น ", /* @__PURE__ */ React.createElement("strong", null, "A4"), " (Android มักขึ้น Letter)"), /* @__PURE__ */ React.createElement("li", null, "เช็กในตัวอย่างว่าได้ 1 หน้า แล้วกดพิมพ์")), /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", marginTop: 6, fontSize: 13 } }, "ใช้ Safari หรือ Chrome ไม่ใช่เบราว์เซอร์ในแอป LINE พิมพ์เสร็จแล้วต่อ Wi-Fi เดิมกลับ"))
    }
  ];
  const last = n === steps.length - 1;
  const close = () => {
    setOpen(false);
    setN(0);
  };
  if (!open) {
    return /* @__PURE__ */ React.createElement("div", { className: "printer-help", style: { margin: "0 0 12px", maxWidth: 760, display: "flex", gap: 8, flexWrap: "wrap" } }, onPrint && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn primary", style: { minHeight: 44 }, onClick: onPrint }, /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14, color: "#fff" }), " เปิดหน้าพิมพ์"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", style: { minHeight: 44 }, onClick: () => setOpen(true) }, /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14 }), " พิมพ์จากมือถือ สแกน QR ต่อเครื่องพิมพ์ ward"));
  }
  return /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "printer-help card",
      role: "group",
      "aria-label": "ต่อเครื่องพิมพ์ ward",
      style: { padding: "12px 14px", margin: "0 0 12px", maxWidth: 760 }
    },
    /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" } }, /* @__PURE__ */ React.createElement("strong", null, steps[n].title), /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--ink-3)", fontSize: 12.5 } }, n + 1, " / ", steps.length)),
    /* @__PURE__ */ React.createElement("div", { style: body }, steps[n].body),
    /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } }, n > 0 && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", style: { minHeight: 44 }, onClick: () => setN(n - 1) }, "← กลับ"), !last && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn primary", style: { minHeight: 44 }, onClick: () => setN(n + 1) }, "Next →"), last && onPrint && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn primary", style: { minHeight: 44 }, onClick: onPrint }, /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14, color: "#fff" }), " เปิดหน้าพิมพ์"), last && !onPrint && /* @__PURE__ */ React.createElement("span", { style: { alignSelf: "center", fontSize: 13, color: "var(--ink-3)" } }, "กดปุ่ม Print ในหน้านี้ได้เลย"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", style: { minHeight: 44, marginLeft: "auto" }, onClick: close }, "ปิด"))
  );
}
function WardPrintList({ patients, log, today, ward, onBack, onPrint, onPrintAll, onOpenPatient, onShowNeeds }) {
  const wardName = wardTitle(ward);
  const active = patients.filter((p) => isActivePatient(p) && D_R.patientWard(p) === ward).sort(bedSort);
  const rows = active.map((p) => ({ p, orders: todaysOrders(log[p.sessionId], today) })).filter((r) => r.orders.length > 0);
  const waiting = active.filter((p) => D_R.entryAskedOf(p, log[p.sessionId], today)).length;
  const olderNoOrder = active.filter((p) => D_R.isOlderChild(p) && !rows.some((r) => r.p === p)).length;
  const notDue = active.length - rows.length - waiting - olderNoOrder;
  const printable = rows.flatMap(({ p }) => {
    const order = wardPrintableOrder(p, log[p.sessionId], ward, today);
    return order ? [{
      sessionId: p.sessionId,
      entryId: order.entryId,
      label: [
        D_R.isParked(p) ? "รอเตียง" : D_R.bedLabelOf(p.currentBed || D_R.lastBed(p)),
        D_R.patientName(p),
        p.twinSuffix && multiplesLabel(p)
      ].filter(Boolean).join(" ")
    }] : [];
  });
  const [picked, setPicked] = React.useState(null);
  const isPicked = (item) => picked === null || picked.has(item.entryId);
  const queue = printable.filter(isPicked);
  const allPicked = queue.length === printable.length;
  const togglePick = (item) => {
    const next = new Set(picked === null ? printable.map((i) => i.entryId) : picked);
    if (next.has(item.entryId)) next.delete(item.entryId);
    else next.add(item.entryId);
    setPicked(next);
  };
  const pickable = !!onPrintAll && printable.length > 0;
  const itemFor = new Map(printable.map((i) => [i.sessionId, i]));
  const printWhat = allPicked ? "Print ทั้งหมด" : "Print ที่เลือก";
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head print-head", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", { style: { minWidth: 0 } }, /* @__PURE__ */ React.createElement("h1", null, "Print order · ", wardName), /* @__PURE__ */ React.createElement("div", { className: "sub" }, window.NEOFEED_FMT_DATE?.(today) || today, " · Submit แล้ว", " ", /* @__PURE__ */ React.createElement("span", { className: "num" }, rows.length), " จาก ", /* @__PURE__ */ React.createElement("span", { className: "num" }, active.length), " ราย"), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onBack, style: { fontSize: 12.5, marginTop: 10 } }, "← กลับ")), onPrintAll && rows.length > 0 && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "btn primary print-all",
      disabled: queue.length === 0,
      onClick: () => onPrintAll(queue),
      "aria-label": `${printWhat} ${queue.length} ใบ — พิมพ์ครั้งเดียวตามลำดับเตียง`
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14, color: "#fff" }),
    " ",
    printWhat,
    " ",
    /* @__PURE__ */ React.createElement("span", { className: "num" }, "(", queue.length, ")")
  )), /* @__PURE__ */ React.createElement(PrinterHelp, null), /* @__PURE__ */ React.createElement("div", { className: "print-list" }, pickable && /* @__PURE__ */ React.createElement("label", { className: "print-pick-all" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "checkbox",
      checked: allPicked,
      ref: (el) => {
        if (el) el.indeterminate = queue.length > 0 && !allPicked;
      },
      onChange: () => setPicked(allPicked ? /* @__PURE__ */ new Set() : null)
    }
  ), "เลือกทั้งหมด", /* @__PURE__ */ React.createElement("span", { className: "print-pick-n" }, "เลือกแล้ว ", /* @__PURE__ */ React.createElement("span", { className: "num" }, queue.length), " จาก ", /* @__PURE__ */ React.createElement("span", { className: "num" }, printable.length), " ใบ")), rows.map(({ p, orders }) => {
    const one = orders.length === 1 ? orders[0] : null;
    const pending = !!one && isPendingRow(one);
    const noTpn = !!one && !pending && !D_R.orderPrints(one, D_R.previousFinalEntry(log[p.sessionId], today));
    const trial = !!one && !pending && D_R.isTrialOrder(one) && D_R.trialWard(p);
    const trialMoved = !!one && !pending && D_R.isTrialOrder(one) && !trial;
    const resub = trialMoved || !!one && !pending && !noTpn && !trial && D_R.orderHeldForResubmit(one);
    const open = pending || trial || noTpn && !trialMoved ? null : one ? () => onPrint(p.sessionId, one.entryId) : () => onOpenPatient(p.sessionId);
    const action = pending ? "กำลังบันทึก…" : trial ? "ลองคำนวณ พิมพ์ไม่ได้" : noTpn && !trialMoved ? "No TPN — ไม่ต้องพิมพ์" : resub ? "เปิด order เพื่อ Submit ใหม่" : one ? "Print order" : `${orders.length} ใบสั่งวันนี้ — เลือกใน Dashboard`;
    const item = itemFor.get(p.sessionId);
    return /* @__PURE__ */ React.createElement("div", { key: p.sessionId, className: "print-item" }, pickable && (item ? /* @__PURE__ */ React.createElement("label", { className: "print-pick" }, /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "checkbox",
        checked: isPicked(item),
        onChange: () => togglePick(item),
        "aria-label": `เลือก ${item.label}`
      }
    )) : /* @__PURE__ */ React.createElement("span", { className: "print-pick", "aria-hidden": "true" })), /* @__PURE__ */ React.createElement(
      "div",
      {
        className: "print-row" + (pending ? " is-pending" : ""),
        onClick: open || void 0,
        ...open ? rowA11y(open) : {},
        "aria-label": `${action} ${D_R.patientName(p) || ""}`.trim()
      },
      /* @__PURE__ */ React.createElement("div", { className: "pr-who" }, /* @__PURE__ */ React.createElement(BedChip, { p }), /* @__PURE__ */ React.createElement("span", { className: "pr-name" }, D_R.patientName(p) || "—", /* @__PURE__ */ React.createElement(TestTag, { p })), p.twinSuffix && /* @__PURE__ */ React.createElement("span", { className: "chip", style: { fontSize: 11, fontWeight: 700 } }, multiplesLabel(p)), /* @__PURE__ */ React.createElement("span", { className: "pr-dol" }, "DOL ", D_R.liveDol(p)), resub ? /* @__PURE__ */ React.createElement("span", { className: "log-badge is-resubmit" }, "ต้อง Submit ใหม่") : /* @__PURE__ */ React.createElement("span", { className: "log-badge is-logged" }, "✓ SUBMITTED"), trialMoved && /* @__PURE__ */ React.createElement("span", { className: "pr-resub-note" }, TRIAL_RESUBMIT), resub && !trialMoved && /* @__PURE__ */ React.createElement("span", { className: "pr-resub-note" }, "NeoFeed ปรับการคำนวณหลังบันทึก order นี้ ยังพิมพ์ไม่ได้ · ", resubmitHowFor(one))),
      /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          className: "btn sm" + (one && !pending && !noTpn && !resub && !trial ? " primary" : ""),
          disabled: !open,
          tabIndex: -1,
          onClick: (e) => {
            e.stopPropagation();
            open?.();
          }
        },
        one && !pending && !noTpn && !resub && !trial && /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 12, color: "#fff" }),
        " ",
        action,
        open && /* @__PURE__ */ React.createElement(Icon, { name: "arrow", size: 11, color: one && !resub ? "#fff" : void 0 })
      )
    ));
  }), rows.length === 0 && /* @__PURE__ */ React.createElement("div", { style: { padding: "40px 16px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, active.length === 0 ? `ยังไม่มีผู้ป่วยใน ${wardName}` : `ยังไม่มีใบสั่งที่ Submit วันนี้ใน ${wardName}`), (waiting > 0 || notDue > 0 || olderNoOrder > 0) && /* @__PURE__ */ React.createElement("div", { className: "print-waiting" }, /* @__PURE__ */ React.createElement("span", null, waiting > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, "ยังไม่ Submit ", /* @__PURE__ */ React.createElement("span", { className: "num" }, waiting), " ราย — ไม่อยู่ในรายการพิมพ์"), waiting > 0 && notDue > 0 && " · ", notDue > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, "No TPN ยังไม่ถึงวันลงนม ", /* @__PURE__ */ React.createElement("span", { className: "num" }, notDue), " ราย"), (waiting > 0 || notDue > 0) && olderNoOrder > 0 && " · ", olderNoOrder > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, "เด็กโต ", /* @__PURE__ */ React.createElement("span", { className: "num" }, olderNoOrder), " ราย สั่ง TPN ในแอปยังไม่ได้")), waiting > 0 && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm", onClick: onShowNeeds }, "ดูรายชื่อ Needs entry →"))));
}
function SearchMiss({ query, wardName, elsewhere, onWardChange }) {
  return /* @__PURE__ */ React.createElement("div", { className: "search-miss" }, /* @__PURE__ */ React.createElement("div", null, "ไม่พบ “", query, "” ใน ", wardName), elsewhere.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 12 } }, elsewhere.map((x) => /* @__PURE__ */ React.createElement("button", { key: x.ward, type: "button", className: "btn sm", onClick: () => onWardChange?.(x.ward) }, "พบใน ", wardTitle(x.ward), " ", x.n, " ราย · ไปดู →"))));
}
function EntryLockNotice({ gaps, log = {}, ward, what, onOpen, onSkip, onSync, syncing = false }) {
  const [reason, setReason] = React.useState("");
  const yesterday = D_R.addDaysToDateStr(D_R.todayLocal(), -1);
  const given = reason.trim();
  return /* @__PURE__ */ React.createElement("div", { className: "entry-lock", role: "alert", style: { padding: 18, display: "flex", flexDirection: "column", gap: 12, fontSize: 14, lineHeight: 1.55 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, fontSize: 16, color: "var(--crit)" } }, "ลง Need Entry ของเมื่อวานให้ครบก่อน"), /* @__PURE__ */ React.createElement("div", null, ward, " ยังมี ", gaps.length, " ราย ที่ยังไม่ได้ลงของวันที่ ", window.NEOFEED_FMT_DATE?.(yesterday) || yesterday, " ต้องลงครบก่อนถึงจะ", what, "ได้")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, [...gaps].sort(bedSort).map((p) => {
    const label = `${D_R.bedLabelOf(p.currentBed) || "รอเตียง"} · ${D_R.patientName(p) || p.sessionId}`;
    const draft = D_R.hasDraftOnDate(log[p.sessionId], yesterday);
    const text = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", null, label), draft && /* @__PURE__ */ React.createElement("span", { className: "chip warn" }, "มีร่าง ยังไม่ Submit"));
    return onOpen ? /* @__PURE__ */ React.createElement(
      "button",
      {
        key: p.sessionId,
        type: "button",
        className: "btn",
        onClick: () => onOpen(p.sessionId, yesterday),
        style: { minHeight: 44, justifyContent: "space-between", width: "100%", gap: 8 }
      },
      /* @__PURE__ */ React.createElement("span", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" } }, text),
      /* @__PURE__ */ React.createElement("span", { style: { color: "var(--brand)", whiteSpace: "nowrap" } }, "ลงของเมื่อวาน")
    ) : /* @__PURE__ */ React.createElement("div", { key: p.sessionId, style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" } }, text);
  })), !onOpen && /* @__PURE__ */ React.createElement("div", null, "แจ้งแพทย์ให้ลงของเมื่อวาน"), onSync && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", style: { minHeight: 44, alignSelf: "flex-start" }, disabled: syncing, onClick: onSync }, syncing ? "กำลัง Sync…" : "เพิ่งลงจากเครื่องอื่น กด Sync"), /* @__PURE__ */ React.createElement("div", { style: { borderTop: "1px solid var(--line-2)", paddingTop: 12 } }, /* @__PURE__ */ React.createElement("label", { htmlFor: "entry-lock-reason", style: { display: "block", fontWeight: 600, marginBottom: 4 } }, "ถ้าเป็นเคสด่วน ใส่เหตุผลแล้วทำต่อได้เลย", /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontWeight: 400, fontSize: 12.5, color: "var(--ink-3)" } }, "เก็บไว้กับคำสั่ง ไม่พิมพ์ลงใบสั่ง ห้ามใส่ชื่อหรือ HN")), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      id: "entry-lock-reason",
      rows: 2,
      maxLength: 200,
      value: reason,
      onChange: (e) => setReason(e.target.value),
      placeholder: "เช่น เพิ่ง admit ต้องสั่ง TPN ให้ทันวันนี้",
      style: { width: "100%", boxSizing: "border-box", fontSize: 16 }
    }
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "btn",
      style: { minHeight: 44, marginTop: 8 },
      disabled: !given,
      onClick: () => onSkip({ reason: given, day: D_R.todayLocal(), at: (/* @__PURE__ */ new Date()).toISOString() })
    },
    "ทำต่อ"
  )));
}
function PatientRegistry({
  patients,
  activeId,
  role,
  log = {},
  ward,
  onWardChange,
  onSelect,
  onAdd,
  onEdit,
  onDelete,
  mergeBaseFor,
  printWard,
  onPrintWard,
  onPrintOrder,
  onPrintAll,
  onOpenWardTpn,
  wards = null,
  onOpenEntryDay,
  onSync,
  syncing = false,
  userEmail = ""
}) {
  const [filter, setFilter] = React.useState("");
  const [statFilter, setStatFilter] = React.useState(null);
  const [showAdd, setShowAdd] = React.useState(false);
  const [showLock, setShowLock] = React.useState(false);
  const [entrySkip, setEntrySkip] = React.useState(null);
  const [editPatient, setEditPatient] = React.useState(null);
  const [transferPatient, setTransferPatient] = React.useState(null);
  const [statusPatient, setStatusPatient] = React.useState(null);
  const [showArchived, setShowArchived] = React.useState(false);
  const phoneArchiveRef = React.useRef(null);
  React.useEffect(() => {
    const el = phoneArchiveRef.current;
    if (showArchived && el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
  }, [showArchived]);
  const openTransfer = (p) => setTransferPatient(p);
  const openStatus = (p) => setStatusPatient(p);
  const today = D_R.useTodayLocal();
  React.useEffect(() => {
    if (!ward) {
      setFilter("");
      setStatFilter(null);
    }
  }, [ward]);
  if (printWard && onPrintOrder) return /* @__PURE__ */ React.createElement(
    WardPrintList,
    {
      patients,
      log,
      today,
      ward: printWard,
      onBack: () => onPrintWard?.(null),
      onPrint: onPrintOrder,
      onPrintAll,
      onOpenPatient: onSelect,
      onShowNeeds: () => {
        setFilter("");
        setStatFilter("needs");
        onPrintWard?.(null);
        onWardChange?.(printWard);
      }
    }
  );
  if (!ward) return /* @__PURE__ */ React.createElement(
    WardGate,
    {
      patients,
      log,
      today,
      wards,
      userEmail,
      onPick: (w) => {
        setStatFilter(null);
        onWardChange?.(w);
      },
      onPrintList: onPrintOrder ? onPrintWard : void 0
    }
  );
  const q = filter.trim();
  const wardName = wardTitle(ward);
  const lockGaps = D_R.entryLockGaps(patients, log, ward, today);
  const openAdd = (skip) => {
    setShowLock(false);
    setEntrySkip(skip);
    setShowAdd(true);
  };
  const wardPatients = patients.filter((p) => D_R.patientWard(p) === ward);
  const byBed = [...wardPatients].sort(bedSort);
  const search = q ? D_R.searchPatients(byBed, q) : null;
  const sorted = search ? search.hits : byBed;
  const activeSorted = sorted.filter(isActivePatient);
  const loggedSet = new Set(
    wardPatients.filter((p) => isActivePatient(p) && D_R.hasLogOnDate(log[p.sessionId], today)).map((p) => p.sessionId)
  );
  const needsSet = new Set(
    wardPatients.filter((p) => isActivePatient(p) && D_R.entryAskedOf(p, log[p.sessionId], today)).map((p) => p.sessionId)
  );
  const draftSet = new Set(
    wardPatients.filter((p) => isActivePatient(p) && !loggedSet.has(p.sessionId) && D_R.hasDraftOnDate(log[p.sessionId], today)).map((p) => p.sessionId)
  );
  const shownActive = statFilter === "logged" ? activeSorted.filter((p) => loggedSet.has(p.sessionId)) : statFilter === "needs" ? activeSorted.filter((p) => needsSet.has(p.sessionId)) : statFilter === "draft" ? activeSorted.filter((p) => draftSet.has(p.sessionId)) : activeSorted;
  const STAT_FILTER_LABEL = { logged: "Logged today", needs: "Needs entry", draft: "Draft" };
  const ARCHIVE_VISIBLE_DAYS = 7;
  const daysSinceStatus = (p) => {
    if (!p.statusDate) return Infinity;
    const changed = /* @__PURE__ */ new Date(p.statusDate + "T00:00:00");
    if (isNaN(changed)) return Infinity;
    return Math.floor((/* @__PURE__ */ new Date(today + "T00:00:00") - changed) / 864e5);
  };
  const archivedSorted = sorted.filter(
    (p) => !isActivePatient(p) && daysSinceStatus(p) <= ARCHIVE_VISIBLE_DAYS
  );
  const activePatients = wardPatients.filter(isActivePatient);
  const totalActive = activePatients.length;
  const loggedToday = loggedSet.size;
  const needsLog = needsSet.size;
  const draftCount = draftSet.size;
  const elsewhere = q && activeSorted.length === 0 ? [...D_R.WARDS.map((x) => x.key), "other"].filter((w) => w !== ward).map((w) => ({
    ward: w,
    n: D_R.searchPatients(patients.filter((p) => D_R.patientWard(p) === w && isActivePatient(p)), q).hits.length
  })).filter((x) => x.n > 0) : [];
  const miss = /* @__PURE__ */ React.createElement(SearchMiss, { query: q, wardName, elsewhere, onWardChange });
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, wardName), /* @__PURE__ */ React.createElement("div", { className: "sub" }, wardPatients.length, " sessions · ", totalActive, " active")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" } }, onOpenWardTpn && /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onOpenWardTpn, style: { fontSize: 12.5 } }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14 }), " TPN ทั้งหอ"), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: () => {
    setFilter("");
    setStatFilter(null);
    onWardChange?.(null);
  }, style: { fontSize: 12.5 } }, "← เปลี่ยน ward"))), /* @__PURE__ */ React.createElement("div", { className: "reg-stats", role: "group", "aria-label": "กรองรายชื่อ" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "reg-stat s-brand",
      "aria-pressed": statFilter === null,
      onClick: () => setStatFilter(null)
    },
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-val" }, totalActive),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-lbl" }, "Active")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: `reg-stat ${needsLog === 0 ? "" : needsLog <= 1 ? "s-warn" : "s-crit"}${statFilter === "needs" ? " is-on" : ""}`,
      "aria-pressed": statFilter === "needs",
      onClick: () => setStatFilter((f) => f === "needs" ? null : "needs")
    },
    /* @__PURE__ */ React.createElement(RegStatMark, { tone: needsLog === 0 ? null : needsLog <= 1 ? "warn" : "crit" }),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-val" }, needsLog),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-lbl" }, "Needs entry")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: `reg-stat ${draftCount > 0 ? "s-warn" : ""}${statFilter === "draft" ? " is-on" : ""}`,
      "aria-pressed": statFilter === "draft",
      onClick: () => setStatFilter((f) => f === "draft" ? null : "draft")
    },
    /* @__PURE__ */ React.createElement(RegStatMark, { tone: draftCount > 0 ? "warn" : null }),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-val" }, draftCount),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-lbl" }, "Draft")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: `reg-stat ${needsLog === 0 && totalActive > 0 ? "s-ok" : loggedToday > 0 ? "s-warn" : "s-crit"}${statFilter === "logged" ? " is-on" : ""}`,
      "aria-pressed": statFilter === "logged",
      onClick: () => setStatFilter((f) => f === "logged" ? null : "logged")
    },
    /* @__PURE__ */ React.createElement(RegStatMark, { tone: needsLog === 0 && totalActive > 0 ? "ok" : loggedToday > 0 ? "warn" : "crit" }),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-val" }, loggedToday),
    /* @__PURE__ */ React.createElement("span", { className: "reg-stat-lbl" }, "Logged today")
  )), /* @__PURE__ */ React.createElement("div", { className: "reg-filter" }, /* @__PURE__ */ React.createElement("div", { className: "reg-search" }, /* @__PURE__ */ React.createElement("div", { className: "s-ico" }, /* @__PURE__ */ React.createElement(Icon, { name: "search", size: 14 })), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "inp",
      lang: "th",
      inputMode: "search",
      enterKeyHint: "search",
      autoComplete: "off",
      autoCorrect: "off",
      autoCapitalize: "off",
      spellCheck: false,
      "aria-label": `ค้นหาผู้ป่วยใน ${wardName}`,
      placeholder: "เตียง / ชื่อ / นามสกุล",
      value: filter,
      onChange: (e) => setFilter(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Escape" && filter) {
          e.preventDefault();
          setFilter("");
        }
      }
    }
  ), filter && /* @__PURE__ */ React.createElement("button", { type: "button", className: "s-clear", "aria-label": "ล้างคำค้นหา", onClick: () => setFilter("") }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("button", { className: "btn primary", style: { whiteSpace: "nowrap" }, onClick: () => lockGaps.length ? setShowLock(true) : openAdd(null) }, /* @__PURE__ */ React.createElement(Icon, { name: "plus", size: 14, color: "#fff" }), " New session")), q && activeSorted.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "reg-search-note" }, "พบ ", activeSorted.length, " รายใน ", wardName, search.thai && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ค้นเป็น “", search.thai, "” (แป้นพิมพ์ภาษาไทย)")), statFilter && /* @__PURE__ */ React.createElement("div", { className: "reg-filter-note", role: "status" }, /* @__PURE__ */ React.createElement("span", { className: "reg-filter-text" }, "แสดงเฉพาะ ", /* @__PURE__ */ React.createElement("strong", null, STAT_FILTER_LABEL[statFilter]), " · ", /* @__PURE__ */ React.createElement("span", { className: "num" }, shownActive.length), " จาก ", /* @__PURE__ */ React.createElement("span", { className: "num" }, activeSorted.length), " ราย"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm reg-filter-all", onClick: () => setStatFilter(null) }, "แสดงทั้งหมด")), /* @__PURE__ */ React.createElement("div", { className: "patient-card-list" }, shownActive.map((p) => {
    const last = D_R.currentWeight(p, log[p.sessionId]) || null;
    const dol = D_R.liveDol(p);
    const delta = last ? last.w - p.bw : 0;
    const deltaPct = delta / p.bw * 100;
    const deltaColor = deltaPct < -10 ? "var(--crit)" : deltaPct < 0 ? "var(--warn-ink)" : "var(--ok)";
    const isActive = p.sessionId === activeId;
    const entries = D_R.finalEntries(log[p.sessionId]);
    const lastEntry = entries[entries.length - 1];
    const hasToday = loggedSet.has(p.sessionId);
    const draftToday = draftSet.has(p.sessionId);
    const needsToday = needsSet.has(p.sessionId);
    const older = D_R.isOlderChild(p);
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: p.sessionId,
        className: "patient-mc" + (isActive ? " active" : ""),
        onClick: () => onSelect(p.sessionId),
        ...rowA11y(() => onSelect(p.sessionId))
      },
      /* @__PURE__ */ React.createElement("div", { className: "pmc-row pmc-head" }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, /* @__PURE__ */ React.createElement("span", { className: "pmc-name" }, D_R.patientName(p) || "—", /* @__PURE__ */ React.createElement(TestTag, { p })), p.twinSuffix && /* @__PURE__ */ React.createElement("span", { className: "pmc-twin chip", style: { fontSize: 11, fontWeight: 700 } }, multiplesLabel(p)), !older && /* @__PURE__ */ React.createElement("span", { className: "pmc-dol" }, "DOL ", dol)), /* @__PURE__ */ React.createElement(StatusChipButton, { p, onOpen: openStatus })),
      /* @__PURE__ */ React.createElement("div", { className: "pmc-row" }, /* @__PURE__ */ React.createElement(BedChipButton, { p, onOpen: openTransfer }), /* @__PURE__ */ React.createElement(WhoMeta, { p })),
      p.diagnosis && /* @__PURE__ */ React.createElement("div", { className: "pmc-diagnosis" }, p.diagnosis),
      /* @__PURE__ */ React.createElement("div", { className: "pmc-row pmc-stats" }, !older && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("span", { className: "pmc-lbl" }, "Wt"), /* @__PURE__ */ React.createElement("span", { className: "num" }, last?.w?.toLocaleString() || "—"), " g"), /* @__PURE__ */ React.createElement("span", { style: { color: last ? deltaColor : "var(--ink-3)" } }, /* @__PURE__ */ React.createElement("span", { className: "pmc-lbl" }, "Δ"), last ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { className: "num" }, delta >= 0 ? "+" : "", delta), " g (", D_R.displayNum(deltaPct, 1), "%)") : /* @__PURE__ */ React.createElement("span", { className: "num" }, "—"))), (hasToday || draftToday || needsToday) && /* @__PURE__ */ React.createElement(
        "span",
        {
          className: "log-badge" + (hasToday ? " is-logged" : draftToday ? " is-draft" : ""),
          title: hasToday ? "บันทึกวันนี้แล้ว" : draftToday ? "บันทึกร่างไว้ — กรอกให้ครบแล้ว Submit" : lastEntry ? `บันทึกล่าสุด DOL ${D_R.entryDol(p, lastEntry)}` : "ยังไม่มีบันทึก"
        },
        hasToday ? "✓ LOGGED" : draftToday ? D_R.draftNeedsWeight(p, log[p.sessionId], today) ? "DRAFT · ยังไม่ใส่น้ำหนัก" : "DRAFT" : "NEEDS ENTRY"
      ), /* @__PURE__ */ React.createElement(NoTpnTag, { p, entries: log[p.sessionId] }), /* @__PURE__ */ React.createElement(ResubmitTag, { p, entries: log[p.sessionId], today })),
      /* @__PURE__ */ React.createElement("div", { className: "pmc-actions" }, /* @__PURE__ */ React.createElement(
        "button",
        {
          className: "btn sm pmc-bed",
          onClick: (e) => {
            e.stopPropagation();
            openTransfer(p);
          },
          "aria-label": `${D_R.isParked(p) ? "เลือกเตียง" : "ย้ายเตียง"} ${D_R.patientName(p)}`.trim()
        },
        "⇄ ",
        D_R.isParked(p) ? "เลือกเตียง" : "ย้ายเตียง"
      ), /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: (e) => {
        e.stopPropagation();
        setEditPatient(p);
      } }, "Edit"), /* @__PURE__ */ React.createElement("button", { className: "btn sm primary", onClick: (e) => {
        e.stopPropagation();
        onSelect(p.sessionId);
      } }, "Open ", /* @__PURE__ */ React.createElement(Icon, { name: "arrow", size: 11, color: "#fff" })))
    );
  }), activeSorted.length === 0 && /* @__PURE__ */ React.createElement("div", { style: { padding: "48px 16px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, q ? miss : `ยังไม่มีผู้ป่วยใน ${ward === "other" ? "กลุ่มนี้" : wardTitle(ward)}`), activeSorted.length > 0 && shownActive.length === 0 && /* @__PURE__ */ React.createElement("div", { style: { padding: "32px 16px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, "ไม่มีผู้ป่วย ", STAT_FILTER_LABEL[statFilter], q ? ` ที่ตรงกับ “${q}”` : "", " ใน ", wardName), !statFilter && archivedSorted.length > 0 && /* @__PURE__ */ React.createElement("div", { ref: phoneArchiveRef, style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { width: "100%", justifyContent: "center", color: "var(--ink-3)", fontSize: 12 },
      onClick: () => setShowArchived((s) => !s)
    },
    showArchived ? "▲" : "▼",
    " Discharged / Transferred / Expired (",
    archivedSorted.length,
    ")"
  ), showArchived && archivedSorted.map((p) => /* @__PURE__ */ React.createElement(
    "div",
    {
      key: p.sessionId,
      className: "patient-mc",
      style: { opacity: 0.55 },
      onClick: () => onSelect(p.sessionId)
    },
    /* @__PURE__ */ React.createElement("div", { className: "pmc-row pmc-head" }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, /* @__PURE__ */ React.createElement("span", { className: "pmc-name" }, D_R.patientName(p) || "—", /* @__PURE__ */ React.createElement(TestTag, { p })), p.twinSuffix && /* @__PURE__ */ React.createElement("span", { className: "pmc-twin chip", style: { fontSize: 11, fontWeight: 700 } }, multiplesLabel(p)), /* @__PURE__ */ React.createElement(BedChip, { p })), /* @__PURE__ */ React.createElement(StatusChipButton, { p, onOpen: openStatus })),
    /* @__PURE__ */ React.createElement("div", { className: "pmc-row" }, /* @__PURE__ */ React.createElement(WhoMeta, { p })),
    p.diagnosis && /* @__PURE__ */ React.createElement("div", { className: "pmc-diagnosis" }, p.diagnosis),
    /* @__PURE__ */ React.createElement("div", { className: "pmc-actions" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        className: "btn sm",
        style: { gridColumn: 2 },
        onClick: (e) => {
          e.stopPropagation();
          setEditPatient(p);
        }
      },
      "Edit"
    ))
  )))), /* @__PURE__ */ React.createElement("div", { className: "card patient-table" }, /* @__PURE__ */ React.createElement("table", { className: "tbl", style: { tableLayout: "fixed", width: "100%" } }, /* @__PURE__ */ React.createElement("colgroup", null, /* @__PURE__ */ React.createElement("col", { style: { width: 90 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 68 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 62 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 62 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 68 } }), /* @__PURE__ */ React.createElement("col", null), /* @__PURE__ */ React.createElement("col", { style: { width: 48 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 78 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 108 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 118 } }), /* @__PURE__ */ React.createElement("col", { style: { width: 150 } })), /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Bed"), /* @__PURE__ */ React.createElement("th", null, "Name"), /* @__PURE__ */ React.createElement("th", null, "GA"), /* @__PURE__ */ React.createElement("th", null, "PCA"), /* @__PURE__ */ React.createElement("th", null, "BW (g)"), /* @__PURE__ */ React.createElement("th", null, "Diagnosis"), /* @__PURE__ */ React.createElement("th", null, "DOL"), /* @__PURE__ */ React.createElement("th", null, "Wt now"), /* @__PURE__ */ React.createElement("th", null, "Δ birth"), /* @__PURE__ */ React.createElement("th", null, "Status"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, shownActive.map((p) => {
    const last = D_R.currentWeight(p, log[p.sessionId]) || null;
    const dol = D_R.liveDol(p);
    const delta = last ? last.w - p.bw : 0;
    const deltaPct = delta / p.bw * 100;
    const entries = D_R.finalEntries(log[p.sessionId]);
    const lastEntry = entries[entries.length - 1];
    const hasToday = loggedSet.has(p.sessionId);
    const draftToday = draftSet.has(p.sessionId);
    const olderRow = D_R.isOlderChild(p);
    const needsToday = needsSet.has(p.sessionId);
    const isSelected = p.sessionId === activeId;
    return /* @__PURE__ */ React.createElement(
      "tr",
      {
        key: p.sessionId,
        className: isSelected ? "p-active" : "",
        style: { cursor: "pointer" },
        onClick: () => onSelect(p.sessionId),
        tabIndex: 0,
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(p.sessionId);
          }
        }
      },
      /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(BedChipButton, { p, stacked: true, onOpen: openTransfer })),
      /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, fontSize: 14 } }, D_R.patientName(p) || "—", /* @__PURE__ */ React.createElement(TestTag, { p })), p.twinSuffix && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)" } }, multiplesLabel(p))),
      olderRow ? /* @__PURE__ */ React.createElement("td", { className: "num older-age", colSpan: 2, style: { fontWeight: 600, color: "var(--brand-2)" } }, olderWho(p).age) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("td", { className: "num", style: { fontWeight: 600, color: "var(--brand-2)" } }, D_R.fmtGA(p.ga)), /* @__PURE__ */ React.createElement("td", { className: "num", style: { fontWeight: 600, color: "var(--ok)" } }, D_R.fmtGA(D_R.pmaShort(p.ga, dol)))),
      /* @__PURE__ */ React.createElement("td", { className: "num" }, olderRow ? `${olderWho(p).kg} kg` : p.bw.toLocaleString()),
      /* @__PURE__ */ React.createElement("td", { style: { color: "var(--ink-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.diagnosis),
      /* @__PURE__ */ React.createElement("td", { className: "num", style: { fontWeight: 700, color: "var(--brand-2)", fontSize: 15 } }, olderRow ? "—" : dol),
      /* @__PURE__ */ React.createElement("td", { className: "num" }, olderRow ? "—" : last ? `${last.w.toLocaleString()} g` : "—"),
      /* @__PURE__ */ React.createElement("td", { className: "num", style: { color: olderRow || !last ? "var(--ink-3)" : deltaPct < -10 ? "var(--crit)" : deltaPct < 0 ? "var(--warn-ink)" : "var(--ok)", fontWeight: 600 } }, last && !olderRow ? /* @__PURE__ */ React.createElement(React.Fragment, null, delta >= 0 ? "+" : "", delta, " g", /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 400, color: "var(--ink-3)", fontSize: 11, marginLeft: 3 } }, "(", D_R.displayNum(deltaPct, 1), "%)")) : "—"),
      /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(StatusChipButton, { p, onOpen: openStatus }), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 3 } }, (hasToday || draftToday || needsToday) && /* @__PURE__ */ React.createElement(
        "span",
        {
          className: "log-badge" + (hasToday ? " is-logged" : draftToday ? " is-draft" : ""),
          title: hasToday ? "บันทึกวันนี้แล้ว" : draftToday ? "บันทึกร่างไว้ — กรอกให้ครบแล้ว Submit" : lastEntry ? `บันทึกล่าสุด DOL ${D_R.entryDol(p, lastEntry)}` : "ยังไม่มีบันทึก"
        },
        hasToday ? "✓ LOGGED" : draftToday ? D_R.draftNeedsWeight(p, log[p.sessionId], today) ? "DRAFT · ยังไม่ใส่น้ำหนัก" : "DRAFT" : "NEEDS ENTRY"
      ), /* @__PURE__ */ React.createElement(NoTpnTag, { p, entries: log[p.sessionId] }), /* @__PURE__ */ React.createElement(ResubmitTag, { p, entries: log[p.sessionId], today }))),
      /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "nowrap" } }, /* @__PURE__ */ React.createElement(
        "button",
        {
          className: "btn sm",
          title: "ย้ายเตียง",
          onClick: (e) => {
            e.stopPropagation();
            openTransfer(p);
          },
          style: { padding: "0 8px", fontSize: 13 }
        },
        "⇄"
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          className: "btn sm",
          style: { padding: "0 8px" },
          onClick: (e) => {
            e.stopPropagation();
            setEditPatient(p);
          }
        },
        "Edit"
      ), /* @__PURE__ */ React.createElement(
        "button",
        {
          className: "btn sm",
          style: {
            padding: "0 8px",
            background: "var(--brand)",
            color: "#fff",
            borderColor: "var(--brand-2)"
          },
          onClick: (e) => {
            e.stopPropagation();
            onSelect(p.sessionId);
          }
        },
        "Open ",
        /* @__PURE__ */ React.createElement(Icon, { name: "arrow", size: 11, color: "#fff" })
      )))
    );
  }), !statFilter && archivedSorted.length > 0 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: 11, style: { padding: "6px 12px", background: "var(--bg-2)", borderTop: "2px solid var(--line)" } }, /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn sm",
      style: { color: "var(--ink-3)", fontSize: 11 },
      onClick: (e) => {
        e.stopPropagation();
        setShowArchived((s) => !s);
      }
    },
    showArchived ? "▲" : "▼",
    " Discharged / Transferred / Expired (",
    archivedSorted.length,
    ")"
  ))), !statFilter && showArchived && archivedSorted.map((p) => /* @__PURE__ */ React.createElement(
    "tr",
    {
      key: p.sessionId,
      style: { opacity: 0.5, cursor: "pointer" },
      onClick: () => onSelect(p.sessionId)
    },
    /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(BedChip, { p, stacked: true })),
    /* @__PURE__ */ React.createElement("td", { style: { fontWeight: 600, fontSize: 13 } }, D_R.patientName(p) || "—", /* @__PURE__ */ React.createElement(TestTag, { p })),
    D_R.isOlderChild(p) ? /* @__PURE__ */ React.createElement("td", { className: "num older-age", colSpan: 2 }, olderWho(p).age) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("td", { className: "num" }, D_R.fmtGA(p.ga)), /* @__PURE__ */ React.createElement("td", { className: "num" }, D_R.fmtGA(D_R.pmaShort(p.ga, D_R.liveDol(p))))),
    /* @__PURE__ */ React.createElement("td", { className: "num" }, D_R.isOlderChild(p) ? `${olderWho(p).kg} kg` : p.bw.toLocaleString()),
    /* @__PURE__ */ React.createElement("td", { style: { color: "var(--ink-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.diagnosis),
    /* @__PURE__ */ React.createElement("td", { colSpan: 3 }),
    /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement(StatusChipButton, { p, onOpen: openStatus })),
    /* @__PURE__ */ React.createElement("td", { style: { display: "flex", gap: 4, justifyContent: "flex-end" } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: (e) => {
      e.stopPropagation();
      setEditPatient(p);
    } }, "Edit"))
  )))), (q ? activeSorted.length === 0 : sorted.length === 0) && /* @__PURE__ */ React.createElement("div", { style: { padding: "48px 24px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, q ? miss : ward === "other" && !D_R.TEST_AREA_OPEN ? "ยังไม่มีผู้ป่วยในกลุ่มนี้" : `ยังไม่มีผู้ป่วยใน ${ward === "other" ? "กลุ่มนี้" : wardTitle(ward)} — กด New session เพื่อเริ่มต้น`), activeSorted.length > 0 && shownActive.length === 0 && /* @__PURE__ */ React.createElement("div", { style: { padding: "32px 24px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, "ไม่มีผู้ป่วย ", STAT_FILTER_LABEL[statFilter], q ? ` ที่ตรงกับ “${q}”` : "", " ใน ", wardName)), showAdd && /* @__PURE__ */ React.createElement(
    NewPatientModal,
    {
      patients,
      ward,
      wards: heldWards(wards).map((w) => w.key),
      onClose: () => setShowAdd(false),
      onSubmit: (p, extra) => onAdd(p, { ...extra, entryLockWard: ward, entryLockSkip: entrySkip })
    }
  ), showLock && lockGaps.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: () => setShowLock(false) }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 440 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "ยังเปิด New session ไม่ได้"), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", "aria-label": "ปิด", onClick: () => setShowLock(false) }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement(
    EntryLockNotice,
    {
      gaps: lockGaps,
      log,
      ward: wardName,
      what: "เปิด New session ",
      onOpen: onOpenEntryDay,
      onSkip: openAdd,
      onSync,
      syncing
    }
  ))), editPatient && /* @__PURE__ */ React.createElement(
    EditPatientModal,
    {
      patient: editPatient,
      patients,
      onClose: () => setEditPatient(null),
      onSubmit: (p, base) => onEdit?.(p, base),
      mergeBaseFor,
      onDelete,
      canDeleteHop: role === "doctor" || role === "admin"
    }
  ), transferPatient && /* @__PURE__ */ React.createElement(
    TransferBedModal,
    {
      patient: transferPatient,
      patients,
      onClose: () => setTransferPatient(null),
      onSubmit: (p, base) => onEdit?.(p, base),
      mergeBaseFor
    }
  ), statusPatient && /* @__PURE__ */ React.createElement(
    StatusModal,
    {
      patient: statusPatient,
      patients,
      onClose: () => setStatusPatient(null),
      onSubmit: (p, base) => onEdit?.(p, base),
      mergeBaseFor
    }
  ));
}
const GA_WEEK_OPTIONS = Array.from({ length: 22 }, (_, i) => 22 + i);
function BedSelect({ value, onChange, allowUnassigned = false, style, occupancy, occupiedSelectable = false, wards = null }) {
  const current = D_R.normalizeBed(value);
  const isKnown = current === "" || D_R.BED_OPTIONS.includes(current);
  const takenBy = (b) => occupancy?.get(b);
  return /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "sel",
      style,
      value: current,
      onChange: (e) => onChange(e.target.value)
    },
    (allowUnassigned || current === "") && /* @__PURE__ */ React.createElement("option", { value: "" }, "— ยังไม่ระบุเตียง —"),
    D_R.BED_OPTIONS.filter((b) => !Array.isArray(wards) || wards.includes(D_R.wardGroup(b))).map((b) => {
      const holder = takenBy(b);
      return /* @__PURE__ */ React.createElement("option", { key: b, value: b, disabled: !!holder && !occupiedSelectable }, holder ? `${D_R.bedLabelOf(b)} · ไม่ว่าง (${D_R.patientName(holder) || holder.sessionId})` : D_R.bedLabelOf(b));
    }),
    !isKnown && /* @__PURE__ */ React.createElement("option", { value: current }, current, " (ไม่อยู่ในรายการเตียง)")
  );
}
function useModalSubmit(onSubmit, onClose) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const busyRef = React.useRef(false);
  const mountedRef = React.useRef(true);
  React.useEffect(() => () => {
    mountedRef.current = false;
  }, []);
  const fallback = "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง";
  const [duplicateAsk, setDuplicateAsk] = React.useState("");
  const lastPayload = React.useRef(null);
  const finish = (res) => {
    busyRef.current = false;
    if (!mountedRef.current) return;
    setBusy(false);
    if (res && res.ok === false) {
      setError(res.error || fallback);
      setDuplicateAsk(res.duplicateQuestion || "");
      return;
    }
    onClose();
  };
  const submit = (payload, extra) => {
    if (busyRef.current) return;
    setError("");
    setDuplicateAsk("");
    lastPayload.current = payload;
    let out;
    try {
      out = onSubmit(payload, extra);
    } catch (e) {
      setError(e && e.message || fallback);
      return;
    }
    if (!out || typeof out.then !== "function") {
      finish(out);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    out.then(finish, (e) => finish({ ok: false, error: e && e.message || fallback }));
  };
  const asked = (payloadNow) => !!duplicateAsk && JSON.stringify(payloadNow) === JSON.stringify(lastPayload.current);
  const confirmNewInfant = () => submit(lastPayload.current, { confirmDuplicate: true });
  return { busy, error, submit, duplicateAsk, asked, confirmNewInfant };
}
function AdmitDateIssue({ issue, correction, onFix }) {
  if (!issue) return null;
  const canFix = issue.code === "buddhistEra" && correction && onFix;
  return /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4, fontSize: 11, color: "var(--crit)", lineHeight: 1.45 } }, issue.message, canFix && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "btn sm",
      style: { marginLeft: 8, fontSize: 11 },
      onClick: () => onFix(correction)
    },
    "ใช้ ",
    correction
  ));
}
function useMergeBase(mergeBaseFor, sessionId) {
  const ref = React.useRef(void 0);
  if (ref.current === void 0) ref.current = mergeBaseFor ? mergeBaseFor(sessionId) ?? null : void 0;
  return ref.current;
}
function SubmitError({ error }) {
  if (!error) return null;
  return /* @__PURE__ */ React.createElement("div", { role: "alert", className: "modal-submit-error", style: {
    padding: "8px 12px",
    background: "var(--crit-bg)",
    border: "1px solid var(--crit-line)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--crit)",
    lineHeight: 1.5
  } }, error);
}
const NAME_TITLE_PARTS = ["ดช", "ดญ", "นส"];
function NameFields({ value, onChange }) {
  const { foreign } = value;
  const [wrongScript, setWrongScript] = React.useState({ first: false, last: false });
  const [draft, setDraft] = React.useState({ first: null, last: null });
  const composing = React.useRef({ first: false, last: false });
  const commit = (key, raw) => {
    setDraft((d) => ({ ...d, [key]: null }));
    setWrongScript((s) => ({ ...s, [key]: (foreign ? /[\u0E00-\u0E7F]/ : /[A-Za-z]/).test(raw) }));
    onChange({ ...value, [key]: D_R.namePart(raw, foreign) });
  };
  const note = (key, part) => wrongScript[key] ? foreign ? "ติ๊ก “ชาวต่างชาติ” ไว้ — พิมพ์เป็นภาษาอังกฤษ" : "พิมพ์เป็นภาษาไทย (ชาวต่างชาติ: ติ๊กช่องด้านล่าง)" : !foreign && NAME_TITLE_PARTS.includes(part) ? "ไม่ต้องใส่คำนำหน้า (ด.ช. / ด.ญ. / น.ส.)" : "";
  const box = (key, label, example) => {
    const part = value[key];
    const says = note(key, part);
    return /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, label, " ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(2 ตัวอักษร)")), /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "inp",
        lang: foreign ? "en" : "th",
        value: draft[key] ?? part,
        placeholder: example,
        autoComplete: "off",
        autoCorrect: "off",
        autoCapitalize: foreign ? "words" : "off",
        spellCheck: false,
        onCompositionStart: () => {
          composing.current[key] = true;
        },
        onCompositionEnd: (e) => {
          composing.current[key] = false;
          commit(key, e.currentTarget.value);
        },
        onChange: (e) => {
          const raw = e.target.value;
          if (composing.current[key]) setDraft((d) => ({ ...d, [key]: raw }));
          else commit(key, raw);
        }
      }
    ), says && /* @__PURE__ */ React.createElement("div", { className: "name-note" }, says));
  };
  return /* @__PURE__ */ React.createElement("div", { className: "name-fields" }, /* @__PURE__ */ React.createElement("div", { className: "row-2 pair-row" }, box("first", "ชื่อ", foreign ? "เช่น John → Jo" : "เช่น เรยา → รย"), box("last", "นามสกุล", foreign ? "เช่น Smith → Sm" : "เช่น ทองดี → ทอ")), /* @__PURE__ */ React.createElement("div", { className: "name-rule" }, foreign ? "2 ตัวอักษรแรกของชื่อและนามสกุล ภาษาอังกฤษ" : "2 ตัวอักษรแรกของชื่อและนามสกุล ไม่นับสระและวรรณยุกต์ · ไม่ต้องใส่คำนำหน้า"), /* @__PURE__ */ React.createElement("label", { className: "name-foreign" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: foreign, onChange: (e) => {
    setWrongScript({ first: false, last: false });
    setDraft({ first: null, last: null });
    onChange({ first: "", last: "", foreign: e.target.checked });
  } }), "ชาวต่างชาติ — ใช้ชื่อภาษาอังกฤษ"));
}
function PnIndicationFields({ indication, onIndication, liverDx, onLiverDx, renalDx, onRenalDx }) {
  return /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Indication for PN"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: indication, onChange: (e) => onIndication(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "— เลือก —"), D_R.PN_INDICATIONS.map((x) => /* @__PURE__ */ React.createElement("option", { key: x, value: x }, x)))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, " "), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 14, height: 34 } }, /* @__PURE__ */ React.createElement("label", { className: "liver-dx-chk", style: { display: "flex", alignItems: "center", gap: 5, cursor: "pointer" } }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: liverDx, onChange: (e) => onLiverDx(e.target.checked) }), "Liver Dysfunction"), /* @__PURE__ */ React.createElement("label", { className: "renal-dx-chk", style: { display: "flex", alignItems: "center", gap: 5, cursor: "pointer" } }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: renalDx, onChange: (e) => onRenalDx(e.target.checked) }), "Renal Dysfunction"))));
}
function SkBedFields({ value, onChange, wards, occupancy, quietTaken = false, startAt = "", onWard = null }) {
  const runs = React.useMemo(() => D_R.groupBedRuns(wards), [wards]);
  const start = D_R.normalizeBed(value).match(/^(\S+) (\d+)$/);
  const home = runs.find((r) => r.prefix === startAt) || runs.find((r) => r.ward === startAt) || runs[0] || {};
  const [run, setRun] = React.useState(start && runs.some((r) => r.prefix === start[1]) ? start[1] : home.prefix || "");
  const [no, setNo] = React.useState(start ? start[2] : "");
  const topOf = (prefix) => (runs.find((r) => r.prefix === prefix) || {}).count || 0;
  const bedOf = (prefix, v) => /^\d+$/.test(String(v)) && Number(v) >= 1 && Number(v) <= topOf(prefix) ? `${prefix} ${Number(v)}` : "";
  const bed = bedOf(run, no);
  const holder = bed && occupancy ? occupancy.get(bed) : null;
  const pick = (prefix, v) => {
    setRun(prefix);
    setNo(v);
    if (onWard) onWard(prefix);
    onChange(bedOf(prefix, v));
  };
  const firstFree = (prefix) => {
    const b = D_R.BED_OPTIONS.find((x) => D_R.bedWard(x) === prefix && !(occupancy && occupancy.get(x)));
    return b ? b.slice(prefix.length + 1) : "";
  };
  const max = topOf(run);
  return /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Ward"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: run, onChange: (e) => pick(e.target.value, firstFree(e.target.value)) }, runs.map((r) => /* @__PURE__ */ React.createElement("option", { key: r.prefix, value: r.prefix }, r.label)))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Bed ", /* @__PURE__ */ React.createElement("span", { className: "bed-range", style: { fontWeight: 400, color: "var(--ink-3)" } }, "1–", max)), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      inputMode: "numeric",
      className: "inp",
      min: 1,
      max,
      step: 1,
      style: { flex: 1 },
      value: no,
      onChange: (e) => pick(run, e.target.value.trim()),
      placeholder: "เลขเตียง"
    }
  ), /* @__PURE__ */ React.createElement("span", { className: "bed-reads num", style: { fontSize: 13, fontWeight: 600, color: "var(--brand-2)", whiteSpace: "nowrap" } }, bed ? D_R.bedLabelOf(bed) : "")), no !== "" && !bed && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--crit)", marginTop: 4 } }, "วอร์ดนี้มีเตียง 1–", max), holder && !quietTaken && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--crit)", marginTop: 4 } }, D_R.bedTakenMsg(bed, holder))));
}
function OlderChildFields({ f, on, today, admitIssue, admitCE, datesLocked = false }) {
  const age = D_R.ageLabel(f.dob, today);
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Weight at start ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(kg)")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: "0",
      step: "0.01",
      inputMode: "decimal",
      className: "inp",
      value: f.weightKg,
      onChange: (e) => on({ weightKg: e.target.value }),
      placeholder: "0"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Sex"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: f.sex, onChange: (e) => on({ sex: e.target.value }) }, f.sex === "" && /* @__PURE__ */ React.createElement("option", { value: "" }, "— เลือก —"), /* @__PURE__ */ React.createElement("option", { value: "boys" }, "Male"), /* @__PURE__ */ React.createElement("option", { value: "girls" }, "Female")))), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Admit date"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      className: "inp",
      max: today,
      min: D_R.ADMIT_DATE_MIN,
      disabled: datesLocked,
      value: f.admitDate,
      onChange: (e) => on({ admitDate: e.target.value })
    }
  ), /* @__PURE__ */ React.createElement(AdmitDateIssue, { issue: admitIssue, correction: admitCE, onFix: (d) => on({ admitDate: d }) })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Date of birth"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      className: "inp",
      max: f.admitDate || today,
      min: D_R.ADMIT_DATE_MIN,
      disabled: datesLocked,
      value: f.dob,
      onChange: (e) => on({ dob: e.target.value })
    }
  ), age && /* @__PURE__ */ React.createElement("div", { className: "age-reads", style: { fontSize: 12, color: "var(--ink-2)", marginTop: 4 } }, "อายุ ", age))), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Height at start ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(cm)")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: "0",
      step: 0.1,
      inputMode: "decimal",
      className: "inp",
      value: f.heightCm,
      onChange: (e) => on({ heightCm: e.target.value }),
      placeholder: "0"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "HC at start ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(cm)")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: "0",
      step: 0.1,
      inputMode: "decimal",
      className: "inp",
      value: f.hcCm,
      onChange: (e) => on({ hcCm: e.target.value }),
      placeholder: "0"
    }
  ))));
}
function olderChildStartRow(f) {
  return { dol: 1, w: D_R.kgToGrams(f.weightKg), l: Number(f.heightCm) || null, hc: Number(f.hcCm) || null, date: f.admitDate };
}
function olderChildIssueShown(issue) {
  return issue && !/^กรอก/.test(issue) ? issue : "";
}
function NewPatientModal({ patients, ward, wards = null, onClose, onSubmit }) {
  const today = D_R.todayLocal();
  const [nameIn, setNameIn] = React.useState({ first: "", last: "", foreign: false });
  const nameOk = D_R.nameComplete(nameIn.first, nameIn.last, nameIn.foreign);
  const name = nameOk ? D_R.composePatientName(nameIn.first, nameIn.last, nameIn.foreign) : "";
  const [bw, setBw] = React.useState(0);
  const [gaW, setGaW] = React.useState("");
  const [gaD, setGaD] = React.useState("");
  const [hc, setHc] = React.useState(0);
  const [len, setLen] = React.useState(0);
  const [twin, setTwin] = React.useState("");
  const [multiplesCount, setMultiplesCount] = React.useState("");
  const [sex, setSex] = React.useState("");
  const [bed, setBed] = React.useState(() => ward === "other" && D_R.TEST_AREA_OPEN ? "" : D_R.nextFreeBed(
    patients,
    (D_R.WARD_BED_RUNS.find((r) => (D_R.wardByKey(ward) || {}).group && r.ward === ward) || D_R.WARD_BED_RUNS.find((r) => !Array.isArray(wards) || wards.includes(r.ward)) || {}).prefix
  ));
  const occupancy = React.useMemo(() => D_R.bedOccupancy(patients), [patients]);
  const bedTaken = occupancy.get(D_R.normalizeBed(bed)) || null;
  const [dx, setDx] = React.useState("");
  const [pnIndication, setPnIndication] = React.useState("");
  const [liverDx, setLiverDx] = React.useState(false);
  const [renalDx, setRenalDx] = React.useState(false);
  const [admitDate, setAdmitDate] = React.useState(today);
  const [admitDol, setAdmitDol] = React.useState(1);
  const skWard = !!(D_R.wardByKey(ward) || {}).group;
  const [mode, setMode] = React.useState(skWard ? "older" : "newborn");
  const older = skWard && mode === "older";
  const [oc, setOc] = React.useState({ weightKg: "", dob: "", heightCm: "", hcCm: "" });
  const olderForm = { ...oc, sex, admitDate };
  const onOlder = (part) => {
    if ("sex" in part) setSex(part.sex);
    if ("admitDate" in part) setAdmitDate(part.admitDate);
    setOc((o) => ({ ...o, ...Object.fromEntries(Object.entries(part).filter(([k]) => k in o)) }));
  };
  const admitIssue = D_R.admissionDateIssue(admitDate, today);
  const admitCE = D_R.toChristianEraDateStr(admitDate, today);
  const ga = gaW !== "" ? parseInt(gaW) + parseInt(gaD || 0) / 10 : 0;
  const initials = nameOk ? D_R.nameInitials(nameIn.first, nameIn.last) : "";
  const [sessionId] = React.useState(() => D_R.newSessionId());
  const { busy, error: submitError, submit, asked: duplicateAskedFor, duplicateAsk, confirmNewInfant } = useModalSubmit(onSubmit, onClose);
  const dob = React.useMemo(() => {
    if (!admitDate) return today;
    return D_R.dobFromAdmitDol(admitDate, admitDol);
  }, [admitDate, admitDol]);
  const olderStop = !older && gaW !== "" && !admitIssue ? D_R.olderChildStop({ currentBed: bed, dob, admissionDate: admitDate, ga }) : "";
  const olderIssue = older ? D_R.olderChildFormIssue({ weightKg: oc.weightKg, dob: oc.dob, admissionDate: admitDate, heightCm: oc.heightCm, hcCm: oc.hcCm }) : "";
  const olderNote = older ? D_R.olderChildPretermNote({ dob: oc.dob, admissionDate: admitDate }) : "";
  const pickedRun = React.useRef("");
  const keepRun = (prefix) => {
    pickedRun.current = prefix;
  };
  const bedOk = D_R.TEST_AREA_OPEN && !skWard ? true : !!D_R.normalizeBed(bed);
  const canSubmit = older ? nameOk && sex !== "" && !olderIssue && !bedTaken && !admitIssue && !!D_R.normalizeBed(bed) : nameOk && bw > 0 && gaW !== "" && sex !== "" && !bedTaken && !admitIssue && !olderStop && bedOk;
  const olderPayload = () => ({
    sessionId,
    name,
    initials,
    bw: D_R.kgToGrams(oc.weightKg),
    ga: 0,
    twinSuffix: "",
    multiplesCount: 0,
    sex,
    currentBed: D_R.normalizeBed(bed),
    diagnosis: dx,
    status: "Active",
    pnIndication,
    liverDysfunction: liverDx,
    renalDysfunction: renalDx,
    admissionDate: admitDate,
    dob: oc.dob,
    ruleSet: D_R.OLDER_CHILD_SET,
    weights: [olderChildStartRow(olderForm)]
  });
  const newbornPayload = () => ({
    sessionId,
    name,
    initials,
    bw,
    ga,
    twinSuffix: twin,
    multiplesCount: twin ? parseInt(multiplesCount) || 0 : 0,
    sex,
    currentBed: D_R.normalizeBed(bed),
    diagnosis: dx,
    status: "Active",
    pnIndication,
    liverDysfunction: liverDx,
    renalDysfunction: renalDx,
    admissionDate: admitDate,
    dob,
    // Birth weight, length and HC are the DAY OF BIRTH's, so they are
    // filed on DOL 1 — not on the admission DOL, where an outborn
    // infant's birth point used to sit at the admission PMA on the
    // growth chart and outrank the admission-day order's weight
    // (2026-09-24). DOL comes from `dob`, never from this row.
    weights: [{ dol: 1, w: bw, l: len || null, hc: hc || null }]
  });
  const registerPayload = () => older ? olderPayload() : newbornPayload();
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose, "data-back-confirm": "Register new session" }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 560 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { display: "flex", justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "Register new session"), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("div", { style: { padding: 18 } }, skWard && /* @__PURE__ */ React.createElement("div", { className: "seg reg-mode", role: "group", "aria-label": "เลือกฟอร์ม", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("button", { type: "button", className: older ? "on" : "", onClick: () => setMode("older") }, "เด็กโต"), /* @__PURE__ */ React.createElement("button", { type: "button", className: older ? "" : "on", onClick: () => setMode("newborn") }, "Newborn")), /* @__PURE__ */ React.createElement(NameFields, { value: nameIn, onChange: setNameIn }), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), older && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(OlderChildFields, { f: olderForm, on: onOlder, today, admitIssue, admitCE }), olderNote && /* @__PURE__ */ React.createElement("div", { className: "older-preterm-note", style: {
    marginTop: 8,
    padding: "6px 10px",
    borderRadius: 8,
    fontSize: 12,
    lineHeight: 1.5,
    background: "var(--warn-bg)",
    color: "var(--warn-ink)",
    border: "1px solid var(--warn-line)"
  } }, olderNote), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement(SkBedFields, { value: bed, onChange: setBed, wards, occupancy, startAt: pickedRun.current || ward, onWard: keepRun }), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Diagnosis"), /* @__PURE__ */ React.createElement("input", { className: "inp", value: dx, onChange: (e) => setDx(e.target.value), placeholder: "Short bowel · Intestinal failure …" }))), !older && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "row-2 pair-row" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Multiples ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(optional)")), /* @__PURE__ */ React.createElement("select", { className: "sel", value: twin, onChange: (e) => {
    setTwin(e.target.value);
    if (!e.target.value) setMultiplesCount("");
  } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "—"), /* @__PURE__ */ React.createElement("option", { value: "A" }, "A"), /* @__PURE__ */ React.createElement("option", { value: "B" }, "B"), /* @__PURE__ */ React.createElement("option", { value: "C" }, "C"), /* @__PURE__ */ React.createElement("option", { value: "D" }, "D"))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "How many ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(twin/triplet/quad)")), /* @__PURE__ */ React.createElement("select", { className: "sel", value: multiplesCount, disabled: !twin, onChange: (e) => setMultiplesCount(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "—"), /* @__PURE__ */ React.createElement("option", { value: "2" }, "2 · Twin"), /* @__PURE__ */ React.createElement("option", { value: "3" }, "3 · Triplet"), /* @__PURE__ */ React.createElement("option", { value: "4" }, "4 · Quadruplet")))), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "row-3" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Birth weight ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(g)")), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", className: "inp", value: bw || "", onChange: (e) => setBw(Math.max(0, parseInt(e.target.value) || 0)), placeholder: "0" })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "GA ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(weeks + days)")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6 } }, /* @__PURE__ */ React.createElement("select", { className: "sel", value: gaW, onChange: (e) => setGaW(e.target.value), style: { flex: 1 } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "wk"), GA_WEEK_OPTIONS.map((w) => /* @__PURE__ */ React.createElement("option", { key: w, value: w }, w))), /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)", fontWeight: 500 } }, "+"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: gaD, onChange: (e) => setGaD(e.target.value), style: { width: 68 } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "d"), [0, 1, 2, 3, 4, 5, 6].map((d) => /* @__PURE__ */ React.createElement("option", { key: d, value: d }, d))))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Sex"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: sex, onChange: (e) => setSex(e.target.value) }, sex === "" && /* @__PURE__ */ React.createElement("option", { value: "" }, "— เลือก —"), /* @__PURE__ */ React.createElement("option", { value: "boys" }, "Male"), /* @__PURE__ */ React.createElement("option", { value: "girls" }, "Female")))), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Admit date"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      className: "inp",
      max: today,
      min: D_R.ADMIT_DATE_MIN,
      value: admitDate,
      onChange: (e) => setAdmitDate(e.target.value)
    }
  ), /* @__PURE__ */ React.createElement(AdmitDateIssue, { issue: admitIssue, correction: admitCE, onFix: setAdmitDate })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "DOL at admit"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      className: "inp",
      min: 1,
      style: { flex: 1 },
      value: admitDol,
      onChange: (e) => {
        const v = e.target.value;
        setAdmitDol(v === "" ? "" : Math.max(1, parseInt(v, 10) || 1));
      }
    }
  ), admitDol > 1 && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", whiteSpace: "nowrap" } }, "DOB: ", dob)))), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Length at birth ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(cm)")), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", className: "inp", step: 0.1, value: len || "", onChange: (e) => setLen(Math.max(0, parseFloat(e.target.value) || 0)), placeholder: "0" })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "HC at birth ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(cm)")), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", className: "inp", step: 0.1, value: hc || "", onChange: (e) => setHc(Math.max(0, parseFloat(e.target.value) || 0)), placeholder: "0" }))), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), skWard && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(SkBedFields, { value: bed, onChange: setBed, wards, occupancy, startAt: pickedRun.current || ward, onWard: keepRun }), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Diagnosis"), /* @__PURE__ */ React.createElement("input", { className: "inp", value: dx, onChange: (e) => setDx(e.target.value), placeholder: "ELBW · RDS …" }))), !skWard && /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Bed"), /* @__PURE__ */ React.createElement(BedSelect, { value: bed, onChange: setBed, allowUnassigned: D_R.TEST_AREA_OPEN, occupancy, wards }), D_R.TEST_AREA_OPEN && !D_R.normalizeBed(bed) && /* @__PURE__ */ React.createElement("div", { className: "test-bed-note", style: { fontSize: 11, color: "var(--warn)", marginTop: 4 } }, "ไม่เลือกเตียง = คนไข้ทดสอบ เก็บในเครื่องนี้ ไม่บันทึกเข้าระบบ"), bedTaken && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--crit)", marginTop: 4 } }, D_R.bedTakenMsg(D_R.normalizeBed(bed), bedTaken))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Diagnosis"), /* @__PURE__ */ React.createElement("input", { className: "inp", value: dx, onChange: (e) => setDx(e.target.value), placeholder: "ELBW · RDS …" })))), /* @__PURE__ */ React.createElement(
    PnIndicationFields,
    {
      indication: pnIndication,
      onIndication: setPnIndication,
      liverDx,
      onLiverDx: setLiverDx,
      renalDx,
      onRenalDx: setRenalDx
    }
  ), olderStop && /* @__PURE__ */ React.createElement("div", { className: "older-child-stop", role: "alert", style: { marginTop: 14, fontSize: 13, lineHeight: 1.55, color: "var(--crit)" } }, olderStop), olderChildIssueShown(olderIssue) && /* @__PURE__ */ React.createElement("div", { className: "older-child-issue", role: "alert", style: { marginTop: 14, fontSize: 13, lineHeight: 1.55, color: "var(--crit)" } }, olderIssue), submitError && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement(SubmitError, { error: submitError })), duplicateAskedFor(registerPayload()) && /* @__PURE__ */ React.createElement("div", { className: "duplicate-ask", role: "group", style: {
    marginTop: 8,
    padding: "8px 12px",
    border: "1px solid var(--warn-line, var(--line-2))",
    borderRadius: 8,
    fontSize: 12,
    lineHeight: 1.5
  } }, /* @__PURE__ */ React.createElement("div", { style: { whiteSpace: "pre-line", marginBottom: 6 } }, duplicateAsk), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", disabled: busy, onClick: confirmNewInfant }, "เป็นคนละคน — ลงทะเบียนเป็นรายใหม่")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 20 } }, !canSubmit && /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11.5, color: "var(--ink-3)", marginRight: "auto" } }, bedTaken || !bedOk ? skWard ? "ใส่เลขเตียงที่ว่างก่อนลงทะเบียน" : "เลือกเตียงที่ว่างก่อนลงทะเบียน" : olderStop ? skWard ? "รายนี้พ้นช่วง newborn แล้ว กดเลือกฟอร์มเด็กโตด้านบน" : "รายนี้พ้นช่วง newborn แล้ว ให้เปิด New session จากวอร์ดของ สก แล้วใช้ฟอร์มเด็กโต" : admitIssue ? "แก้วันที่รับเข้าก่อนลงทะเบียน — ทุกเป้าหมายสารอาหารคิดจากวันนี้" : !nameOk ? "กรอกชื่อ + นามสกุล อย่างละ 2 ตัวอักษรก่อนลงทะเบียน" : older ? olderChildIssueShown(olderIssue) ? "แก้ตามข้อความสีแดงก่อนลงทะเบียน" : olderIssue || "เลือก Sex ก่อนลงทะเบียน" : "กรอกน้ำหนักแรกเกิด · GA · เพศ ให้ครบก่อนลงทะเบียน"), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", disabled: !canSubmit || busy, onClick: () => submit(registerPayload()) }, /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14, color: "#fff" }), " ", busy ? "กำลังบันทึก…" : "Register")))));
}
function PatientPicker({ patients, activeId, onSelect, onClose }) {
  const [q, setQ] = React.useState("");
  const byBed = [...patients].sort(bedSort);
  const found = q.trim() ? D_R.searchPatients(byBed, q).hits : byBed;
  const filtered = [...found.filter(isActivePatient), ...found.filter((p) => !isActivePatient(p))];
  React.useEffect(() => {
    const h = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose }, /* @__PURE__ */ React.createElement("div", { className: "picker", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "search", size: 16, color: "var(--ink-3)" }), /* @__PURE__ */ React.createElement(
    "input",
    {
      "aria-label": "ค้นหาผู้ป่วย",
      placeholder: "เตียง / ชื่อ / นามสกุล",
      value: q,
      onChange: (e) => setQ(e.target.value),
      autoFocus: true,
      lang: "th",
      enterKeyHint: "search",
      autoComplete: "off",
      autoCorrect: "off",
      autoCapitalize: "off",
      spellCheck: false
    }
  ), /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: onClose }, "Close")), /* @__PURE__ */ React.createElement("div", { style: { padding: "6px 0", maxHeight: 480, overflowY: "auto" } }, filtered.map((p) => /* @__PURE__ */ React.createElement(
    "div",
    {
      key: p.sessionId,
      className: "picker-row",
      onClick: () => {
        onSelect(p.sessionId);
        onClose();
      },
      style: {
        display: "grid",
        gridTemplateColumns: "84px 96px 64px 76px 1fr",
        gap: 10,
        alignItems: "center",
        padding: "10px 18px",
        cursor: "pointer",
        background: p.sessionId === activeId ? "var(--brand-bg)" : void 0,
        borderBottom: "1px solid var(--line-2)",
        opacity: isActivePatient(p) ? void 0 : 0.6
      },
      onMouseEnter: (e) => {
        if (p.sessionId !== activeId) e.currentTarget.style.background = "var(--bg-2)";
      },
      onMouseLeave: (e) => {
        if (p.sessionId !== activeId) e.currentTarget.style.background = "";
      }
    },
    isActivePatient(p) ? /* @__PURE__ */ React.createElement(BedChip, { p, stacked: true, style: { justifySelf: "start" } }) : /* @__PURE__ */ React.createElement(LeftUnitBed, { p, style: { justifySelf: "start" } }),
    /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 700, fontSize: 14 } }, D_R.patientName(p) || "—"), p.twinSuffix && /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontSize: 10.5, color: "var(--ink-3)" } }, multiplesLabel(p))),
    /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 12, color: "var(--brand-2)", fontWeight: 600 } }, D_R.isOlderChild(p) ? olderWho(p).age : D_R.fmtGA(p.ga)),
    /* @__PURE__ */ React.createElement("span", { className: "mono", style: { fontSize: 12, color: "var(--ink-2)" } }, D_R.isOlderChild(p) ? `${olderWho(p).kg} kg` : `${p.bw.toLocaleString()}g`),
    /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)", fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.diagnosis || "—")
  )), filtered.length === 0 && /* @__PURE__ */ React.createElement("div", { style: { padding: "32px 18px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, "ไม่พบผู้ป่วย"))));
}
function EditOlderChildModal({ patient, onClose, onSubmit, onDelete, mergeBaseFor }) {
  const today = D_R.todayLocal();
  const storedName = D_R.splitPatientName(patient.name);
  const [nameIn, setNameIn] = React.useState(storedName ? { first: storedName.first, last: storedName.last, foreign: storedName.foreign } : { first: "", last: "", foreign: false });
  const nameOk = D_R.nameComplete(nameIn.first, nameIn.last, nameIn.foreign);
  const nameKept = !storedName && !nameIn.first && !nameIn.last;
  const start = (patient.weights || [])[0] || {};
  const sexKnown = patient.sex === "boys" || patient.sex === "girls";
  const [f, setF] = React.useState({
    weightKg: patient.bw > 0 ? D_R.kgLabel(patient.bw) : "",
    sex: sexKnown ? patient.sex : "",
    admitDate: patient.admissionDate || "",
    dob: patient.dob || "",
    heightCm: start.l ? String(start.l) : "",
    hcCm: start.hc ? String(start.hc) : ""
  });
  const on = (part) => setF((o) => ({ ...o, ...part }));
  const [dx, setDx] = React.useState(patient.diagnosis || "");
  const [pnIndication, setPnIndication] = React.useState(patient.pnIndication || "");
  const [liverDx, setLiverDx] = React.useState(patient.liverDysfunction === true);
  const [renalDx, setRenalDx] = React.useState(patient.renalDysfunction === true);
  const admitIssue = D_R.admissionDateIssue(f.admitDate, today);
  const admitCE = D_R.toChristianEraDateStr(f.admitDate, today);
  const mergeBase = useMergeBase(mergeBaseFor, patient.sessionId);
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  const erased = D_R.isPdpaErased(patient) && !patient.dob;
  const issue = D_R.olderChildFormIssue({
    weightKg: f.weightKg,
    dob: f.dob,
    admissionDate: f.admitDate,
    heightCm: f.heightCm,
    hcCm: f.hcCm,
    dobErased: erased
  });
  const canSave = (nameOk || nameKept) && f.sex !== "" && !issue && !admitIssue;
  const save = () => {
    const named = nameOk ? { name: D_R.composePatientName(nameIn.first, nameIn.last, nameIn.foreign), initials: D_R.nameInitials(nameIn.first, nameIn.last) } : {};
    const rows = patient.weights || [];
    const weights = [{ ...rows[0] || {}, ...olderChildStartRow(f) }, ...rows.slice(1)];
    submit({
      ...patient,
      ...named,
      bw: D_R.kgToGrams(f.weightKg),
      ga: 0,
      twinSuffix: "",
      multiplesCount: 0,
      sex: f.sex,
      diagnosis: dx,
      pnIndication,
      liverDysfunction: liverDx,
      renalDysfunction: renalDx,
      admissionDate: f.admitDate,
      dob: f.dob,
      ruleSet: D_R.OLDER_CHILD_SET,
      weights
    }, mergeBase);
  };
  const handleDelete = () => {
    if (!onDelete) return;
    const label = D_R.patientName(patient) || patient.sessionId;
    window.NEOFEED_ASK.askThen(
      `ลบ session ${label} ถาวรใช่หรือไม่? ข้อมูลผู้ป่วยและบันทึกประจำวันทั้งหมดของ session นี้จะถูกลบออกจากระบบ — การลบนี้ไม่สามารถย้อนกลับได้`,
      () => {
        onDelete(patient);
        onClose();
      }
    );
  };
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose, "data-back-confirm": "Edit session" }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 560 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "Edit session · ", patient.sessionId), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("div", { style: { padding: 18 } }, /* @__PURE__ */ React.createElement(NameFields, { value: nameIn, onChange: setNameIn }), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement(OlderChildFields, { f, on, today, admitIssue, admitCE, datesLocked: erased }), erased && /* @__PURE__ */ React.createElement("div", { className: "older-erased-note", style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 6, lineHeight: 1.5 } }, "รายนี้ลบข้อมูลระบุตัวตาม PDPA แล้ว Admit date และ Date of birth แก้ไม่ได้ และระบบจะไม่บันทึกชื่อที่กรอกใหม่"), /* @__PURE__ */ React.createElement("div", { style: { height: 10 } }), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Diagnosis"), /* @__PURE__ */ React.createElement("input", { className: "inp", value: dx, onChange: (e) => setDx(e.target.value) })), /* @__PURE__ */ React.createElement(
    PnIndicationFields,
    {
      indication: pnIndication,
      onIndication: setPnIndication,
      liverDx,
      onLiverDx: setLiverDx,
      renalDx,
      onRenalDx: setRenalDx
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 10 } }, /* @__PURE__ */ React.createElement("div", null, D_R.normalizeBed(patient.currentBed) ? /* @__PURE__ */ React.createElement(React.Fragment, null, "เตียง ", D_R.bedLabelOf(patient.currentBed)) : "รอเตียง"), /* @__PURE__ */ React.createElement("div", null, "ถ้าจะย้ายเตียงหรือ discharge ให้ไปหน้ารายชื่อผู้ป่วย แล้วกดที่เตียงหรือสถานะของรายนี้")), olderChildIssueShown(issue) && /* @__PURE__ */ React.createElement("div", { className: "older-child-issue", role: "alert", style: { marginTop: 14, fontSize: 13, lineHeight: 1.55, color: "var(--crit)" } }, issue), !canSave && !olderChildIssueShown(issue) && (issue || f.sex === "") && /* @__PURE__ */ React.createElement("div", { className: "older-edit-hint", style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 10 } }, issue ? issue.replace("ก่อนลงทะเบียน", "ก่อนบันทึก") : "เลือก Sex ก่อนบันทึก"), /* @__PURE__ */ React.createElement(SubmitError, { error: submitError }), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 14 } }, onDelete && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { marginRight: "auto", color: "var(--crit)", borderColor: "var(--crit-line)" },
      onClick: handleDelete,
      disabled: busy
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "trash", size: 14, color: "var(--crit)" }),
    " Delete session"
  ), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", disabled: !canSave || busy, onClick: save }, /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14, color: "#fff" }), " ", busy ? "กำลังบันทึก…" : "Save changes")))));
}
function EditPatientModal(props) {
  return D_R.isOlderChild(props.patient) ? /* @__PURE__ */ React.createElement(EditOlderChildModal, { ...props }) : /* @__PURE__ */ React.createElement(EditNewbornModal, { ...props });
}
function EditNewbornModal({ patient, patients, onClose, onSubmit, onDelete, mergeBaseFor, canDeleteHop = false }) {
  const today = D_R.todayLocal();
  const storedName = D_R.splitPatientName(patient.name);
  const oldName = storedName ? "" : D_R.patientName(patient);
  const [nameIn, setNameIn] = React.useState(storedName ? { first: storedName.first, last: storedName.last, foreign: storedName.foreign } : { first: "", last: "", foreign: false });
  const nameOk = D_R.nameComplete(nameIn.first, nameIn.last, nameIn.foreign);
  const nameKept = !storedName && !nameIn.first && !nameIn.last;
  const nameMissing = !nameOk && !nameKept;
  const [bw, setBw] = React.useState(patient.bw || 0);
  const gaTd = D_R.gaTotalDays(patient.ga);
  const gaStoredW = Math.floor(gaTd / 7);
  const gaInRange = GA_WEEK_OPTIONS.includes(gaStoredW);
  const [gaW, setGaW] = React.useState(gaInRange ? String(gaStoredW) : "");
  const [gaD, setGaD] = React.useState(gaInRange ? String(gaTd % 7) : "");
  const sexKnown = patient.sex === "boys" || patient.sex === "girls";
  const [sex, setSex] = React.useState(sexKnown ? patient.sex : "");
  const [bed, setBed] = React.useState(D_R.normalizeBed(patient.currentBed));
  const occupancy = React.useMemo(
    () => D_R.bedOccupancy(patients, patient.sessionId),
    [patients, patient.sessionId]
  );
  const [dx, setDx] = React.useState(patient.diagnosis || "");
  const [pnIndication, setPnIndication] = React.useState(patient.pnIndication || "");
  const [liverDx, setLiverDx] = React.useState(patient.liverDysfunction === true);
  const [renalDx, setRenalDx] = React.useState(patient.renalDysfunction === true);
  const statusKnown = D_R.PATIENT_STATUSES.includes(D_R.patientStatus(patient));
  const [status, setStatus] = React.useState(statusKnown ? D_R.patientStatus(patient) : "");
  const bedTaken = status ? D_R.bedBlocker(patients, { sessionId: patient.sessionId, status, currentBed: bed }) : null;
  const initialDol1 = D_R.admissionDol(patient);
  const [dol1, setDol1] = React.useState(initialDol1);
  const [admitDate, setAdmitDate] = React.useState(patient.admissionDate || "");
  const admitIssue = D_R.admissionDateIssue(admitDate, today);
  const admitCE = D_R.toChristianEraDateStr(admitDate, today);
  const mergeBase = useMergeBase(mergeBaseFor, patient.sessionId);
  const dob = React.useMemo(() => {
    if (!admitDate || admitIssue) return patient.dob || "";
    return D_R.dobFromAdmitDol(admitDate, dol1);
  }, [admitDate, dol1, admitIssue, patient.dob]);
  const dol1Missing = String(dol1).trim() === "";
  const growth = React.useMemo(() => {
    const shift = D_R.anchorShiftDays(patient, { ...patient, admissionDate: admitDate, dob });
    const dolAfter = dol1Missing ? initialDol1 : Math.max(1, parseInt(dol1, 10) || 1);
    const moved = {};
    let conflict = null;
    for (const k of ["weights", "lengths", "hcs"]) {
      if (!Array.isArray(patient[k])) continue;
      const r = D_R.moveGrowthRows(patient[k], shift, initialDol1, dolAfter);
      moved[k] = r.rows;
      if (r.conflict && !conflict) conflict = r.conflict;
    }
    return { shift, dolAfter, moved, conflict };
  }, [patient, admitDate, dob, dol1, dol1Missing, initialDol1]);
  const ga = gaW !== "" ? parseInt(gaW, 10) + parseInt(gaD || 0, 10) / 10 : 0;
  const canSave = bw > 0 && gaW !== "" && sex !== "" && status !== "" && !nameMissing && !bedTaken && !admitIssue && !dol1Missing && !growth.conflict;
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  const bedLeft = D_R.normalizeBed(patient.currentBed);
  const hopRef = React.useRef(null);
  const bedMoves = (next) => D_R.isOnUnit(patient) && !!bedLeft && next !== bedLeft;
  const [hopsGone, setHopsGone] = React.useState(() => /* @__PURE__ */ new Set());
  const toggleHop = (i) => setHopsGone((prev) => {
    const next = new Set(prev);
    next.has(i) ? next.delete(i) : next.add(i);
    return next;
  });
  const hopLabel = (h) => `${D_R.bedLabelOf(D_R.normalizeBed(h.bed)) || "—"} until ${h.date}`;
  const handleDelete = () => {
    if (!onDelete) return;
    const label = D_R.patientName(patient) || patient.sessionId;
    window.NEOFEED_ASK.askThen(
      `ลบ session ${label} ถาวรใช่หรือไม่? ข้อมูลผู้ป่วยและบันทึกประจำวันทั้งหมดของ session นี้จะถูกลบออกจากระบบ — การลบนี้ไม่สามารถย้อนกลับได้`,
      () => {
        onDelete(patient);
        onClose();
      }
    );
  };
  const save = () => confirmStatusChange(patient, status, () => {
    const keptHops = (patient.bedHistory || []).filter((_, i) => !(canDeleteHop && hopsGone.has(i)));
    const hopsDeleted = (patient.bedHistory || []).length - keptHops.length;
    if (hopsDeleted > 0) {
      window.NEOFEED_ASK.askThen(
        `ลบออกจาก Previous beds ${hopsDeleted} รายการ?
` + (patient.bedHistory || []).filter((_, i) => hopsGone.has(i)).map((h) => `• ${hopLabel(h)}`).join("\n") + `
(ลงผิด) การลบนี้ไม่สามารถย้อนกลับได้`,
        () => saveEdit(keptHops, hopsDeleted)
      );
      return;
    }
    saveEdit(keptHops, hopsDeleted);
  });
  const saveEdit = (keptHops, hopsDeleted) => {
    const statusFields = D_R.statusChange(patient, status, today);
    const bwChanged = Number(bw) !== Number(patient.bw);
    const seeded = (patient.weights || []).map((w, i) => i === 0 && w && bwChanged && Number(w.w) === Number(patient.bw) ? { ...w, w: Number(bw) } : w);
    const weights = D_R.moveGrowthRows(seeded, growth.shift, initialDol1, growth.dolAfter).rows;
    const named = nameOk ? {
      name: D_R.composePatientName(nameIn.first, nameIn.last, nameIn.foreign),
      initials: D_R.nameInitials(nameIn.first, nameIn.last)
    } : {};
    const nextBed = D_R.normalizeBed(bed);
    const moved = bedMoves(nextBed) ? { bedHistory: [...keptHops, hopRef.current = hopRef.current || D_R.bedHop(bedLeft)] } : hopsDeleted > 0 ? { bedHistory: keptHops } : {};
    submit({
      ...patient,
      ...named,
      ...moved,
      bw: Number(bw),
      ga,
      sex,
      currentBed: nextBed,
      diagnosis: dx,
      pnIndication,
      liverDysfunction: liverDx,
      renalDysfunction: renalDx,
      ...statusFields,
      admissionDate: admitDate,
      dob,
      weights,
      ..."lengths" in growth.moved ? { lengths: growth.moved.lengths } : {},
      ..."hcs" in growth.moved ? { hcs: growth.moved.hcs } : {}
    }, mergeBase);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose, "data-back-confirm": "Edit session" }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 560 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "Edit session · ", patient.sessionId), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("div", { style: { padding: 18, display: "flex", flexDirection: "column", gap: 12 } }, /* @__PURE__ */ React.createElement("div", { className: "row-3" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Birth weight ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(g)")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: "0",
      className: "inp",
      value: bw || "",
      onChange: (e) => setBw(Math.max(0, parseInt(e.target.value, 10) || 0)),
      placeholder: "0"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "GA ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(weeks + days)")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6 } }, /* @__PURE__ */ React.createElement("select", { className: "sel", value: gaW, onChange: (e) => setGaW(e.target.value), style: { flex: 1 } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "wk"), GA_WEEK_OPTIONS.map((w) => /* @__PURE__ */ React.createElement("option", { key: w, value: w }, w))), /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)", fontWeight: 500 } }, "+"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: gaD, onChange: (e) => setGaD(e.target.value), style: { width: 64 } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "d"), [0, 1, 2, 3, 4, 5, 6].map((d) => /* @__PURE__ */ React.createElement("option", { key: d, value: d }, d))))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Sex"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: sex, onChange: (e) => setSex(e.target.value) }, sex === "" && /* @__PURE__ */ React.createElement("option", { value: "" }, "— เลือก —"), /* @__PURE__ */ React.createElement("option", { value: "boys" }, "Male"), /* @__PURE__ */ React.createElement("option", { value: "girls" }, "Female")))), !sexKnown && /* @__PURE__ */ React.createElement("div", { style: { padding: "8px 12px", background: "var(--warn-bg)", border: "1px solid var(--warn-line)", borderRadius: 8, fontSize: 11.5, color: "var(--warn-ink)", lineHeight: 1.5 } }, "เพศในทะเบียนของ session นี้ไม่ถูกต้อง", patient.sex ? /* @__PURE__ */ React.createElement(React.Fragment, null, " (", /* @__PURE__ */ React.createElement("strong", null, String(patient.sex)), ")") : null, " — เลือก Male หรือ Female ก่อนจึงจะบันทึกได้ (ใช้เลือกกราฟ Fenton)"), !statusKnown && /* @__PURE__ */ React.createElement("div", { style: { padding: "8px 12px", background: "var(--warn-bg)", border: "1px solid var(--warn-line)", borderRadius: 8, fontSize: 11.5, color: "var(--warn-ink)", lineHeight: 1.5 } }, "Status ในทะเบียนของ session นี้ไม่ถูกต้อง (", /* @__PURE__ */ React.createElement("strong", null, D_R.patientStatus(patient)), ") — เลือก Status ก่อนจึงจะบันทึกได้"), gaTd > 0 && !gaInRange && /* @__PURE__ */ React.createElement("div", { style: { padding: "8px 12px", background: "var(--warn-bg)", border: "1px solid var(--warn-line)", borderRadius: 8, fontSize: 11.5, color: "var(--warn-ink)", lineHeight: 1.5 } }, "GA เดิมของ session นี้ (", /* @__PURE__ */ React.createElement("strong", null, D_R.fmtGA(patient.ga), " wk"), ") อยู่นอกช่วง 22–43 wk ที่ระบบรองรับ — เลือก GA ใหม่ก่อนจึงจะบันทึกได้"), Number(bw) !== Number(patient.bw) && bw > 0 && /* @__PURE__ */ React.createElement("div", { style: { padding: "8px 12px", background: "var(--bg-2)", borderRadius: 8, fontSize: 11.5, color: "var(--ink-2)", lineHeight: 1.5 } }, "แก้ BW จาก ", /* @__PURE__ */ React.createElement("strong", null, patient.bw, " g"), " เป็น ", /* @__PURE__ */ React.createElement("strong", null, bw, " g"), " — เป้าหมายสารอาหารและกราฟ Fenton จะคำนวณใหม่ทั้งหมด ส่วนรหัส session ", /* @__PURE__ */ React.createElement("strong", null, patient.sessionId), " ยังคงเดิม (เป็นคีย์ของบันทึกประจำวันทุกรายการ)"), /* @__PURE__ */ React.createElement(NameFields, { value: nameIn, onChange: setNameIn }), oldName && nameKept && /* @__PURE__ */ React.createElement("div", { style: { marginTop: -4, fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 } }, "ชื่อเดิม ", /* @__PURE__ */ React.createElement("strong", { style: { color: "var(--ink-2)" } }, oldName), " (แบบเดิม) — เว้นว่างไว้เพื่อใช้ชื่อเดิม หรือกรอกชื่อ + นามสกุลใหม่ อย่างละ 2 ตัวอักษร"), /* @__PURE__ */ React.createElement("div", { className: "row-3" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "DOL แรกรับ"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      className: "inp",
      min: 1,
      value: dol1,
      onChange: (e) => {
        const v = e.target.value;
        setDol1(v === "" ? "" : Math.max(1, parseInt(v, 10) || 1));
      }
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Admit date"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      className: "inp",
      max: today,
      min: D_R.ADMIT_DATE_MIN,
      value: admitDate,
      onChange: (e) => setAdmitDate(e.target.value)
    }
  ), /* @__PURE__ */ React.createElement(AdmitDateIssue, { issue: admitIssue, correction: admitCE, onFix: setAdmitDate })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Status"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: status, onChange: (e) => setStatus(e.target.value) }, status === "" && /* @__PURE__ */ React.createElement("option", { value: "" }, "— เลือก —"), D_R.PATIENT_STATUSES.map((s) => /* @__PURE__ */ React.createElement("option", { key: s, value: s }, s))))), /* @__PURE__ */ React.createElement("div", { className: "row-2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Bed"), /* @__PURE__ */ React.createElement(BedSelect, { value: bed, onChange: setBed, allowUnassigned: true, occupancy })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Diagnosis"), /* @__PURE__ */ React.createElement("input", { className: "inp", value: dx, onChange: (e) => setDx(e.target.value), placeholder: "ELBW · RDS …" }))), (patient.bedHistory || []).length > 0 && /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "Previous beds"), patient.bedHistory.map((h, i) => {
    const gone = canDeleteHop && hopsGone.has(i);
    return /* @__PURE__ */ React.createElement("div", { key: i, style: { display: "flex", alignItems: "center", gap: 8, minHeight: 40, fontSize: 13 } }, /* @__PURE__ */ React.createElement("span", { style: gone ? { textDecoration: "line-through", color: "var(--ink-4)" } : null }, D_R.bedLabelOf(D_R.normalizeBed(h.bed)) || "—", " ", /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-4)" } }, "until ", h.date)), canDeleteHop && /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "btn bed-hop-delete",
        style: {
          marginLeft: "auto",
          minHeight: 36,
          padding: "4px 14px",
          fontSize: 13,
          ...gone ? {} : { color: "var(--crit)", borderColor: "var(--crit-line)" }
        },
        disabled: busy,
        "aria-pressed": gone,
        "aria-label": `${gone ? "เลิกลบ" : "ลบ"} ${hopLabel(h)} ออกจาก Previous beds`,
        onClick: () => toggleHop(i)
      },
      gone ? "เลิกลบ" : "ลบ"
    ));
  }), canDeleteHop && hopsGone.size > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--crit)" } }, "จะลบ ", hopsGone.size, " รายการเมื่อกด Save (ถามยืนยันอีกครั้ง)")), /* @__PURE__ */ React.createElement(
    PnIndicationFields,
    {
      indication: pnIndication,
      onIndication: setPnIndication,
      liverDx,
      onLiverDx: setLiverDx,
      renalDx,
      onRenalDx: setRenalDx
    }
  ), !canSave && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: bedTaken || growth.conflict ? "var(--crit)" : "var(--ink-3)", textAlign: "right" } }, bedTaken ? D_R.bedTakenMsg(D_R.normalizeBed(bed), bedTaken) : growth.conflict ? `การแก้วันรับ/DOL แรกรับนี้จะย้ายค่าที่วัดไว้ของ DOL ${growth.conflict.dol} ไป${growth.conflict.to <= 1 ? "อยู่ตรงหรือก่อนวันเกิด" : `ทับ DOL ${growth.conflict.to} ที่มีค่าที่วัดไว้แล้ว`} — ตรวจสอบวันรับและ DOL แรกรับ` : nameMissing ? "กรอกชื่อ + นามสกุลให้ครบ อย่างละ 2 ตัวอักษร" : dol1Missing ? "ต้องระบุ DOL แรกรับก่อนบันทึก" : admitIssue ? "แก้วันที่รับเข้าก่อนบันทึก" : sex === "" ? "ต้องระบุเพศก่อนบันทึก" : status === "" ? "ต้องเลือก Status ก่อนบันทึก" : "ต้องระบุน้ำหนักแรกเกิด · GA ก่อนบันทึก"), /* @__PURE__ */ React.createElement(SubmitError, { error: submitError }), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 8 } }, onDelete && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { marginRight: "auto", color: "var(--crit)", borderColor: "var(--crit-line)" },
      onClick: handleDelete,
      disabled: busy
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "trash", size: 14, color: "var(--crit)" }),
    " Delete session"
  ), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", disabled: !canSave || busy, onClick: save }, /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14, color: "#fff" }), " ", busy ? "กำลังบันทึก…" : "Save changes")))));
}
function TransferBedModal({ patient, patients, onClose, onSubmit, mergeBaseFor }) {
  const older = D_R.isOlderChild(patient);
  const currentBed = D_R.normalizeBed(patient.currentBed);
  const [bed, setBed] = React.useState(currentBed);
  const occupancy = React.useMemo(
    () => D_R.bedOccupancy(patients, patient.sessionId),
    [patients, patient.sessionId]
  );
  const bedTaken = occupancy.get(D_R.normalizeBed(bed)) || null;
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  const mergeBase = useMergeBase(mergeBaseFor, patient.sessionId);
  const RUNS = D_R.WARD_BED_RUNS.map((r) => r.prefix);
  const nextFree = React.useMemo(() => {
    const out = {};
    RUNS.forEach((w) => {
      out[w] = D_R.nextFreeBed(patients, w);
    });
    return out;
  }, [patients]);
  const hopRef = React.useRef(null);
  const hop = () => hopRef.current = hopRef.current || D_R.bedHop(currentBed);
  const save = () => {
    const next = D_R.normalizeBed(bed);
    if (!next || next === currentBed) {
      onClose();
      return;
    }
    const holder = occupancy.get(next);
    if (holder) {
      window.NEOFEED_ASK.tell(D_R.bedTakenMsg(next, holder));
      return;
    }
    const bedHistory = currentBed ? [...patient.bedHistory || [], hop()] : patient.bedHistory || [];
    submit({ ...patient, currentBed: next, bedHistory }, mergeBase);
  };
  const park = () => {
    if (!currentBed) {
      onClose();
      return;
    }
    const bedHistory = [...patient.bedHistory || [], hop()];
    submit({ ...patient, currentBed: "", bedHistory }, mergeBase);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose, "data-back-confirm": "Transfer bed" }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 400 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "Transfer bed · ", D_R.patientName(patient)), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("div", { style: { padding: 18, display: "flex", flexDirection: "column", gap: 14 } }, older && /* @__PURE__ */ React.createElement("div", { className: "older-transfer" }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13, color: "var(--ink-2)", marginBottom: 10 } }, currentBed ? /* @__PURE__ */ React.createElement(React.Fragment, null, "ตอนนี้อยู่ ", /* @__PURE__ */ React.createElement("span", { className: "chip" }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_R.bedLabelOf(currentBed))) : /* @__PURE__ */ React.createElement(React.Fragment, null, "ตอนนี้รอเตียง", D_R.lastBed(patient) ? /* @__PURE__ */ React.createElement(React.Fragment, null, " (จาก ", D_R.bedLabelOf(D_R.lastBed(patient)), ")") : null)), /* @__PURE__ */ React.createElement(SkBedFields, { value: bed, onChange: setBed, wards: null, occupancy, quietTaken: true, startAt: D_R.bedWard(currentBed || D_R.lastBed(patient)) })), !older && /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--ink-2)" } }, /* @__PURE__ */ React.createElement("span", { className: "chip" }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_R.bedLabelOf(currentBed) || "—"), /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)" } }, "→"), /* @__PURE__ */ React.createElement(BedSelect, { value: bed, onChange: setBed, style: { flex: 1 }, occupancy, occupiedSelectable: true })), !older && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginBottom: 6 } }, "ย้ายไปเตียงว่างถัดไป"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } }, RUNS.map((w) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: w,
      className: `btn${bed === nextFree[w] && nextFree[w] ? " primary" : ""}`,
      style: { fontSize: 12 },
      disabled: !nextFree[w],
      onClick: () => setBed(nextFree[w])
    },
    (D_R.WARD_BED_RUNS.find((r) => r.prefix === w) || {}).bedLabel || w,
    " · ",
    D_R.bedLabelOf(nextFree[w]) || "เต็ม"
  )))), bedTaken && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--crit)" } }, D_R.bedTakenMsg(D_R.normalizeBed(bed), bedTaken), /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", marginTop: 4 } }, "สลับเตียง: เปิด ⇄ ของ ", D_R.patientName(bedTaken) || bedTaken.sessionId, ' แล้วกด "พักไว้ก่อน" เตียงนี้จะว่าง จึงย้ายรายนี้เข้าได้')), !currentBed && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--warn-ink)" } }, "รอเตียง — ย้ายออกจาก ", D_R.bedLabelOf(D_R.lastBed(patient)) || "เตียงเดิม", " แล้ว เลือกเตียงใหม่ด้านบน"), (patient.bedHistory || []).length > 0 && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, marginBottom: 4 } }, "Previous beds"), patient.bedHistory.map((h, i) => /* @__PURE__ */ React.createElement("div", { key: i }, D_R.bedLabelOf(D_R.normalizeBed(h.bed)) || "—", " ", /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-4)" } }, "until ", h.date)))), /* @__PURE__ */ React.createElement(SubmitError, { error: submitError }), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" } }, currentBed && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      onClick: park,
      disabled: busy,
      style: { marginRight: "auto" },
      title: "ย้ายออกจากเตียงนี้ก่อน แล้วค่อยเลือกเตียงใหม่ — ข้อมูลและ order ยังอยู่ครบ"
    },
    "พักไว้ก่อน"
  ), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn primary",
      onClick: save,
      disabled: !bed || D_R.normalizeBed(bed) === currentBed || !!bedTaken || busy
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14, color: "#fff" }),
    " ",
    busy ? "กำลังบันทึก…" : "Confirm transfer"
  )))));
}
function StatusModal({ patient, patients, onClose, onSubmit, mergeBaseFor }) {
  const today = D_R.todayLocal();
  const current = D_R.patientStatus(patient);
  const [status, setStatus] = React.useState(current);
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  const mergeBase = useMergeBase(mergeBaseFor, patient.sessionId);
  const bed = D_R.normalizeBed(patient.currentBed);
  const bedTaken = D_R.bedBlocker(patients, { sessionId: patient.sessionId, status, currentBed: bed });
  const changed = status !== current;
  const save = () => {
    if (!changed) {
      onClose();
      return;
    }
    confirmStatusChange(patient, status, () => submit({ ...patient, ...D_R.statusChange(patient, status, today) }, mergeBase));
  };
  const older = D_R.isOlderChild(patient);
  const backHop = React.useRef(null);
  const backWaiting = () => {
    backHop.current = backHop.current || { ...D_R.bedHop(bed), date: D_R.normalizeDateStr(patient.statusDate) || today };
    submit({
      ...patient,
      ...D_R.statusChange(patient, "Active", today),
      currentBed: "",
      bedHistory: [...patient.bedHistory || [], backHop.current]
    }, mergeBase);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose, "data-back-confirm": "Status" }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 400 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "Status · ", D_R.patientName(patient) || patient.sessionId), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", "aria-label": "ปิด", onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("div", { style: { padding: 18, display: "flex", flexDirection: "column", gap: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "status-pick", role: "radiogroup", "aria-label": "Status" }, D_R.PATIENT_STATUSES.map((s) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: s,
      type: "button",
      role: "radio",
      "aria-checked": status === s,
      className: "btn" + (status === s ? " primary" : ""),
      onClick: () => setStatus(s)
    },
    s
  ))), changed && !bedTaken && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 } }, status === "Active" ? /* @__PURE__ */ React.createElement(React.Fragment, null, "กลับเข้ารายชื่อ ward", bed ? /* @__PURE__ */ React.createElement(React.Fragment, null, " ที่เตียง ", /* @__PURE__ */ React.createElement("strong", null, D_R.bedLabelOf(bed))) : D_R.lastBed(patient) ? /* @__PURE__ */ React.createElement(React.Fragment, null, " · รอเตียง (จาก ", D_R.bedLabelOf(D_R.lastBed(patient)), ") เลือกเตียงด้วย ⇄") : null) : current === "Active" ? /* @__PURE__ */ React.createElement(React.Fragment, null, "ย้ายไปอยู่ในรายการ Discharged / Transferred / Expired", bed ? /* @__PURE__ */ React.createElement(React.Fragment, null, " · เตียง ", /* @__PURE__ */ React.createElement("strong", null, D_R.bedLabelOf(bed)), " จะว่าง") : null) : /* @__PURE__ */ React.createElement(React.Fragment, null, "เปลี่ยนจาก ", current, " เป็น ", status)), bedTaken && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--crit)", lineHeight: 1.5 } }, D_R.bedTakenMsg(bed, bedTaken), !older && /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", marginTop: 4 } }, "หรือกด Edit เพื่อเลือกเตียงอื่นพร้อมกับเปลี่ยน status"), older && status === "Active" && /* @__PURE__ */ React.createElement("div", { className: "older-back-waiting", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("div", { style: { color: "var(--ink-3)", marginBottom: 6 } }, "ให้กลับเข้ารายชื่อแบบรอเตียงก่อน แล้วเลือกเตียงใหม่ด้วย ⇄"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", disabled: busy, onClick: backWaiting }, "กลับเข้ารายชื่อ รอเตียง"))), /* @__PURE__ */ React.createElement(SubmitError, { error: submitError }), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: save, disabled: !changed || !!bedTaken || busy }, /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14, color: "#fff" }), " ", busy ? "กำลังบันทึก…" : "Save")))));
}
window.PatientRegistry = PatientRegistry;
window.WardTpnPage = WardTpnPage;
window.PatientPicker = PatientPicker;
window.EditPatientModal = EditPatientModal;
