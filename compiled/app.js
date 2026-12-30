"use strict";
const D_A = window.NEOFEED_DATA;
const THAI_LEAD = /* @__PURE__ */ new Set(["เ", "แ", "โ", "ใ", "ไ"]);
function firstChar(str) {
  if (!str) return "?";
  for (const ch of str) {
    if (!THAI_LEAD.has(ch)) return ch.toUpperCase();
  }
  return str[0].toUpperCase();
}
const GAS_URL = window.NEOFEED_GAS_URL || "";
const GAS_ON = GAS_URL.length > 10;
const GAS_TIMEOUT_MS = 45e3;
class GasRequestError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = "GasRequestError";
    this.kind = kind;
  }
}
function gasErrorText(kind) {
  return kind === "timeout" ? `เซิร์ฟเวอร์ไม่ตอบกลับภายใน ${GAS_TIMEOUT_MS / 1e3} วินาที` : kind === "badResponse" ? "เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ (อาจกำลังปรับปรุงหรือใช้งานเกินโควตา)" : kind === "offline" ? "อุปกรณ์นี้ออฟไลน์อยู่" : "ตรวจสอบการเชื่อมต่อ";
}
function gasRequest(body, { timeoutMs = GAS_TIMEOUT_MS } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.reject(new GasRequestError("offline", gasErrorText("offline")));
  }
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer = null;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try {
        ctrl && ctrl.abort();
      } catch {
      }
      reject(new GasRequestError("timeout", gasErrorText("timeout")));
    }, timeoutMs);
  });
  const run = (async () => {
    let res;
    try {
      res = await fetch(GAS_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
        ...ctrl ? { signal: ctrl.signal } : {}
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new GasRequestError("timeout", gasErrorText("timeout"));
      throw new GasRequestError("network", gasErrorText("network"));
    }
    let data;
    try {
      data = await res.json();
    } catch {
      throw new GasRequestError("badResponse", gasErrorText("badResponse"));
    }
    if (!data || typeof data !== "object") throw new GasRequestError("badResponse", gasErrorText("badResponse"));
    return data;
  })();
  return Promise.race([run, deadline]).finally(() => clearTimeout(timer));
}
const TEST_BLOCKED_MSG = "คนไข้ทดสอบไม่บันทึกเข้าระบบ";
const TEST_MOVE_MSG = "คนไข้ทดสอบย้ายเข้าเตียงจริงไม่ได้ ถ้าเป็นคนไข้จริงให้เปิด New session ใหม่พร้อมเลือกเตียง";
const READ_ONLY_OTHER_MSG = "ผู้ป่วยรายนี้ยังไม่มีเตียงในระบบ บันทึกไม่ได้ ย้ายเข้าเตียงจริงก่อน";
const localEntryId = (tempId) => "local_" + String(tempId).replace(/^tmp_/, "");
const onlyTestKeys = (map) => Object.fromEntries(
  Object.entries(map || {}).filter(([k]) => D_A.isTestSession(k))
);
function loadTestStore(email) {
  const empty = { patients: [], log: {}, nursing: {} };
  if (!email) return empty;
  try {
    const raw = JSON.parse(localStorage.getItem(D_A.TEST_STORE_KEY) || "null");
    if (!raw) return empty;
    if (raw.owner !== email || !Array.isArray(raw.patients)) {
      localStorage.removeItem(D_A.TEST_STORE_KEY);
      return empty;
    }
    if (!D_A.TEST_AREA_OPEN) return empty;
    return {
      patients: raw.patients.filter((x) => x && D_A.isTestSession(x.sessionId)),
      log: D_A.normalizeLogMap(onlyTestKeys(raw.log)),
      nursing: D_A.normalizeNursingMap(onlyTestKeys(raw.nursing))
    };
  } catch {
    return empty;
  }
}
function saveTestStore(email, patients, log, nursing) {
  if (!email || !D_A.TEST_AREA_OPEN) return;
  try {
    const tests = patients.filter((x) => D_A.isTestSession(x.sessionId));
    if (!tests.length) {
      localStorage.removeItem(D_A.TEST_STORE_KEY);
      return;
    }
    localStorage.setItem(D_A.TEST_STORE_KEY, JSON.stringify({
      owner: email,
      patients: tests,
      log: onlyTestKeys(log),
      nursing: onlyTestKeys(nursing)
    }));
  } catch {
  }
}
const SEX_ALIASES = {
  boys: "boys",
  boy: "boys",
  m: "boys",
  male: "boys",
  "ชาย": "boys",
  girls: "girls",
  girl: "girls",
  f: "girls",
  female: "girls",
  "หญิง": "girls"
};
function normalizeSex(v) {
  const k = String(v == null ? "" : v).trim().toLowerCase();
  return SEX_ALIASES[k] || (v == null ? "" : v);
}
const EXIT_WINDOW_MS = 2e3;
const SESSION_NOTICES = {
  // One account, one device: a later sign-in elsewhere replaced this one.
  elsewhere: {
    kind: "elsewhere",
    title: "บัญชีนี้เข้าสู่ระบบจากอุปกรณ์อื่นแล้ว จึงออกจากระบบที่เครื่องนี้",
    body: "งานที่ยังไม่บันทึกถูกเก็บเป็นร่างไว้ — ถ้าไม่ใช่คุณที่เข้า ให้แจ้งผู้ดูแล (บัญชีที่ใช้รหัสผ่านให้เปลี่ยนรหัสผ่านด้วย)"
  },
  expired: {
    kind: "expired",
    title: "เซสชันหมดอายุ — งานที่ยังไม่บันทึกถูกเก็บเป็นร่าง",
    body: "กรุณาเข้าสู่ระบบใหม่"
  },
  // gas-backend.gs's absolute 3-day cap answers Unauthorized with
  // reason "SessionMaxAge" — same logout, but "expired" would read as a fault.
  maxAge: {
    kind: "maxAge",
    title: "เซสชันครบ 3 วัน — กรุณาเข้าสู่ระบบใหม่",
    body: "งานที่ยังไม่บันทึกถูกเก็บเป็นร่าง"
  },
  // The sync answered Forbidden: only a pharmacy role gets that from
  // getActivePatients (an admin changed the role, or a pharmacy session was
  // restored). The words the sign-in refusal uses.
  pharmacy: {
    kind: "expired",
    title: "บัญชีนี้เป็นบัญชีเภสัช ใช้กับหน้าห้อง TPN เท่านั้น",
    body: "ออกจากระบบแล้ว"
  }
};
const unauthorizedReason = (data) => {
  const r = data && data.reason;
  return r === "SessionMaxAge" ? "maxAge" : r === "SignedInElsewhere" ? "elsewhere" : "expired";
};
const DUPLICATE_DATE_RE = /มีบันทึกของผู้ป่วยรายนี้ในวันที่/;
const isDuplicateDate = (res) => res && (res.code === "DuplicateDate" || DUPLICATE_DATE_RE.test(String(res.error || "")));
const ackKey = (id, dol) => `${id}:${dol}`;
const readAckedMap = (sessionId) => {
  try {
    return JSON.parse(localStorage.getItem(`neofeed_acked_${sessionId}`)) || {};
  } catch {
    return {};
  }
};
const alertAckKey = (a) => a.ack || ackKey(a.id, a.dol);
const isParenteralEntry = (e) => {
  const route = String(e?.route ?? "").trim();
  return !route || /\bT?PN\b/i.test(route);
};
function previousLogEntry(entries, targetDate) {
  return D_A.previousFinalEntry(entries, targetDate);
}
const RULE_SET_UNKNOWN_TEXT = "ข้อมูลที่บันทึกไว้ยังอยู่ครบ รีเฟรชหน้าก่อน ถ้ายังขึ้นแบบนี้ ให้สั่ง TPN บนกระดาษแล้วแจ้ง admin";
function computeAlerts(patient, allEntries) {
  if (!D_A.isOnUnit(patient)) return [];
  if (D_A.isOlderChild(patient)) return [];
  if (!D_A.ruleSetKnown(patient)) {
    return [{
      id: "rule-set-unknown",
      level: "crit",
      title: "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้",
      body: RULE_SET_UNKNOWN_TEXT,
      dol: D_A.liveDol(patient),
      ref: "NeoFeed"
    }];
  }
  const alerts = [];
  const entries = D_A.finalEntries(allEntries);
  const last = entries[entries.length - 1];
  if (last) {
    const isEN = D_A.isFullEn(last);
    const RT = D_A.ruleTablesFor(patient);
    const T = isEN ? RT.ENTERAL_TARGETS : RT.TPN_TARGETS;
    const src = isEN ? "ESPGHAN 2022" : "ESPGHAN 2018";
    const route = isEN ? "enteral" : "parenteral";
    const lastDol = D_A.entryDol(patient, last);
    const lastWt = last.weight || patient?.bw || 1e3;
    const tGir = RT.TARGETS.gir();
    const tPro = isEN ? T.protein() : T.protein(lastDol, lastWt, patient?.bw, patient?.ga);
    const srcPro = !isEN && D_A.bornTerm(lastWt, patient?.bw, patient?.ga) ? "Thai CPG 2565 · Pp, 2026-12-25" : src;
    const tKcal = isEN ? T.kcal() : T.kcal(lastDol, lastWt, patient?.bw, patient?.ga);
    const srcKcal = !isEN && D_A.bornTerm(lastWt, patient?.bw, patient?.ga) ? "ESPGHAN 2021" : src;
    const nA = (v, d = 1) => D_A.displayNum(v, d);
    const girS = D_A.girStatus(last.gir);
    if (girS === "crit") alerts.push({ id: "gir-high", level: "crit", title: "GIR critically high", body: `Logged GIR ${nA(last.gir, 2)} mg/kg/min — above the ${D_A.GIR_HARD_HI} hard limit; reduce dextrose concentration.`, dol: lastDol, ref: "ESPGHAN 2018" });
    else if (girS === "warn" && !(last.gir < tGir[0] && D_A.girLowExemptByFeeds(last))) alerts.push({ id: "gir-off", level: "warn", title: "GIR off target", body: `Logged GIR ${nA(last.gir, 2)} mg/kg/min — aim ${tGir[0]}–${tGir[1]} mg/kg/min.`, dol: lastDol, ref: "ESPGHAN 2018" });
    if (last.pro < tPro[0] && lastDol > 2) alerts.push({ id: "protein-low", level: "warn", title: "Protein below DOL target", body: `${nA(last.pro, 2)} g/kg/d on DOL ${lastDol} — target ${tPro[0]}–${tPro[1]} g/kg/d (${srcPro}, ${route}).`, dol: lastDol, ref: srcPro });
    if (last.kcal < tKcal[0] && lastDol > 4) alerts.push({ id: "kcal-low", level: "warn", title: "Energy below growth target", body: `${nA(last.kcal, 1)} kcal/kg/d — target ${tKcal[0]}–${tKcal[1]} kcal/kg/d for DOL ${lastDol} (${srcKcal}, ${route}).`, dol: lastDol, ref: srcKcal });
  }
  const gv = D_A.growthVelocity(patient, entries);
  if (gv.status === "critical" || gv.status === "low") {
    alerts.push({
      id: "growth-velocity",
      level: gv.status === "critical" ? "crit" : "warn",
      title: gv.status === "critical" ? "Growth velocity critically low" : "Growth velocity below target",
      body: `${D_A.displayNum(gv.vel, 1)} g/kg/d (${D_A.displayNum(gv.gPerDay, 0)} g/day) over ${gv.days} d (DOL ${gv.from.dol}→${gv.to.dol}, measured from the regain of birth weight) — target ${gv.target} (ESPGHAN 2022 ≥17–20 for catch-up).`,
      dol: gv.to.dol,
      ref: "ESPGHAN 2022"
    });
  } else if (gv.status === "belowBirthWeight") {
    alerts.push({
      // Its own id: sharing "growth-velocity" would share the acknowledge key
      // growth-velocity:<dol>, so an acknowledged "low" could hide it (Vera).
      id: "growth-below-bw",
      level: "crit",
      title: "Weight back below birth weight",
      body: gv.reason,
      dol: gv.to?.dol,
      ref: "ESPGHAN 2022"
    });
  } else if (gv.status === "notRegained") {
    alerts.push({
      id: "growth-regain",
      level: "warn",
      title: gv.atBirthWeight ? "Weight not above birth weight" : "Birth weight not regained",
      body: gv.reason,
      dol: gv.to?.dol,
      ref: "ESPGHAN 2022"
    });
  } else if (gv.status === "physiologicalLoss" || gv.status === "beyondReference") {
    alerts.push({
      id: `growth-${gv.status}`,
      level: "info",
      title: gv.status === "physiologicalLoss" ? "Growth velocity — not yet assessable" : "Growth velocity — beyond the Fenton reference",
      body: gv.reason,
      dol: gv.to?.dol,
      ref: "ESPGHAN 2022"
    });
  }
  const lastWtEntry = D_A.currentWeight(patient, entries);
  const todaysDol = D_A.liveDol(patient);
  if (lastWtEntry) {
    const daysSince = todaysDol - lastWtEntry.dol;
    if (daysSince >= 3) {
      const level = daysSince >= 7 ? "crit" : "warn";
      alerts.push({
        id: "weight-stale",
        level,
        title: daysSince >= 7 ? "Weight measurement >7 days overdue" : "Weight measurement stale",
        body: `Last weight ${lastWtEntry.w} g on DOL ${lastWtEntry.dol}${lastWtEntry.src === "order" ? " (จากใบสั่ง TPN)" : ""} — ${daysSince} days ago. ESPGHAN: daily weights for VLBW/ELBW infants.`,
        dol: todaysDol,
        ref: "ESPGHAN 2022",
        // Acknowledged per missing weight and per level, not per calendar day.
        // Keyed on today's DOL, an acknowledged caution came back every morning
        // with nothing new to say (alarm fatigue, 2026-09-24). Now it comes back
        // when it escalates past 7 days, and a new weight clears it outright.
        ack: ackKey(`weight-stale-${level}`, lastWtEntry.dol)
      });
    }
  }
  if (last && isParenteralEntry(last)) {
    alerts.push({ id: "electrolyte-audit", level: "info", title: "Electrolyte review — protocol reminder", body: "KCMH protocol: review serum electrolytes at least weekly while on PN. NeoFeed does not track draw dates — check the chart.", dol: D_A.entryDol(patient, last), ref: "KCMH protocol" });
  }
  return alerts;
}
const isActionableAlert = (a) => a.level === "crit" || a.level === "warn";
const ALERT_LEVEL_RANK = { crit: 0, warn: 1, info: 2 };
function alertBadgeFor(patient, entries) {
  if (!patient) return { count: 0, crit: 0, warn: 0, level: null };
  const acked = readAckedMap(patient.sessionId);
  let crit = 0, warn = 0;
  for (const a of computeAlerts(patient, entries)) {
    if (!isActionableAlert(a) || acked[alertAckKey(a)]) continue;
    if (a.level === "crit") crit++;
    else warn++;
  }
  return { count: crit + warn, crit, warn, level: crit ? "crit" : warn ? "warn" : null };
}
function activeAlertCount(patient, entries) {
  return alertBadgeFor(patient, entries).count;
}
const NeoFeedWordmark = ({ className, style, lockup = false }) => /* @__PURE__ */ React.createElement(
  "div",
  {
    className: className ? `nf-wordmark ${className}` : "nf-wordmark",
    style,
    role: "img",
    "aria-label": "NeoFeed"
  },
  /* @__PURE__ */ React.createElement(
    "svg",
    {
      className: "nf-mark",
      viewBox: lockup ? "0 0 456 112.9" : "0 0 456 100.9",
      "aria-hidden": "true",
      focusable: "false"
    },
    /* @__PURE__ */ React.createElement("defs", null, /* @__PURE__ */ React.createElement("linearGradient", { id: "nf-forest", gradientUnits: "userSpaceOnUse", x1: "0", y1: "0", x2: "0", y2: "100" }, /* @__PURE__ */ React.createElement("stop", { offset: "0", stopColor: "#335A4A" }), /* @__PURE__ */ React.createElement("stop", { offset: "1", stopColor: "#284C40" })), /* @__PURE__ */ React.createElement("linearGradient", { id: "nf-sage", gradientUnits: "userSpaceOnUse", x1: "0", y1: "22", x2: "0", y2: "100" }, /* @__PURE__ */ React.createElement("stop", { offset: "0", stopColor: "#99B29C" }), /* @__PURE__ */ React.createElement("stop", { offset: "1", stopColor: "#799781" }))),
    /* @__PURE__ */ React.createElement("path", { fill: "url(#nf-forest)", d: "M0 8 C0 13.11 2.65 19.16 6.4 24.95 A15.5 15.5 0 0 1 27.71 47.05 C40.21 56.58 50.45 66.99 58.81 80.53 C61.77 85.33 68.4 100 78 100 L81 100 A9 9 0 0 0 90 91 L90 4 A4 4 0 0 0 86 0 L66 0 A4 4 0 0 0 62 4 L62 45.01 L28 3.65 A10 10 0 0 0 20.28 0 L8 0 A8 8 0 0 0 0 8 Z" }),
    /* @__PURE__ */ React.createElement("path", { fill: "url(#nf-sage)", d: "M0 21.91 C9.27 39.88 24.23 49.21 30 53.96 L30 91 A9 9 0 0 1 21 100 L9 100 A9 9 0 0 1 0 91 Z" }),
    /* @__PURE__ */ React.createElement("path", { fill: "url(#nf-sage)", d: "M8.66 28.25 A11.5 11.5 0 0 1 24.5 44.65 C24.43 44.6 24.36 44.55 24.29 44.49 C19.75 41.19 13.63 35.07 8.66 28.25 Z" }),
    /* @__PURE__ */ React.createElement("path", { fill: "#284C40", fillRule: "evenodd", d: "M151.85 73.49L114.61 73.49C113.92 73.49 113.38 74.07 113.45 74.76Q113.98 78.87 116.13 81.03Q118.61 83.5 122.46 83.5Q126.85 83.5 129.2 80.29C129.78 79.29 130.89 78.66 132.05 78.66L149.4 78.66C151.32 78.66 152.63 80.41 152.09 82.25Q150.52 86.49 147.59 90.05Q143.47 95.05 137.2 97.91Q130.93 100.77 123.34 100.77Q114.21 100.77 107.11 96.92Q100.02 93.07 96 85.92Q91.99 78.77 91.99 69.09Q91.99 59.41 95.95 52.31Q99.91 45.22 107 41.37Q114.1 37.52 123.34 37.52Q132.47 37.52 139.51 41.26Q146.55 45 150.51 51.98Q154.47 58.97 154.47 68.43Q154.47 69.82 154.37 71.22C154.24 72.52 153.16 73.49 151.85 73.49ZM132.4 61.84Q132.05 58.73 129.83 56.83Q127.19 54.57 123.23 54.57Q119.27 54.57 116.74 56.71Q114.65 58.48 113.76 61.64C113.59 62.37 114.13 63.04 114.88 63.04L131.27 63.04C131.93 63.04 132.44 62.5 132.4 61.84ZM155.21 69.09Q155.21 59.52 159.44 52.37Q163.68 45.22 170.99 41.37Q178.31 37.52 187.55 37.52Q196.79 37.52 204.1 41.37Q211.42 45.22 215.65 52.37Q219.89 59.52 219.89 69.09Q219.89 78.66 215.65 85.86Q211.42 93.07 204.05 96.92Q196.68 100.77 187.44 100.77Q178.2 100.77 170.88 96.92Q163.57 93.07 159.39 85.92Q155.21 78.77 155.21 69.09ZM198 69.09Q198 62.82 194.97 59.52Q191.95 56.22 187.55 56.22Q183.15 56.22 180.18 59.52Q177.21 62.82 177.21 69.09Q177.21 75.47 180.07 78.77Q182.93 82.07 187.44 82.07Q191.95 82.07 194.97 78.72Q198 75.36 198 69.09Z" }),
    /* @__PURE__ */ React.createElement("path", { fill: "#476655", fillRule: "evenodd", d: "M273.14 25.78L273.14 34.85C273.14 36.51 271.8 37.85 270.14 37.85L242.88 37.85C242.22 37.85 241.68 38.39 241.68 39.05L241.68 52.93C241.68 53.59 242.22 54.13 242.88 54.13L262.22 54.13C263.88 54.13 265.22 55.47 265.22 57.13L265.22 65.76C265.22 67.42 263.88 68.76 262.22 68.76L242.88 68.76C242.22 68.76 241.68 69.3 241.68 69.96L241.68 97C241.68 98.66 240.34 100 238.68 100L225.87 100C224.21 100 222.87 98.66 222.87 97L222.87 25.78C222.87 24.12 224.21 22.78 225.87 22.78L270.14 22.78C271.8 22.78 273.14 24.12 273.14 25.78ZM324.99 73.82L286.2 73.82C285.5 73.82 284.96 74.41 285.04 75.11Q285.72 79.89 288.58 82.56Q291.83 85.59 296.56 85.59Q302.53 85.59 305.41 81.32C305.98 80.3 307.1 79.65 308.27 79.65L322.51 79.65C324.47 79.65 325.78 81.46 325.17 83.31Q323.58 87.21 320.81 90.54Q316.8 95.38 310.75 98.13Q304.7 100.88 297.22 100.88Q288.2 100.88 281.16 97.03Q274.12 93.18 270.16 86.03Q266.2 78.88 266.2 69.31Q266.2 59.74 270.1 52.59Q274.01 45.44 281.05 41.59Q288.09 37.74 297.22 37.74Q306.13 37.74 313.06 41.48Q319.99 45.22 323.89 52.15Q327.8 59.08 327.8 68.32Q327.8 69.8 327.7 71.35C327.57 72.76 326.4 73.82 324.99 73.82ZM297.86 49.11V46.06A0.62 0.62 0 0 1 299.09 46.06V49.11Q302.11 49.11 302.11 50.75V52.64L303.9 54.28V65.52A1.39 1.39 0 0 1 302.51 66.91H294.45A1.39 1.39 0 0 1 293.06 65.52V54.28L294.84 52.64V50.75Q294.84 49.11 297.86 49.11ZM387.57 73.82L348.78 73.82C348.08 73.82 347.55 74.41 347.62 75.11Q348.3 79.89 351.17 82.56Q354.41 85.59 359.14 85.59Q365.11 85.59 368 81.32C368.57 80.3 369.68 79.65 370.85 79.65L385.09 79.65C387.05 79.65 388.36 81.46 387.75 83.31Q386.16 87.21 383.4 90.54Q379.38 95.38 373.33 98.13Q367.28 100.88 359.8 100.88Q350.78 100.88 343.74 97.03Q336.7 93.18 332.74 86.03Q328.78 78.88 328.78 69.31Q328.78 59.74 332.69 52.59Q336.59 45.44 343.63 41.59Q350.67 37.74 359.8 37.74Q368.71 37.74 375.64 41.48Q382.57 45.22 386.48 52.15Q390.38 59.08 390.38 68.32Q390.38 69.8 390.28 71.35C390.15 72.76 388.99 73.82 387.57 73.82ZM360.63 46.07C364.13 52 366.54 55.77 366.54 59.81C366.54 62.84 363.7 66.28 360.63 66.28C357.56 66.28 354.72 62.84 354.72 59.81C354.72 55.77 357.13 52 360.63 46.07ZM418.18 37.74Q424.23 37.74 429.23 40.27Q432.31 41.82 434.57 44.04C435.33 44.96 437.1 44.31 437.1 43.13L437.1 21.6C437.1 19.94 438.44 18.6 440.1 18.6L452.91 18.6C454.56 18.6 455.91 19.94 455.91 21.6L455.91 97C455.91 98.66 454.56 100 452.91 100L440.1 100C438.44 100 437.1 98.66 437.1 97L437.1 95.16C437.1 94.05 435.38 93.46 434.71 94.35Q432.56 96.62 429.56 98.24Q424.67 100.88 418.18 100.88Q410.59 100.88 404.43 96.97Q398.27 93.07 394.69 85.86Q391.12 78.66 391.12 69.2Q391.12 59.74 394.69 52.59Q398.27 45.44 404.43 41.59Q410.59 37.74 418.18 37.74ZM423.68 54.13Q418.07 54.13 414.16 58.15Q410.26 62.16 410.26 69.2Q410.26 76.24 414.16 80.36Q418.07 84.49 423.68 84.49Q429.29 84.49 433.19 80.42Q437.1 76.35 437.1 69.31Q437.1 62.27 433.19 58.2Q429.29 54.13 423.68 54.13Z" }),
    lockup && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("path", { fill: "#476655", d: "M53.03 106.59H227.95V112.81H53.03A3.11 3.11 0 0 1 53.03 106.59Z" }), /* @__PURE__ */ React.createElement("path", { fill: "#C5A46D", d: "M227.95 106.59H402.88A3.11 3.11 0 0 1 402.88 112.81H227.95Z" }))
  )
);
const SYNC_SLOW_AFTER_MS = 6e3;
const SYNC_VERY_SLOW_AFTER_MS = 15e3;
function SyncGate({ online, failed, detail, onRetry }) {
  const [elapsed, setElapsed] = React.useState(0);
  const startRef = React.useRef(Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setElapsed(Date.now() - startRef.current), 1e3);
    return () => clearInterval(t);
  }, []);
  const slow = elapsed >= SYNC_SLOW_AFTER_MS;
  const verySlow = elapsed >= SYNC_VERY_SLOW_AFTER_MS;
  const secs = Math.floor(elapsed / 1e3);
  const stalled = !online || failed;
  const head = !online ? "ไม่ได้เชื่อมต่อเครือข่าย" : failed ? "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ" : "กำลังโหลดข้อมูลผู้ป่วย";
  const sub = !online ? "อุปกรณ์นี้ออฟไลน์อยู่ — ตรวจสอบ Wi-Fi ของ ward แล้วลองใหม่" : failed ? "เซิร์ฟเวอร์ไม่ตอบกลับ — กด “ลองใหม่” หรือแจ้ง admin หากยังไม่สำเร็จ" : verySlow ? "ใช้เวลานานกว่าปกติ — เซิร์ฟเวอร์ Apps Script อาจกำลังเริ่มทำงาน (cold start) หรือสัญญาณ Wi-Fi อ่อน" : slow ? "กำลังซิงก์จาก Google Apps Script" : "กำลังเชื่อมต่อ Google Apps Script";
  const accent = !online ? "var(--crit)" : failed ? "var(--crit)" : "var(--brand)";
  return /* @__PURE__ */ React.createElement("div", { style: {
    position: "fixed",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--bg)",
    fontFamily: "'IBM Plex Sans','IBM Plex Sans Thai','Sarabun',sans-serif",
    padding: "24px calc(20px + env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) calc(20px + env(safe-area-inset-left, 0px))",
    overflowY: "auto"
  } }, /* @__PURE__ */ React.createElement("div", { role: "status", "aria-live": "polite", style: {
    width: "min(380px, 100%)",
    boxSizing: "border-box",
    background: "var(--surface)",
    border: "1px solid var(--line)",
    borderRadius: "var(--r-lg)",
    boxShadow: "var(--shadow-pop)",
    padding: "28px 24px 22px",
    textAlign: "center"
  } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 20 } }, /* @__PURE__ */ React.createElement(NeoFeedWordmark, { style: { fontSize: 30 } })), /* @__PURE__ */ React.createElement("div", { style: {
    height: 4,
    borderRadius: 999,
    background: "var(--line-2)",
    overflow: "hidden",
    marginBottom: 18,
    position: "relative"
  } }, stalled ? /* @__PURE__ */ React.createElement("div", { style: { position: "absolute", inset: 0, background: accent, opacity: 0.45 } }) : /* @__PURE__ */ React.createElement("div", { className: "sg-bar", style: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "40%",
    borderRadius: 999,
    background: "linear-gradient(90deg, transparent, var(--brand), transparent)"
  } })), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6, lineHeight: 1.4 } }, head), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-3)", lineHeight: 1.55 } }, sub), online && failed && detail && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8, fontSize: 12, color: "var(--crit)", lineHeight: 1.5 } }, detail), (slow || stalled) && /* @__PURE__ */ React.createElement("div", { style: {
    marginTop: 14,
    fontSize: 11.5,
    color: "var(--ink-4)",
    fontVariantNumeric: "tabular-nums",
    fontFeatureSettings: "'tnum'"
  } }, "รอมาแล้ว ", secs, " วินาที"), (verySlow || stalled) && /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: onRetry, style: {
    marginTop: 16,
    width: "100%",
    minHeight: 44,
    justifyContent: "center",
    fontSize: 13.5,
    fontWeight: 600
  } }, "ลองใหม่"), /* @__PURE__ */ React.createElement("div", { style: {
    marginTop: 18,
    paddingTop: 14,
    borderTop: "1px solid var(--line-2)",
    fontSize: 10.5,
    color: "var(--ink-4)",
    letterSpacing: "0.02em"
  } }, "V2.0 · ESPGHAN 2018/2022")), /* @__PURE__ */ React.createElement("style", null, `
        @keyframes sg-slide { 0% { left: -40%; } 100% { left: 100%; } }
        .sg-bar { animation: sg-slide 1.15s cubic-bezier(.4,0,.6,1) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .sg-bar { animation: none; left: 0; width: 100%; opacity: .45; }
        }
      `));
}
function writeSession(u) {
  const text = JSON.stringify(u);
  try {
    localStorage.setItem("neofeed_session", text);
    try {
      sessionStorage.removeItem("neofeed_session");
    } catch {
    }
  } catch {
    try {
      localStorage.removeItem("neofeed_session");
    } catch {
    }
    try {
      sessionStorage.setItem("neofeed_session", text);
    } catch {
    }
  }
}
function clearSession(onlyToken) {
  try {
    if (onlyToken) {
      const s = localStorage.getItem("neofeed_session");
      const saved = s ? JSON.parse(s) : null;
      if (saved && saved.token && saved.token !== onlyToken) {
        sessionStorage.removeItem("neofeed_session");
        return;
      }
    }
  } catch {
  }
  try {
    localStorage.removeItem("neofeed_session");
  } catch {
  }
  try {
    sessionStorage.removeItem("neofeed_session");
  } catch {
  }
}
function readStoredSession() {
  try {
    const s = localStorage.getItem("neofeed_session");
    if (s) {
      try {
        sessionStorage.removeItem("neofeed_session");
      } catch {
      }
      return JSON.parse(s);
    }
  } catch {
  }
  try {
    const old = sessionStorage.getItem("neofeed_session");
    if (old) {
      const u = JSON.parse(old);
      writeSession(u);
      return u;
    }
  } catch {
  }
  return null;
}
function inAppBrowserName(ua) {
  const s = String(ua || "");
  if (/\bLine\//i.test(s)) return "LINE";
  if (/FBAN|FBAV|FB_IAB/.test(s)) return "Facebook";
  if (/Instagram/.test(s)) return "Instagram";
  if (/Android.*; wv\)/.test(s)) return "แอปอื่น";
  return null;
}
function InAppBrowserBanner() {
  const [hidden, setHidden] = React.useState(false);
  const name = typeof navigator !== "undefined" ? inAppBrowserName(navigator.userAgent) : null;
  if (!name || hidden) return null;
  const openOutside = () => {
    const u = new URL(window.location.href);
    u.searchParams.set("openExternalBrowser", "1");
    window.location.href = u.toString();
  };
  return /* @__PURE__ */ React.createElement("div", { className: "in-app-browser", role: "alert", style: {
    padding: "8px 12px",
    background: "var(--warn-bg, #fff4e0)",
    borderBottom: "1px solid var(--warn-line, #e0b060)",
    fontSize: 12.5,
    lineHeight: 1.5,
    color: "var(--warn-ink, #6b4400)"
  } }, "กำลังเปิด NeoFeed ในหน้าเว็บของ ", name, " — ปุ่มพิมพ์ใบสั่งและกล่องยืนยันบางอย่างอาจใช้ไม่ได้ เปิดใน Safari หรือ Chrome ก่อนสั่ง TPN", name === "LINE" ? /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm", style: { marginLeft: 8 }, onClick: openOutside }, "เปิดใน Safari / Chrome") : /* @__PURE__ */ React.createElement("span", null, " (กดเมนู ⋯ แล้วเลือกเปิดใน browser)"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm", style: { marginLeft: 8 }, onClick: () => setHidden(true) }, "ปิด"));
}
function AppRoot() {
  const [epoch, setEpoch] = React.useState(0);
  const [notice, setNotice] = React.useState(null);
  const onSessionEnd = React.useCallback((n) => {
    setNotice(n || null);
    setEpoch((e) => e + 1);
  }, []);
  const onNoticeSeen = React.useCallback(() => setNotice(null), []);
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(InAppBrowserBanner, null), /* @__PURE__ */ React.createElement(App, { key: epoch, notice, onSessionEnd, onNoticeSeen }));
}
class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error("NeoFeed: a view failed to render", error, info && info.componentStack);
  }
  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const root = this.props.variant === "root";
    return /* @__PURE__ */ React.createElement("div", { role: "alert", className: "card", style: { padding: "24px 20px", maxWidth: 520, margin: root ? "12vh auto" : "24px auto", textAlign: "center" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--crit, #b3261e)", marginBottom: 6 } }, root ? "NeoFeed แสดงผลไม่ได้" : "หน้านี้แสดงผลไม่ได้"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-3)", marginBottom: 16, lineHeight: 1.6 } }, "ข้อมูลที่บันทึกแล้วไม่ได้รับผลกระทบ · งานที่ยังไม่บันทึกในหน้าคำสั่ง (Calc) ถูกเก็บเป็นร่างไว้", root ? " — กดโหลดใหม่ ถ้ายังเกิดซ้ำให้แจ้ง admin" : " — ลองกลับไปหน้ารายชื่อผู้ป่วย หรือโหลดใหม่ ถ้ายังเกิดซ้ำกับผู้ป่วยรายนี้ให้แจ้ง admin"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" } }, !root && this.props.onGoRegistry && /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: () => {
      this.setState({ error: null });
      this.props.onGoRegistry();
    } }, "กลับไปหน้ารายชื่อผู้ป่วย"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: () => location.reload() }, "โหลดใหม่")), /* @__PURE__ */ React.createElement("details", { style: { marginTop: 14, fontSize: 11, color: "var(--ink-3)", textAlign: "left" } }, /* @__PURE__ */ React.createElement("summary", { style: { cursor: "pointer" } }, "รายละเอียดสำหรับผู้ดูแลระบบ"), /* @__PURE__ */ React.createElement("code", { style: { whiteSpace: "pre-wrap", wordBreak: "break-word" } }, String(error && error.message || error))));
  }
}
const PATIENT_VIEWS = ["log", "calculator", "fenton", "alerts"];
function NoPatientCard({ onPick }) {
  return /* @__PURE__ */ React.createElement("div", { className: "card", style: { padding: "28px 20px", textAlign: "center", maxWidth: 460, margin: "24px auto" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6 } }, "ยังไม่ได้เลือกผู้ป่วย"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-3)", marginBottom: 16, lineHeight: 1.5 } }, "หน้านี้แสดงข้อมูลของผู้ป่วยทีละราย — เลือกผู้ป่วยก่อน"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: onPick, style: { justifyContent: "center", minWidth: 160 } }, /* @__PURE__ */ React.createElement(Icon, { name: "search", size: 14, color: "#fff" }), " เลือกผู้ป่วย"));
}
function RuleSetUnknownCard({ patient = null }) {
  if (D_A.isOlderChild(patient)) {
    return /* @__PURE__ */ React.createElement("div", { className: "card rule-set-unknown older-child-notice", role: "status", style: { padding: "28px 20px", textAlign: "center", maxWidth: 460, margin: "24px auto" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6 } }, D_A.OLDER_CHILD_NOTICE.title), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-3)", lineHeight: 1.5 } }, D_A.OLDER_CHILD_NOTICE.body));
  }
  return /* @__PURE__ */ React.createElement("div", { className: "card rule-set-unknown", role: "alert", style: { padding: "28px 20px", textAlign: "center", maxWidth: 460, margin: "24px auto" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6 } }, "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12.5, color: "var(--ink-3)", lineHeight: 1.5 } }, RULE_SET_UNKNOWN_TEXT));
}
function App({ notice = null, onSessionEnd, onNoticeSeen } = {}) {
  const [user, setUser] = React.useState(() => {
    const stored = readStoredSession();
    if (stored) return stored;
    return GAS_ON ? null : { name: "Local user", role: "doctor", email: "", token: "" };
  });
  const role = user?.role || null;
  const authName = user?.name || "";
  const userRef = React.useRef(user);
  userRef.current = user;
  const [testStore0] = React.useState(() => GAS_ON ? loadTestStore(user && user.email) : null);
  const [patients, setPatients] = React.useState(GAS_ON ? testStore0.patients : D_A.MOCK_PATIENTS);
  const [log, setLog] = React.useState(GAS_ON ? testStore0.log : D_A.MOCK_DAILY_LOG);
  const [nursing, setNursing] = React.useState(GAS_ON ? testStore0.nursing : {});
  const [nursingLive, setNursingLive] = React.useState(!GAS_ON);
  const ordersReadOnly = role === "nurse" && nursingLive;
  const [activeId, setActiveId] = React.useState(null);
  const [view, setView] = React.useState("registry");
  const [stripOpen, setStripOpen] = React.useState(false);
  const [ward, setWard] = React.useState(null);
  const [printWard, setPrintWard] = React.useState(null);
  const [printJob, setPrintJob] = React.useState(null);
  const [autoPrint, setAutoPrint] = React.useState(null);
  const [printQueue, setPrintQueue] = React.useState(null);
  const printQueueRef = React.useRef(null);
  printQueueRef.current = printQueue;
  const [printBatch, setPrintBatch] = React.useState(null);
  const printTokenSeq = React.useRef(0);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [syncState, setSyncState] = React.useState(GAS_ON ? "loading" : "local");
  const [lastSync, setLastSync] = React.useState(null);
  const [syncError, setSyncError] = React.useState("");
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const includeArchivedRef = React.useRef(false);
  includeArchivedRef.current = includeArchived;
  const [online, setOnline] = React.useState(
    typeof navigator === "undefined" || navigator.onLine !== false
  );
  const [staleTick, setStaleTick] = React.useState(0);
  const [editEntry, setEditEntry] = React.useState(null);
  const [logDate, setLogDate] = React.useState(null);
  React.useEffect(() => {
    setEditEntry(null);
    setLogDate(null);
    setAutoPrint(null);
  }, [activeId]);
  const growthDueFor = (id) => D_A.weeklyGrowthDue(patients.find((p) => p.sessionId === id), role);
  const goTo = (v) => {
    setEditEntry(null);
    setLogDate(null);
    setAutoPrint(null);
    setPrintWard(null);
    setPrintQueue(null);
    setPrintBatch(null);
    setView(v);
  };
  React.useEffect(() => {
    if (!printJob || printJob.sessionId !== activeId) return;
    setPrintJob(null);
    const entry = (log[activeId] || []).find((e) => e.entryId === printJob.entryId);
    if (!entry) {
      if (printQueueRef.current?.token === printJob.token) {
        printAllResult(printJob.token, { reason: "ไม่พบใบสั่งนี้แล้ว" });
        return;
      }
      showToast("ไม่พบใบสั่งนี้แล้ว — กด Sync แล้วลองใหม่", "error");
      return;
    }
    setEditEntry(entry);
    setLogDate(null);
    setAutoPrint(printJob.token);
    setView("calculator");
  }, [printJob, activeId]);
  React.useEffect(() => {
    if (view !== "calculator") setAutoPrint(null);
  }, [view]);
  const [entrySkips, setEntrySkips] = React.useState({});
  const entrySkipFor = (id) => entrySkips[id]?.day === D_A.todayLocal() ? entrySkips[id] : null;
  const entryGapsFor = (p) => !p || entrySkipFor(p.sessionId) || (log[p.sessionId] || []).some((e) => D_A.normalizeDateStr(e.ts) === D_A.todayLocal()) ? [] : D_A.entryLockGaps(patients, log, D_A.patientWard(p));
  const [weightNudge, setWeightNudge] = React.useState(null);
  const orderOwedDay = (p) => {
    if (!p || !D_A.isOnUnit(p)) return null;
    const today2 = D_A.todayLocal();
    if (entryGapsFor(p).some((g) => g.sessionId === p.sessionId)) return D_A.addDaysToDateStr(today2, -1);
    return D_A.entryAskedOf(p, log[p.sessionId], today2) ? today2 : null;
  };
  const [entryDayJob, setEntryDayJob] = React.useState(null);
  const openEntryDay = (sessionId, date) => {
    setEntryDayJob({ sessionId, date });
    setActiveId(sessionId);
  };
  React.useEffect(() => {
    if (!entryDayJob || entryDayJob.sessionId !== activeId) return;
    setEntryDayJob(null);
    const there = (log[activeId] || []).find((e) => D_A.normalizeDateStr(e.ts) === entryDayJob.date && e.entryId && !String(e.entryId).startsWith("tmp_"));
    setEditEntry(there || null);
    setLogDate(there ? null : entryDayJob.date);
    setAutoPrint(null);
    setView("calculator");
  }, [entryDayJob, activeId]);
  const openOrderToPrint = (sessionId, entryId) => {
    const token = `${Date.now()}-${++printTokenSeq.current}`;
    setPrintJob({ sessionId, entryId, token });
    setActiveId(sessionId);
    return token;
  };
  React.useEffect(() => {
    if (view !== "registry" || !printWard || !printQueue?.opening) return;
    const item = printQueue.items[printQueue.index];
    if (!item) {
      setPrintBatch({
        ward: printWard,
        sheets: printQueue.sheets,
        skipped: printQueue.skipped,
        total: printQueue.items.length,
        day: D_A.todayLocal(),
        token: `${Date.now()}-${++printTokenSeq.current}`
      });
      setPrintQueue(null);
      return;
    }
    const p = patients.find((x) => x.sessionId === item.sessionId);
    if (p && !D_A.ruleSetKnown(p)) {
      setPrintQueue({
        ...printQueue,
        index: printQueue.index + 1,
        skipped: [...printQueue.skipped, { item, reason: D_A.isOlderChild(p) ? D_A.OLDER_CHILD_NOTICE.title : "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้" }]
      });
      return;
    }
    const order = wardPrintableOrder(p, log[item.sessionId], printWard, D_A.todayLocal());
    if (!order || order.entryId !== item.entryId) {
      setPrintQueue({
        ...printQueue,
        index: printQueue.index + 1,
        skipped: [...printQueue.skipped, { item, reason: "ไม่อยู่ในรายการ Print order แล้ว" }]
      });
      return;
    }
    const token = openOrderToPrint(item.sessionId, item.entryId);
    setPrintQueue({ ...printQueue, opening: false, token });
  }, [view, printWard, printQueue]);
  React.useEffect(() => {
    if (!printWard) {
      setPrintQueue(null);
      setPrintBatch(null);
    }
  }, [printWard]);
  React.useEffect(() => {
    if (view !== "registry" && view !== "calculator") {
      setPrintQueue(null);
      setPrintBatch(null);
    }
  }, [view]);
  const startPrintAll = (items) => {
    if (!items?.length) return;
    setPrintBatch(null);
    setPrintQueue({ items, index: 0, opening: true, token: null, sheets: [], skipped: [] });
  };
  const printAllResult = (token, result) => {
    const q = printQueueRef.current;
    if (!q || q.opening || !token || q.token !== token) return;
    const item = q.items[q.index];
    const sheet = result?.sheet;
    const sheetOk = !!sheet && !!item && sheet.getAttribute("data-session-id") === item.sessionId && sheet.getAttribute("data-entry-id") === item.entryId;
    const next = {
      ...q,
      index: q.index + 1,
      opening: true,
      token: null,
      sheets: sheetOk ? [...q.sheets, { item, sheet, basis: result.basis || "" }] : q.sheets,
      skipped: sheetOk ? q.skipped : [...q.skipped, { item, reason: !sheet && result?.reason || "ใบที่ได้ไม่ตรงกับใบสั่งที่เปิด" }]
    };
    printQueueRef.current = next;
    setPrintQueue(next);
    setView("registry");
  };
  React.useEffect(() => {
    const token = printQueue && !printQueue.opening ? printQueue.token : null;
    if (!token) return;
    const t = setTimeout(() => printAllResult(
      token,
      { reason: "เปิดใบสั่งไม่สำเร็จภายในเวลา (เครือข่ายช้า?)" }
    ), PRINT_ALL_STEP_MS);
    return () => clearTimeout(t);
  }, [printQueue?.token, printQueue?.opening]);
  const backToPrintList = () => {
    setPrintQueue(null);
    setPrintBatch(null);
    setView("registry");
  };
  const queuedOrder = printQueue && !printQueue.opening ? printQueue.items[printQueue.index] : null;
  const printAllStep = queuedOrder && view === "calculator" && autoPrint && printWard && editEntry && autoPrint === printQueue.token && editEntry.entryId === queuedOrder.entryId && activeId === queuedOrder.sessionId ? { position: printQueue.index + 1, total: printQueue.items.length, label: queuedOrder.label || "" } : null;
  const active = patients.find((p) => p.sessionId === activeId);
  const shown = active && D_A.ruleSetKnown(active) ? active : null;
  const dol = D_A.liveDol(active);
  const [ackVersion, setAckVersion] = React.useState(0);
  const alertBadge = React.useMemo(
    () => alertBadgeFor(active, active && log[active.sessionId] || []),
    [active, log, dol, ackVersion]
  );
  const dialogOpen = useDialogOpen();
  const prevViewRef = React.useRef(null);
  const viewRef = React.useRef(view);
  if (viewRef.current !== view) {
    prevViewRef.current = viewRef.current;
    viewRef.current = view;
  }
  const calcHeldOrderRef = React.useRef(false);
  if (view === "calculator") calcHeldOrderRef.current = !!(editEntry || logDate);
  const atRoot = view === "registry" && !ward && !printWard && !dialogOpen;
  const goBack = () => {
    const backdrops = document.querySelectorAll(".picker-backdrop, .modal-backdrop");
    if (backdrops.length) {
      const top = backdrops[backdrops.length - 1];
      const page = top.getAttribute("data-back-confirm");
      const close = () => top.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
      if (page) window.NEOFEED_ASK.askThen(`ต้องการออกจากหน้า ${page} ?
ข้อมูลที่พิมพ์ไว้จะหายไป`, close);
      else close();
      return;
    }
    if (view === "calculator") {
      if (editEntry && autoPrint && printWard) backToPrintList();
      else goTo(active ? "log" : "registry");
    } else if (view === "fenton" || view === "alerts") {
      goTo(active ? "log" : "registry");
    } else if (view === "log") {
      goTo("registry");
    } else if (view !== "registry") {
      const prev = prevViewRef.current;
      if (prev === "calculator") goTo(!active ? "registry" : calcHeldOrderRef.current ? "log" : "calculator");
      else goTo(prev && prev !== view ? prev : "registry");
    } else if (printWard) {
      setPrintWard(null);
    } else if (ward) {
      setWard(null);
    }
  };
  const goBackRef = React.useRef(goBack);
  goBackRef.current = goBack;
  const atRootRef = React.useRef(atRoot);
  atRootRef.current = atRoot;
  const guardRef = React.useRef(false);
  const fwdRef = React.useRef(false);
  const rearmRef = React.useRef(null);
  const [guardTick, setGuardTick] = React.useState(0);
  const [exitWindow, setExitWindow] = React.useState(false);
  const exitWindowRef = React.useRef(false);
  exitWindowRef.current = exitWindow;
  React.useEffect(() => {
    if (exitWindow && !atRoot) setExitWindow(false);
    if (!user || guardRef.current || rearmRef.current) return;
    if (exitWindow && atRoot) return;
    if (fwdRef.current) {
      rearmRef.current = setTimeout(() => {
        rearmRef.current = null;
        fwdRef.current = false;
        setGuardTick((t) => t + 1);
      }, 600);
      try {
        window.history.forward();
      } catch {
      }
      return;
    }
    const ua = typeof navigator !== "undefined" && navigator.userActivation;
    if (ua && !ua.hasBeenActive) {
      const evs = ["pointerup", "keydown", "click"];
      const arm = () => setGuardTick((t) => t + 1);
      evs.forEach((e) => window.addEventListener(e, arm, { once: true, capture: true }));
      return () => evs.forEach((e) => window.removeEventListener(e, arm, { capture: true }));
    }
    try {
      window.history.pushState({ neofeedBack: true }, "");
      guardRef.current = true;
    } catch {
    }
  }, [atRoot, user, guardTick, exitWindow]);
  React.useEffect(() => {
    if (!exitWindow) return;
    const t = setTimeout(() => setExitWindow(false), EXIT_WINDOW_MS);
    return () => clearTimeout(t);
  }, [exitWindow]);
  React.useEffect(() => {
    const onPop = (e) => {
      if (rearmRef.current && e.state && e.state.neofeedBack) {
        clearTimeout(rearmRef.current);
        rearmRef.current = null;
        fwdRef.current = false;
        guardRef.current = true;
        return;
      }
      if (exitWindowRef.current && !guardRef.current) {
        try {
          window.history.back();
        } catch {
        }
        return;
      }
      if (!guardRef.current || !userRef.current) return;
      guardRef.current = false;
      fwdRef.current = true;
      if (atRootRef.current) {
        setExitWindow(true);
        showToast("กด Back อีกครั้งเพื่อออกจาก NeoFeed — ออกแล้วต้อง login ใหม่", "info");
        return;
      }
      goBackRef.current();
      setGuardTick((t) => t + 1);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      clearTimeout(rearmRef.current);
    };
  }, []);
  const flagPasswordChangeRequired = React.useCallback(() => {
    setUser((u) => {
      if (!u || u.mustChangePassword) return u;
      const flagged = { ...u, mustChangePassword: true };
      writeSession(flagged);
      return flagged;
    });
  }, []);
  const endedRef = React.useRef(false);
  const endSession = React.useCallback((reason) => {
    if (endedRef.current) return;
    endedRef.current = true;
    window.NEOFEED_ASK.dismissAll();
    const tok = userRef.current?.token || "";
    if (GAS_ON && tok && (reason === "manual" || reason === "pharmacy")) {
      gasRequest({ action: "logout", token: tok }, { timeoutMs: 1e4 }).catch(() => {
      });
    }
    if (reason !== "otherTab") clearSession(reason === "manual" || reason === "pharmacy" ? "" : tok);
    if (reason === "manual" || reason === "pharmacy") {
      const prefixes = reason === "manual" ? ["neofeed_calc_", "neofeed_acked_", "neofeed_draft_", D_A.TEST_STORE_KEY] : ["neofeed_calc_", "neofeed_acked_", D_A.TEST_STORE_KEY];
      try {
        Object.keys(localStorage).filter((k) => prefixes.some((p) => k.startsWith(p))).forEach((k) => localStorage.removeItem(k));
      } catch {
      }
    }
    try {
      if (window.google?.accounts?.id) google.accounts.id.disableAutoSelect();
    } catch {
    }
    if (onSessionEnd) onSessionEnd(SESSION_NOTICES[reason] || null);
    else setUser(null);
  }, [onSessionEnd]);
  const endSessionRef = React.useRef(endSession);
  endSessionRef.current = endSession;
  React.useEffect(() => {
    if (!GAS_ON || !user) return;
    const onStorage = (ev) => {
      if (ev.key !== null && ev.key !== "neofeed_session") return;
      let next = null;
      try {
        next = ev.newValue ? JSON.parse(ev.newValue) : null;
      } catch {
      }
      if (!next || next.token !== userRef.current?.token) endSessionRef.current("otherTab");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [user?.email]);
  const SYNC_INFLIGHT_MAX_MS = 6e4;
  const inFlightRef = React.useRef(0);
  const syncSeqRef = React.useRef(0);
  const syncInFlight = React.useCallback(
    () => inFlightRef.current > 0 && Date.now() - inFlightRef.current < SYNC_INFLIGHT_MAX_MS,
    []
  );
  const syncMsRef = React.useRef(null);
  const writeGenRef = React.useRef(0);
  const pendingWritesRef = React.useRef(0);
  const resyncAfterWritesRef = React.useRef(false);
  const unknownWriteRef = React.useRef(false);
  const syncRef = React.useRef(null);
  const beginWrite = React.useCallback(() => {
    writeGenRef.current++;
    pendingWritesRef.current++;
    let done = false;
    return (res) => {
      if (done) return;
      done = true;
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
      if (res && res.unknown) unknownWriteRef.current = true;
      if (res && !res.ok && res.refused) resyncAfterWritesRef.current = true;
      if (pendingWritesRef.current === 0 && (resyncAfterWritesRef.current || unknownWriteRef.current)) {
        resyncAfterWritesRef.current = false;
        if (!endedRef.current && syncRef.current) syncRef.current();
      }
    };
  }, []);
  const syncFailsRef = React.useRef(0);
  const lastSyncAttemptRef = React.useRef(0);
  const syncBackingOff = React.useCallback(() => {
    const fails = syncFailsRef.current;
    if (!fails) return false;
    const wait = Math.min(D_A.SYNC_POLL_MS, 3e4 * Math.pow(2, fails));
    return Date.now() - lastSyncAttemptRef.current < wait;
  }, []);
  const serverPatientsRef = React.useRef(/* @__PURE__ */ new Map());
  const [myWards, setMyWards] = React.useState(null);
  const appliedSeqRef = React.useRef(0);
  const loginSyncRef = React.useRef(null);
  const signInRef = React.useRef(null);
  const [signInTiming, setSignInTiming] = React.useState(null);
  const finishSignInTiming = React.useCallback(() => {
    const s = signInRef.current;
    if (!s) return;
    signInRef.current = null;
    const appliedAt = perfNowMs();
    const t = {
      totalMs: Math.round(appliedAt - s.clickAt),
      loginMs: Math.round(s.replyAt - s.clickAt),
      dataMs: Math.round(appliedAt - s.replyAt),
      serverMs: s.serverMs,
      chars: s.chars,
      embedded: !!s.embedded
    };
    try {
      console.info("[NeoFeed] sign-in timing " + JSON.stringify(t));
    } catch (e) {
    }
    setSignInTiming(t);
  }, []);
  const applySnapshot = React.useCallback((data, seq) => {
    if (Array.isArray(data.patients)) {
      const cleanMeasures = (arr) => Array.isArray(arr) ? arr.filter((x) => x && typeof x === "object" && !Array.isArray(x)) : arr;
      const incoming = data.patients.map((p) => ({
        ...p,
        currentBed: D_A.normalizeBed(p.currentBed),
        sex: normalizeSex(p.sex),
        weights: cleanMeasures(p.weights),
        lengths: cleanMeasures(p.lengths),
        hcs: cleanMeasures(p.hcs),
        bedHistory: cleanMeasures(p.bedHistory)
      }));
      serverPatientsRef.current = new Map(incoming.map((p) => [p.sessionId, p]));
      const withDob = incoming.map(D_A.withDerivedDob);
      const fromServer = withDob.filter((p) => !D_A.isTestSession(p.sessionId));
      setPatients((prev) => [...fromServer, ...prev.filter((p) => D_A.isTestSession(p.sessionId))]);
      setActiveId((prev) => D_A.isTestSession(prev) || data.patients.some((p) => p.sessionId === prev) ? prev : null);
      setMyWards(Array.isArray(data.wards) ? data.wards.filter((k) => D_A.wardByKey(k)) : null);
    }
    if (data.log) setLog((prev) => ({ ...D_A.normalizeLogMap(data.log), ...onlyTestKeys(prev) }));
    const nursingServed = !!data.nursing && typeof data.nursing === "object" && !Array.isArray(data.nursing);
    setNursingLive(nursingServed);
    setNursing((prev) => ({ ...nursingServed ? D_A.normalizeNursingMap(data.nursing) : {}, ...onlyTestKeys(prev) }));
    unknownWriteRef.current = false;
    appliedSeqRef.current = seq;
    syncFailsRef.current = 0;
    setSyncError("");
    setSyncState("ok");
    setLastSync(/* @__PURE__ */ new Date());
    finishSignInTiming();
  }, [finishSignInTiming]);
  const syncFromGAS = React.useCallback(() => {
    if (!GAS_ON || endedRef.current) return;
    const startedAt = Date.now();
    inFlightRef.current = startedAt;
    lastSyncAttemptRef.current = startedAt;
    const seq = ++syncSeqRef.current;
    const genAtStart = writeGenRef.current;
    const pendingAtStart = pendingWritesRef.current;
    const stale = () => seq !== syncSeqRef.current || endedRef.current;
    const settle = () => {
      inFlightRef.current = 0;
      syncMsRef.current = Date.now() - startedAt;
    };
    const failed = (msg) => {
      syncFailsRef.current++;
      setSyncError(msg || "");
      setSyncState("error");
    };
    setSyncState("loading");
    const u = userRef.current || {};
    gasRequest({
      action: "getActivePatients",
      token: u.token || "",
      // The server returns only patients within its sync window (active, or
      // discharged ≤30 days) unless an admin asks for the archive — admins
      // handle data-subject requests and readmissions. The server re-checks
      // the role; this flag alone grants nothing. Sent only while an admin
      // has switched the archive on (UP-S14).
      includeArchived: u.role === "admin" && includeArchivedRef.current
    }).then((data) => {
      if (stale()) return;
      settle();
      if (data.error === "Unauthorized") {
        endSessionRef.current(unauthorizedReason(data));
        return;
      }
      if (data.error === "Forbidden") {
        endSessionRef.current("pharmacy");
        return;
      }
      if (data.error === "PasswordChangeRequired") {
        flagPasswordChangeRequired();
        setSyncState("error");
        return;
      }
      if (data.error) {
        if (syncFailsRef.current === 0 && data.code) showToast(String(data.error), "error");
        failed(String(data.error));
        return;
      }
      if (pendingAtStart > 0 || writeGenRef.current !== genAtStart) {
        if (pendingWritesRef.current > 0) resyncAfterWritesRef.current = true;
        else if (syncRef.current) syncRef.current();
        return;
      }
      applySnapshot(data, seq);
    }).catch((err) => {
      if (stale()) return;
      settle();
      console.warn("GAS sync failed:", err);
      failed(err && err.kind ? err.message : "");
    });
  }, [flagPasswordChangeRequired, applySnapshot]);
  syncRef.current = syncFromGAS;
  React.useEffect(() => {
    if (!user) return;
    if (user.mustChangePassword) {
      loginSyncRef.current = null;
      signInRef.current = null;
      return;
    }
    const carried = loginSyncRef.current;
    loginSyncRef.current = null;
    if (carried && carried.email === user.email && GAS_ON && !endedRef.current) {
      const seq = ++syncSeqRef.current;
      lastSyncAttemptRef.current = Date.now();
      if (signInRef.current) syncMsRef.current = Math.round(signInRef.current.replyAt - signInRef.current.clickAt);
      applySnapshot(carried.data, seq);
      return;
    }
    syncFromGAS();
  }, [user?.email, user?.mustChangePassword]);
  const today = D_A.useTodayLocal();
  const lastSyncRef = React.useRef(0);
  React.useEffect(() => {
    if (lastSync) lastSyncRef.current = lastSync.getTime();
  }, [lastSync]);
  React.useEffect(() => {
    if (!GAS_ON || !user) return;
    const RESYNC_AFTER_MS = 6e4;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (userRef.current?.mustChangePassword) return;
      if (syncInFlight()) return;
      if (syncBackingOff()) return;
      if (Date.now() - lastSyncRef.current < RESYNC_AFTER_MS) return;
      syncFromGAS();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [user?.email, syncFromGAS, syncInFlight]);
  React.useEffect(() => {
    if (!GAS_ON || !user) return;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (userRef.current?.mustChangePassword) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      if (syncInFlight()) return;
      if (syncBackingOff()) return;
      if (Date.now() - lastSyncRef.current < D_A.SYNC_POLL_MS) return;
      syncFromGAS();
    };
    const t = setInterval(tick, 3e4);
    return () => clearInterval(t);
  }, [user?.email, syncFromGAS, syncInFlight]);
  React.useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    const t = setInterval(() => setStaleTick((n) => n + 1), 3e4);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      clearInterval(t);
    };
  }, []);
  const freshness = React.useMemo(
    () => D_A.syncFreshness({
      gasOn: GAS_ON,
      online,
      syncState,
      lastSyncMs: lastSync ? lastSync.getTime() : null,
      nowMs: Date.now()
    }),
    [online, syncState, lastSync, staleTick]
  );
  const firstDayRef = React.useRef(true);
  React.useEffect(() => {
    if (firstDayRef.current) {
      firstDayRef.current = false;
      return;
    }
    if (GAS_ON && user && !syncBackingOff()) syncFromGAS();
  }, [today]);
  const shellReadyRef = React.useRef(false);
  React.useEffect(() => {
    const open = () => {
      if (shellReadyRef.current) setPickerOpen(true);
    };
    document.addEventListener("__open_picker", open);
    return () => document.removeEventListener("__open_picker", open);
  }, []);
  const [pendingOpen, setPendingOpen] = React.useState(null);
  React.useEffect(() => {
    document.documentElement.style.setProperty("--brand", `oklch(38.5% 0.047 170)`);
  }, []);
  const gasPost = React.useCallback(async (payload, { quiet = false } = {}) => {
    if (!GAS_ON) return { ok: true };
    const toast = (msg) => {
      if (!quiet) showToast(msg, "error");
    };
    let data;
    try {
      data = await gasRequest({ ...payload, token: userRef.current?.token });
    } catch (e) {
      if (endedRef.current) return { ok: false, ended: true, error: "" };
      console.warn("GAS POST failed:", e);
      const kind = e && e.kind || "network";
      if (kind === "offline") {
        const error2 = `บันทึกไม่สำเร็จ — ${gasErrorText("offline")}`;
        toast(error2);
        return { ok: false, offline: true, networkError: true, error: error2 };
      }
      const error = `ไม่ทราบผลการบันทึก — ${gasErrorText(kind)} · กำลังซิงก์ตรวจสอบกับเซิร์ฟเวอร์ก่อนให้บันทึกซ้ำ`;
      toast(error);
      return { ok: false, unknown: true, networkError: kind === "network", timeout: kind === "timeout", error };
    }
    if (endedRef.current) return { ok: false, ended: true, error: "" };
    if (data.error === "Unauthorized") {
      const reason = unauthorizedReason(data);
      if (!quiet) showToast(SESSION_NOTICES[reason].title, "error");
      endSessionRef.current(reason);
      return { ok: false, unauthorized: true, error: SESSION_NOTICES[reason].title };
    }
    if (data.error === "PasswordChangeRequired") {
      flagPasswordChangeRequired();
      return { ok: false, mustChangePassword: true };
    }
    if (data.conflict) return { ok: false, conflict: true, current: data.current };
    if (data.error) {
      const error = data.code === "SchemaMismatch" ? String(data.error) : `บันทึกไม่สำเร็จ: ${data.error}`;
      toast(error);
      return {
        ok: false,
        refused: true,
        error,
        serverError: String(data.error),
        code: data.code || "",
        retryable: !!data.retryable,
        ...data.needsConfirm ? { needsConfirm: true, message: String(data.error) } : {},
        ...data.entryId ? { entryId: data.entryId } : {}
      };
    }
    return { ok: true, ...data };
  }, [flagPasswordChangeRequired]);
  const writeGAS = (payload, opts) => {
    const sid = payload && (payload.sessionId || payload.patient && payload.patient.sessionId);
    if (D_A.isTestSession(sid)) {
      console.error("[NeoFeed] refused a backend write for a test session: " + (payload.action || ""));
      return Promise.resolve({ ok: false, refused: true, error: TEST_BLOCKED_MSG });
    }
    const end = beginWrite();
    return gasPost(payload, opts).then((res) => {
      end(res);
      return res;
    });
  };
  const isLocalId = (id) => !GAS_ON || D_A.isTestSession(id);
  const readOnlyRefusal = (id, quiet = false) => {
    if (!GAS_ON) return null;
    const rec = patients.find((x) => x.sessionId === id);
    if (!D_A.isReadOnlyOther(rec)) return null;
    if (!quiet) showToast(READ_ONLY_OTHER_MSG, "error");
    return { ok: false, refused: true, error: READ_ONLY_OTHER_MSG };
  };
  React.useEffect(() => {
    if (GAS_ON && !endedRef.current) saveTestStore(user && user.email, patients, log, nursing);
  }, [patients, log, nursing]);
  const testOwnerRef = React.useRef(user && user.email);
  React.useEffect(() => {
    const email = user && user.email;
    if (!GAS_ON || !email || testOwnerRef.current === email) return;
    testOwnerRef.current = email;
    const st = loadTestStore(email);
    const notTest = (map) => Object.fromEntries(Object.entries(map || {}).filter(([k]) => !D_A.isTestSession(k)));
    setPatients((prev) => [...prev.filter((p) => !D_A.isTestSession(p.sessionId)), ...st.patients]);
    setLog((prev) => ({ ...notTest(prev), ...st.log }));
    setNursing((prev) => ({ ...notTest(prev), ...st.nursing }));
  }, [user && user.email]);
  const loadUsage = React.useCallback(() => gasPost({ action: "getUsageWeekly" }, { quiet: true }), [gasPost]);
  const staffWardsApi = React.useMemo(() => ({
    load: () => gasPost({ action: "getStaffWards" }, { quiet: true }),
    save: (email, wards) => gasPost({ action: "setStaffWards", email, wards }, { quiet: true })
  }), [gasPost]);
  const blockedByUnknownWrite = (quiet = false) => {
    if (!GAS_ON || !unknownWriteRef.current) return null;
    const error = "ยังไม่ทราบผลการบันทึกครั้งก่อน — กำลังซิงก์ตรวจสอบกับเซิร์ฟเวอร์ รอสักครู่แล้วลองใหม่";
    if (!quiet) showToast(error, "error");
    if (pendingWritesRef.current === 0 && !syncInFlight()) syncFromGAS();
    return { ok: false, blocked: true, error };
  };
  const handleLogToGAS = (sent) => {
    const id = active.sessionId;
    const skip = entrySkips[id];
    const entry = withEntrySkip(sent, skip?.day === D_A.normalizeDateStr(sent.ts || D_A.todayLocal()) ? skip : null);
    const ts = entry.ts || D_A.todayLocal();
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    const seqAtSave = syncSeqRef.current;
    const tempId = "tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const who = user?.email || "";
    setLog((prev) => ({ ...prev, [id]: D_A.normalizeLogEntries(
      [...prev[id] || [], { ...entry, ts, entryId: tempId, lastModified: ts, submittedBy: who, lastModifiedBy: who }]
    ) }));
    const reconcile = (res) => {
      if (res.ok) {
        setLog((prev) => ({ ...prev, [id]: (prev[id] || []).map((e) => e.entryId === tempId ? { ...e, entryId: res.entryId, lastModified: res.lastModified } : e) }));
        showToast(`Logged DOL ${D_A.entryDol(active, { ...entry, ts })} · ${entry.status === "submitted" ? "Submitted" : "Draft saved"}`);
      } else if (res.unknown) {
      } else {
        setLog((prev) => ({ ...prev, [id]: (prev[id] || []).filter((e) => e.entryId !== tempId) }));
        if (isDuplicateDate(res)) {
          setPendingOpen({
            sessionId: id,
            entryId: res.entryId || "",
            date: D_A.normalizeDateStr(ts),
            afterSeq: seqAtSave
          });
        }
      }
      return res;
    };
    if (isLocalId(id)) return Promise.resolve(reconcile({ ok: true, entryId: localEntryId(tempId), lastModified: ts }));
    return writeGAS({ action: "logDailyNutrition", sessionId: id, entry: { ...entry, ts } }).then(reconcile);
  };
  const handleUpdateToGAS = (entryId, expectedLastModified, sent) => {
    const id = active.sessionId;
    const replaced = (log[id] || []).find((e) => e.entryId === entryId);
    const entry = withEntrySkip(sent, replaced?.calcInput?.entryLockSkip);
    const ts = entry.ts || D_A.todayLocal();
    const who = user?.email || "";
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    const apply = (res) => {
      if (res.ok && res.revised) {
        setLog((prev) => ({ ...prev, [id]: D_A.normalizeLogEntries([
          ...(prev[id] || []).map((e) => e.entryId === entryId ? { ...e, supersededAt: res.lastModified } : e),
          {
            ...entry,
            ts,
            entryId: res.entryId,
            lastModified: res.lastModified,
            lastModifiedBy: who,
            submittedBy: who,
            published: "",
            publishedBy: "",
            revisionNumber: res.revisionNumber,
            revisionOf: entryId,
            supersededAt: ""
          }
        ]) }));
        showToast(D_A.savedSameOrder(replaced, res) ? `อัปเดต DOL ${D_A.entryDol(active, { ...entry, ts })} แล้ว` : `สร้างฉบับแก้ไขใหม่สำหรับ DOL ${D_A.entryDol(active, { ...entry, ts })}`);
      } else if (res.ok) {
        setLog((prev) => ({ ...prev, [id]: (prev[id] || []).map((e) => e.entryId === entryId ? { ...e, ...entry, ts, lastModified: res.lastModified, lastModifiedBy: who } : e) }));
        showToast(`อัปเดต DOL ${D_A.entryDol(active, { ...entry, ts })} แล้ว`);
      }
      return res;
    };
    if (isLocalId(id)) return Promise.resolve(apply({ ok: true, lastModified: (/* @__PURE__ */ new Date()).toISOString() }));
    return writeGAS({ action: "updateDailyNutrition", sessionId: id, entryId, expectedLastModified, entry: { ...entry, ts } }).then(apply);
  };
  const handleCorrectWeight = async (entry, wtG) => {
    const id = active.sessionId;
    const who = user?.email || "";
    const blocked = blockedByUnknownWrite(true);
    if (blocked) return blocked;
    const readOnly = readOnlyRefusal(id, true);
    if (readOnly) return readOnly;
    const check = D_A.weightFixCheck(active, entry, wtG);
    if (!check.ok) return { ok: false, error: check.why || "ใส่ Current weight ก่อน" };
    const res = isLocalId(id) ? {
      ok: true,
      revised: true,
      entryId: localEntryId("tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2)),
      lastModified: (/* @__PURE__ */ new Date()).toISOString(),
      revisionNumber: (Number(entry.revisionNumber) || 1) + 1,
      weight: check.wtG,
      tpnWtOverrideG: check.heldG
    } : await writeGAS({
      action: "correctCurrentWeight",
      sessionId: id,
      entryId: entry.entryId,
      expectedLastModified: entry.lastModified,
      curWtG: check.wtG
    }, { quiet: true });
    if (res.conflict) {
      syncFromGAS();
      return { ok: false, error: `ใบสั่งนี้ถูกแก้จากอีกเครื่อง (${res.current?.lastModifiedBy || "ผู้ใช้อื่น"}) — ปิดแล้วเปิดใหม่อีกครั้ง` };
    }
    if (!res.ok) return res;
    const weight = Number(res.weight) > 0 ? Number(res.weight) : check.wtG;
    const held = res.tpnWtOverrideG == null ? check.heldG : Number(res.tpnWtOverrideG) || 0;
    setLog((prev) => ({ ...prev, [id]: D_A.normalizeLogEntries([
      ...(prev[id] || []).map((e) => e.entryId === entry.entryId ? { ...e, supersededAt: res.lastModified } : e),
      {
        ...entry,
        weight,
        calcInput: { ...entry.calcInput, curWtG: weight, tpnWtOverrideG: held },
        entryId: res.entryId,
        lastModified: res.lastModified,
        lastModifiedBy: who,
        published: "",
        publishedBy: "",
        revisionNumber: res.revisionNumber,
        revisionOf: entry.entryId,
        supersededAt: ""
      }
    ]) }));
    showToast(`แก้ Current weight DOL ${D_A.entryDol(active, entry)} เป็น ${weight} g แล้ว · ใบสั่งฉบับเดิม`);
    return res;
  };
  const handlePublishToGAS = (entryId, expectedLastModified, { quiet = false } = {}) => {
    const id = active.sessionId;
    const who = user?.email || "";
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id, quiet);
    if (readOnly) return Promise.resolve(readOnly);
    const apply = (res) => {
      if (res.ok && res.alreadyPublished) {
        if (!quiet) showToast("รายการนี้ส่งไปแล้วก่อนหน้านี้");
      } else if (res.ok) {
        setLog((prev) => ({ ...prev, [id]: (prev[id] || []).map((e) => e.entryId === entryId ? { ...e, published: res.publishedAt, publishedBy: who } : e) }));
        if (!quiet) showToast(`ส่งรายการเพื่อตรวจทานแล้ว`);
      }
      return res;
    };
    if (isLocalId(id)) return Promise.resolve(apply({ ok: true, publishedAt: (/* @__PURE__ */ new Date()).toISOString() }));
    return writeGAS({ action: "publishLog", sessionId: id, entryId, expectedLastModified }).then(apply);
  };
  const handleDeleteEntry = (entry) => {
    const id = active.sessionId;
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    const prevEntries = log[id] || [];
    setLog((prev) => ({ ...prev, [id]: (prev[id] || []).filter((e) => e.entryId !== entry.entryId) }));
    const shownDol = D_A.entryDol(active, entry);
    if (isLocalId(id)) {
      showToast(`ลบบันทึก DOL ${shownDol} แล้ว`);
      return Promise.resolve({ ok: true });
    }
    return writeGAS({ action: "deleteDailyNutrition", sessionId: id, entryId: entry.entryId }).then((res) => {
      if (res.ok) showToast(`ลบบันทึก DOL ${shownDol} แล้ว`);
      else if (!res.unknown) setLog((prev) => ({ ...prev, [id]: prevEntries }));
      return res;
    });
  };
  const handleNursingSave = async ({ entry, weightG, dol: dol2, record }) => {
    const id = active.sessionId;
    const who = user?.email || "";
    const readOnly = readOnlyRefusal(id, true);
    if (readOnly) return readOnly;
    if (entry) {
      const blocked = blockedByUnknownWrite(true);
      if (blocked) return blocked;
      if (record && record.entryId && !String(record.entryId).startsWith("tmp_")) {
        const res = !isLocalId(id) ? await writeGAS({
          action: "updateNursingEntry",
          sessionId: id,
          entryId: record.entryId,
          expectedLastModified: record.lastModified,
          entry
        }, { quiet: true }) : { ok: true, lastModified: (/* @__PURE__ */ new Date()).toISOString() };
        if (res.conflict) {
          syncFromGAS();
          return { ok: false, error: `บันทึกนี้ถูกแก้จากอีกเครื่อง (${res.current?.lastModifiedBy || "ผู้ใช้อื่น"}) — ปิดแล้วเปิดใหม่หลังซิงก์` };
        }
        if (!res.ok) return res;
        setNursing((prev) => ({ ...prev, [id]: (prev[id] || []).map((r) => r.entryId === record.entryId ? { ...r, ...entry, ts: record.ts, lastModified: res.lastModified, lastModifiedBy: who } : r) }));
      } else {
        const tempId = "tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2);
        const now = (/* @__PURE__ */ new Date()).toISOString();
        setNursing((prev) => D_A.normalizeNursingMap({ ...prev, [id]: [
          ...prev[id] || [],
          { ...entry, entryId: tempId, enteredBy: who, lastModified: now, lastModifiedBy: who }
        ] }));
        const res = !isLocalId(id) ? await writeGAS({ action: "logNursingEntry", sessionId: id, entry }, { quiet: true }) : { ok: true, entryId: localEntryId(tempId), lastModified: now };
        if (res.ok) {
          setNursing((prev) => ({ ...prev, [id]: (prev[id] || []).map((r) => r.entryId === tempId ? { ...r, entryId: res.entryId, lastModified: res.lastModified } : r) }));
        } else if (!res.unknown) {
          setNursing((prev) => ({ ...prev, [id]: (prev[id] || []).filter((r) => r.entryId !== tempId) }));
          if (isDuplicateDate(res)) {
            syncFromGAS();
            return { ok: false, error: "มีบันทึก I/O ของวันที่นี้แล้ว (อาจบันทึกจากอีกเครื่อง) — ปิดหน้าต่างนี้แล้วแตะรายการเดิมเพื่อแก้ไข" };
          }
          return res;
        } else return res;
      }
    }
    if (weightG != null) {
      const rec = patients.find((p) => p.sessionId === id);
      const sent = handleWeightUpdate(id, D_A.upsertWeight(rec?.weights || [], dol2, weightG), { quiet: true });
      const wres = sent === false ? { ok: false, error: "ยังบันทึกน้ำหนักไม่ได้ — รอผลการบันทึกครั้งก่อนแล้วลองใหม่" } : await sent;
      if (!wres || !wres.ok) {
        if (!entry) return { ok: false, error: wres && wres.error || "บันทึกน้ำหนักไม่สำเร็จ — ลองใหม่อีกครั้ง" };
        showToast("บันทึก I/O แล้ว แต่ยังบันทึกน้ำหนักไม่ได้ — ใส่น้ำหนักอีกครั้งหลังซิงก์", "error");
        return { ok: true };
      }
    }
    const saved = entry ? "บันทึก I/O ประจำวันแล้ว" : "บันทึกน้ำหนักแล้ว";
    const owed = weightG != null ? orderOwedDay(patients.find((p) => p.sessionId === id)) : null;
    if (!owed) showToast(saved);
    else {
      const day = owed !== D_A.todayLocal() ? "เมื่อวาน" : "วันนี้";
      showToast(ordersReadOnly || role === "nurse" ? `${saved} แต่ยังค้างใน Needs entry แจ้งแพทย์ให้ Submit ใบสั่งของ${day}` : `${saved} แต่ยังไม่ได้ลงใบสั่งของ${day} ยังค้างใน Needs entry`, "error");
    }
    return { ok: true };
  };
  const handleNursingDelete = (record) => {
    const id = active.sessionId;
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    const prevRecords = nursing[id] || [];
    setNursing((prev) => ({ ...prev, [id]: (prev[id] || []).filter((r) => r.entryId !== record.entryId) }));
    if (isLocalId(id)) {
      showToast("ลบบันทึก I/O แล้ว");
      return Promise.resolve({ ok: true });
    }
    return writeGAS({ action: "deleteNursingEntry", sessionId: id, entryId: record.entryId }).then((res) => {
      if (res.ok) showToast("ลบบันทึก I/O แล้ว");
      else if (!res.unknown) setNursing((prev) => ({ ...prev, [id]: prevRecords }));
      return res;
    });
  };
  const canDeletePatient = role === "doctor" || role === "admin";
  const handleDeletePatient = (patient) => {
    const id = patient.sessionId;
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const prevPatients = patients;
    const prevLog = log;
    const wasActive = activeId === id;
    setPatients((prev) => prev.filter((p) => p.sessionId !== id));
    setLog((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (wasActive) {
      setActiveId(null);
      goTo("registry");
    }
    if (isLocalId(id)) {
      showToast(`ลบ session ${D_A.patientName(patient) || id} แล้ว`);
      return Promise.resolve({ ok: true });
    }
    const send = (confirmPublished) => writeGAS({
      action: "deletePatient",
      sessionId: id,
      ...confirmPublished ? { confirmPublished: true } : {}
    });
    const askAgain = (res) => {
      if (!res || !res.needsConfirm || res.code !== "HasPublished") return res;
      return new Promise((resolve) => window.NEOFEED_ASK.askThen(
        `ยืนยันอีกครั้ง: ${D_A.patientName(patient) || id} มีใบสั่งที่ Submit แล้ว ${res.publishedCount} ฉบับ
เภสัชอาจได้ใบสั่งไปแล้ว ตรวจกับเภสัชก่อนลบ การลบนี้ไม่สามารถย้อนกลับได้`,
        () => resolve(send(true)),
        () => resolve({ ok: false, cancelled: true })
      ));
    };
    return send(false).then(askAgain).then((res) => {
      if (res.ok) {
        serverPatientsRef.current.delete(id);
        showToast(`ลบ session ${D_A.patientName(patient) || id} ถาวรแล้ว`);
      } else if (!res.unknown) {
        setPatients(prevPatients);
        setLog(prevLog);
        if (wasActive) setActiveId(id);
      }
      return res;
    });
  };
  const mergeBaseFor = React.useCallback(
    (sessionId) => serverPatientsRef.current.get(sessionId) ?? null,
    []
  );
  const bedConflict = (p) => {
    const holder = D_A.bedBlocker(patients, p);
    if (!holder) return null;
    return D_A.bedTakenMsg(D_A.normalizeBed(p.currentBed), holder);
  };
  const handleAddPatient = (pIn, extra) => {
    const noBed = D_A.wardGroup(pIn.currentBed) === "other";
    if (noBed && !D_A.TEST_AREA_OPEN) return Promise.resolve({ ok: false, refused: true, error: "เลือกเตียงก่อนลงทะเบียน" });
    const asTest = GAS_ON && noBed;
    const p0 = asTest ? { ...pIn, sessionId: D_A.testSessionId(), currentBed: "" } : pIn;
    const older = D_A.olderChildStop(p0);
    if (older) return Promise.resolve({ ok: false, refused: true, error: older });
    const clash = bedConflict(p0);
    if (clash) return Promise.resolve({ ok: false, refused: true, error: clash });
    const bedWard = D_A.wardGroup(p0.currentBed);
    const entrySkip = extra && extra.entryLockSkip || null;
    const gaps = entrySkip || extra && extra.entryLockWard === bedWard ? [] : D_A.entryLockGaps(patients, log, bedWard);
    if (gaps.length) return Promise.resolve({
      ok: false,
      refused: true,
      error: `${bedWard} ยังไม่ได้ลง Need Entry ของเมื่อวาน ${gaps.length} ราย ลงให้ครบก่อน ถ้าเป็นเคสด่วน กด New session จากหน้า ${bedWard} แล้วใส่เหตุผล`
    });
    const blocked = blockedByUnknownWrite(true);
    if (blocked) return Promise.resolve(blocked);
    const cancelled = { ok: false, refused: true, error: "ยกเลิก — ยังไม่ได้ลงทะเบียน" };
    const askNewInfant = (msg) => typeof window !== "undefined" && typeof window.confirm === "function" && window.confirm(`${msg}

ถ้าเป็นคนละคน กด OK เพื่อลงทะเบียนเป็นรายใหม่`);
    let confirmDuplicate = !!(extra && extra.confirmDuplicate);
    let p = p0;
    setPatients((prev) => [p0, ...prev]);
    setActiveId(p0.sessionId);
    if (asTest) {
      showToast("ลงทะเบียนคนไข้ทดสอบแล้ว เก็บไว้ในเครื่องนี้ ไม่บันทึกเข้าระบบ");
      return Promise.resolve({ ok: true, test: true });
    }
    if (!GAS_ON) {
      showToast(`Session ${p.sessionId} registered (local)`);
      return Promise.resolve({ ok: true });
    }
    const rollback = () => {
      const gone = p;
      setPatients((prev) => prev.filter((x) => x !== gone));
      setActiveId((prev) => prev === gone.sessionId ? null : prev);
    };
    const settle = (res) => {
      if (res.ok) {
        serverPatientsRef.current.set(p.sessionId, p);
        if (entrySkip) setEntrySkips((prev) => ({ ...prev, [p.sessionId]: entrySkip }));
        showToast(`Session ${p.sessionId} registered → GAS`);
      } else if (!res.unknown) {
        rollback();
      }
      return res;
    };
    const redraw = () => {
      const prev = p;
      const next = { ...prev, sessionId: D_A.newSessionId() };
      p = next;
      setPatients((list) => list.map((x) => x === prev ? next : x));
      setActiveId((id) => id === prev.sessionId ? next.sessionId : id);
    };
    const attempt = (draws) => writeGAS({
      action: "registerPatient",
      patient: p,
      isNew: true,
      ...confirmDuplicate ? { confirmDuplicate: true } : {}
    }, { quiet: true }).then((res) => {
      if (res.needsConfirm && res.code === "PossibleDuplicate" && !confirmDuplicate) {
        if (!askNewInfant(res.message || res.error)) {
          rollback();
          return { ...cancelled, duplicateQuestion: res.message || res.error || "มีทารกที่ข้อมูลคล้ายกันอยู่ในระบบแล้ว" };
        }
        confirmDuplicate = true;
        return attempt(draws);
      }
      if (res.needsConfirm && res.code !== "PossibleDuplicate" && draws < 3) {
        redraw();
        return attempt(draws + 1);
      }
      return settle(res);
    });
    return attempt(0);
  };
  const resyncAfterSave = () => {
    if (!GAS_ON || endedRef.current) return;
    if (pendingWritesRef.current > 0) {
      resyncAfterWritesRef.current = true;
      return;
    }
    if (syncRef.current) syncRef.current();
  };
  const handleEditPatient = (p, openedFromBase) => {
    const toRealBed = D_A.wardGroup(p.currentBed) !== "other";
    if (GAS_ON && D_A.isTestSession(p.sessionId) && D_A.normalizeBed(p.currentBed)) {
      return Promise.resolve({ ok: false, refused: true, error: TEST_MOVE_MSG });
    }
    if (!toRealBed) {
      const readOnly = readOnlyRefusal(p.sessionId, true);
      if (readOnly) return Promise.resolve(readOnly);
    }
    const clash = bedConflict(p);
    if (clash) return Promise.resolve({ ok: false, refused: true, error: clash });
    const blocked = blockedByUnknownWrite(true);
    if (blocked) return Promise.resolve(blocked);
    const previous = patients.find((x) => x.sessionId === p.sessionId);
    const base = openedFromBase !== void 0 ? openedFromBase : serverPatientsRef.current.get(p.sessionId);
    setPatients((prev) => prev.map((x) => x.sessionId === p.sessionId ? p : x));
    if (isLocalId(p.sessionId)) {
      showToast(`${D_A.patientName(p) || p.sessionId} อัปเดตแล้ว`);
      return Promise.resolve({ ok: true });
    }
    return writeGAS({ action: "registerPatient", patient: p, ...base ? { base } : {} }, { quiet: true }).then((res) => {
      if (res.ok) {
        serverPatientsRef.current.set(p.sessionId, p);
        showToast(`${D_A.patientName(p) || p.sessionId} อัปเดตแล้ว`);
        resyncAfterSave();
      } else if (!res.unknown && previous) {
        setPatients((prev) => prev.map((x) => x === p ? previous : x));
      }
      return res;
    });
  };
  const startAddToday = (dateStr) => {
    const targetDate = dateStr || D_A.todayLocal();
    const existing = (log[activeId] || []).find((e) => D_A.normalizeDateStr(e.ts) === targetDate && e.entryId && !String(e.entryId).startsWith("tmp_"));
    if (existing) {
      showToast(`มีบันทึกของวันที่ ${fmtDate(targetDate)} อยู่แล้ว — เปิดให้แก้ไขรายการเดิม`);
      startEditEntry(existing);
      return;
    }
    setEditEntry(null);
    setLogDate(dateStr && dateStr !== D_A.todayLocal() ? dateStr : null);
    setView("calculator");
  };
  const startEditEntry = (entry) => {
    setEditEntry(entry);
    setLogDate(null);
    setView("calculator");
  };
  React.useEffect(() => {
    if (!pendingOpen || !lastSync || appliedSeqRef.current <= pendingOpen.afterSeq) return;
    const want = pendingOpen;
    setPendingOpen(null);
    const entries = log[want.sessionId] || [];
    const real = (e) => e.entryId && !String(e.entryId).startsWith("tmp_");
    const hit = want.entryId && entries.find((e) => e.entryId === want.entryId) || entries.find((e) => real(e) && D_A.normalizeDateStr(e.ts) === want.date);
    if (!hit) return;
    if (view === "calculator" && activeId === want.sessionId && !editEntry) {
      showToast(`มีบันทึกของวันที่ ${fmtDate(want.date)} อยู่แล้ว — เปิดรายการเดิมให้แก้ไข`);
      startEditEntry(hit);
    }
  }, [lastSync]);
  const handleWeightUpdate = (sessionId, weights, opts) => {
    if (blockedByUnknownWrite(!!opts?.quiet)) return false;
    if (readOnlyRefusal(sessionId, !!opts?.quiet)) return false;
    const rec0 = patients.find((p) => p.sessionId === sessionId);
    const previousWeights = rec0?.weights || [];
    const erased = String(rec0?.name || "").startsWith("[PDPA-erased");
    const derivedDob = erased ? "" : rec0?.dob || "";
    const baseRecord = serverPatientsRef.current.get(sessionId);
    setPatients((prev) => prev.map(
      (p) => p.sessionId === sessionId ? { ...p, weights } : p
    ));
    const remember = () => {
      const rec = serverPatientsRef.current.get(sessionId);
      if (rec) serverPatientsRef.current.set(sessionId, { ...rec, weights });
    };
    if (!isLocalId(sessionId)) {
      return writeGAS({
        action: "updateWeights",
        sessionId,
        weights,
        ...derivedDob ? { dob: derivedDob } : {},
        ...baseRecord ? { baseWeights: baseRecord.weights || [] } : {}
      }, opts).then((res) => {
        if (res.ok) {
          remember();
          return res;
        }
        if (res.unknown) return res;
        setPatients((prev) => prev.map(
          (p) => p.sessionId === sessionId && p.weights === weights ? { ...p, weights: previousWeights } : p
        ));
        return res;
      });
    }
    return Promise.resolve({ ok: true });
  };
  const [showUserMenu, setShowUserMenu] = React.useState(false);
  const [showChangePwd, setShowChangePwd] = React.useState(false);
  const [showHelp, setShowHelp] = React.useState(false);
  const [editingPatient, setEditingPatient] = React.useState(null);
  const handleLogout = () => endSession("manual");
  shellReadyRef.current = false;
  if (!user) {
    return /* @__PURE__ */ React.createElement(LoginScreen, { notice, onLogin: (u, extra) => {
      writeSession(u);
      if (onNoticeSeen) onNoticeSeen();
      loginSyncRef.current = extra && extra.sync ? { email: u.email, data: extra.sync } : null;
      signInRef.current = extra && extra.timing ? { ...extra.timing, embedded: !!(extra && extra.sync) } : null;
      setUser(u);
    } });
  }
  if (user.mustChangePassword) {
    return /* @__PURE__ */ React.createElement(
      ChangePasswordModal,
      {
        forced: true,
        onLogout: handleLogout,
        onSave: async (oldPwd, newPwd) => {
          const res = await gasPost({ action: "changePassword", oldPassword: oldPwd, newPassword: newPwd }, { quiet: true });
          if (res.ok) {
            const updated = { ...user, token: res.token || user.token, mustChangePassword: false };
            writeSession(updated);
            setUser(updated);
            showToast("ตั้งรหัสผ่านใหม่สำเร็จ");
          }
          return res;
        }
      }
    );
  }
  if (GAS_ON && syncState !== "ok" && !lastSync) {
    return /* @__PURE__ */ React.createElement(SyncGate, { online, failed: syncState === "error", detail: syncError, onRetry: () => syncFromGAS() });
  }
  shellReadyRef.current = true;
  const showQuickFab = view === "registry" && !printWard && !ward;
  return /* @__PURE__ */ React.createElement("div", { className: showQuickFab ? "app has-quick-fab" : "app" }, /* @__PURE__ */ React.createElement("div", { className: "topbar" }, /* @__PURE__ */ React.createElement("div", { className: "brandmark" }, /* @__PURE__ */ React.createElement(NeoFeedWordmark, null)), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "switch-patient",
      onClick: () => setPickerOpen(true)
    },
    /* @__PURE__ */ React.createElement("span", { className: "sp-icon" }, /* @__PURE__ */ React.createElement(Icon, { name: "search", size: 13, color: "var(--ink-2)" })),
    /* @__PURE__ */ React.createElement("span", { className: "sp-label" }, "Switch patient")
  ), /* @__PURE__ */ React.createElement("div", { className: "spacer" }), /* @__PURE__ */ React.createElement("div", { className: "topbar-sync" }, /* @__PURE__ */ React.createElement("div", { className: "pill", title: !GAS_ON ? "GAS_URL not configured" : syncState === "error" && syncError ? `Sync error · ${syncError}` : syncMsRef.current == null ? "Google Apps Script" : `Google Apps Script · ซิงก์ล่าสุดใช้เวลา ${D_A.displayNum(syncMsRef.current / 1e3, 1)} วินาที` }, syncState === "loading" ? /* @__PURE__ */ React.createElement("span", { className: "dot dot-spin", style: { width: 7, height: 7 } }) : /* @__PURE__ */ React.createElement("span", { className: "dot", style: { background: syncState === "ok" ? "var(--ok)" : syncState === "error" ? "var(--crit)" : "var(--line)" } }), syncState === "loading" ? "Syncing…" : syncState === "ok" ? `GAS · ${lastSync ? lastSync.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}` : syncState === "error" ? "Sync error" : "Local only"), GAS_ON && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "icon-btn",
      title: "Sync now from GAS",
      onClick: () => syncFromGAS(),
      style: { opacity: syncState === "loading" ? 0.4 : 1, pointerEvents: syncState === "loading" ? "none" : "auto" }
    },
    /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 16 16", width: "13", height: "13", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round" }, /* @__PURE__ */ React.createElement("path", { d: "M13.5 8A5.5 5.5 0 1 1 8 2.5c1.8 0 3.4.87 4.4 2.2" }), /* @__PURE__ */ React.createElement("polyline", { points: "14,2 14,5 11,5" }))
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "help-btn",
      title: "ขอความช่วยเหลือ",
      "aria-label": "ขอความช่วยเหลือ",
      onClick: () => {
        setShowUserMenu(false);
        setShowHelp(true);
      }
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "help", size: 18, stroke: 1.8 }),
    /* @__PURE__ */ React.createElement("span", { className: "hb-long" }, "ขอความช่วยเหลือ"),
    /* @__PURE__ */ React.createElement("span", { className: "hb-short" }, "ช่วยเหลือ")
  ), /* @__PURE__ */ React.createElement("div", { style: { position: "relative" } }, /* @__PURE__ */ React.createElement("div", { className: "user", onClick: () => setShowUserMenu((m) => !m), style: { cursor: "pointer" }, title: "เมนูผู้ใช้" }, /* @__PURE__ */ React.createElement("div", { className: "av" }, firstChar(authName || user?.email || "?")), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "name" }, authName || user?.email || "—"), /* @__PURE__ */ React.createElement("div", { className: "role" }, role === "admin" ? "Administrator · KCMH" : "Neonatology · KCMH"))), showUserMenu && /* @__PURE__ */ React.createElement("div", { style: { position: "absolute", top: "calc(100% + 6px)", right: 0, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, boxShadow: "0 4px 16px #0002", minWidth: 170, zIndex: 999, overflow: "hidden" } }, user?.authMethod !== "google" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { width: "100%", justifyContent: "flex-start", borderRadius: 0, padding: "10px 14px", fontSize: 13 },
      onClick: () => {
        setShowChangePwd(true);
        setShowUserMenu(false);
      }
    },
    "เปลี่ยนรหัสผ่าน"
  ), /* @__PURE__ */ React.createElement("div", { style: { height: 1, background: "var(--line)" } })), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { width: "100%", justifyContent: "flex-start", borderRadius: 0, padding: "10px 14px", fontSize: 13 },
      onClick: () => {
        setShowHelp(true);
        setShowUserMenu(false);
      }
    },
    "ขอความช่วยเหลือ"
  ), /* @__PURE__ */ React.createElement("div", { style: { height: 1, background: "var(--line)" } }), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn",
      style: { width: "100%", justifyContent: "flex-start", borderRadius: 0, padding: "10px 14px", fontSize: 13, color: "var(--crit-ink)" },
      onClick: () => {
        setShowUserMenu(false);
        handleLogout();
      }
    },
    "ออกจากระบบ"
  )))), (freshness.level === "offline" || freshness.level === "stale") && (() => {
    const crit = freshness.level === "offline";
    const mins = freshness.ageMs == null ? null : Math.floor(freshness.ageMs / 6e4);
    const age = mins == null ? "ยังไม่เคยซิงก์" : mins < 1 ? "ไม่ถึง 1 นาที" : `${mins} นาที`;
    const line = crit ? "var(--crit-line)" : "var(--warn-line)";
    return /* @__PURE__ */ React.createElement("div", { role: "status", "aria-live": "polite", style: {
      display: "flex",
      alignItems: "center",
      gap: "8px 12px",
      flexWrap: "wrap",
      padding: "8px 14px",
      fontSize: 12.5,
      lineHeight: 1.45,
      background: crit ? "var(--crit-bg)" : "var(--warn-bg)",
      color: crit ? "var(--crit)" : "var(--warn)",
      borderBottom: `1px solid ${line}`
    } }, /* @__PURE__ */ React.createElement("span", { style: {
      width: 7,
      height: 7,
      borderRadius: "50%",
      flex: "0 0 auto",
      background: crit ? "var(--crit)" : "var(--warn)"
    } }), /* @__PURE__ */ React.createElement("div", { style: {
      flex: "1 1 260px",
      minWidth: 0,
      display: "flex",
      alignItems: "baseline",
      gap: "0 8px",
      flexWrap: "wrap"
    } }, /* @__PURE__ */ React.createElement("strong", { style: { fontWeight: 600 } }, crit ? "ออฟไลน์ — ไม่ได้เชื่อมต่อเครือข่าย" : "ข้อมูลไม่เป็นปัจจุบัน"), /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.95 } }, crit ? `ตัวเลขที่แสดงคือข้อมูลล่าสุดเมื่อ ${age} ที่แล้ว และการบันทึกจะยังไม่ถูกส่งขึ้นเซิร์ฟเวอร์ — ตรวจสอบกับแฟ้มผู้ป่วยก่อนใช้สั่งการรักษา` : `ซิงก์ล่าสุดเมื่อ ${age} ที่แล้ว — กด Sync ก่อนใช้ตัวเลขนี้`)), GAS_ON && online && // className="btn", so the shell's own sizing applies: 40px on a
    // desktop, and 44px under the (hover:none)(pointer:coarse) block
    // that covers every touch device. Height is deliberately NOT set
    // inline — an inline min-height would outrank that media query
    // and shrink the target back on exactly the devices it is for.
    /* @__PURE__ */ React.createElement(
      "button",
      {
        className: "btn sync-banner-btn",
        onClick: () => syncFromGAS(),
        disabled: syncState === "loading",
        style: {
          padding: "0 14px",
          justifyContent: "center",
          gap: 6,
          background: "transparent",
          color: "inherit",
          fontSize: 12.5,
          fontWeight: 600,
          border: `1px solid ${line}`,
          borderRadius: 6,
          cursor: syncState === "loading" ? "default" : "pointer",
          opacity: syncState === "loading" ? 0.55 : 1
        }
      },
      syncState === "loading" ? /* @__PURE__ */ React.createElement("span", { className: "dot dot-spin", style: { width: 7, height: 7 } }) : null,
      syncState === "loading" ? "กำลังซิงก์…" : "Sync now"
    ));
  })(), /* @__PURE__ */ React.createElement("nav", { className: "rail" }, /* @__PURE__ */ React.createElement("div", { className: "rail-section" }, "Workspace"), /* @__PURE__ */ React.createElement(RailItem, { icon: "users", label: "Patients", active: view === "registry", count: patients.length, onClick: () => goTo("registry") }), /* @__PURE__ */ React.createElement(RailItem, { icon: "log", label: "Dashboard", active: view === "log", count: (log[activeId] || []).length, onClick: () => goTo("log") }), /* @__PURE__ */ React.createElement(RailItem, { icon: "drop", label: "TPN ทั้งหอ", active: view === "wardtpn", onClick: () => goTo("wardtpn") }), (role === "doctor" || role === "nurse") && /* @__PURE__ */ React.createElement(RailItem, { icon: "calc", label: "Calculator", active: view === "calculator", onClick: () => goTo("calculator") }), /* @__PURE__ */ React.createElement(RailItem, { icon: "chart", label: "Growth chart", active: view === "fenton", onClick: () => goTo("fenton") }), /* @__PURE__ */ React.createElement(
    RailItem,
    {
      icon: "bell",
      label: "Alerts",
      active: view === "alerts",
      count: alertBadge.count || null,
      crit: alertBadge.level === "crit",
      warn: alertBadge.level === "warn",
      onClick: () => goTo("alerts")
    }
  ), role === "admin" && /* @__PURE__ */ React.createElement(RailItem, { icon: "dashboard", label: "Admin dashboard", active: view === "admin", onClick: () => goTo("admin") }), /* @__PURE__ */ React.createElement("div", { className: "rail-section" }, "Reference"), /* @__PURE__ */ React.createElement(RailItem, { icon: "info", label: "Guidelines (ESPGHAN)", active: view === "guidelines", onClick: () => goTo("guidelines") }), /* @__PURE__ */ React.createElement("div", { className: "rail-item", style: { opacity: 0.45, cursor: "default", pointerEvents: "none" } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 15 }), /* @__PURE__ */ React.createElement("span", null, "Drug compatibility"), /* @__PURE__ */ React.createElement("span", { className: "count", style: { marginLeft: "auto", fontSize: 10 } }, "soon")), /* @__PURE__ */ React.createElement(RailItem, { icon: "info", label: "Formulas + products", active: view === "formulas", onClick: () => goTo("formulas") }), /* @__PURE__ */ React.createElement("div", { className: "rail-foot" }, /* @__PURE__ */ React.createElement("div", { className: "conn" }, /* @__PURE__ */ React.createElement("span", { className: "dot", style: { background: freshness.level === "ok" ? "var(--ok)" : freshness.level === "local" ? "var(--line)" : freshness.level === "warn" ? "var(--warn)" : "var(--crit)" } }), !GAS_ON ? "Local only" : lastSync ? `Sync · ${lastSync.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Not synced"), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4 } }, "V2.0 · ESPGHAN 2018/2022"))), /* @__PURE__ */ React.createElement("main", { className: "work" }, /* @__PURE__ */ React.createElement("div", { className: "work-inner" }, /* @__PURE__ */ React.createElement(ViewErrorBoundary, { variant: "view", resetKey: `${view}|${activeId || ""}`, onGoRegistry: () => goTo("registry") }, GAS_ON && syncState === "ok" && patients.length === 0 && !(Array.isArray(myWards) && myWards.length === 0) && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "12px 16px",
    background: "var(--brand-bg)",
    border: "1px solid var(--brand-line)",
    borderRadius: 8,
    marginBottom: 14,
    fontSize: 13,
    color: "var(--brand-2)",
    display: "flex",
    alignItems: "center",
    gap: 10
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14, color: "var(--brand)" }), "ยังไม่มีผู้ป่วยในระบบ — ไปที่ ", /* @__PURE__ */ React.createElement("strong", null, "Patients"), " เพื่อลงทะเบียนผู้ป่วยใหม่"), PATIENT_VIEWS.includes(view) && active && /* @__PURE__ */ React.createElement(
    PatientStrip,
    {
      patient: active,
      entries: log[activeId] || [],
      onSwitch: () => setPickerOpen(true),
      currentDol: dol,
      onEdit: () => setEditingPatient(active),
      open: stripOpen,
      onToggle: () => setStripOpen((o) => !o)
    }
  ), editingPatient && /* @__PURE__ */ React.createElement(
    EditPatientModal,
    {
      patient: editingPatient,
      patients,
      onClose: () => setEditingPatient(null),
      onSubmit: handleEditPatient,
      mergeBaseFor,
      onDelete: canDeletePatient ? handleDeletePatient : void 0,
      canDeleteHop: role === "doctor" || role === "admin"
    }
  ), view === "registry" && printBatch && printWard === printBatch.ward && /* @__PURE__ */ React.createElement(WardPrintBatch, { batch: printBatch, patients, log, onBack: () => setPrintBatch(null) }), view === "registry" && !(printBatch && printWard === printBatch.ward) && /* @__PURE__ */ React.createElement(
    PatientRegistry,
    {
      patients,
      activeId,
      role,
      userEmail: user?.email || "",
      log,
      ward,
      onWardChange: setWard,
      wards: myWards,
      printWard,
      onPrintWard: setPrintWard,
      onPrintOrder: openOrderToPrint,
      onPrintAll: startPrintAll,
      onSelect: (id) => {
        setEditEntry(null);
        setActiveId(id);
        setView(growthDueFor(id) ? "fenton" : "log");
      },
      onAdd: handleAddPatient,
      onEdit: handleEditPatient,
      mergeBaseFor,
      onDelete: canDeletePatient ? handleDeletePatient : void 0,
      onOpenWardTpn: () => goTo("wardtpn"),
      onOpenEntryDay: ordersReadOnly || role === "nurse" ? void 0 : openEntryDay,
      onSync: GAS_ON ? () => syncFromGAS() : void 0,
      syncing: syncState === "loading"
    }
  ), view === "wardtpn" && /* @__PURE__ */ React.createElement(
    WardTpnPage,
    {
      patients,
      log,
      ward,
      wards: myWards,
      onSelect: (id) => {
        setEditEntry(null);
        setActiveId(id);
        setView(growthDueFor(id) ? "fenton" : "log");
      }
    }
  ), view === "admin" && role === "admin" && /* @__PURE__ */ React.createElement(
    AdminDashboard,
    {
      patients: patients.filter((p) => !D_A.isTestSession(p.sessionId)),
      log,
      lastSync,
      onSelect: (id) => {
        setEditEntry(null);
        setActiveId(id);
        setView(growthDueFor(id) ? "fenton" : "log");
      },
      signInTiming,
      loadUsage: GAS_ON ? loadUsage : null,
      staffWards: GAS_ON ? staffWardsApi : null,
      includeArchived,
      onToggleArchived: () => {
        includeArchivedRef.current = !includeArchived;
        setIncludeArchived((v) => !v);
        syncFromGAS();
      }
    }
  ), PATIENT_VIEWS.includes(view) && !active && (view !== "calculator" || role === "doctor" || role === "nurse") && /* @__PURE__ */ React.createElement(NoPatientCard, { onPick: () => setPickerOpen(true) }), PATIENT_VIEWS.includes(view) && active && !shown && /* @__PURE__ */ React.createElement(RuleSetUnknownCard, { patient: active }), view === "calculator" && shown && // One form per order: from a saved or back-filled order to a new one, the
  // form is built again, or the new one keeps the other's weight and
  // starts from the order before that day (2026-12-24).
  /* @__PURE__ */ React.createElement(
    EntryLockGate,
    {
      key: `${activeId}·${editEntry?.entryId || "new"}·${logDate || ""}`,
      gaps: ordersReadOnly || editEntry || logDate ? [] : entryGapsFor(active),
      log,
      ward: D_A.patientWard(active),
      onOpen: role === "nurse" ? void 0 : openEntryDay,
      onSkip: (skip) => setEntrySkips((prev) => ({ ...prev, [activeId]: skip })),
      onSync: GAS_ON ? () => syncFromGAS() : void 0,
      syncing: syncState === "loading"
    },
    /* @__PURE__ */ React.createElement(
      CalculatorView,
      {
        active,
        dol,
        editEntry,
        logDate,
        log,
        activeId,
        token: user?.token,
        role,
        nursing: nursingLive ? nursing[activeId] || [] : null,
        ordersReadOnly,
        userLabel: user?.name ? `${user.name}${user.email ? ` (${user.email})` : ""}` : user?.email || "",
        userEmail: user?.email || "",
        handleLogToGAS,
        handleUpdateToGAS,
        handlePublishToGAS,
        handleDeleteEntry,
        autoPrint,
        onBackToPrintList: autoPrint && printWard ? backToPrintList : null,
        printAll: printAllStep,
        onPrintAllResult: printAllResult,
        goTo
      }
    )
  ), view === "fenton" && shown && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Fenton 2025 growth chart"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "Plot weight, length, and HC by post-menstrual age · Fenton TR et al. 2025 (PMID 40534585)"))), D_A.weeklyGrowthDue(active, role) && (() => {
    const missing = (D_A.weeklyGrowthMissing(active)?.missing || []).join(" และ ");
    return /* @__PURE__ */ React.createElement("div", { className: "growth-due", role: "status", style: {
      padding: "12px 14px",
      background: "var(--warn-bg)",
      border: "1px solid var(--warn-line)",
      borderRadius: 10,
      marginBottom: 12,
      display: "flex",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
      color: "var(--warn-ink)",
      fontSize: 13.5,
      lineHeight: 1.5
    } }, /* @__PURE__ */ React.createElement("span", { style: { flex: "1 1 220px" } }, /* @__PURE__ */ React.createElement("strong", null, "วันจันทร์: วัด Length และ HC ประจำสัปดาห์"), /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontSize: 12.5 } }, "ยังไม่มี ", missing, " ของสัปดาห์นี้ (วัดล่าสุดเกิน ", D_A.GROWTH_FRESH_DAYS, " วัน) กรอกในช่อง Length กับ HC ของหน้านี้ แล้วกด Save measurement")), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", style: { minHeight: 44 }, onClick: () => goTo("log") }, "ไว้ทีหลัง"));
  })(), weightNudge?.id === activeId && weightNudge.day === D_A.todayLocal() && orderOwedDay(active) && (() => {
    const day = orderOwedDay(active), yesterday = day !== D_A.todayLocal();
    return /* @__PURE__ */ React.createElement("div", { className: "weight-only-nudge", role: "status", style: {
      padding: "12px 14px",
      background: "var(--warn-bg)",
      border: "1px solid var(--warn-line)",
      borderRadius: 10,
      marginBottom: 12,
      display: "flex",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
      color: "var(--warn-ink)",
      fontSize: 13.5,
      lineHeight: 1.5
    } }, /* @__PURE__ */ React.createElement("span", { style: { flex: "1 1 220px" } }, /* @__PURE__ */ React.createElement("strong", null, "บันทึกแล้ว แต่ยังไม่ได้ลงใบสั่งของ", yesterday ? "เมื่อวาน" : "วันนี้"), /* @__PURE__ */ React.createElement("span", { style: { display: "block", fontSize: 12.5 } }, "ยังค้างใน Needs entry ", ordersReadOnly || role === "nurse" ? "แจ้งแพทย์ให้เช็กนมและสารน้ำ แล้วให้แพทย์กด Submit" : "เช็กนมและสารน้ำที่ Calculator แล้วกด Submit")), !(ordersReadOnly || role === "nurse") && /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "btn primary",
        style: { minHeight: 44 },
        onClick: () => yesterday ? openEntryDay(activeId, day) : startAddToday()
      },
      "ไปลงใบสั่ง"
    ));
  })(), /* @__PURE__ */ React.createElement(FentonChart, { patient: active, entries: log[activeId] || [], currentDol: dol, onUpdate: (weights) => {
    const id = active.sessionId;
    const sent = handleWeightUpdate(id, weights);
    setWeightNudge(null);
    if (sent !== false) sent.then((res) => {
      if (res && res.ok) setWeightNudge({ id, day: D_A.todayLocal() });
    });
    return sent;
  }, onPrint: () => window.print() }), /* @__PURE__ */ React.createElement(GrowthPrintSheet, { patient: active, entries: log[activeId] || [], currentDol: dol })), view === "log" && shown && /* @__PURE__ */ React.createElement(
    DailyLog,
    {
      patient: active,
      log,
      dol,
      onAddToday: ordersReadOnly ? void 0 : startAddToday,
      onEditEntry: startEditEntry,
      onDeleteEntry: role === "admin" ? handleDeleteEntry : void 0,
      onCorrectWeight: role === "doctor" || role === "admin" ? handleCorrectWeight : void 0,
      nursing: nursingLive ? nursing[activeId] || [] : null,
      onSaveNursing: handleNursingSave,
      onDeleteNursing: role === "admin" ? handleNursingDelete : void 0
    }
  ), view === "alerts" && shown && /* @__PURE__ */ React.createElement(AlertCenter, { patient: active, log, onAckChange: () => setAckVersion((v) => v + 1) }), view === "quickcalc" && /* @__PURE__ */ React.createElement(QuickCalcView, { onBack: () => goTo("registry") }), view === "guidelines" && /* @__PURE__ */ React.createElement(GuidelinesPanel, null), view === "formulas" && /* @__PURE__ */ React.createElement(FormulasPanel, null)))), pickerOpen && /* @__PURE__ */ React.createElement(
    PatientPicker,
    {
      patients,
      activeId,
      onSelect: (id) => {
        setActiveId(id);
        if (!["quickcalc"].includes(view) && growthDueFor(id)) goTo("fenton");
        else if (![...PATIENT_VIEWS, "quickcalc"].includes(view)) goTo("log");
      },
      onClose: () => setPickerOpen(false)
    }
  ), showChangePwd && /* @__PURE__ */ React.createElement(
    ChangePasswordModal,
    {
      onClose: () => setShowChangePwd(false),
      onSave: async (oldPwd, newPwd) => {
        const res = await gasPost({ action: "changePassword", oldPassword: oldPwd, newPassword: newPwd }, { quiet: true });
        if (res.ok) {
          if (res.token) {
            const updated = { ...user, token: res.token };
            writeSession(updated);
            setUser(updated);
          }
          showToast("เปลี่ยนรหัสผ่านสำเร็จ");
          setShowChangePwd(false);
        }
        return res;
      }
    }
  ), showHelp && /* @__PURE__ */ React.createElement(
    HelpRequestModal,
    {
      onClose: () => setShowHelp(false),
      onSend: async (category, detail, imageData) => {
        const req = { action: "sendHelpRequest", category, detail, context: {
          view,
          appVersion: D_A.appVersion(),
          userAgent: typeof navigator !== "undefined" && navigator.userAgent || "",
          clientTime: (/* @__PURE__ */ new Date()).toISOString()
        } };
        if (imageData) req.image = { mimeType: "image/jpeg", data: imageData };
        const res = await gasPost(req, { quiet: true });
        if (res.ok) {
          showToast("ส่งถึงทีม Valhalla แล้ว");
          setShowHelp(false);
        }
        return res;
      }
    }
  ), showQuickFab && /* @__PURE__ */ React.createElement(QuickCalcFab, { onClick: () => goTo("quickcalc") }), /* @__PURE__ */ React.createElement(
    BottomNav,
    {
      view,
      setView: goTo,
      alertCount: alertBadge.count,
      alertLevel: alertBadge.level,
      logCount: (log[activeId] || []).length,
      role
    }
  ));
}
const LOG_LOCK_HEARTBEAT_MS = 45e3;
const PRINT_ALL_STEP_MS = 4e4;
function useDailyLogLock(sessionId, dateStr, token) {
  const [holder, setHolder] = React.useState(null);
  const [checked, setChecked] = React.useState(false);
  React.useEffect(() => {
    if (!GAS_ON || !sessionId || D_A.isTestSession(sessionId) || !dateStr || !token) {
      setHolder(null);
      setChecked(true);
      return;
    }
    setChecked(false);
    let cancelled = false;
    const call = (action) => gasRequest({ action, sessionId, date: dateStr, token }).catch(() => null);
    const touch = () => call("acquireLogLock").then((data) => {
      if (cancelled) return;
      setChecked(true);
      if (!data) return;
      setHolder(data.locked ? data.holder || null : null);
    });
    touch();
    const iv = setInterval(touch, LOG_LOCK_HEARTBEAT_MS);
    return () => {
      cancelled = true;
      clearInterval(iv);
      call("releaseLogLock");
    };
  }, [sessionId, dateStr, token]);
  return { holder, checked };
}
function useDialogOpen() {
  const sel = ".picker-backdrop, .modal-backdrop";
  const [open, setOpen] = React.useState(() => !!document.querySelector(sel));
  React.useEffect(() => {
    if (typeof MutationObserver === "undefined") return;
    const check = () => setOpen(!!document.querySelector(sel));
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true });
    check();
    return () => mo.disconnect();
  }, []);
  return open;
}
function withEntrySkip(entry, skip) {
  return skip ? { ...entry, calcInput: { ...entry.calcInput, entryLockSkip: skip } } : entry;
}
function EntryLockGate({ gaps, log, ward, onOpen, onSkip, onSync, syncing, children }) {
  const [open, setOpen] = React.useState(gaps.length === 0);
  React.useEffect(() => {
    if (gaps.length === 0) setOpen(true);
  }, [gaps.length]);
  if (open || gaps.length === 0) return children;
  return /* @__PURE__ */ React.createElement("div", { className: "card", style: { maxWidth: 520 } }, /* @__PURE__ */ React.createElement(
    EntryLockNotice,
    {
      gaps,
      log,
      ward,
      what: "เขียนใบสั่งของวันนี้",
      onOpen,
      onSkip,
      onSync,
      syncing
    }
  ));
}
function CalculatorView({
  active,
  dol,
  editEntry,
  logDate,
  log,
  activeId,
  token,
  role,
  userLabel,
  userEmail,
  handleLogToGAS,
  handleUpdateToGAS,
  handlePublishToGAS,
  handleDeleteEntry,
  goTo,
  nursing = [],
  ordersReadOnly = false,
  autoPrint = null,
  onBackToPrintList = null,
  printAll = null,
  onPrintAllResult = null
}) {
  const today = D_A.todayLocal();
  const [reportedOrderDate, setReportedOrderDate] = React.useState(null);
  const orderDate = editEntry ? D_A.normalizeDateStr(editEntry.ts) || today : logDate || reportedOrderDate || today;
  const displayDol = editEntry ? D_A.entryDol(active, editEntry) : orderDate === today ? dol : D_A.dolAtDate(active, orderDate);
  const lockDate = orderDate;
  const previousEntry = previousLogEntry(log[activeId] || [], lockDate);
  const baselineEntry = !editEntry ? previousEntry : null;
  const { holder, checked: lockChecked } = useDailyLogLock(active.sessionId, lockDate, ordersReadOnly ? "" : token);
  const requestPrint = () => {
    document.querySelector(".work-inner")?.setAttribute("data-date", (/* @__PURE__ */ new Date()).toLocaleDateString("th-TH"));
    document.dispatchEvent(new CustomEvent("__neofeed_print"));
  };
  const [printOpen, setPrintOpen] = React.useState(false);
  const pressPrint = () => {
    if (window.matchMedia?.("(pointer: coarse)")?.matches) setPrintOpen((v) => !v);
    else requestPrint();
  };
  const [autoPrintHeld, setAutoPrintHeld] = React.useState(null);
  const autoPrintSent = React.useRef(null);
  const captureSheet = (token2, reason) => {
    const sid = active.sessionId, eid = editEntry?.entryId;
    const basis = printSheetBasis(active, log[activeId] || []);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const form = document.getElementById("print-form");
      if (reason || !form || !eid || form.getAttribute("data-session-id") !== sid || form.getAttribute("data-entry-id") !== eid) {
        onPrintAllResult?.(token2, { reason: reason || "ยังพิมพ์ไม่ได้ — เปิดใบสั่งนี้เพื่อดูเหตุผล" });
        return;
      }
      const sheet = form.cloneNode(true);
      sheet.removeAttribute("id");
      sheet.classList.add("print-batch-sheet");
      sheet.style.display = "";
      onPrintAllResult?.(token2, { sheet, basis });
    }));
  };
  const autoRequestPrint = (reason) => {
    autoPrintSent.current = autoPrint;
    if (printAll) captureSheet(autoPrint, reason);
    else requestPrint();
  };
  React.useEffect(() => {
    if (!autoPrint || !holder || autoPrintHeld === autoPrint || autoPrintSent.current === autoPrint) return;
    setAutoPrintHeld(autoPrint);
    const who = holder.name || holder.email || "ผู้ใช้งานอื่น";
    if (printAll) {
      onPrintAllResult?.(autoPrint, { reason: `${who} กำลังเปิดบันทึกนี้อยู่` });
      return;
    }
    showToast(`ไม่ได้เปิดหน้าพิมพ์อัตโนมัติ — ${who} กำลังเปิดบันทึกนี้อยู่ ตรวจสอบก่อนกด Print order`, "error");
  }, [autoPrint, holder]);
  const autoPrintNow = editEntry && autoPrint && lockChecked && !holder && autoPrintHeld !== autoPrint ? autoPrint : null;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, editEntry && (onBackToPrintList ? /* @__PURE__ */ React.createElement("button", { className: "login-alt-link", style: { padding: 0, marginBottom: 4 }, onClick: onBackToPrintList }, "← กลับไปรายการ Print order") : /* @__PURE__ */ React.createElement("button", { className: "login-alt-link", style: { padding: 0, marginBottom: 4 }, onClick: () => goTo("log") }, "← กลับไป Dashboard")), /* @__PURE__ */ React.createElement("h1", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, editEntry ? "แก้ไขบันทึกโภชนาการ" : "TPN + Enteral nutrition order", /* @__PURE__ */ React.createElement("span", { className: "chip brand", style: { fontSize: 13, fontWeight: 700 } }, "DOL ", displayDol, orderDate !== today ? ` · ${fmtDate(orderDate)}` : "")), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "Real-time targets vs. ESPGHAN 2018 thresholds")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8 } }, !printAll && /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: pressPrint, "aria-expanded": printOpen || void 0 }, /* @__PURE__ */ React.createElement(Icon, { name: "pdf", size: 14 }), " Print order"), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: () => goTo("guidelines") }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14 }), " Reference values"))), !printAll && printOpen && /* @__PURE__ */ React.createElement(PrinterHelp, { onPrint: () => {
    setPrintOpen(false);
    requestPrint();
  } }), printAll && /* @__PURE__ */ React.createElement("div", { className: "print-all-bar", role: "status" }, /* @__PURE__ */ React.createElement("span", null, "กำลังเตรียม Print ทั้งหมด · ใบที่ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, printAll.position), " จาก ", /* @__PURE__ */ React.createElement("span", { className: "num" }, printAll.total), printAll.label ? ` · ${printAll.label}` : "", /* @__PURE__ */ React.createElement("span", { className: "print-all-hint" }, " — ไม่ต้องกดอะไร จะเปิดหน้าพิมพ์ครั้งเดียวเมื่อครบ")), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn", onClick: onBackToPrintList }, "ยกเลิก")), holder && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "10px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--warn)",
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--warn)" }), /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("strong", null, holder.name || holder.email || "ผู้ใช้งานอื่น"), " กำลังเปิดบันทึกวันที่ ", fmtDate(lockDate), " ของผู้ป่วยนี้อยู่ — หากบันทึกพร้อมกัน ระบบจะแจ้งเตือนความขัดแย้งตอนบันทึกทับ")), /* @__PURE__ */ React.createElement(
    Calculator,
    {
      patient: active,
      entries: log[activeId] || [],
      dol: displayDol,
      autoPrint: autoPrintNow,
      requestPrint: autoRequestPrint,
      onOrderDate: setReportedOrderDate,
      editEntry,
      baselineEntry,
      previousEntry,
      logDate,
      userLabel,
      userEmail,
      onLog: handleLogToGAS,
      onUpdate: handleUpdateToGAS,
      onPublish: handlePublishToGAS,
      onSaved: () => goTo("log"),
      onOpenGrowth: () => goTo("fenton"),
      nursing,
      ordersReadOnly,
      nurseAccount: role === "nurse",
      onDelete: role === "admin" ? (entry) => handleDeleteEntry(entry).then((res) => {
        if (res.ok) goTo("log");
        return res;
      }) : void 0
    }
  ));
}
const SCRATCH_PATIENT = Object.freeze({
  sessionId: null,
  name: null,
  initials: null,
  // bw 0 switches off calculator.jsx's birth-weight floor: with no birth
  // weight on record, the weight typed here IS the dosing weight and there is
  // nothing to floor it against. The "TPN calc. weight" override still works.
  bw: 0,
  ga: 0,
  sex: "",
  currentBed: "",
  diagnosis: "",
  weights: [],
  lengths: [],
  hcs: []
});
const QUICK_DOL_MAX = 60;
function QuickCalcView({ onBack }) {
  const [dolText, setDolText] = React.useState("1");
  const dolValue = Math.min(QUICK_DOL_MAX, Math.max(1, parseInt(dolText, 10) || 1));
  const dol = dolValue;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "login-alt-link", style: { padding: 0, marginBottom: 4 }, onClick: onBack }, "← กลับไป Ward"), /* @__PURE__ */ React.createElement("h1", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, "Calculator", /* @__PURE__ */ React.createElement("span", { className: "chip", style: {
    fontSize: 12,
    fontWeight: 700,
    background: "var(--warn-bg)",
    color: "var(--warn)",
    borderColor: "var(--warn-line)"
  } }, "ไม่บันทึก")), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "ใส่น้ำหนักแล้วคำนวณได้เลย — ไม่ผูกกับผู้ป่วย ไม่เซฟลง Google Sheets")), /* @__PURE__ */ React.createElement("div", { className: "quick-dol" }, /* @__PURE__ */ React.createElement("label", { htmlFor: "quick-dol-input" }, "DOL"), /* @__PURE__ */ React.createElement(
    "input",
    {
      id: "quick-dol-input",
      className: "num",
      type: "number",
      inputMode: "numeric",
      min: 1,
      max: QUICK_DOL_MAX,
      step: 1,
      value: dolText,
      onChange: (e) => {
        const raw = e.target.value;
        if (raw === "") {
          setDolText("");
          return;
        }
        const v = Math.round(Number(raw));
        if (!isFinite(v)) return;
        setDolText(String(Math.min(QUICK_DOL_MAX, Math.max(1, v))));
      },
      onBlur: () => setDolText(String(dolValue))
    }
  ))), /* @__PURE__ */ React.createElement(
    Calculator,
    {
      patient: SCRATCH_PATIENT,
      dol,
      scratch: true,
      editEntry: null,
      baselineEntry: null,
      previousEntry: null,
      logDate: null,
      userLabel: "",
      userEmail: ""
    }
  ));
}
function QuickCalcFab({ onClick }) {
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "quick-fab",
      onClick,
      "aria-label": "Calculator — ไม่บันทึก",
      title: "Calculator (ไม่บันทึก)"
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "calculator", size: 22, color: "#fff", stroke: 1.9 }),
    /* @__PURE__ */ React.createElement("span", { className: "quick-fab-label" }, "Calculator")
  );
}
const THAI_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
function fmtDate(iso) {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), dd = Number(m[3]);
    const probe = new Date(Date.UTC(y, mo - 1, dd));
    if (mo >= 1 && mo <= 12 && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === dd) {
      return `${dd} ${THAI_MONTHS_SHORT[mo - 1]} ${y + 543}`;
    }
  }
  try {
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    const dd = d.getDate();
    const mo = THAI_MONTHS_SHORT[d.getMonth()];
    const yyyy = d.getFullYear() + 543;
    return `${dd} ${mo} ${yyyy}`;
  } catch {
    return iso;
  }
}
window.NEOFEED_FMT_DATE = fmtDate;
function fmtGA(ga) {
  return D_A.fmtGA(ga);
}
function RailItem({ icon, label, active, count, crit, warn, onClick }) {
  return /* @__PURE__ */ React.createElement("div", { className: `rail-item ${active ? "active" : ""} ${crit ? "crit" : warn ? "warn" : ""}`, onClick }, /* @__PURE__ */ React.createElement(Icon, { name: icon, size: 15 }), /* @__PURE__ */ React.createElement("span", null, label), count && /* @__PURE__ */ React.createElement("span", { className: "count" }, count));
}
function OlderChildStrip({ patient, onEdit, open, onToggle }) {
  const bedText = D_A.bedLabelOf(patient.currentBed) || (D_A.isParked(patient) ? "รอเตียง" : "—");
  const age = D_A.ageLabel(patient.dob, D_A.todayLocal()) || "—";
  const kg = D_A.kgLabel(patient.bw);
  const sex = patient.sex === "boys" ? "Male" : patient.sex === "girls" ? "Female" : "—";
  const start = (patient.weights || [])[0] || {};
  return /* @__PURE__ */ React.createElement("div", { className: `patient-head older-child-head${open ? " open" : ""}` }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ps-compact",
      onClick: onToggle || void 0,
      "aria-expanded": open,
      "aria-controls": "patient-strip-full",
      "aria-label": open ? "ย่อข้อมูลผู้ป่วย" : "ขยายข้อมูลผู้ป่วย"
    },
    /* @__PURE__ */ React.createElement("span", { className: "psc-name" }, D_A.patientName(patient) || "—"),
    /* @__PURE__ */ React.createElement("span", { className: "psc-meta" }, /* @__PURE__ */ React.createElement("span", { className: "num" }, bedText), /* @__PURE__ */ React.createElement("span", { className: "psc-sep" }, "·"), /* @__PURE__ */ React.createElement("span", { className: "num psc-age" }, age), /* @__PURE__ */ React.createElement("span", { className: "psc-sep" }, "·"), /* @__PURE__ */ React.createElement("span", { className: "num psc-wt" }, kg, " kg")),
    /* @__PURE__ */ React.createElement("span", { className: "psc-toggle", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement(Icon, { name: open ? "chevronUp" : "chevronDown", size: 18, stroke: 2.2 }))
  ), /* @__PURE__ */ React.createElement("div", { className: "patient-strip", id: "patient-strip-full" }, /* @__PURE__ */ React.createElement("div", { className: "lead" }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Active session"), /* @__PURE__ */ React.createElement("div", { className: "pid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "id" }, D_A.patientName(patient) || "—"), /* @__PURE__ */ React.createElement("div", { className: "bed" }, "Bed ", /* @__PURE__ */ React.createElement("span", { className: "num" }, bedText)), /* @__PURE__ */ React.createElement("div", { className: "bed" }, "Admit ", fmtDate(patient.admissionDate)), onEdit && /* @__PURE__ */ React.createElement("button", { className: "btn sm", style: { marginTop: 6, fontSize: 11 }, onClick: onEdit }, /* @__PURE__ */ React.createElement(Icon, { name: "edit", size: 11 }), " Edit session")))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Age"), /* @__PURE__ */ React.createElement("div", { className: "val num", style: { color: "var(--brand-2)" } }, age), /* @__PURE__ */ React.createElement("div", { className: "sub" }, sex)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Weight at start"), /* @__PURE__ */ React.createElement("div", { className: "val num" }, kg, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 3 } }, "kg")), start.l || start.hc ? /* @__PURE__ */ React.createElement("div", { className: "sub" }, [start.l ? `Height ${start.l} cm` : "", start.hc ? `HC ${start.hc} cm` : ""].filter(Boolean).join(" · ")) : null), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Date of birth"), /* @__PURE__ */ React.createElement("div", { className: "val num" }, fmtDate(patient.dob))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Diagnosis"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("div", { className: "val", style: { fontSize: 13, lineHeight: 1.3, fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" } }, patient.diagnosis), /* @__PURE__ */ React.createElement("span", { className: "chip chip-unit" + (D_A.isOnUnit(patient) ? " ok" : ""), style: { fontSize: 11 } }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_A.patientStatus(patient))))));
}
function PatientStrip({ patient, entries, onSwitch, currentDol, onEdit, open = false, onToggle = null }) {
  if (D_A.isOlderChild(patient)) return /* @__PURE__ */ React.createElement(OlderChildStrip, { patient, onEdit, open, onToggle });
  const last = D_A.currentWeight(patient, entries);
  const currentW = last?.w ?? patient.bw;
  const displayDol = currentDol;
  const delta = currentW - patient.bw;
  const deltaPct = delta / patient.bw * 100;
  const [wtLabel, wtColor] = patient.bw < 1e3 ? ["ELBW", "var(--crit)"] : patient.bw < 1500 ? ["VLBW", "var(--warn)"] : patient.bw < 2500 ? ["LBW", "var(--ink-3)"] : [null, null];
  const deltaColor = deltaPct < -10 ? "var(--crit)" : deltaPct < 0 ? "var(--warn-ink)" : "var(--ok)";
  const bedText = D_A.bedLabelOf(patient.currentBed) || (D_A.isParked(patient) ? "รอเตียง" : "—");
  return /* @__PURE__ */ React.createElement("div", { className: `patient-head${open ? " open" : ""}` }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "ps-compact",
      onClick: onToggle || void 0,
      "aria-expanded": open,
      "aria-controls": "patient-strip-full",
      "aria-label": open ? "ย่อข้อมูลผู้ป่วย" : "ขยายข้อมูลผู้ป่วย"
    },
    /* @__PURE__ */ React.createElement("span", { className: "psc-name" }, D_A.patientName(patient) || "—", D_A.isTestSession(patient.sessionId) && /* @__PURE__ */ React.createElement("span", { className: "chip warn", style: { marginLeft: 6, fontSize: 10.5 } }, "TEST")),
    /* @__PURE__ */ React.createElement("span", { className: "psc-meta" }, /* @__PURE__ */ React.createElement("span", { className: "num" }, bedText), /* @__PURE__ */ React.createElement("span", { className: "psc-sep" }, "·"), "DOL ", /* @__PURE__ */ React.createElement("span", { className: "num psc-dol" }, displayDol), /* @__PURE__ */ React.createElement("span", { className: "psc-sep" }, "·"), /* @__PURE__ */ React.createElement("span", { className: "num psc-wt", style: deltaPct < -10 ? { color: "var(--crit)" } : void 0 }, currentW.toLocaleString(), " g"), /* @__PURE__ */ React.createElement("span", { className: "psc-sep" }, "·"), "PMA ", /* @__PURE__ */ React.createElement("span", { className: "num" }, fmtGA(D_A.pmaShort(patient.ga, displayDol)))),
    /* @__PURE__ */ React.createElement("span", { className: "psc-toggle", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement(Icon, { name: open ? "chevronUp" : "chevronDown", size: 18, stroke: 2.2 }))
  ), /* @__PURE__ */ React.createElement("div", { className: "patient-strip", id: "patient-strip-full" }, /* @__PURE__ */ React.createElement("div", { className: "lead" }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Active session"), /* @__PURE__ */ React.createElement("div", { className: "pid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "id" }, D_A.patientName(patient) || "—", D_A.isTestSession(patient.sessionId) && /* @__PURE__ */ React.createElement("span", { className: "chip warn", style: { marginLeft: 6, fontSize: 10.5 } }, "TEST")), /* @__PURE__ */ React.createElement("div", { className: "bed" }, "Bed ", /* @__PURE__ */ React.createElement("span", { className: "num" }, D_A.bedLabelOf(patient.currentBed) || (D_A.isParked(patient) ? "รอเตียง" : "—")), " · DOL ", /* @__PURE__ */ React.createElement("span", { className: "num", style: { color: "var(--brand-2)", fontWeight: 700 } }, displayDol)), /* @__PURE__ */ React.createElement("div", { className: "bed" }, "Admit ", fmtDate(patient.admissionDate)), onEdit && /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn sm",
      style: { marginTop: 6, fontSize: 11 },
      onClick: onEdit
    },
    /* @__PURE__ */ React.createElement(Icon, { name: "edit", size: 11 }),
    " Edit session"
  )))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "GA at birth"), /* @__PURE__ */ React.createElement("div", { className: "val num", style: { color: "var(--brand-2)" } }, fmtGA(patient.ga), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 4 } }, "wk")), /* @__PURE__ */ React.createElement("div", { className: "sub" }, patient.sex === "boys" ? "Male" : patient.sex === "girls" ? "Female" : "—", patient.twinSuffix ? ` · Twin ${patient.twinSuffix}` : "")), /* @__PURE__ */ React.createElement("div", { style: { padding: 0, flexDirection: "row", flexWrap: "wrap", overflow: "hidden" } }, /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 38%", padding: "10px 8px 10px 14px", display: "flex", flexDirection: "column" } }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Birth weight"), /* @__PURE__ */ React.createElement("div", { className: "val num" }, patient.bw.toLocaleString(), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 3 } }, "g")), wtLabel && /* @__PURE__ */ React.createElement("div", { className: "sub", style: { color: wtColor, fontWeight: 600 } }, wtLabel)), /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 62%", padding: "10px 14px 10px 10px", marginLeft: -1, borderLeft: "1px solid var(--line-2)", display: "flex", flexDirection: "column" } }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Current weight"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "baseline", columnGap: 7, rowGap: 2, marginTop: 1, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("span", { className: "num", style: { fontFamily: "IBM Plex Mono,monospace", fontSize: 17, fontWeight: 500, letterSpacing: "-0.01em" } }, currentW.toLocaleString(), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 3 } }, "g")), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 12, color: deltaColor, fontWeight: 700, minWidth: 0 } }, delta >= 0 ? "+" : "", delta, "g (", D_A.displayNum(deltaPct, 1), "%)")))), (() => {
    const caDays = D_A.correctedAge(patient.ga, displayDol);
    const caLabel = caDays >= 0 ? `CA ${Math.floor(caDays / 7)}+${caDays % 7} wk` : null;
    return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "PMA"), /* @__PURE__ */ React.createElement("div", { className: "val num", style: { color: "var(--brand-2)" } }, fmtGA(D_A.pmaShort(patient.ga, displayDol)), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 4 } }, "wk")), caLabel && /* @__PURE__ */ React.createElement("div", { className: "sub", style: { color: "var(--ok)", fontWeight: 600 } }, caLabel));
  })(), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Diagnosis"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("div", { className: "val", style: { fontSize: 13, lineHeight: 1.3, fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" } }, patient.diagnosis), /* @__PURE__ */ React.createElement("span", { className: "chip chip-unit" + (D_A.isOnUnit(patient) ? " ok" : ""), style: { fontSize: 11 } }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_A.patientStatus(patient))))));
}
function AlertCenter({ patient, log, onAckChange }) {
  const entries = log[patient.sessionId] || [];
  const alerts = computeAlerts(patient, entries);
  const onUnit = D_A.isOnUnit(patient);
  const ackKeyFor = alertAckKey;
  const storageKey = `neofeed_acked_${patient.sessionId}`;
  const [acked, setAcked] = React.useState(() => readAckedMap(patient.sessionId));
  React.useEffect(() => {
    setAcked(readAckedMap(patient.sessionId));
  }, [storageKey]);
  const persistAcked = (next) => {
    setAcked(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
    }
    onAckChange && onAckChange();
  };
  const acknowledge = (a) => persistAcked({ ...acked, [ackKeyFor(a)]: (/* @__PURE__ */ new Date()).toISOString() });
  const acknowledgeAll = () => {
    const next = { ...acked };
    alerts.forEach((a) => {
      if (!next[ackKeyFor(a)]) next[ackKeyFor(a)] = (/* @__PURE__ */ new Date()).toISOString();
    });
    persistAcked(next);
  };
  const activeAlerts = alerts.filter((a) => !acked[ackKeyFor(a)]);
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Alert center"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "Cross-cutting safety signals based on latest logged values · ", /* @__PURE__ */ React.createElement("span", null, D_A.patientName(patient) || "—"))), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn", disabled: activeAlerts.length === 0, onClick: acknowledgeAll }, /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 14 }), " Acknowledge all"))), /* @__PURE__ */ React.createElement("div", { className: "alert-summary-tiles" }, /* @__PURE__ */ React.createElement("div", { className: "card", style: { padding: 14 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 } }, "Active critical"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 32, fontWeight: 500, color: "var(--crit)" } }, activeAlerts.filter((a) => a.level === "crit").length)), /* @__PURE__ */ React.createElement("div", { className: "card", style: { padding: 14 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 } }, "Cautions"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 32, fontWeight: 500, color: "var(--warn-ink)" } }, activeAlerts.filter((a) => a.level === "warn").length)), /* @__PURE__ */ React.createElement("div", { className: "card", style: { padding: 14 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 } }, "Info / reminders"), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 32, fontWeight: 500, color: "var(--brand)" } }, activeAlerts.filter((a) => a.level === "info").length))), /* @__PURE__ */ React.createElement("div", { className: "alert-badge-note", style: { fontSize: 12, color: "var(--ink-3)", margin: "-4px 0 12px" } }, "ตัวเลขบนเมนู Alerts นับเฉพาะ Critical และ Caution ที่ยังไม่ได้ Acknowledge — Info / reminders ไม่นับ"), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "bell", size: 14, color: "var(--brand)" }), " Patient alerts", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, activeAlerts.length, " active · ", alerts.length, " total")), /* @__PURE__ */ React.createElement("div", { className: "card-b", style: { display: "flex", flexDirection: "column", gap: 8 } }, alerts.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "alert-empty", style: { fontSize: 13, color: "var(--ink-3)", padding: "6px 2px" } }, onUnit ? "ไม่มีการแจ้งเตือนสำหรับผู้ป่วยรายนี้" : `ผู้ป่วยรายนี้ไม่ได้อยู่ใน unit แล้ว (${patient.status}) — ไม่มีการแจ้งเตือน`), alerts.slice().sort((a, b) => (acked[ackKeyFor(a)] ? 1 : 0) - (acked[ackKeyFor(b)] ? 1 : 0) || ALERT_LEVEL_RANK[a.level] - ALERT_LEVEL_RANK[b.level]).map((a, i) => {
    const ackedAt = acked[ackKeyFor(a)];
    return /* @__PURE__ */ React.createElement("div", { key: ackKeyFor(a), className: `alert-row ${a.level}`, style: ackedAt ? { opacity: 0.5 } : void 0 }, /* @__PURE__ */ React.createElement("div", { className: "ico" }, a.level === "crit" ? "!" : a.level === "warn" ? "!" : "i"), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }, /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("span", { className: "title" }, a.title), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)" }, className: "mono" }, "DOL ", a.dol)), /* @__PURE__ */ React.createElement("div", { className: "body" }, a.body), /* @__PURE__ */ React.createElement("div", { className: "meta" }, "Ref: ", a.ref)), ackedAt ? /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", whiteSpace: "nowrap" } }, /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 12, color: "var(--ok)" }), " Acknowledged") : /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => acknowledge(a) }, "Acknowledge"));
  }))));
}
const MIN_PASSWORD_LENGTH = 10;
function ChangePasswordModal({ onClose, onSave, forced, onLogout }) {
  const [oldPwd, setOldPwd] = React.useState("");
  const [newPwd, setNewPwd] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [err, setErr] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const busyRef = React.useRef(false);
  const handleSubmit = async () => {
    if (loading || busyRef.current) return;
    if (!oldPwd || !newPwd) return setErr("กรุณากรอกข้อมูลให้ครบ");
    if (newPwd.length < MIN_PASSWORD_LENGTH) return setErr(`รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`);
    if (newPwd !== confirm) return setErr("รหัสผ่านใหม่ไม่ตรงกัน");
    setErr("");
    setLoading(true);
    busyRef.current = true;
    let res;
    try {
      res = await onSave(oldPwd, newPwd);
    } finally {
      busyRef.current = false;
    }
    setLoading(false);
    if (res && res.ok === false) setErr(res.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ");
  };
  return /* @__PURE__ */ React.createElement("div", { className: "modal-backdrop", onClick: forced ? void 0 : onClose }, /* @__PURE__ */ React.createElement("div", { className: "modal-box", onClick: (e) => e.stopPropagation(), style: { maxWidth: 340 } }, /* @__PURE__ */ React.createElement("div", { className: "modal-head" }, /* @__PURE__ */ React.createElement("h2", null, "เปลี่ยนรหัสผ่าน")), /* @__PURE__ */ React.createElement("div", { className: "modal-body", style: { display: "flex", flexDirection: "column", gap: 12 } }, forced && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13, color: "var(--ink-2)", background: "var(--surface-2, #f4f6f7)", borderRadius: 8, padding: "8px 10px" } }, "บัญชีนี้ใช้รหัสผ่านชั่วคราว — กรุณากรอกรหัสผ่านชั่วคราวที่ได้รับ แล้วตั้งรหัสผ่านใหม่ก่อนใช้งานระบบ"), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, forced ? "รหัสผ่านชั่วคราว" : "รหัสผ่านเดิม"), /* @__PURE__ */ React.createElement("input", { type: "password", className: "inp", value: oldPwd, onChange: (e) => setOldPwd(e.target.value), placeholder: "••••••••", autoFocus: true })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "รหัสผ่านใหม่ ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(อย่างน้อย ", MIN_PASSWORD_LENGTH, " ตัว)")), /* @__PURE__ */ React.createElement("input", { type: "password", className: "inp", value: newPwd, onChange: (e) => setNewPwd(e.target.value), placeholder: "••••••••" })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "ยืนยันรหัสผ่านใหม่"), /* @__PURE__ */ React.createElement("input", { type: "password", className: "inp", value: confirm, onChange: (e) => setConfirm(e.target.value), placeholder: "••••••••", onKeyDown: (e) => e.key === "Enter" && handleSubmit() })), err && /* @__PURE__ */ React.createElement("div", { style: { color: "var(--crit-ink)", fontSize: 13 } }, err)), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, forced ? /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onLogout }, "ออกจากระบบ") : /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "ยกเลิก"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: handleSubmit, disabled: loading }, loading ? "กำลังบันทึก…" : "บันทึก"))));
}
const HELP_CATEGORY_OPTIONS = [
  ["bug", "ใช้งานไม่ได้"],
  ["numbers", "ตัวเลขดูแปลก"],
  ["feature", "อยากได้ฟีเจอร์"],
  ["other", "อื่น ๆ"]
];
const HELP_DETAIL_MAX = 2e3;
const HELP_IMAGE_MAX_BYTES = 15e5;
const HELP_IMAGE_MAX_EDGE = 1600;
function helpImageFromFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || "")) return reject(new Error("แนบได้เฉพาะรูปภาพ"));
    const cannotOpen = () => reject(new Error("เปิดรูปนี้ไม่ได้ — ลองแนบเป็น screenshot หรือรูป JPEG"));
    const img = new Image();
    img.onerror = cannotOpen;
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return cannotOpen();
      let edge = Math.min(HELP_IMAGE_MAX_EDGE, Math.max(w, h));
      for (let pass = 0; pass < 4; pass++) {
        const s = edge / Math.max(w, h);
        const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        if (!ctx) break;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        if (!/^data:image\/jpeg;base64,/.test(dataUrl)) break;
        const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
        const bytes = Math.floor(data.length * 3 / 4) - (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0);
        if (bytes <= HELP_IMAGE_MAX_BYTES) return resolve({ data, dataUrl, bytes, width: cw, height: ch });
        edge = Math.round(edge * 0.7);
      }
      reject(new Error("รูปใหญ่เกินไป — ครอปให้เล็กลงแล้วแนบใหม่"));
    };
    const reader = new FileReader();
    reader.onerror = cannotOpen;
    reader.onload = () => {
      if (typeof reader.result !== "string" || !/^data:/.test(reader.result)) return cannotOpen();
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function HelpRequestModal({ onClose, onSend }) {
  const [category, setCategory] = React.useState("bug");
  const [detail, setDetail] = React.useState("");
  const [err, setErr] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [image, setImage] = React.useState(null);
  const [imageBusy, setImageBusy] = React.useState(false);
  const fileRef = React.useRef(null);
  const busyRef = React.useRef(false);
  const pickImage = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setErr("");
    setImageBusy(true);
    try {
      setImage(await helpImageFromFile(file));
    } catch (x) {
      setImage(null);
      setErr(x && x.message || "เปิดรูปนี้ไม่ได้");
    } finally {
      setImageBusy(false);
    }
  };
  const handleSend = async () => {
    if (loading || imageBusy || busyRef.current) return;
    if (!detail.trim()) return setErr("เขียนรายละเอียดก่อนส่ง");
    if (detail.length > HELP_DETAIL_MAX) return setErr(`รายละเอียดยาวเกิน ${HELP_DETAIL_MAX} ตัวอักษร`);
    setErr("");
    setLoading(true);
    busyRef.current = true;
    let res;
    try {
      res = await onSend(category, detail, image ? image.data : null);
    } finally {
      busyRef.current = false;
    }
    setLoading(false);
    if (!res || res.ok) return;
    if (res.refused) setErr(res.serverError || res.error);
    else if (res.offline) setErr(`ส่งไม่ได้ — ${gasErrorText("offline")}`);
    else if (res.unknown) setErr(`ไม่แน่ใจว่าส่งถึงทีมหรือยัง — ${gasErrorText(res.timeout ? "timeout" : res.networkError ? "network" : "badResponse")} ถ้ากดส่งอีกครั้ง ทีมอาจได้เรื่องนี้ 2 ฉบับ`);
    else if (res.error) setErr(res.error);
  };
  return (
    // A tap outside closes only an empty form, so typed text and a picked
    // picture are not lost.
    /* @__PURE__ */ React.createElement("div", { className: "modal-backdrop", onClick: () => {
      if (!detail.trim() && !image) onClose();
    } }, /* @__PURE__ */ React.createElement("div", { className: "modal-box", onClick: (e) => e.stopPropagation(), style: { maxWidth: 420 } }, /* @__PURE__ */ React.createElement("div", { className: "modal-head" }, /* @__PURE__ */ React.createElement("h2", null, "ขอความช่วยเหลือ")), /* @__PURE__ */ React.createElement("div", { className: "modal-body", style: { display: "flex", flexDirection: "column", gap: 12 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13, color: "var(--ink-2)", background: "var(--surface-2, #f4f6f7)", borderRadius: 8, padding: "8px 10px" } }, "เรื่องนี้ส่งถึงทีม Valhalla ทางอีเมล ห้ามใส่ HN ชื่อผู้ป่วย หรือข้อมูลที่บอกได้ว่าเป็นเด็กคนไหน บอกแค่ว่าอยู่หน้าไหนและทำอะไรอยู่"), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "ประเภท"), /* @__PURE__ */ React.createElement("select", { className: "sel", value: category, onChange: (e) => setCategory(e.target.value) }, HELP_CATEGORY_OPTIONS.map(([v, l]) => /* @__PURE__ */ React.createElement("option", { key: v, value: v }, l)))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "รายละเอียด"), /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "inp",
        rows: 5,
        maxLength: HELP_DETAIL_MAX,
        value: detail,
        style: { resize: "vertical" },
        onChange: (e) => setDetail(e.target.value),
        placeholder: "เช่น กด Save แล้วหมุนค้าง ลองสองครั้งแล้ว",
        autoFocus: true
      }
    )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, "รูป (ไม่บังคับ)"), /* @__PURE__ */ React.createElement("div", { className: "help-shot-note" }, "ครอปให้เหลือแค่ส่วนที่มีปัญหา ตัดชื่อ เตียง และ HN ออกก่อนแนบ"), /* @__PURE__ */ React.createElement(
      "input",
      {
        ref: fileRef,
        type: "file",
        accept: "image/*",
        className: "help-shot-input",
        tabIndex: -1,
        "aria-hidden": "true",
        onChange: pickImage
      }
    ), image ? /* @__PURE__ */ React.createElement("div", { className: "help-shot" }, /* @__PURE__ */ React.createElement("img", { src: image.dataUrl, alt: "รูปที่จะส่งไปกับเรื่องนี้" }), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm", onClick: () => setImage(null) }, "ลบรูป")) : /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "btn help-attach",
        disabled: imageBusy,
        onClick: () => fileRef.current && fileRef.current.click()
      },
      imageBusy ? "กำลังเตรียมรูป…" : "แนบรูป"
    )), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)" } }, "แนบให้อัตโนมัติ: หน้าที่เปิดอยู่ version ของแอป browser และเวลา ทีมจะตอบกลับทางอีเมลที่ใช้ login"), err && /* @__PURE__ */ React.createElement("div", { role: "alert", style: { color: "var(--crit-ink)", fontSize: 13 } }, err)), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "ยกเลิก"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: handleSend, disabled: loading || imageBusy }, loading ? "กำลังส่ง…" : "ส่ง"))))
  );
}
const GSI_LOAD_TIMEOUT_MS = 1e4;
const perfNowMs = () => typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
async function loginRequest(body, clickAt) {
  let data;
  try {
    data = await gasRequest({ action: "login", wantSync: true, ...body });
  } catch (e) {
    throw new Error(`เข้าสู่ระบบไม่สำเร็จ — ${e && e.kind ? e.message : gasErrorText("network")}`);
  }
  if (data.status !== "ok") throw new Error(data.error || "ไม่พบบัญชีนี้ในระบบ");
  if (data.role === "pharmacy") {
    gasRequest({ action: "logout", token: data.token }).catch(() => {
    });
    throw new Error("บัญชีนี้เป็นบัญชีเภสัช ใช้กับหน้าห้อง TPN เท่านั้น");
  }
  const user = { name: data.name, role: data.role, email: data.email, token: data.token, authMethod: data.authMethod, mustChangePassword: !!data.mustChangePassword };
  const s = data.sync;
  const sync = s && typeof s === "object" && !Array.isArray(s) && Array.isArray(s.patients) ? s : null;
  const timing = {
    clickAt: typeof clickAt === "number" ? clickAt : perfNowMs(),
    replyAt: perfNowMs(),
    serverMs: typeof data.serverMs === "number" ? data.serverMs : null,
    chars: sync && typeof data.syncChars === "number" ? data.syncChars : null
  };
  return { user, sync, timing };
}
function LoginScreen({ onLogin, notice = null }) {
  const [mode, setMode] = React.useState("google");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [showPwd, setShowPwd] = React.useState(false);
  const [gsiFailed, setGsiFailed] = React.useState(false);
  const btnRef = React.useRef(null);
  React.useEffect(() => {
    if (mode !== "google") return;
    const init = () => {
      if (!window.google?.accounts?.id || !btnRef.current) return;
      setGsiFailed(false);
      google.accounts.id.initialize({
        client_id: window.NEOFEED_CLIENT_ID,
        callback: async (resp) => {
          const clickAt = perfNowMs();
          setLoading(true);
          setError(null);
          try {
            const r = await loginRequest({ googleToken: resp.credential }, clickAt);
            onLogin(r.user, r);
          } catch (err) {
            setError(err.message);
            setLoading(false);
          }
        }
      });
      google.accounts.id.renderButton(btnRef.current, {
        type: "standard",
        shape: "pill",
        theme: "outline",
        text: "signin_with",
        locale: "th",
        size: "large",
        width: 300
      });
    };
    if (window.google?.accounts?.id) {
      init();
      return;
    }
    const fail = () => {
      if (!window.google?.accounts?.id) setGsiFailed(true);
    };
    const s = document.querySelector('script[src*="gsi/client"]');
    if (s) {
      s.addEventListener("load", init, { once: true });
      s.addEventListener("error", fail, { once: true });
    } else {
      window.addEventListener("load", init, { once: true });
    }
    const timer = setTimeout(fail, GSI_LOAD_TIMEOUT_MS);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", init);
      if (s) {
        s.removeEventListener("load", init);
        s.removeEventListener("error", fail);
      }
    };
  }, [mode]);
  const submitEmail = async (e) => {
    e && e.preventDefault();
    if (!email.trim() || !password) {
      setError("กรุณากรอก email และรหัสผ่าน");
      return;
    }
    const clickAt = perfNowMs();
    setLoading(true);
    setError(null);
    try {
      const r = await loginRequest({ email: email.trim().toLowerCase(), password }, clickAt);
      onLogin(r.user, r);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };
  const switchToEmail = () => {
    setMode("email");
    setError(null);
  };
  const switchBack = () => {
    setMode("google");
    setError(null);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "login-wrap" }, /* @__PURE__ */ React.createElement(NeoFeedWordmark, { className: "login-app-name", lockup: true }), /* @__PURE__ */ React.createElement("div", { className: "login-tagline" }, "Neonatal nutrition,", /* @__PURE__ */ React.createElement("br", null), "calculated precisely"), notice && /* @__PURE__ */ React.createElement("div", { role: "status", "aria-live": "polite", className: "login-notice", style: {
    width: "100%",
    maxWidth: 320,
    boxSizing: "border-box",
    marginBottom: 18,
    padding: "10px 14px",
    borderRadius: 10,
    fontSize: 13,
    lineHeight: 1.5,
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    color: "var(--warn-ink)"
  } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600 } }, notice.title, /บัญชีเภสัช/.test(notice.title) && /* @__PURE__ */ React.createElement(React.Fragment, null, " ", /* @__PURE__ */ React.createElement("a", { href: "tpn-room.html" }, "เปิดหน้าห้อง TPN"))), notice.body && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 2 } }, notice.body)), mode === "google" && /* @__PURE__ */ React.createElement(React.Fragment, null, gsiFailed && /* @__PURE__ */ React.createElement("div", { role: "alert", className: "login-gsi-failed", style: {
    width: "100%",
    maxWidth: 320,
    boxSizing: "border-box",
    marginBottom: 8,
    padding: "10px 14px",
    borderRadius: 10,
    fontSize: 13,
    lineHeight: 1.5,
    textAlign: "center",
    background: "var(--crit-bg)",
    border: "1px solid var(--crit-line)",
    color: "var(--crit)"
  } }, "โหลด Google Sign-In ไม่สำเร็จ — ตรวจสอบเครือข่าย"), /* @__PURE__ */ React.createElement("div", { className: "login-btn-area" }, /* @__PURE__ */ React.createElement("div", { ref: btnRef, style: { display: loading ? "none" : "flex", justifyContent: "center", minHeight: 44 } }), loading && /* @__PURE__ */ React.createElement("div", { style: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    color: "var(--ink-2)",
    fontSize: 13
  } }, /* @__PURE__ */ React.createElement("span", { style: {
    width: 16,
    height: 16,
    border: "2px solid var(--line)",
    borderTopColor: "var(--brand)",
    borderRadius: "50%",
    animation: "spin .9s linear infinite",
    display: "inline-block"
  } }), "กำลังตรวจสอบ...")), /* @__PURE__ */ React.createElement("button", { className: "login-alt-link", onClick: switchToEmail }, "เข้าด้วย email อื่น →")), mode === "email" && /* @__PURE__ */ React.createElement("div", { className: "login-form-wrap" }, /* @__PURE__ */ React.createElement("button", { className: "login-back-link", onClick: switchBack }, "← Sign in ด้วย Google"), /* @__PURE__ */ React.createElement("form", { onSubmit: submitEmail, style: { width: "100%", display: "flex", flexDirection: "column", gap: 10 } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "inp",
      type: "email",
      placeholder: "Email (@redcross.or.th …)",
      value: email,
      onChange: (e) => setEmail(e.target.value),
      autoComplete: "username",
      autoFocus: true,
      disabled: loading,
      style: { width: "100%", fontSize: 14 }
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { position: "relative", width: "100%" } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "inp",
      type: showPwd ? "text" : "password",
      placeholder: "รหัสผ่าน",
      value: password,
      onChange: (e) => setPassword(e.target.value),
      autoComplete: "current-password",
      disabled: loading,
      style: { width: "100%", fontSize: 14, paddingRight: 54 }
    }
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      onClick: () => setShowPwd((s) => !s),
      style: {
        position: "absolute",
        right: 10,
        top: "50%",
        transform: "translateY(-50%)",
        background: "none",
        border: "none",
        cursor: "pointer",
        color: "var(--ink-3)",
        fontSize: 12,
        padding: 4
      }
    },
    showPwd ? "ซ่อน" : "แสดง"
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn primary",
      type: "submit",
      disabled: loading,
      style: { width: "100%", height: 44, fontSize: 14 }
    },
    loading ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { style: {
      display: "inline-block",
      width: 14,
      height: 14,
      border: "2px solid rgba(255,255,255,.4)",
      borderTopColor: "#fff",
      borderRadius: "50%",
      animation: "spin .9s linear infinite",
      marginRight: 8,
      verticalAlign: "middle"
    } }), "กำลังตรวจสอบ...") : "เข้าสู่ระบบ"
  ))), error && /* @__PURE__ */ React.createElement("div", { className: "login-error", style: { maxWidth: 320, width: "100%" } }, /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true", style: { display: "inline-flex", verticalAlign: "-2px", marginRight: 6 } }, /* @__PURE__ */ React.createElement(Icon, { name: "warn", size: 15, stroke: 2.2 })), error, /บัญชีเภสัช/.test(error) && /* @__PURE__ */ React.createElement(React.Fragment, null, " ", /* @__PURE__ */ React.createElement("a", { href: "tpn-room.html" }, "เปิดหน้าห้อง TPN"))), /* @__PURE__ */ React.createElement("div", { className: "login-contact" }, /* @__PURE__ */ React.createElement("div", { className: "login-endorse" }, /* @__PURE__ */ React.createElement("span", null, "by Valhalla Health · © 2026"))), /* @__PURE__ */ React.createElement("style", null, `@keyframes spin { to { transform: rotate(360deg); } }`));
}
const CENSUS_WARDS = [
  ...D_A.WARDS.map((w) => ({ ward: w.key, label: w.label, onlyWhenUsed: !!w.group })),
  { ward: "other", label: "อื่นๆ", onlyWhenUsed: true }
];
const CENSUS_WINDOW_DAYS = 7;
function buildCensus(patients, log, today) {
  const all = patients || [];
  const onUnit = all.filter(D_A.isOnUnit);
  const blank = () => ({
    active: 0,
    logged: 0,
    needs: 0,
    draft: 0,
    parked: 0,
    crit: 0,
    warn: 0,
    beds: /* @__PURE__ */ new Set(),
    who: { active: [], logged: [], needs: [], parked: [], crit: [], warn: [] }
  });
  const by = Object.fromEntries(CENSUS_WARDS.map(({ ward }) => [ward, blank()]));
  const holders = /* @__PURE__ */ new Map();
  let unbedded = 0, offList = 0;
  for (const p of onUnit) {
    const w = by[D_A.patientWard(p)] || by.other;
    const entries = log && log[p.sessionId] || [];
    const alerts = computeAlerts(p, entries).filter(isActionableAlert).sort((a, b) => ALERT_LEVEL_RANK[a.level] - ALERT_LEVEL_RANK[b.level]);
    const draft = D_A.hasDraftOnDate(entries, today);
    const item = { p, alerts, draft };
    w.active++;
    w.who.active.push(item);
    if (D_A.hasLogOnDate(entries, today)) {
      w.logged++;
      w.who.logged.push(item);
    } else if (D_A.entryAskedOf(p, entries, today)) {
      w.needs++;
      w.who.needs.push(item);
      if (draft) w.draft++;
    }
    if (alerts.some((a) => a.level === "crit")) {
      w.crit++;
      w.who.crit.push(item);
    } else if (alerts.length) {
      w.warn++;
      w.who.warn.push(item);
    }
    if (D_A.isParked(p)) {
      w.parked++;
      w.who.parked.push(item);
      continue;
    }
    const bed = D_A.normalizeBed(p.currentBed);
    if (!bed) {
      unbedded++;
      continue;
    }
    if (!D_A.BED_OPTIONS.includes(bed)) {
      offList++;
      continue;
    }
    w.beds.add(bed);
    holders.set(bed, (holders.get(bed) || 0) + 1);
  }
  const wards = CENSUS_WARDS.filter(({ ward, onlyWhenUsed }) => !onlyWhenUsed || by[ward].active > 0).map(({ ward, label }) => {
    const { beds, ...counts } = by[ward];
    const capacity = ward === "other" ? null : D_A.BED_OPTIONS.filter((b) => D_A.wardGroup(b) === ward).length;
    return { ward, label, capacity, occupied: beds.size, ...counts };
  });
  const sum = (k) => wards.reduce((s, w) => s + w[k], 0);
  const total = { ward: "total", label: "ทั้ง unit", capacity: wards.reduce((s, w) => s + (w.capacity || 0), 0) };
  ["occupied", "active", "logged", "needs", "draft", "parked", "crit", "warn"].forEach((k) => {
    total[k] = sum(k);
  });
  total.who = Object.fromEntries(Object.keys(blank().who).map((k) => [k, wards.flatMap((w) => w.who[k])]));
  const since = D_A.addDaysToDateStr(today, -(CENSUS_WINDOW_DAYS - 1));
  const inWindow = (d) => {
    const s = D_A.normalizeDateStr(d);
    return !!s && s >= since && s <= today;
  };
  const movement = { admitted: 0, Discharged: 0, Transferred: 0, Expired: 0 };
  all.forEach((p) => {
    if (inWindow(p.admissionDate)) movement.admitted++;
    if (!D_A.isOnUnit(p) && movement[p.status] != null && inWindow(p.statusDate)) movement[p.status]++;
  });
  const doubleBooked = [...holders].filter(([, n]) => n > 1).map(([bed, n]) => ({ bed, n })).sort((a, b) => D_A.BED_OPTIONS.indexOf(a.bed) - D_A.BED_OPTIONS.indexOf(b.bed));
  return { wards, total, movement, doubleBooked, unbedded, offList, windowDays: CENSUS_WINDOW_DAYS };
}
function CensusWard({ w, open = null, onOpen = null }) {
  const pct = w.capacity ? Math.round(w.occupied / w.capacity * 100) : null;
  const stat = (label, value, tone, sub, key) => {
    const on = !!open && open.ward === w.ward && open.key === key;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: `census-stat${tone ? " " + tone : ""}${on ? " is-on" : ""}`,
        "data-stat": key,
        "aria-pressed": on,
        "aria-label": `${w.label} · ${label} ${value} ราย — ดูรายชื่อ`,
        onClick: () => onOpen && onOpen(on ? null : { ward: w.ward, key })
      },
      /* @__PURE__ */ React.createElement("div", { className: "v num" }, value),
      /* @__PURE__ */ React.createElement("div", { className: "l" }, label, sub ? /* @__PURE__ */ React.createElement("span", { className: "s" }, " · ", sub) : null)
    );
  };
  return /* @__PURE__ */ React.createElement("div", { className: `census-ward${w.ward === "total" ? " total" : ""}`, "data-ward": w.ward }, /* @__PURE__ */ React.createElement("div", { className: "census-ward-h" }, /* @__PURE__ */ React.createElement("span", { className: "census-ward-name" }, w.label), w.capacity != null ? /* @__PURE__ */ React.createElement("span", { className: "census-beds" }, "เตียง ", /* @__PURE__ */ React.createElement("span", { className: "num" }, w.occupied, "/", w.capacity), " · ว่าง ", /* @__PURE__ */ React.createElement("span", { className: "num" }, w.capacity - w.occupied)) : /* @__PURE__ */ React.createElement("span", { className: "census-beds" }, "ไม่มีเตียงในรายการ")), pct != null && /* @__PURE__ */ React.createElement("div", { className: "census-bar", role: "img", "aria-label": `ครองเตียง ${pct}%` }, /* @__PURE__ */ React.createElement("span", { style: { width: `${pct}%` } })), /* @__PURE__ */ React.createElement("div", { className: "census-stats" }, stat("Active", w.active, "", null, "active"), stat("Logged today", w.logged, w.active > 0 && w.needs === 0 ? "ok" : "", null, "logged"), stat("Needs entry", w.needs, w.needs ? "warn" : "", w.draft ? `draft ${w.draft}` : null, "needs"), stat("รอเตียง", w.parked, w.parked ? "warn" : "", null, "parked"), stat("Critical", w.crit, w.crit ? "crit" : "", null, "crit"), stat("Caution", w.warn, w.warn ? "warn" : "", null, "warn")));
}
const CENSUS_LIST_LABEL = {
  active: "Active",
  logged: "Logged today",
  needs: "Needs entry",
  parked: "รอเตียง",
  crit: "Critical",
  warn: "Caution",
  alerts: "Infants with alerts",
  all: "Total patients"
};
function censusListRows(census, patients, open) {
  if (!open) return [];
  if (open.key === "all") return (patients || []).map((p) => ({ p, alerts: [], draft: false }));
  const w = open.ward === "total" ? census.total : census.wards.find((x) => x.ward === open.ward);
  if (!w) return [];
  return open.key === "alerts" ? [...w.who.crit, ...w.who.warn] : w.who[open.key] || [];
}
function censusBedOrder(p) {
  const i = D_A.BED_OPTIONS.indexOf(D_A.normalizeBed(p.currentBed));
  return i < 0 ? D_A.BED_OPTIONS.length : i;
}
function CensusList({ census, patients, open, onClose, onSelect }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (open && ref.current && ref.current.scrollIntoView) ref.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open && open.ward, open && open.key]);
  if (!open) return null;
  const worst = (r) => r.alerts.some((a) => a.level === "crit") ? 0 : r.alerts.length ? 1 : 2;
  const rows = censusListRows(census, patients, open).slice().sort((a, b) => (open.key === "alerts" ? worst(a) - worst(b) : 0) || censusBedOrder(a.p) - censusBedOrder(b.p));
  const wardLabel = open.ward === "total" ? "ทั้ง unit" : (census.wards.find((x) => x.ward === open.ward) || {}).label || open.ward;
  const showFindings = open.key === "crit" || open.key === "warn" || open.key === "alerts";
  return /* @__PURE__ */ React.createElement("div", { className: "census-list", ref, "data-open": `${open.ward}:${open.key}` }, /* @__PURE__ */ React.createElement("div", { className: "census-list-h" }, /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("b", null, wardLabel, " · ", CENSUS_LIST_LABEL[open.key] || open.key), " · ", /* @__PURE__ */ React.createElement("span", { className: "num" }, rows.length), " ราย"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm", onClick: onClose }, "ปิด")), rows.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "census-list-empty" }, "ไม่มีผู้ป่วยในช่องนี้") : rows.map(({ p, alerts, draft }) => /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      key: p.sessionId,
      className: "census-row",
      "data-sid": p.sessionId,
      onClick: () => onSelect && onSelect(p.sessionId),
      disabled: !onSelect
    },
    /* @__PURE__ */ React.createElement("div", { className: "census-row-top" }, /* @__PURE__ */ React.createElement("span", { className: "chip" }, D_A.isParked(p) ? `รอเตียง · จาก ${D_A.bedLabelOf(D_A.lastBed(p)) || "—"}` : D_A.bedLabelOf(p.currentBed) || "ไม่มีเตียง"), /* @__PURE__ */ React.createElement("span", { className: "census-row-name" }, D_A.patientName(p) || "—"), open.key === "all" && !D_A.isOnUnit(p) && /* @__PURE__ */ React.createElement("span", { className: "chip" }, p.status), open.key === "needs" && draft && /* @__PURE__ */ React.createElement("span", { className: "chip warn" }, "draft")),
    showFindings && alerts.length > 0 && /* @__PURE__ */ React.createElement("ul", { className: "census-row-findings" }, alerts.map((a) => /* @__PURE__ */ React.createElement("li", { key: a.id, className: a.level }, /* @__PURE__ */ React.createElement("b", null, a.level === "crit" ? "Critical" : "Caution", " · ", a.title), a.body ? /* @__PURE__ */ React.createElement("span", null, " — ", a.body) : null)))
  )));
}
const USAGE_WEEKS_SHOWN = 12;
const USAGE_TYPE_STYLE = [
  { type: "TPN", label: "TPN", color: "var(--brand)" },
  { type: "EN", label: "EN", color: "var(--brand-3)" },
  { type: "NPO", label: "NPO", color: "var(--ink-4)" },
  { type: "other", label: "อื่นๆ", color: "var(--sand)" }
];
function usageDay(weekStart) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(weekStart || ""));
  return m ? `${Number(m[3])} ${THAI_MONTHS_SHORT[Number(m[2]) - 1]}` : String(weekStart || "");
}
function UsageChart({ weeks }) {
  const cellOf = (w, ward) => w && w.byWard && w.byWard[ward] || {};
  const n = (c, k) => Number(c[k]) || 0;
  const wards = CENSUS_WARDS.filter(({ ward, onlyWhenUsed }) => !onlyWhenUsed || weeks.some((w) => n(cellOf(w, ward), "total") > 0));
  const types = USAGE_TYPE_STYLE.filter((t) => t.type === "TPN" || weeks.some((w) => wards.some(({ ward }) => n(cellOf(w, ward), t.type) > 0)));
  const max = Math.max(1, ...weeks.flatMap((w) => wards.map(({ ward }) => n(cellOf(w, ward), "total"))));
  const last = weeks[weeks.length - 1];
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "census-grid" }, wards.map(({ ward, label }) => {
    const sum = weeks.reduce((s, w) => s + n(cellOf(w, ward), "total"), 0);
    return /* @__PURE__ */ React.createElement("div", { key: ward, className: "census-ward usage-ward", "data-ward": ward }, /* @__PURE__ */ React.createElement("div", { className: "census-ward-h" }, /* @__PURE__ */ React.createElement("span", { className: "census-ward-name" }, label), /* @__PURE__ */ React.createElement("span", { className: "census-beds" }, "สัปดาห์นี้ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, n(cellOf(last, ward), "total")), " · รวม ", /* @__PURE__ */ React.createElement("span", { className: "num" }, sum))), /* @__PURE__ */ React.createElement(
      "div",
      {
        className: "usage-bars",
        role: "img",
        "aria-label": `${label} คำสั่งต่อสัปดาห์: ${weeks.map((w) => `${usageDay(w.weekStart)} ${n(cellOf(w, ward), "total")}`).join(", ")}`,
        style: { display: "flex", alignItems: "flex-end", gap: 3, height: 64, margin: "10px 0 4px", borderBottom: "1px solid var(--line)" }
      },
      weeks.map((w) => {
        const c = cellOf(w, ward);
        return /* @__PURE__ */ React.createElement(
          "div",
          {
            key: w.week,
            className: "usage-col",
            "data-week": w.week,
            "data-total": n(c, "total"),
            title: `สัปดาห์ ${usageDay(w.weekStart)}: ${types.map((t) => `${t.label} ${n(c, t.type)}`).join(" · ")}`,
            style: { flex: "1 1 0", minWidth: 0, height: "100%", display: "flex", flexDirection: "column-reverse" }
          },
          types.filter((t) => n(c, t.type) > 0).map((t) => /* @__PURE__ */ React.createElement(
            "span",
            {
              key: t.type,
              "data-type": t.type,
              style: { display: "block", height: `${n(c, t.type) / max * 100}%`, background: t.color }
            }
          ))
        );
      })
    ), /* @__PURE__ */ React.createElement("div", { className: "usage-axis", style: { display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--ink-3)" } }, /* @__PURE__ */ React.createElement("span", null, usageDay(weeks[0].weekStart)), /* @__PURE__ */ React.createElement("span", null, usageDay(last.weekStart))));
  })), /* @__PURE__ */ React.createElement("div", { className: "census-note usage-legend", style: { display: "flex", flexWrap: "wrap", gap: "4px 14px" } }, types.map((t) => /* @__PURE__ */ React.createElement("span", { key: t.type }, /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true", style: {
    display: "inline-block",
    width: 10,
    height: 10,
    borderRadius: 2,
    background: t.color,
    marginRight: 5,
    verticalAlign: "-1px"
  } }), t.label))));
}
function UsageCard({ load }) {
  const [state, setState] = React.useState({ status: "loading" });
  const loadRef = React.useRef(load);
  loadRef.current = load;
  const alive = React.useRef(false);
  const fetchUsage = React.useCallback(() => {
    setState({ status: "loading" });
    Promise.resolve().then(() => loadRef.current()).then((res) => {
      if (!alive.current) return;
      if (res && res.ok) {
        setState(Array.isArray(res.weeks) && res.weeks.length ? { status: "ready", weeks: res.weeks } : { status: "none" });
      } else if (res && /^Unknown action/.test(String(res.serverError || ""))) {
        setState({ status: "none" });
      } else {
        setState({ status: "error" });
      }
    }, () => {
      if (alive.current) setState({ status: "error" });
    });
  }, []);
  React.useEffect(() => {
    alive.current = true;
    fetchUsage();
    return () => {
      alive.current = false;
    };
  }, [fetchUsage]);
  return /* @__PURE__ */ React.createElement("div", { className: "card usage-card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "chart", size: 14, color: "var(--brand)" }), " Usage", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, "คำสั่งที่ Submit ต่อสัปดาห์ · ", USAGE_WEEKS_SHOWN, " สัปดาห์ล่าสุด")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, state.status === "loading" && /* @__PURE__ */ React.createElement("div", { className: "census-note", style: { marginTop: 0 } }, "กำลังโหลด…"), state.status === "none" && /* @__PURE__ */ React.createElement("div", { className: "census-note usage-empty", style: { marginTop: 0 } }, "ยังไม่มีข้อมูล"), state.status === "error" && /* @__PURE__ */ React.createElement("div", { className: "census-note usage-error", style: { marginTop: 0, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" } }, "โหลดข้อมูลการใช้งานไม่สำเร็จ", /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: fetchUsage }, "ลองใหม่")), state.status === "ready" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(UsageChart, { weeks: state.weeks }), /* @__PURE__ */ React.createElement("div", { className: "census-note" }, "นับหนึ่งครั้งต่อคำสั่ง TPN/EN ที่ Submit ครั้งแรก ไม่นับร่าง การแก้ไข การพิมพ์ และ quick calc · สัปดาห์เริ่มวันจันทร์"))));
}
function StaffWardsCard({ api }) {
  const [state, setState] = React.useState({ status: "loading" });
  const [draft, setDraft] = React.useState({});
  const [busy, setBusy] = React.useState("");
  const [note, setNote] = React.useState(null);
  const apiRef = React.useRef(api);
  apiRef.current = api;
  const alive = React.useRef(false);
  const load = React.useCallback(() => {
    setState({ status: "loading" });
    Promise.resolve().then(() => apiRef.current.load()).then((res) => {
      if (!alive.current) return;
      if (res && res.ok && Array.isArray(res.staff)) setState({ status: "ready", ...res });
      else if (res && /^Unknown action/.test(String(res.serverError || ""))) setState({ status: "none" });
      else setState({ status: "error" });
    }, () => {
      if (alive.current) setState({ status: "error" });
    });
  }, []);
  React.useEffect(() => {
    alive.current = true;
    load();
    return () => {
      alive.current = false;
    };
  }, [load]);
  const table = state.wardTable || [];
  const clinicians = (state.staff || []).filter((s) => s.role === "doctor" || s.role === "nurse");
  const admins = (state.staff || []).filter((s) => s.role === "admin");
  const held = (s) => draft[s.email] || s.wards || [];
  const changed = (s) => !!draft[s.email] && draft[s.email].join(",") !== (s.wards || []).join(",");
  const toggle = (s, key) => setDraft((d) => {
    const now = held(s);
    const next = table.map((w) => w.key).filter((k) => k === key ? !now.includes(k) : now.includes(k));
    return { ...d, [s.email]: next };
  });
  const save = (s) => {
    const wards = held(s);
    setBusy(s.email);
    setNote(null);
    Promise.resolve().then(() => apiRef.current.save(s.email, wards)).then((res) => {
      if (!alive.current) return;
      setBusy("");
      if (res && res.ok) {
        setState((st) => ({ ...st, staff: st.staff.map((x) => x.email === s.email ? { ...x, wards: res.wards || wards } : x) }));
        setDraft((d) => {
          const n = { ...d };
          delete n[s.email];
          return n;
        });
        setNote({ email: s.email, ok: true, text: "บันทึกแล้ว — มีผลตั้งแต่การซิงก์ครั้งถัดไปของบัญชีนี้" });
      } else {
        setNote({ email: s.email, ok: false, text: res && (res.serverError || res.error) || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง" });
      }
    }, () => {
      if (alive.current) {
        setBusy("");
        setNote({ email: s.email, ok: false, text: "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง" });
      }
    });
  };
  return /* @__PURE__ */ React.createElement("div", { className: "card staff-wards-card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "dashboard", size: 14, color: "var(--brand)" }), " หอของแต่ละบัญชี", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, "doctor และ nurse เห็นและแก้ได้เฉพาะผู้ป่วยในหอที่ติ๊กไว้")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, state.status === "loading" && /* @__PURE__ */ React.createElement("div", { className: "census-note", style: { marginTop: 0 } }, "กำลังโหลด…"), state.status === "none" && /* @__PURE__ */ React.createElement("div", { className: "census-note", style: { marginTop: 0 } }, "backend รุ่นนี้ยังไม่มีการแบ่งสิทธิ์ตามหอ ทุกบัญชียังเห็นทุกหอ"), state.status === "error" && /* @__PURE__ */ React.createElement("div", { className: "census-note", style: { marginTop: 0, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" } }, "โหลดรายชื่อบัญชีไม่สำเร็จ", /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: load }, "ลองใหม่")), state.status === "ready" && !state.columnReady && /* @__PURE__ */ React.createElement("div", { className: "census-flags", role: "note" }, "ชีต Staff ยังไม่มีคอลัมน์ wards — ต้องรัน applyStaffWardsMigration ก่อนจึงจะกำหนดหอได้"), state.status === "ready" && /* @__PURE__ */ React.createElement("div", { className: "staff-wards-list", style: { display: "flex", flexDirection: "column", gap: 10 } }, clinicians.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "census-note", style: { marginTop: 0 } }, "ยังไม่มีบัญชี doctor หรือ nurse"), clinicians.map((s) => /* @__PURE__ */ React.createElement("div", { key: s.email, className: "staff-wards-row", style: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "6px 14px",
    paddingBottom: 10,
    borderBottom: "1px solid var(--line-2)"
  } }, /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 200px", minWidth: 0 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, overflowWrap: "anywhere" } }, s.name || s.email, /* @__PURE__ */ React.createElement("span", { className: "chip", style: { marginLeft: 6, fontSize: 10.5 } }, s.role), !s.active && /* @__PURE__ */ React.createElement("span", { className: "chip warn", style: { marginLeft: 6, fontSize: 10.5 } }, "ระงับ"), held(s).length === 0 && /* @__PURE__ */ React.createElement("span", { className: "chip warn", style: { marginLeft: 6, fontSize: 10.5 } }, "ไม่มีหอ")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)", overflowWrap: "anywhere" } }, s.email)), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px 14px" } }, table.map((w) => /* @__PURE__ */ React.createElement("label", { key: w.key, style: { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, cursor: "pointer" } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "checkbox",
      checked: held(s).includes(w.key),
      disabled: !state.columnReady || busy === s.email,
      onChange: () => toggle(s, w.key),
      "aria-label": `${w.label} · ${s.name || s.email}`
    }
  ), w.label))), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "btn sm primary",
      disabled: !changed(s) || busy === s.email || !state.columnReady,
      onClick: () => save(s)
    },
    busy === s.email ? "กำลังบันทึก…" : "บันทึก"
  ), note && note.email === s.email && /* @__PURE__ */ React.createElement("div", { role: "status", style: { flexBasis: "100%", fontSize: 12.5, color: note.ok ? "var(--ok)" : "var(--crit-ink)" } }, note.text))), admins.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "census-note", style: { marginTop: 0 } }, "admin ดูแลทุกหอโดยตำแหน่ง (", admins.length, " บัญชี) · บัญชีเภสัชไม่เห็นรายชื่อผู้ป่วย ใช้หน้าห้อง TPN อย่างเดียว"))));
}
function AdminDashboard({ patients, log, lastSync, signInTiming = null, includeArchived = false, onToggleArchived, loadUsage = null, staffWards = null, onSelect = null }) {
  const today = D_A.useTodayLocal();
  const census = buildCensus(patients, log, today);
  const [open, setOpen] = React.useState(null);
  const recentRef = React.useRef(null);
  const totalLogs = Object.values(log).reduce((a, l) => a + l.length, 0);
  const active = patients.filter(D_A.isOnUnit).length;
  const allEntries = patients.flatMap((p) => (log[p.sessionId] || []).map((e) => ({ ...e, sid: p.sessionId, bed: p.currentBed, showDol: D_A.entryDol(p, e) }))).sort((a, b) => String(a.ts || "").localeCompare(String(b.ts || "")));
  const withAlerts = census.total.crit + census.total.warn;
  const m = census.movement;
  const flags = [
    ...census.doubleBooked.map((d) => `เตียงซ้อน ${D_A.bedLabelOf(d.bed)} (${d.n} ราย)`),
    ...census.unbedded ? [`ยังไม่ระบุเตียง ${census.unbedded} ราย`] : [],
    ...census.offList ? [`เตียงนอกรายการ ${census.offList} ราย`] : []
  ];
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Admin dashboard"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "Read-only oversight · pulled from GAS Patient_Registry & Daily_Log")), /* @__PURE__ */ React.createElement("div", { className: "pill" }, /* @__PURE__ */ React.createElement("span", { className: "dot", style: { background: "var(--brand)" } }), lastSync ? `Synced ${lastSync.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : GAS_ON ? "Not synced" : "Local only")), signInTiming && (() => {
    const t = signInTiming, sec = (ms) => D_A.displayNum(ms / 1e3, 1);
    return /* @__PURE__ */ React.createElement("div", { className: "signin-timing", style: { fontSize: 12, color: "var(--ink-3)", margin: "-4px 0 12px", lineHeight: 1.5 } }, "Sign-in on this device: ", /* @__PURE__ */ React.createElement("b", { className: "num", style: { color: "var(--ink-2)" } }, sec(t.totalMs), " s"), t.embedded ? /* @__PURE__ */ React.createElement(React.Fragment, null, " · data came with the login reply", t.serverMs != null && /* @__PURE__ */ React.createElement(React.Fragment, null, " · server ", sec(t.serverMs), " s"), t.chars != null && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ≈", D_A.displayNum(t.chars / 1e6, 1), " MB")) : /* @__PURE__ */ React.createElement(React.Fragment, null, " · login ", sec(t.loginMs), " s + data ", sec(t.dataMs), " s (separate request)"));
  })(), GAS_ON && onToggleArchived && /* @__PURE__ */ React.createElement("div", { className: "card", style: { padding: "10px 14px", marginBottom: 14, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("div", { style: { flex: "1 1 220px", minWidth: 0, fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.5 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, color: "var(--ink)" } }, "แสดงผู้ป่วยที่จำหน่ายเกิน 30 วัน"), includeArchived ? "เปิดอยู่ — ดึงข้อมูลผู้ป่วยที่จำหน่ายแล้วทั้งหมดลงเครื่องนี้ ปิดเมื่อใช้งานเสร็จ" : "ปิดอยู่ — ซิงก์เฉพาะผู้ป่วยที่ยังอยู่หรือจำหน่ายไม่เกิน 30 วัน"), /* @__PURE__ */ React.createElement(
    "button",
    {
      className: `btn archive-toggle${includeArchived ? " primary" : ""}`,
      "aria-pressed": includeArchived,
      onClick: onToggleArchived,
      style: { justifyContent: "center", minWidth: 96 }
    },
    includeArchived ? "ปิด" : "เปิด"
  )), /* @__PURE__ */ React.createElement("div", { className: "admin-stat-tiles" }, [
    ["Active sessions", active, "var(--brand)", "active"],
    ["Total patients", patients.length, "var(--ink)", "all"],
    ["Logged entries", totalLogs, "var(--ok)", "log"],
    ["Infants with alerts", withAlerts, census.total.crit ? "var(--crit-ink)" : withAlerts ? "var(--warn-ink)" : "var(--ink)", "alerts"]
  ].map(([l, v, c, key]) => {
    const on = !!open && open.ward === "total" && open.key === key;
    const tap = key === "log" ? () => recentRef.current && recentRef.current.scrollIntoView && recentRef.current.scrollIntoView({ behavior: "smooth", block: "start" }) : () => setOpen(on ? null : { ward: "total", key });
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: l,
        type: "button",
        className: `card admin-stat-tile${on ? " is-on" : ""}`,
        "data-tile": key,
        "aria-pressed": key === "log" ? void 0 : on,
        onClick: tap,
        style: { padding: 14 }
      },
      /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 } }, l),
      /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 30, fontWeight: 500, color: c } }, v)
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "card census-card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "dashboard", size: 14, color: "var(--brand)" }), " Census", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, fmtDate(today), " · เฉพาะผู้ป่วยที่ยังอยู่ใน unit")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { className: "census-grid" }, census.wards.map((w) => /* @__PURE__ */ React.createElement(CensusWard, { key: w.ward, w, open, onOpen: setOpen })), /* @__PURE__ */ React.createElement(CensusWard, { w: census.total, open, onOpen: setOpen })), /* @__PURE__ */ React.createElement(CensusList, { census, patients, open, onClose: () => setOpen(null), onSelect }), /* @__PURE__ */ React.createElement("div", { className: "census-note census-movement" }, "ความเคลื่อนไหว ", census.windowDays, " วัน · รับใหม่ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, m.admitted), " · ", "Discharged ", /* @__PURE__ */ React.createElement("span", { className: "num" }, m.Discharged), " · ", "Transferred ", /* @__PURE__ */ React.createElement("span", { className: "num" }, m.Transferred), " · ", "Expired ", /* @__PURE__ */ React.createElement("span", { className: "num" }, m.Expired)), flags.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "census-flags", role: "note" }, /* @__PURE__ */ React.createElement("strong", null, "ต้องตรวจสอบ"), " · ", flags.join(" · "), " — ค้นหาเลขเตียงในหน้า Patients เพื่อแก้"), /* @__PURE__ */ React.createElement("div", { className: "census-note" }, "Critical / Caution นับเป็นจำนวนทารก ตามระดับที่รุนแรงที่สุดของแต่ละราย และไม่หักการ Acknowledge ของเครื่องใด · กดตัวเลขเพื่อดูรายชื่อ กดชื่อเพื่อเปิดผู้ป่วย"))), loadUsage && /* @__PURE__ */ React.createElement(UsageCard, { load: loadUsage }), staffWards && /* @__PURE__ */ React.createElement(StaffWardsCard, { api: staffWards }), /* @__PURE__ */ React.createElement("div", { className: "card admin-recent-log", ref: recentRef }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "log", size: 14, color: "var(--brand)" }), " Recent log entries", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, allEntries.length, " total")), /* @__PURE__ */ React.createElement("div", { className: "card-b admin-recent", style: { padding: 0 } }, /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", { style: { background: "var(--bg-2)", textAlign: "left" } }, /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "Session"), /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "Bed"), /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "DOL"), /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "Wt (g)"), /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "kcal"), /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "Protein"), /* @__PURE__ */ React.createElement("th", { style: { padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" } }, "Route"))), /* @__PURE__ */ React.createElement("tbody", null, allEntries.slice(-20).reverse().map(
    (e, i) => /* @__PURE__ */ React.createElement("tr", { key: i, style: { borderTop: "1px solid var(--line-2)" } }, /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "8px 12px" } }, e.sid), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "8px 12px" } }, D_A.bedLabelOf(e.bed)), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "8px 12px" } }, e.showDol), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "8px 12px" } }, Number(e.weight) > 0 ? D_A.displayNum(e.weight, 2) : "—"), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "8px 12px" } }, D_A.displayNum(e.kcal, 2)), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "8px 12px" } }, D_A.displayNum(e.pro, 2)), /* @__PURE__ */ React.createElement("td", { style: { padding: "8px 12px", color: "var(--ink-2)" } }, e.route))
  ))))));
}
function BottomNav({ view, setView, alertCount, alertLevel, logCount, role }) {
  const tabs = [
    { id: "registry", icon: "users", label: "Patients" },
    { id: "log", icon: "log", label: "Dashboard", badge: logCount, tone: "neutral" },
    ...role === "doctor" || role === "nurse" ? [{ id: "calculator", icon: "calc", label: "Calc" }] : [],
    { id: "fenton", icon: "chart", label: "Growth" },
    { id: "alerts", icon: "bell", label: "Alerts", badge: alertCount, tone: alertLevel === "warn" ? "warn" : "" },
    // The admin dashboard had no way in on a phone (2026-09-23 review). Admin
    // has no Calc tab, so this keeps the bar at five.
    ...role === "admin" ? [{ id: "admin", icon: "dashboard", label: "Admin" }] : []
  ];
  return /* @__PURE__ */ React.createElement("nav", { className: "bottom-nav", "aria-label": "Main navigation" }, tabs.map((t) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: t.id,
      className: `bnav-item${view === t.id ? " active" : ""}`,
      onClick: () => setView(t.id),
      "aria-label": t.label
    },
    t.badge > 0 && /* @__PURE__ */ React.createElement("span", { className: `bnav-badge${t.tone ? " " + t.tone : ""}` }, t.badge),
    /* @__PURE__ */ React.createElement(Icon, { name: t.icon, size: 23, color: view === t.id ? "var(--brand)" : "var(--ink-4)" }),
    /* @__PURE__ */ React.createElement("span", null, t.label)
  )));
}
const PN_DRUG_FILTER_GUIDE = [
  {
    icon: "drop",
    title: "Glycophos® กับ calcium",
    badge: "ESPGHAN 2018 R 14.15",
    cols: ["เรื่อง", "สรุป"],
    rows: [
      ["Ca กับ P ยังตกตะกอนไหม", "ที่ความเข้มข้นที่ใช้จริงแทบไม่ตก ESPGHAN แนะนำให้ใช้ organic phosphate กันตะกอน"],
      ["ถุงที่ต้องดูให้ดี", "ถุงที่ amino acid ต่ำ หรือ Ca กับ P สูงมาก งานวิจัยที่มีทดสอบแค่ในห้องแล็บ ยังต้องส่องดูตะกอนและใช้ filter"],
      ["กันยาตกตะกอนได้ไหม", "ไม่ได้ ยาหลายตัวตกตะกอนเพราะ pH ส่วน ceftriaxone จับกับ Ca โดยตรง"]
    ]
  },
  {
    icon: "info",
    title: "ยาที่ต้องระวังเมื่อได้ PN",
    badge: "CPG 2565 · MHRA · ANMF · review 2024",
    cols: ["ยา", "ทำอย่างไร"],
    rows: [
      ["Ceftriaxone อายุไม่เกิน 28 วัน", "ห้ามให้ถ้าได้หรือกำลังจะได้ Ca ทางหลอดเลือด รวมถึง PN ถึงให้คนละเส้นก็ห้าม ถ้ามีข้อใดข้อหนึ่งคือ ตัวเหลือง, albumin ต่ำ หรือ acidosis ก็ห้ามให้ ส่วน preterm ห้ามให้จนถึง corrected age 41 สัปดาห์ ถึงไม่ได้ Ca ก็ห้าม ให้เลือกยาอื่นแทน", "crit"],
      ["Ceftriaxone อายุเกิน 28 วัน", "ถ้าเป็น preterm ต้องพ้น corrected age 41 สัปดาห์ด้วย ถ้ามียาอื่นให้ใช้ยาอื่นก่อน ห้ามผสมหรือให้ร่วมสายพร้อมกับ PN ที่มี Ca ให้ทีละอย่างต่อกันได้ถ้า flush คั่น ถ้าหยุด PN ไม่ได้และไม่มียาอื่น ให้คนละเส้นคนละตำแหน่งเท่านั้น", "warn"],
      ["Ampicillin, furosemide", "ห้ามให้ร่วมกับ PN (CPG 2565 น. 65) ถึงผลทดสอบในห้องแล็บจะไม่ตรงกัน", "crit"],
      ["Ampicillin แบบ push", "ถ้าใช้สายเดียวกับ PN แม้จะให้แบบ push ก็ต้องหยุด PN และ lipid ก่อน แล้ว flush NSS ทั้งก่อนและหลังให้ยา เพราะ ampicillin เข้ากับ NSS ได้ แต่เข้ากับ glucose, amino acid และ lipid ไม่ได้ ส่วน ANMF ให้ drip 30 นาที", "warn"],
      ["Acyclovir, phenobarbital, amiodarone, rifampicin", "เข้ากับ PN ไม่ได้ ห้ามให้ร่วมสาย", "crit"],
      ["Phenytoin, sodium bicarbonate", "ห้ามให้ร่วมกับ PN (CPG 2565 น. 65)", "crit"],
      ["Fosphenytoin, aminophylline", "แต่ละงานวิจัยได้ผลไม่ตรงกัน ขึ้นกับความเข้มข้นและสูตร PN ให้เลี่ยงไว้ก่อน", "warn"],
      ["Morphine, fentanyl, dopamine, cefotaxime, vancomycin", "เข้ากันได้ในสูตรที่ทดสอบ แต่สูตรอื่นอาจให้ผลต่างกัน ถามห้องยาก่อน", "ok"]
    ]
  },
  {
    icon: "info",
    title: "ถ้าจำเป็นต้องให้ยาตอนได้ PN ให้เลือกตามลำดับนี้",
    badge: "เรียบเรียงจาก ESPGHAN 2018 · ASPEN",
    cols: ["ลำดับ", "ทำอย่างไร"],
    rows: [
      ["หลัก", "ถ้าไม่มีข้อมูลว่ายาเข้ากันได้ ให้เลี่ยงการผสมยากับ PN ในสาย (ESPGHAN R 14.18)"],
      ["1. แยกเส้น", "ให้ยาคนละเส้นหรือคนละ lumen กับ PN"],
      ["2. เปลี่ยนยา", "เลือกยาที่เข้ากับ PN ได้"],
      ["3. สายเดียว ยาเข้ากันได้", "ต่อยาที่ Y-site ก่อนถึง filter และ flush ทั้งก่อนและหลังให้ยา"],
      ["4. สายเดียว ยาเข้ากันไม่ได้", "หยุด PN และ lipid → flush ด้วยสารที่เข้าได้ทั้งกับ PN และยา → ให้ยา → flush อีกครั้ง → เริ่ม PN ต่อ"],
      ["ระวังในข้อ 4", "ระวังน้ำตาลต่ำตอนหยุด PN ให้ flush ช้า ๆ ไม่งั้น PN ที่ค้างในสายจะเข้าตัวเด็กเป็น bolus นับปริมาตร flush รวมใน intake ด้วย", "warn"],
      ["Ceftriaxone", "Ceftriaxone ไม่ใช้ลำดับนี้ ทารกอายุไม่เกิน 28 วันที่ได้ PN หรือ Ca และ preterm ที่ยังไม่พ้น corrected age 41 สัปดาห์ ห้ามให้ แม้จะแยกเส้นแล้วก็ตาม ให้เปลี่ยนยา ถ้าอายุเกิน 28 วันให้ดูตารางยา แยกแค่ lumen ไม่พอ", "crit"]
    ]
  },
  {
    icon: "drop",
    title: "วิธีต่อ filter และเรียงสายจนถึงตัวเด็ก",
    badge: "ESPGHAN 2018 R 11.5 · ASPEN 2022",
    cols: ["แบบ", "ลำดับ"],
    rows: [
      ["A: 2 filter", "PN ที่ไม่มี lipid ผ่าน 0.2 µm ส่วน lipid ผ่าน 1.2 µm แล้วมารวมกันที่ Y ใกล้ตัวเด็ก แต่ตะกอนที่เกิดหลัง Y ไม่มี filter ดัก"],
      ["B: filter เดียว", "PN กับ lipid รวมกันที่ Y → 1.2 µm → เด็ก แบบนี้ดักตะกอนที่เกิดหลัง Y ได้ แต่ 1.2 µm กันแบคทีเรียไม่ได้"],
      ["Lipid กับ 0.2 µm", "ห้ามให้ lipid หรือ PN แบบ 3-in-1 ผ่าน 0.2 µm", "crit"],
      ["Lipid ร่วมสายกับ PN", "ต้องมีข้อมูลว่าเข้ากับ PN สูตรนั้นได้ ถ้าไม่มีให้แยกเส้น (R 14.17)", "warn"]
    ]
  },
  {
    icon: "info",
    title: "เปลี่ยน filter และแก้ filter ตัน",
    badge: "ESPGHAN 2018 · ASPEN 2022 · INS 2021",
    cols: ["เรื่อง", "ทำอย่างไร"],
    rows: [
      ["1.2 µm", "เปลี่ยนอย่างน้อยทุก 24 ชม. ถ้า lipid แยกเส้น INS 2021 ให้เปลี่ยน filter ทุก 12 ชม."],
      ["0.2 µm", "ใช้ได้ถึง 96 ชม. เฉพาะเมื่อใช้รุ่นที่กัก endotoxin ได้ และ PN คงตัว ส่วน ASPEN ให้เปลี่ยนพร้อมถุงและสายใหม่ทุกครั้ง"],
      ["Filter ตัน", "หยุด PN ก่อน แล้วส่องดูถุงและสาย ถ้าเห็นตะกอนหรือ lipid แยกชั้น ห้ามใช้ถุงนั้นต่อและแจ้งห้องยา ถ้าไม่เห็นค่อยเปลี่ยน filter อันใหม่ แต่ยังต้องแจ้งห้องยา ถ้าตันซ้ำให้เลิกใช้ถุงนั้น ระวังน้ำตาลต่ำตอนหยุด ห้ามถอด filter แล้วปล่อยให้ PN ไหลต่อ", "crit"],
      ["เลือกรุ่น", "ดูขนาดรู เลือกรุ่นที่ priming volume น้อย ไล่อากาศได้ และคู่มือบอกว่าใช้กับ lipid ได้ ยังไม่เจองานวิจัยที่เทียบยี่ห้อกันโดยตรง"]
    ]
  }
];
const PN_DRUG_FILTER_SOURCES = [
  ["ESPGHAN 2018 Complications", "https://www.espen.org/files/ESPEN-Guidelines/Pediatrics/ESPGHAN_ESPEN_ESPR-guidelines-on-pediatric-parenteral-nutrition-Complications.pdf"],
  ["ESPGHAN 2018 Organisational aspects", "https://www.espen.org/files/ESPEN-Guidelines/Pediatrics/ESPGHAN_ESPEN_ESPR-guidelines-on-pediatric-parenteral-nutrition-Organisational-aspects.pdf"],
  ["ASPEN filter 2022", "https://nutritioncare.org/wp-content/uploads/2025/01/Filter-Shortage-Considerations-2022.pdf"],
  ["Filter: สรุป ASPEN และ INS 2021", "https://dig.pharmacy.uic.edu/faqs/2021-2/august-2021-faqs/what-are-current-recommendations-for-filtering-parenteral-nutrition-pn-admixtures"],
  ["MHRA ceftriaxone กับ Ca", "https://www.gov.uk/drug-safety-update/ceftriaxone-rocephin-incompatible-with-solutions-containing-calcium"],
  ["Review ยากับ PN 2024", "https://pmc.ncbi.nlm.nih.gov/articles/PMC10892144/"],
  ["ANMF ampicillin 2021", "https://www.anmfonline.org/wp-content/uploads/2023/05/Ampicillin_ANMFv3.0_20211014.pdf"],
  ["Wang 2020 Ca กับ glycerophosphate", "https://pubmed.ncbi.nlm.nih.gov/32199865/"],
  ["วิทยานิพนธ์จุฬาฯ 2559 Ca กับ glycerophosphate", "https://digital.car.chula.ac.th/chulaetd/50993"]
];
function PnDrugFilterGuide() {
  const ink = { crit: "var(--crit-ink)", warn: "var(--warn-ink)", ok: "var(--ok)" };
  return /* @__PURE__ */ React.createElement("div", { className: "guidelines-grid" }, PN_DRUG_FILTER_GUIDE.map((t) => /* @__PURE__ */ React.createElement("div", { className: "card", key: t.title, style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("div", { className: "card-h", style: { flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement(Icon, { name: t.icon, size: 14, color: "var(--brand)" }), t.title, /* @__PURE__ */ React.createElement("span", { style: {
    fontSize: 10,
    padding: "1px 7px",
    borderRadius: 999,
    background: "var(--brand-bg)",
    color: "var(--brand-2)",
    fontWeight: 600
  } }, t.badge)), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("table", { className: "tbl", style: { tableLayout: "fixed", fontSize: 13.5, lineHeight: 1.55 } }, /* @__PURE__ */ React.createElement("colgroup", null, /* @__PURE__ */ React.createElement("col", { style: { width: "38%" } }), /* @__PURE__ */ React.createElement("col", null)), /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, t.cols.map((c) => /* @__PURE__ */ React.createElement("th", { key: c, scope: "col" }, c)))), /* @__PURE__ */ React.createElement("tbody", null, t.rows.map(([name, body, level]) => /* @__PURE__ */ React.createElement("tr", { key: name }, /* @__PURE__ */ React.createElement("th", { scope: "row", style: {
    fontWeight: 600,
    fontSize: 13.5,
    textTransform: "none",
    letterSpacing: 0,
    background: "transparent",
    verticalAlign: "top",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    color: ink[level] || "var(--ink)"
  } }, name), /* @__PURE__ */ React.createElement("td", { style: { verticalAlign: "top", whiteSpace: "normal", overflowWrap: "anywhere" } }, body)))))))), /* @__PURE__ */ React.createElement("div", { style: { gridColumn: "1 / -1", fontSize: 12, color: "var(--ink-3)", lineHeight: 1.7 } }, "สรุปไว้อ่านประกอบ ยังไม่ใช่ protocol ของหน่วย ก่อนให้ยาร่วมกับ PN ให้ห้องยาเช็กกับสูตรที่ใช้จริงทุกครั้ง", /* @__PURE__ */ React.createElement("div", null, "แหล่งข้อมูล: CPG 2565 น. 51, 65", PN_DRUG_FILTER_SOURCES.map(([label, url]) => /* @__PURE__ */ React.createElement(React.Fragment, { key: url }, " · ", /* @__PURE__ */ React.createElement("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, label))))));
}
function GuidelinesPanel() {
  const G = D_A.ESPGHAN_TARGETS;
  const [tab, setTab] = React.useState("pn");
  const n = (v) => D_A.displayNum(v);
  const rng = (r) => `${n(r[0])}–${n(r[1])}`;
  const span = (r) => ({ min: n(r[0]), max: n(r[1]) });
  const PN = G.pn, AA = PN.aa.preterm, LIP = PN.lipid, EL = PN.electrolytes, EN = G.en, ADV = G.en.advancement;
  const FD = D_A.FIRST_DAYS_LAST_DOL;
  const Seg = ({ tabs, active, onChange }) => /* @__PURE__ */ React.createElement("div", { className: "seg", style: { marginBottom: 18 } }, tabs.map(
    ([id, label]) => /* @__PURE__ */ React.createElement("button", { key: id, className: active === id ? "on" : "", onClick: () => onChange(id) }, label)
  ));
  const RangeRow = ({ label, min, max, unit, note, highlight }) => /* @__PURE__ */ React.createElement("div", { style: {
    display: "grid",
    gridTemplateColumns: "1.8fr 1fr 1.2fr",
    gap: 8,
    alignItems: "center",
    padding: "7px 0",
    borderBottom: "1px solid var(--line-2)"
  } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 13, color: "var(--ink)", fontWeight: 500 } }, label), note && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)", marginTop: 1 } }, note)), /* @__PURE__ */ React.createElement("div", { className: "num", style: {
    fontWeight: 600,
    fontSize: 13,
    color: highlight ? "var(--brand-2)" : "var(--ink)"
  } }, min, "–", max), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)" } }, unit));
  const SectionHead = ({ children }) => /* @__PURE__ */ React.createElement("div", { className: "sub-h", style: { marginTop: 18 } }, children);
  const Badge = ({ children, color = "var(--brand-bg)", text = "var(--brand-2)" }) => /* @__PURE__ */ React.createElement("span", { style: {
    fontSize: 10,
    padding: "1px 7px",
    borderRadius: 999,
    background: color,
    color: text,
    fontWeight: 600,
    marginLeft: 6
  } }, children);
  const PhaseTable = ({ rows, cols }) => /* @__PURE__ */ React.createElement("div", { style: { overflowX: "auto", marginTop: 8 } }, /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 12 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", { style: { background: "var(--bg-2)" } }, cols.map((c, i) => /* @__PURE__ */ React.createElement("th", { key: i, style: {
    padding: "6px 10px",
    textAlign: i === 0 ? "left" : "center",
    fontWeight: 600,
    color: "var(--ink-3)",
    fontSize: 11,
    letterSpacing: "0.04em",
    borderBottom: "1px solid var(--line)"
  } }, c)))), /* @__PURE__ */ React.createElement("tbody", null, rows.map((r, i) => /* @__PURE__ */ React.createElement("tr", { key: i, style: { borderBottom: "1px solid var(--line-2)", background: i % 2 === 0 ? "var(--surface)" : "var(--bg-2)" } }, r.map((cell, j) => /* @__PURE__ */ React.createElement("td", { key: j, style: {
    padding: "6px 10px",
    textAlign: j === 0 ? "left" : "center",
    fontFamily: j > 0 ? "IBM Plex Mono, monospace" : "inherit",
    fontWeight: j > 0 ? 500 : 400,
    fontSize: j === 0 ? 12 : 12.5
  } }, cell)))))));
  const Rule = ({ level, title, body }) => /* @__PURE__ */ React.createElement("div", { className: `alert-row ${level}`, style: { marginBottom: 6 } }, /* @__PURE__ */ React.createElement("div", { className: "ico" }, level === "crit" ? "!" : "i"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "title" }, title), /* @__PURE__ */ React.createElement("div", { className: "body" }, body)));
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Clinical Guidelines"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "ESPGHAN/ESPEN/ESPR/CSPEN 2018 (PN) · ESPGHAN CoN 2022 (EN) · WHO 2023 · Fenton 2025")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", textAlign: "right" } }, "Quick reference for bedside use", /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("span", { style: { color: "var(--brand)" } }, "Not a substitute for clinical judgment"))), /* @__PURE__ */ React.createElement(
    Seg,
    {
      tabs: [["pn", "PN (ESPGHAN 2018)"], ["en", "EN (ESPGHAN 2022)"], ["who", "WHO 2023"], ["drug", "ยา + Filter"]],
      active: tab,
      onChange: setTab
    }
  ), tab === "pn" && /* @__PURE__ */ React.createElement("div", { className: "guidelines-grid" }, /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Amino Acids", /* @__PURE__ */ React.createElement(Badge, null, "R3.1 LOE 1++ · R3.2 LOE 1+")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(
    RangeRow,
    {
      label: "Day 1 (preterm)",
      ...span(AA.day1.range),
      unit: "g/kg/day",
      note: "Start from birth or ASAP — avoid 'metabolic shock'",
      highlight: true
    }
  ), /* @__PURE__ */ React.createElement(
    RangeRow,
    {
      label: "Day 2+ (preterm)",
      ...span(AA.day2plus.range),
      unit: "g/kg/day",
      note: "Needs non-protein energy ≥65 kcal/kg to utilise AA",
      highlight: true
    }
  ), /* @__PURE__ */ React.createElement(RangeRow, { label: `Above ${n(AA.day2plus.range[1])} g/kg`, min: "—", max: "—", unit: "", note: AA.above35 }), /* @__PURE__ */ React.createElement(
    RangeRow,
    {
      label: "Term stable",
      ...span(PN.aa.term.range),
      unit: "g/kg/day",
      note: `Amino acid alone; the Protein tile counts TPN + feed, ${D_A.TPN_TARGETS.protein(2, 3e3).join("–")} from DOL 2`
    }
  ), /* @__PURE__ */ React.createElement(SectionHead, null, "NeoFeed's DOL 1 bands · early acute, ESPGHAN 2021"), [["Preterm", D_A.EARLY_ACUTE.preterm], ["Term", D_A.EARLY_ACUTE.term]].flatMap(([who, b]) => [
    /* @__PURE__ */ React.createElement(RangeRow, { key: who + "p", label: `${who}, protein`, ...span(b.protein), unit: "g/kg/day" }),
    /* @__PURE__ */ React.createElement(RangeRow, { key: who + "k", label: `${who}, energy (DOL 1–2)`, ...span(b.kcal), unit: "kcal/kg/day" })
  ]), /* @__PURE__ */ React.createElement(SectionHead, null, "Specific AAs"), /* @__PURE__ */ React.createElement(RangeRow, { label: "Cysteine", min: "50", max: "75", unit: "mg/kg/day", note: "Conditionally essential — add to preterm PN" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Glutamine", min: "—", max: "—", unit: "", note: "Do NOT supplement ≤2 yr (LOE 1++, RG A)" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Arginine", min: "—", max: "—", unit: "", note: "May use for NEC prevention (LOE 1-, RG B)" }))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Glucose Infusion Rate (GIR)"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(RangeRow, { label: "Start (preterm)", min: G.pn.gir.preterm.start[0], max: G.pn.gir.preterm.start[1], unit: "mg/kg/min", highlight: true }), /* @__PURE__ */ React.createElement(
    RangeRow,
    {
      label: "Target (preterm)",
      min: G.pn.gir.preterm.target[0],
      max: G.pn.gir.preterm.target[1],
      unit: "mg/kg/min",
      note: "Optimal anabolism without excess lipogenesis",
      highlight: true
    }
  ), /* @__PURE__ */ React.createElement(
    RangeRow,
    {
      label: "Max (all)",
      min: "—",
      max: G.pn.gir.preterm.max,
      unit: "mg/kg/min",
      note: `>${G.pn.gir.preterm.max} → ↑lipogenesis, ↑TG, ↑CO₂, ventilator weaning difficulty`
    }
  ), /* @__PURE__ */ React.createElement(RangeRow, { label: "Advance", min: "+1", max: `+${G.pn.gir.preterm.step}`, unit: "mg/kg/min per day" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Term start", min: G.pn.gir.term.start[0], max: G.pn.gir.term.start[1], unit: "mg/kg/min" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Term target", min: G.pn.gir.term.target[0], max: G.pn.gir.term.target[1], unit: "mg/kg/min" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "NeoFeed's DOL 1 target, preterm", ...span(D_A.EARLY_ACUTE.preterm.gir), unit: "mg/kg/min", note: "Early acute, ESPGHAN 2021" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "NeoFeed's DOL 1 target, term", ...span(D_A.EARLY_ACUTE.term.gir), unit: "mg/kg/min", note: "Early acute, ESPGHAN 2021" }), /* @__PURE__ */ React.createElement(SectionHead, null, "Hyperglycemia management"), /* @__PURE__ */ React.createElement(Rule, { level: "warn", title: `BG >${G.pn.gir.hyperglycemia.threshold1} mg/dL`, body: "Reduce GIR first (step down 1–2 mg/kg/min)" }), /* @__PURE__ */ React.createElement(Rule, { level: "crit", title: `BG >${G.pn.gir.hyperglycemia.threshold2} mg/dL persistent`, body: `Insulin ${G.pn.gir.hyperglycemia.insulin.split(" (")[0]} — only after GIR minimised` }), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", marginTop: 8 } }, "Peripheral IV: max dextrose ", /* @__PURE__ */ React.createElement("strong", null, G.pn.gir.peripheralMaxDex, "%")))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Lipid Emulsion"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(RangeRow, { label: "Start (Day 1–2)", min: n(LIP.start), max: n(D_A.TPN_TARGETS.lipid(1)[1]), unit: "g/kg/day", highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Advance", min: "+0.5", max: `+${n(LIP.step)}`, unit: "g/kg/day per day" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Max", min: "—", max: n(LIP.max), unit: "g/kg/day" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "TG threshold", min: "—", max: n(LIP.tgCutoff), unit: "mg/dL → reduce ILE" }), /* @__PURE__ */ React.createElement("div", { style: {
    marginTop: 10,
    padding: "8px 10px",
    background: "var(--brand-bg)",
    borderRadius: 6,
    fontSize: 11.5,
    color: "var(--ink-2)"
  } }, /* @__PURE__ */ React.createElement("strong", null, "SMOF lipid preferred"), " — composite ILE (soy+MCT+olive+fish oil) reduces PNALD risk vs pure soy-based. Protect all lipid from light."), /* @__PURE__ */ React.createElement("div", { style: {
    marginTop: 8,
    padding: "8px 10px",
    background: "var(--bg-2)",
    borderRadius: 6,
    fontSize: 11.5
  } }, "20% ILE = ", /* @__PURE__ */ React.createElement("strong", { className: "mono" }, n(LIP.kcalPerMl_20pct), " kcal/mL"), " · 1 g fat = ", n(1 / D_A.KCMH_STOCK.smof20.gPerMl), " mL SMOF 20%"))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Ca · P · Mg (PN)", /* @__PURE__ */ React.createElement(Badge, null, "Mihatsch 2018")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(SectionHead, null, "First days, preterm (DOL 1–", FD, ")"), /* @__PURE__ */ React.createElement(RangeRow, { label: "Ca", ...span(EL.ca.dol1), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.ca(1))} mg/kg`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "P", ...span(EL.p.dol1), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.p(1))} mg/kg`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Mg", ...span(EL.mg.dol1), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.mg(1))} mg elemental Mg/kg` }), /* @__PURE__ */ React.createElement(SectionHead, null, "Growing preterm (DOL ", FD + 1, "+)"), /* @__PURE__ */ React.createElement(RangeRow, { label: "Ca", ...span(EL.ca.growing), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.ca(FD + 1))} mg/kg`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "P", ...span(EL.p.growing), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.p(FD + 1))} mg/kg`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Mg", ...span(EL.mg.growing), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.mg(FD + 1))} mg elemental Mg/kg` }), /* @__PURE__ */ React.createElement(SectionHead, null, "Term (born ≥37 wk, >1,500 g)"), /* @__PURE__ */ React.createElement(RangeRow, { label: "Ca", ...span(EL.ca.term), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.ca(1, 3e3))} mg/kg` }), /* @__PURE__ */ React.createElement(RangeRow, { label: "P", ...span(EL.p.term), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.p(1, 3e3))} mg/kg` }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Mg", ...span(EL.mg.term), unit: `mmol/kg/day = ${rng(D_A.TPN_TARGETS.mg(1, 3e3))} mg elemental Mg/kg` }), /* @__PURE__ */ React.createElement(SectionHead, null, "Ca:P ratio"), /* @__PURE__ */ React.createElement(RangeRow, { label: `Molar (PN), DOL 1–${FD}`, ...span(EL.caP_molar.firstDays), unit: `:1 — stable growth: around ${n(EL.caP_molar.growingOptimum)}:1`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: `Mass, preterm DOL 1–${FD}`, ...span(EL.caP_mass.firstDays), unit: ":1 (Ca g / P g)", highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: `Mass, preterm DOL ${FD + 1}+`, ...span(EL.caP_mass.growing), unit: ":1 (Ca g / P g)" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Mass, term", ...span(EL.caP_mass.term), unit: ":1 (Ca g / P g)" }), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8, fontSize: 11, color: "var(--ink-3)" } }, "Use ", /* @__PURE__ */ React.createElement("strong", null, "Glycophos®"), " (organic P) — avoids CaPO₄ precipitation. 1 mL = ", n(D_A.KCMH_STOCK.glycophos.pMgPerMl / D_A.EN_MG_PER_MMOL.p), " mmol P + ", n(D_A.KCMH_STOCK.glycophos.naMeqPerMl), " mmol Na."))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Fluid targets (mL/kg/day) by DOL + birth weight", /* @__PURE__ */ React.createElement(Badge, null, "Fanaroff · Thai CPG 2565")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(
    PhaseTable,
    {
      cols: ["Birth weight", "DOL 1–2", "DOL 3–7", "DOL 8+"],
      rows: [
        ["<750g", PN.fluid.under750],
        ["750–1000g", PN.fluid.from750to1000],
        ["1001–1500g", PN.fluid.from1001to1500],
        [">1500g", PN.fluid.over1500]
      ].map(([label, t]) => [label, ...["d1to2", "d3to7", "d8plus"].map((d) => rng(t[d]))])
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { margin: "6px 0 14px", fontSize: 11, color: "var(--ink-3)" } }, "Fanaroff: the default plan in Step 1 starts at the lower end."), /* @__PURE__ */ React.createElement(
    PhaseTable,
    {
      cols: ["Trend graph band", "DOL 1", "DOL 2", "DOL 3", "DOL 4", "DOL 5", "DOL 6–7", "DOL 8+"],
      rows: [
        ["<750g", 700, 26],
        ["750–999g", 900, 27],
        ["1000g", 1e3, 27],
        ["1001–1500g", 1200, 29],
        [">1500g preterm", 2e3, 34],
        ["Term", 3e3, 38]
      ].map(([label, g, ga]) => [label, ...[1, 2, 3, 4, 5, 6, 8].map((d) => rng(D_A.TARGETS.fluidBand(d, g, g, ga)))])
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8, fontSize: 11, color: "var(--ink-3)" } }, "ELBW in humidified incubator (80–90%): IWL ≈30 mL/kg/day. Open warmer: IWL up to 120 mL/kg/day. Target UO 1–3 mL/kg/hr."))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Electrolytes (mmol/kg/day) by phase", /* @__PURE__ */ React.createElement(Badge, null, "Jochum 2018")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(
    PhaseTable,
    {
      cols: ["Electrolyte", "D1–2", "D3", "D4–5", "D6–7", "D8+", "Notes"],
      rows: [
        // Na and K from ESPGHAN_TARGETS (D1–2, D3, D4–5, D6–7, D8+).
        // Cl and the notes' figures are typed: data.js holds no Cl band.
        ...[
          ["Na — preterm ≤1500g", EL.na.under1500, "Up to 7 with high urinary Na loss"],
          ["Na — preterm >1500g", EL.na.over1500, ""],
          ["Na — term (PMA ≥37 wk)", EL.na.term, "At >1500g; no GA: ≥2500g"]
        ].map(([label, t, note]) => [label, rng(t.d1to2), rng(t.d3), rng(t.d4to5 || t.d4to7), rng(t.d6to7 || t.d4to7), rng(t.stable), note]),
        ...[
          ["K — preterm ≤1500g", EL.k.under1500, "Watch for non-oliguric hyperkalaemia in VLBW"],
          ["K — preterm >1500g", EL.k.over1500, ""],
          ["K — term (PMA ≥37 wk)", EL.k.term, "At >1500g; no GA: ≥2500g"]
        ].map(([label, t, note]) => [label, rng(t.d1to3), rng(t.d1to3), rng(t.d4to5), rng(t.d6to7), rng(t.stable), note]),
        ["Cl — preterm", "0–3", "0–3", "2–5", "2–5", "3–5", "Keep Na+K > Cl by 1–2 mmol/kg to avoid acidosis"]
      ]
    }
  ), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 } }, [
    // The term row from PMA 37 weeks, as Step 5 (znTargetFor, CR-TGT-ZN)
    ["Zn", `${rng(PN.micronutrients.zn.preterm)} preterm · ${n(PN.micronutrients.zn.term[0])} from PMA 37 wk µg/kg/day`],
    ["Fe (preterm)", `${rng(PN.micronutrients.fe.preterm)} µg/kg/day`],
    ["Cu", `${n(PN.micronutrients.cu.preterm)} preterm · ${n(PN.micronutrients.cu.term)} term µg/kg/day`]
  ].map(([l, v]) => /* @__PURE__ */ React.createElement("div", { key: l, style: { background: "var(--bg-2)", borderRadius: 6, padding: "8px 10px" } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.05em" } }, l), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontWeight: 600, fontSize: 13 } }, v)))), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8, fontSize: 11, color: "var(--ink-3)" } }, "Peditrace® ", n(D_A.KCMH_STOCK.peditrace.mlPerKg), " mL/kg/day (maximum ", n(D_A.KCMH_STOCK.peditrace.maxMl), " mL/day) covers Zn, Cu, Se, Mn, I. Vitalipid N Infant: BW ", "<", "2.5 kg → 4 mL/kg · BW ≥2.5 kg → 10 mL/day (lipid bag). Soluvit N: ", n(D_A.KCMH_STOCK.soluvit.mlPerKg), " mL/kg/day (aqueous bag).")))), tab === "en" && /* @__PURE__ */ React.createElement("div", { className: "guidelines-grid" }, /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "milk", size: 14, color: "var(--brand)" }), "Macronutrients", /* @__PURE__ */ React.createElement(Badge, null, "ESPGHAN CoN 2022")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(RangeRow, { label: "Energy", ...span(EN.energy.range), unit: `kcal/kg/day (max ${n(EN.energy.max)} for catch-up)`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Protein", ...span(EN.protein.range), unit: `g/kg/day (max ${n(EN.protein.max)})`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "P:E ratio", ...span(EN.peRatio.range), unit: "g/100 kcal — ensures lean mass" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Fat", ...span(EN.fat.range), unit: "g/kg/day (↑ from 2010)" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "DHA", min: "30", max: "65", unit: "mg/kg/day (↑↑ from 12–30)", highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "ARA", min: "30", max: "100", unit: "mg/kg/day (↑ from 18–42)" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "CHO", ...span(EN.cho.range), unit: "g/kg/day" }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Fluid", min: n(EN.fluid.range[0]), max: "180", unit: `mL/kg/day (target ${n(EN.fluid.target)})` }))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "Minerals + Vitamins", /* @__PURE__ */ React.createElement(Badge, null, "ESPGHAN CoN 2022")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(RangeRow, { label: "Na", ...span(EN.na.range), unit: `mmol/kg/day (up to ${n(EN.na.high)} ELBW)`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "K", ...span(EN.k.range), unit: "mmol/kg/day (↑↑ from 1.7–3.4)", highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Ca", ...span(EN.ca.mgPerKg), unit: `mg/kg/day = ${rng(EN.ca.range)} mmol/kg (↑)`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "P", ...span(EN.p.mgPerKg), unit: `mg/kg/day = ${rng(EN.p.range)} mmol/kg (↑)`, highlight: true }), /* @__PURE__ */ React.createElement(SectionHead, null, "Vitamins + trace (enteral)"), /* @__PURE__ */ React.createElement(RangeRow, { label: "Vitamin D", ...span(EN.vitD.range), unit: `IU/kg/day (per kg, not per day!) · at most ${D_A.displayNum(D_A.VIT_D_MAX_IU_DAY, 0)} IU/day`, highlight: true }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Iron", ...span(EN.fe.range), unit: `mg/kg/day, start at 2 wks (up to ${n(EN.fe.max)})` }), /* @__PURE__ */ React.createElement(RangeRow, { label: "Zinc", ...span(EN.zn.range), unit: "mg/kg/day (↑↑ from 1.1–2)", highlight: true }), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 8, fontSize: 11, color: "var(--ok)", fontWeight: 500, display: "flex", alignItems: "center", gap: 5 } }, /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 13, stroke: 2.2 }), "Key 2022 changes: DHA↑ · K↑ · Ca↑ · P↑ · Zn↑ · Vit D switched to per kg/day"))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "milk", size: 14, color: "var(--brand)" }), "Feeding Advancement Protocol"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { className: "feeding-steps-grid" }, [
    ["1. Start ASAP", `${rng(ADV.mef)} mL/kg/day`, "MEF (trophic)", "Day 1 — even ELBW", "GOR B"],
    ["2. Advance", `+${rng(ADV.step)} mL/kg/day`, "per day", "WHO 2023: up to 30 safe", "Mod certainty"],
    ["3. Fortify", `≥${n(ADV.hmfStart)} mL/kg/day`, "Start HMF", "<32 wk or <1.5 kg on MOM/DHM", "WHO 2023"],
    ["4. Full EN", `≥${n(ADV.fullFeeds)} mL/kg/day`, "Wean PN", `or feeds give ${n(D_A.FULL_EN_NEEDS_FRACTION * 100)}% of enteral energy and protein · switch to EN targets`, "Avery ch 60 · Thai CPG"],
    ["5. Oral feed", "PMA ≥32 wks", "Non-nutritive", "Support breastfeeding", ""]
  ].map(([step, vol, label, note, ref], i) => /* @__PURE__ */ React.createElement("div", { key: i, style: {
    padding: "12px 10px",
    textAlign: "center",
    background: i % 2 === 0 ? "var(--surface)" : "var(--bg-2)"
  } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, fontWeight: 700, color: "var(--brand-2)", marginBottom: 4 } }, step), /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 14, fontWeight: 600, color: "var(--ink)" } }, vol), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-2)", marginTop: 2 } }, label), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--ink-3)", marginTop: 4 } }, note), ref && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--brand)", marginTop: 2 } }, ref)))), /* @__PURE__ */ React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } }, /* @__PURE__ */ React.createElement(
    Rule,
    {
      level: "info",
      title: "No routine gastric residual monitoring",
      body: "Not recommended in stable preterm infants (ESPGHAN 2022 GOR B). Check only if: abdominal distension, tenderness, bilious vomiting, bloody stools."
    }
  ), /* @__PURE__ */ React.createElement(
    Rule,
    {
      level: "info",
      title: "Scheduled feeding preferred",
      body: "q2–3h scheduled feeds for <34 wk, rather than demand feeding — until hospital discharge (WHO 2023, conditional)."
    }
  )), /* @__PURE__ */ React.createElement("div", { style: {
    marginTop: 12,
    padding: "10px 14px",
    background: "var(--brand-bg)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--ink-2)"
  } }, /* @__PURE__ */ React.createElement("strong", null, "Growth targets (ESPGHAN 2022):"), " Weight ≥", rng(EN.growth.weight), " g/kg/day · Length ≥", n(EN.growth.length), " cm/wk · HC ≥", n(EN.growth.hc), " cm/wk")))), tab === "drug" && /* @__PURE__ */ React.createElement(PnDrugFilterGuide, null), tab === "who" && /* @__PURE__ */ React.createElement("div", { className: "guidelines-grid" }, /* @__PURE__ */ React.createElement("div", { className: "card", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14, color: "var(--brand)" }), "WHO 2023 Preterm Feeding — New & Changed Recommendations"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, [
    {
      level: "crit",
      title: "Ca/P supplementation: NOT recommended",
      body: "Changed from 2015 — routine Ca/P supplement for formula-fed preterm/LBW no longer recommended (insufficient evidence)."
    },
    {
      level: "info",
      title: "Early enteral feeding from Day 1 (Strong, Moderate certainty)",
      body: "All preterm/LBW including <32 wk and <1.5 kg. Clinically stable or not. Base on clinical judgment for unstable infants."
    },
    {
      level: "info",
      title: "Feed advancement: up to 30 mL/kg/day (Conditional, Moderate certainty)",
      body: "All trials compared fast (30–40 mL/kg/day) vs slow (10–25). Fast advancement: ↓ time to regain BW, ↓ LOS. No ↑ NEC."
    },
    // The start threshold used to read "EN ≥100 mL/kg/day" here while
    // the EN tab and EN_DB both said ≥40, each citing WHO 2023
    // (review F5). NeoFeed's own value is the one shown below —
    // ESPGHAN_TARGETS.en.advancement.hmfStart.
    {
      level: "info",
      title: "HMF: conditionally recommended for <32 wk or <1.5 kg on MOM/DHM",
      body: `Use commercially available multicomponent HMF formulated for preterm infants. Start threshold: NeoFeed uses ≥${D_A.ESPGHAN_TARGETS.en.advancement.hmfStart} mL/kg/day (unit protocol — confirm locally).`
    },
    {
      level: "info",
      title: "Iron: 2–4 mg/kg/day (Strong, Moderate certainty)",
      body: "For human milk-fed preterm/LBW not receiving iron from another source. Start when EN established."
    },
    {
      level: "info",
      title: "Zinc: 1–3 mg/kg/day (Conditional, Low certainty)",
      body: "For human milk-fed preterm/LBW. Initiate when EN established."
    },
    {
      level: "info",
      title: "Vitamin D: 400–800 IU/day (Conditional, Low certainty)",
      body: "For human milk-fed preterm/LBW. Note: WHO says per day (not per kg as ESPGHAN 2022). Use clinical judgment."
    },
    {
      level: "warn",
      title: "Scheduled feeds q2–3h preferred over demand (Conditional, Low certainty)",
      body: "For <34 wk in health facilities until discharge. Balance with nurturing/responsive caregiving."
    },
    {
      level: "info",
      title: "Probiotics: conditionally recommended for <32 wk on human milk",
      body: "Moderate certainty for ↓ mortality, NEC, invasive infection. Use only regulatory-approved formulations."
    }
  ].map((a, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: `alert-row ${a.level}`, style: { marginBottom: 8 } }, /* @__PURE__ */ React.createElement("div", { className: "ico" }, a.level === "crit" ? "!" : a.level === "warn" ? "!" : "i"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "title" }, a.title), /* @__PURE__ */ React.createElement("div", { className: "body" }, a.body)))))), /* @__PURE__ */ React.createElement("div", { className: "card", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14, color: "var(--brand)" }), "ESPGHAN 2022 vs 2010 — Key numeric changes"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(
    PhaseTable,
    {
      cols: ["Nutrient", "ESPGHAN 2010", "ESPGHAN 2022", "Change", "Unit"],
      rows: [
        // The 2022 column reads ESPGHAN_TARGETS.en (DHA and ARA are
        // only in EN.fat.note's text). The 2010 column is typed: data.js
        // holds no 2010 figure as a number (a few sit in a note's text).
        ["Energy", "110–135", `${rng(EN.energy.range)} (max ${n(EN.energy.max)})`, "↑ upper", "kcal/kg/day"],
        ["Protein", "3.5–4.5", `${rng(EN.protein.range)} (max ${n(EN.protein.max)})`, "Quality focus", "g/kg/day"],
        ["Fat", "4.8–6.6", rng(EN.fat.range), "↑↑ upper", "g/kg/day"],
        ["DHA", "12–30", "30–65", "↑↑", "mg/kg/day"],
        ["ARA", "18–42", "30–100", "↑", "mg/kg/day"],
        ["Na", "3–5", `${rng(EN.na.range)} (–${n(EN.na.high)})`, "↑ upper range", "mmol/kg/day"],
        ["K", "1.7–3.4", rng(EN.k.range), "↑↑ both ends", "mmol/kg/day"],
        ["Ca", "3–3.5 mmol", `${rng(EN.ca.range)} mmol`, "↑ upper", "mmol/kg/day"],
        ["P", "1.9–2.9 mmol", `${rng(EN.p.range)} mmol`, "↑", "mmol/kg/day"],
        ["Vitamin D", "800–1000 IU/day", `${rng(EN.vitD.range)} IU/kg/day`, "Per kg now!", "IU"],
        ["Iron", "2–3 mg/kg", `${rng(EN.fe.range)} (up to ${n(EN.fe.max)})`, "≈same", "mg/kg/day"],
        ["Zinc", "1.1–2", rng(EN.zn.range), "↑↑", "mg/kg/day"]
      ]
    }
  )))));
}
function FormulasPanel() {
  const DB = D_A.EN_DB;
  const groups = [
    { label: "Breast Milk", keys: ["BM_20", "DONOR_BM", "BM_HMF_24", "BM_PFP_22", "BM_PFP_24", "BM_PFP_27"] },
    { label: "HiQ LF (Dumex)", keys: ["HIQLF_20", "HIQLF_22", "HIQLF_24", "HIQLF_26", "HIQLF_27", "HIQLF_30", "HIQLF_35", "HIQLF_40"] },
    { label: "Enfalac LF (MJN)", keys: ["ENFALAC_20", "ENFALAC_22", "ENFALAC_24", "ENFALAC_26", "ENFALAC_27", "ENFALAC_30", "ENFALAC_35", "ENFALAC_40"] },
    // Extensively hydrolysed (Pp, 2026-11-24): Chula Tables 13 and 14.
    { label: "Hydrolysed formula", keys: ["NUTRAMIGEN_20", "HIQPEPTI_GASTRO_20", "HIQPEPTI_GASTRO_22", "HIQPEPTI_GASTRO_24", "HIQPEPTI_GASTRO_27"] },
    // Grouped as the calculator's feed list. Pre Nan is a preterm formula
    // (nutrition unit, 2026-10-25); it had a post-discharge group of its own
    // from 2026-09-28 until then.
    { label: "Preterm formula", keys: ["BM_PF_20", "BM_PF_22", "BM_PF_24", "BM_PF_26", "BM_PF_27", "ENFALAC_PREM_20", "FBM_PF_22", "ENFALAC_PREM_24", "ENFALAC_PREM_26", "ENFALAC_PREM_27", "PRENAN_20", "PRENAN_22", "PRENAN_24", "PRENAN_26", "PRENAN_27", "HIQLBW_20", "HIQLBW_22", "FBM_PF_24", "HIQLBW_26", "HIQLBW_27"] },
    { label: "High-energy / Mixed", keys: ["FBM_INF_MIX", "INFATRINI_30"] }
  ];
  const cols = ["Formula", "kcal", "Protein", "Fat", "Na", "K", "Ca", "P", "Osm", "LF?", "Note"];
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Formula + Feed Reference"), /* @__PURE__ */ React.createElement("div", { className: "sub" }, "KCMH NICU formulary · per 100 mL prepared formula")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)" } }, "Units: kcal · g · mmol (Na/K) · mg (Ca/P)")), groups.map(({ label, keys }) => /* @__PURE__ */ React.createElement("div", { key: label, className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "milk", size: 14, color: "var(--brand)" }), label), /* @__PURE__ */ React.createElement("div", { style: { overflowX: "auto" } }, /* @__PURE__ */ React.createElement("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", { style: { background: "var(--bg-2)" } }, ["Formula", "kcal/100mL", "Protein g", "Fat g", "Na mmol", "K mmol", "Ca mg", "P mg", "Osm", "LF", "Note"].map((h, i) => /* @__PURE__ */ React.createElement("th", { key: i, style: {
    padding: "7px 10px",
    textAlign: i === 0 ? "left" : "center",
    fontWeight: 600,
    color: "var(--ink-3)",
    fontSize: 11,
    borderBottom: "1px solid var(--line)",
    whiteSpace: "nowrap"
  } }, h)))), /* @__PURE__ */ React.createElement("tbody", null, keys.filter((k) => DB[k]).map((k, i) => {
    const f = DB[k];
    return /* @__PURE__ */ React.createElement("tr", { key: k, style: {
      borderBottom: "1px solid var(--line-2)",
      background: i % 2 === 0 ? "var(--surface)" : "var(--bg-2)"
    } }, /* @__PURE__ */ React.createElement("td", { style: { padding: "7px 10px", color: "var(--ink)", maxWidth: 180, minWidth: 130 } }, (() => {
      const m = f.label.match(/^(.*?)\s*\((.+)\)$/);
      if (!m) return /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 500 } }, f.label);
      return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 13 } }, m[1]), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 1 } }, "(", m[2], ")"));
    })()), [[f.kcal, 1], [f.pro, 2], [f.fat, 2], [f.na, 2], [f.k, 2], [f.ca, 1], [f.p, 1]].map(([v, d], j) => /* @__PURE__ */ React.createElement("td", { key: j, className: "num", style: {
      padding: "7px 10px",
      textAlign: "center",
      fontWeight: 500,
      fontSize: 12.5
    } }, D_A.displayNum(v, d))), /* @__PURE__ */ React.createElement("td", { className: "num", style: { padding: "7px 10px", textAlign: "center", fontSize: 12 } }, D_A.displayNum(f.osm, 0)), /* @__PURE__ */ React.createElement("td", { style: { padding: "7px 10px", textAlign: "center", fontSize: 12 } }, /* @__PURE__ */ React.createElement("span", { style: { color: f.lf ? "var(--ok)" : "var(--ink-3)", display: "inline-flex" } }, f.lf ? /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 15, stroke: 2.2 }) : "—")), /* @__PURE__ */ React.createElement("td", { style: {
      padding: "7px 10px",
      fontSize: 11,
      color: "var(--ink-3)",
      maxWidth: 200,
      wordBreak: "break-word"
    } }, f.note || "", /* @__PURE__ */ React.createElement("div", { style: { marginTop: f.note ? 3 : 0 } }, f.unsourced ? "No source" : `Source: ${f.source}`)));
  })))))));
}
function toastHost() {
  let host = document.getElementById("toast-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "toast-host";
    document.body.appendChild(host);
  }
  return host;
}
function showToast(msg, type = "ok") {
  const host = toastHost();
  const t = document.createElement("div");
  const bg = type === "error" ? "oklch(38% 0.15 20)" : "oklch(26% 0.035 203)";
  const prefix = type === "error" ? "⚠ " : type === "info" ? "" : "✓ ";
  const dur = type === "error" ? 4200 : type === "info" ? 2e3 : 2400;
  const toastBottom = getComputedStyle(document.documentElement).getPropertyValue("--toast-bottom").trim() || "24px";
  t.style.cssText = `position:fixed;bottom:${toastBottom};left:50%;transform:translateX(-50%) translateY(10px);background:${bg};color:#fff;padding:10px 16px;border-radius:8px;font-size:13px;box-shadow:0 8px 28px oklch(25% 0.02 205 / .28);z-index:80;font-family:'IBM Plex Sans',sans-serif;opacity:0;transition:opacity .18s ease,transform .18s ease;max-width:90vw;text-align:center;`;
  t.textContent = prefix + msg;
  host.appendChild(t);
  requestAnimationFrame(() => {
    t.style.opacity = "1";
    t.style.transform = "translateX(-50%) translateY(0)";
  });
  setTimeout(() => {
    t.style.opacity = "0";
    t.style.transform = "translateX(-50%) translateY(4px)";
  }, dur);
  setTimeout(() => {
    if (host.contains(t)) host.removeChild(t);
  }, dur + 250);
}
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "k") {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent("__open_picker"));
  }
});
ReactDOM.createRoot(document.getElementById("root")).render(/* @__PURE__ */ React.createElement(ViewErrorBoundary, { variant: "root" }, /* @__PURE__ */ React.createElement(AppRoot, null)));
