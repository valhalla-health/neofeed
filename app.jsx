// ============================================================
// NeoFeed — App shell
// ============================================================
const D_A = window.NEOFEED_DATA;

// First displayable character: skip Thai leading vowels (เ แ โ ใ ไ), return first consonant/letter
const THAI_LEAD = new Set(['เ','แ','โ','ใ','ไ']);
function firstChar(str) {
  if (!str) return "?";
  for (const ch of str) { if (!THAI_LEAD.has(ch)) return ch.toUpperCase(); }
  return str[0].toUpperCase();
}

// ── Config (set in NeoFeed.html window.NEOFEED_* — do NOT hardcode here) ──────
const GAS_URL  = window.NEOFEED_GAS_URL || "";
const GAS_ON   = GAS_URL.length > 10;

// ── The one GAS transport ─────────────────────────────────────
// Every request to Apps Script goes through here (2026-09-17 review, UP-S8).
// Until then each call site did its own bare fetch with no timeout at all, so
// a request Apps Script never answered left a login spinner, a Save button or
// a heartbeat hanging for as long as the tab stayed open. It also parsed the
// reply with a bare `res.json()`, and Apps Script answers quota errors and
// outages with an HTML page — which surfaced as "Unexpected token '<'" on the
// login screen, or as nothing at all.
//
// Resolves to the parsed JSON body. Rejects with a GasRequestError whose
// `kind` says what went wrong, because the caller must react differently:
//   offline     — the browser says there is no network, so nothing was sent.
//   network     — the request failed in transit. For a WRITE the result is
//                 UNKNOWN: the connection can drop after the request left.
//   timeout     — no answer within GAS_TIMEOUT_MS. Unknown for a write:
//                 Apps Script may still be executing it.
//   badResponse — an answer that is not JSON (an HTML error page). Also
//                 unknown for a write: the page can come back after the
//                 script already ran.
// `res.json()` rather than `res.text()` + JSON.parse, deliberately: the test
// harnesses' fetch doubles implement json() only.
const GAS_TIMEOUT_MS = 45000;
class GasRequestError extends Error {
  constructor(kind, message) { super(message); this.name = "GasRequestError"; this.kind = kind; }
}
function gasErrorText(kind) {
  return kind === "timeout"     ? `เซิร์ฟเวอร์ไม่ตอบกลับภายใน ${GAS_TIMEOUT_MS / 1000} วินาที`
       : kind === "badResponse" ? "เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ (อาจกำลังปรับปรุงหรือใช้งานเกินโควตา)"
       : kind === "offline"     ? "อุปกรณ์นี้ออฟไลน์อยู่"
       : "ตรวจสอบการเชื่อมต่อ";
}
function gasRequest(body, { timeoutMs = GAS_TIMEOUT_MS } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return Promise.reject(new GasRequestError("offline", gasErrorText("offline")));
  }
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer = null;
  // The race, not only the abort signal, is what enforces the deadline: a
  // response whose headers arrived but whose body never finishes is not
  // something every fetch implementation aborts cleanly.
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try { ctrl && ctrl.abort(); } catch {}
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
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new GasRequestError("timeout", gasErrorText("timeout"));
      throw new GasRequestError("network", gasErrorText("network"));
    }
    let data;
    try { data = await res.json(); }
    catch { throw new GasRequestError("badResponse", gasErrorText("badResponse")); }
    if (!data || typeof data !== "object") throw new GasRequestError("badResponse", gasErrorText("badResponse"));
    return data;
  })();
  return Promise.race([run, deadline]).finally(() => clearTimeout(timer));
}

// ── The test area: "อื่นๆ" (Pp, 2026-11-14) ─────────────────────
// A patient registered with no bed is a TEST patient (D_A.isTestSession). Its
// record, orders, I/O and weights live here, in this browser's localStorage,
// and never reach the backend: every write handler takes its local branch for
// a TEST- id, and writeGAS refuses one outright as the last line. A sync from
// the server replaces only the server's patients, so the test ones stay.
const TEST_BLOCKED_MSG = "คนไข้ทดสอบไม่บันทึกเข้าระบบ";
const TEST_MOVE_MSG = "คนไข้ทดสอบย้ายเข้าเตียงจริงไม่ได้ ถ้าเป็นคนไข้จริงให้เปิด New session ใหม่พร้อมเลือกเตียง";
const READ_ONLY_OTHER_MSG = "ผู้ป่วยรายนี้ยังไม่มีเตียงในระบบ บันทึกไม่ได้ ย้ายเข้าเตียงจริงก่อน";
// The id a locally saved row keeps. Not "local_tmp_…": log.jsx and the
// Calculator read /^(local_)?tmp_/ as "still saving", so such a row could never
// be opened again, and a test patient's orders live on local ids for good.
const localEntryId = (tempId) => "local_" + String(tempId).replace(/^tmp_/, "");
const onlyTestKeys = (map) => Object.fromEntries(
  Object.entries(map || {}).filter(([k]) => D_A.isTestSession(k)));
// The store belongs to the account that wrote it (Vera, 2026-11-14): a session
// can end with no logout (expiry, a closed tab), so another account signing in
// on the same PC deletes it rather than reading it.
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
    if (!D_A.TEST_AREA_OPEN) return empty;   // closed: left on the device, not shown
    return {
      patients: raw.patients.filter(x => x && D_A.isTestSession(x.sessionId)),
      log: D_A.normalizeLogMap(onlyTestKeys(raw.log)),
      nursing: D_A.normalizeNursingMap(onlyTestKeys(raw.nursing)),
    };
  } catch { return empty; }
}
function saveTestStore(email, patients, log, nursing) {
  if (!email || !D_A.TEST_AREA_OPEN) return;
  try {
    const tests = patients.filter(x => D_A.isTestSession(x.sessionId));
    // No test patient, no key: nothing left behind for the next account.
    if (!tests.length) { localStorage.removeItem(D_A.TEST_STORE_KEY); return; }
    localStorage.setItem(D_A.TEST_STORE_KEY, JSON.stringify({
      owner: email, patients: tests,
      log: onlyTestKeys(log), nursing: onlyTestKeys(nursing) }));
  } catch { /* storage blocked or full: the test patients last this tab only */ }
}

// ── Sex, as the Fenton chart needs it ─────────────────────────
// FENTON_WEIGHT/LENGTH/HC are keyed "boys"/"girls", and a Patient_Registry
// cell typed by hand ("M", "Female", "ชาย") matched neither: the Growth chart
// read FENTON_WEIGHT["M"] → undefined and took the whole app down (there is no
// error boundary), while the patient strip called that infant Female (review
// UP-S4). Normalised once, at the point records enter client state; anything
// still unrecognised is left as it is so the chart and the edit form can say
// so rather than guess.
const SEX_ALIASES = {
  boys: "boys", boy: "boys", m: "boys", male: "boys", "ชาย": "boys",
  girls: "girls", girl: "girls", f: "girls", female: "girls", "หญิง": "girls",
};
function normalizeSex(v) {
  const k = String(v == null ? "" : v).trim().toLowerCase();
  return SEX_ALIASES[k] || (v == null ? "" : v);
}

// ── Session length (Pp, 2026-12-18) ───────────────────────────────
// There is no idle logout any more: a sign-in lasts 3 days on the same device,
// whatever the activity, then the server asks for a fresh login (it answers
// reason "SessionMaxAge"; gas-backend.gs SESSION_MAX_AGE_MS). It replaces the
// 30-minute idle logout and 12 h cap of 2026-09-17 (UP-S13 / SEC-F1 / SEC-B9),
// and the session token now lives in localStorage so it survives closing the tab.
// A second Back on the ward gate within this leaves the app (app.jsx goBack).
const EXIT_WINDOW_MS = 2000;
// What the login screen says after a session ended without the user asking.
// Unsaved calculator work survives all of them: calculator.jsx autosaves it as a
// draft on every edit, and none of these paths clears neofeed_draft_*.
const SESSION_NOTICES = {
  // One account, one device: a later sign-in elsewhere replaced this one.
  elsewhere: { kind: "elsewhere", title: "บัญชีนี้เข้าสู่ระบบจากอุปกรณ์อื่นแล้ว จึงออกจากระบบที่เครื่องนี้",
               body: "งานที่ยังไม่บันทึกถูกเก็บเป็นร่างไว้ — ถ้าไม่ใช่คุณที่เข้า ให้แจ้งผู้ดูแล (บัญชีที่ใช้รหัสผ่านให้เปลี่ยนรหัสผ่านด้วย)" },
  expired: { kind: "expired", title: "เซสชันหมดอายุ — งานที่ยังไม่บันทึกถูกเก็บเป็นร่าง",
             body: "กรุณาเข้าสู่ระบบใหม่" },
  // gas-backend.gs's absolute 3-day cap answers Unauthorized with
  // reason "SessionMaxAge" — same logout, but "expired" would read as a fault.
  maxAge:  { kind: "maxAge",  title: "เซสชันครบ 3 วัน — กรุณาเข้าสู่ระบบใหม่",
             body: "งานที่ยังไม่บันทึกถูกเก็บเป็นร่าง" },
  // The sync answered Forbidden: only a pharmacy role gets that from
  // getActivePatients (an admin changed the role, or a pharmacy session was
  // restored). The words the sign-in refusal uses.
  pharmacy: { kind: "expired", title: "บัญชีนี้เป็นบัญชีเภสัช ใช้กับหน้าห้อง TPN เท่านั้น",
              body: "ออกจากระบบแล้ว" },
};
const unauthorizedReason = (data) => {
  const r = data && data.reason;
  return r === "SessionMaxAge" ? "maxAge" : r === "SignedInElsewhere" ? "elsewhere" : "expired";
};

// The backend's retryable refusals (added 2026-09-17; an older server never
// sends a `code`, so every branch on it is additive):
//   ServiceUnavailable — a Google service failed during auth. The session is
//                        fine: never a logout.
//   Busy               — the script lock timed out, so the write did NOT
//                        happen. Safe to retry, unlike a timeout.
//   SchemaMismatch     — the sheet's columns drifted; saves are refused. The
//                        message is the server's, shown verbatim.
//   DuplicateDate      — a create for a date that already has an entry; the
//                        reply names the existing entryId.
// The duplicate-date refusal predates `code`, so its message is matched too:
// the live server that ships before this client says only that.
const DUPLICATE_DATE_RE = /มีบันทึกของผู้ป่วยรายนี้ในวันที่/;
const isDuplicateDate = (res) => res && (res.code === "DuplicateDate" || DUPLICATE_DATE_RE.test(String(res.error || "")));

// ── Alert acknowledgment — per-device (localStorage), shared key scheme
// between the AlertCenter page and the App-level badge count so both agree
// on what's still "active" after a doctor acknowledges something on rounds.
const ackKey = (id, dol) => `${id}:${dol}`;
const readAckedMap = (sessionId) => {
  try { return JSON.parse(localStorage.getItem(`neofeed_acked_${sessionId}`)) || {}; }
  catch { return {}; }
};
// An alert may name its own acknowledge key (`ack`) when "the same finding" is
// not "the same id on the same DOL" — see weight-stale in computeAlerts.
const alertAckKey = (a) => a.ack || ackKey(a.id, a.dol);

// Was this saved order a parenteral one? calculator.jsx writes "TPN central" /
// "TPN peripheral" whenever the bag has volume and "Enteral only" / "NPO" when
// it has none; older rows carry free text such as "TPN + EBM 25 mL/kg" or
// "Full EN 135 mL/kg". A row with no route cannot say, and counts as
// parenteral — the reading that keeps a reminder rather than drops one.
const isParenteralEntry = (e) => {
  const route = String(e?.route ?? "").trim();
  return !route || /\bT?PN\b/i.test(route);
};

// Return only an entry strictly earlier than the intended order date. This is
// important for back-filling: the most recent row overall may be from the
// future relative to the clinical day being documented.
// A draft is not yesterday's order: never prefill from it or diff against it.
// The rule lives in data.js since 2026-11-01, so the ward's Print order list
// reads the same previous order (D.orderPrints).
function previousLogEntry(entries, targetDate) {
  return D_A.previousFinalEntry(entries, targetDate);
}

// Single source of truth for "what alerts does this patient currently have" —
// used by the AlertCenter page, the nav-rail/bottom-nav badge count, and the
// admin dashboard's "Active alerts" tile. Previously each of those three had
// its own hand-rolled copy of this logic and they drifted (e.g. the badge
// never counted the electrolyte-audit reminder that the page always shows),
// so the badge silently under-counted what the Alerts page displayed.
const RULE_SET_UNKNOWN_TEXT = "ข้อมูลที่บันทึกไว้ยังอยู่ครบ รีเฟรชหน้าก่อน ถ้ายังขึ้นแบบนี้ ให้สั่ง TPN บนกระดาษแล้วแจ้ง admin";
function computeAlerts(patient, allEntries) {
  // Nobody can act on an alert about an infant who has left the unit: the last
  // order is no longer running, and "weight >7 days overdue" only ever grows
  // after discharge. A discharged session still raised its full list here, and
  // the admin tile summed it with the ward's (2026-09-23 review). It raises
  // nothing now — the same "still here" test the bed guard uses.
  if (!D_A.isOnUnit(patient)) return [];
  // Every band below is a newborn one. A record of a rule set this release does not hold
  // is not graded on them; it says so, in red, so its tile never reads as clear.
  // An older child of สก. (data.js isOlderChild) is registered and not ordered for. It raises nothing: every
  // patient page already says its TPN is written on paper (RuleSetUnknownCard), and an amber line nobody can
  // clear, on every older child of a ward, would teach the ward to pass over the Alerts badge (dev local, 2026-12-29).
  if (D_A.isOlderChild(patient)) return [];
  if (!D_A.ruleSetKnown(patient)) {
    return [{ id: "rule-set-unknown", level: "crit", title: "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้",
      body: RULE_SET_UNKNOWN_TEXT, dol: D_A.liveDol(patient), ref: "NeoFeed" }];
  }
  const alerts = [];
  // Drafts are half-typed orders, not what the infant received (D.isDraftEntry).
  const entries = D_A.finalEntries(allEntries);
  const last = entries[entries.length - 1];
  if (last) {
    // Route-aware targets — the same switch log.jsx's pickTarget() uses.
    // Full EN (D_A.isFullEn: 120 mL/kg/d, or 75 % of the enteral energy and
    // protein needs; CR-U-SWITCH) means full feeds, so the ESPGHAN 2022 enteral
    // targets apply; below that this is still a PN prescription and the 2018
    // parenteral targets do. D_A.TARGETS.protein/kcal are NOT safe here: they
    // return the enteral values unconditionally once dol > 7, which told a
    // PN-fed infant to exceed the 3.5 g/kg/d parenteral amino acid ceiling
    // while citing ESPGHAN 2018 — the guideline that sets that ceiling.
    // Legacy rows predate enVolPerKg and fall to the parenteral branch, which
    // is both pickTarget's default and the safer of the two.
    // Full EN never counts a MEN feed (Pp, 2026-11-10; D_A.isFullEn).
    const isEN  = D_A.isFullEn(last);
    const RT    = D_A.ruleTablesFor(patient);   // the patient's rule set's bands (data.js ruleTablesFor)
    const T     = isEN ? RT.ENTERAL_TARGETS : RT.TPN_TARGETS;
    const src   = isEN ? "ESPGHAN 2022" : "ESPGHAN 2018";
    const route = isEN ? "enteral" : "parenteral";
    // DOL re-derived from the row's own date, never read off the stored `dol`
    // column (D_A.entryDol — the same rule log.jsx's pickTarget and table
    // already follow). The stored column is a snapshot from when the row was
    // written: a row saved before the patient had an admission date froze
    // DOL 1 into itself, which here picked the DOL-1 parenteral bands
    // (protein 1.5–2.5, kcal 45–55) for an infant a week into its admission —
    // so a genuinely under-fed baby read as on target and never alerted.
    const lastDol = D_A.entryDol(patient, last);
    const lastWt = last.weight || patient?.bw || 1000;
    const tGir  = RT.TARGETS.gir();
    const tPro  = isEN ? T.protein() : T.protein(lastDol, lastWt, patient?.bw, patient?.ga);
    // A term infant's parenteral band joins the CPG's with the unit's 3.5, so it is not ESPGHAN's (Pp, 2026-12-25).
    const srcPro = !isEN && D_A.bornTerm(lastWt, patient?.bw, patient?.ga) ? "Thai CPG 2565 · Pp, 2026-12-25" : src;
    const tKcal = isEN ? T.kcal()    : T.kcal(lastDol, lastWt, patient?.bw, patient?.ga);
    // A term infant's parenteral energy rows are Moltu's (ESPGHAN 2021), not Joosten's (Pp, 2026-12-25).
    const srcKcal = !isEN && D_A.bornTerm(lastWt, patient?.bw, patient?.ga) ? "ESPGHAN 2021" : src;
    // ── GIR: graded by D_A.girStatus, the same call the Calculator makes ──
    // This page used to grade it here, with its own rule (`> tGir[1]`), so a
    // logged GIR of 12.5 was the Calculator's amber "off target" on the order
    // it came from and this page's red "critically high" on the alert list,
    // with nothing to tell a nurse which screen to believe (2026-09-23). Two
    // copies of one threshold is the defect; the threshold itself was never in
    // dispute, and now there is only one.
    //
    // Every figure below goes through displayNum. They are floating-point
    // results read off a stored row, and this page printed them raw — "Logged
    // GIR 7.206498951781971 mg/kg/min" at the bedside. Nothing rounds a row at
    // write time, so displayNum here is the only guard between a stored float
    // and the bedside — keep every figure below going through it.
    const nA = (v, d = 1) => D_A.displayNum(v, d);
    const girS = D_A.girStatus(last.gir);
    if (girS === "crit") alerts.push({ id: "gir-high", level: "crit", title: "GIR critically high", body: `Logged GIR ${nA(last.gir, 2)} mg/kg/min — above the ${D_A.GIR_HARD_HI} hard limit; reduce dextrose concentration.`, dol: lastDol, ref: "ESPGHAN 2018" });else
    // A low GIR is not raised while feeds are above half the day's fluid
    // (D_A.girLowExemptByFeeds; Pp, 2026-12-04), as on TPN ทั้งหอ.
    if (girS === "warn" && !(last.gir < tGir[0] && D_A.girLowExemptByFeeds(last))) alerts.push({ id: "gir-off", level: "warn", title: "GIR off target", body: `Logged GIR ${nA(last.gir, 2)} mg/kg/min — aim ${tGir[0]}–${tGir[1]} mg/kg/min.`, dol: lastDol, ref: "ESPGHAN 2018" });
    if (last.pro < tPro[0] && lastDol > 2) alerts.push({ id: "protein-low", level: "warn", title: "Protein below DOL target", body: `${nA(last.pro, 2)} g/kg/d on DOL ${lastDol} — target ${tPro[0]}–${tPro[1]} g/kg/d (${srcPro}, ${route}).`, dol: lastDol, ref: srcPro });
    if (last.kcal < tKcal[0] && lastDol > 4) alerts.push({ id: "kcal-low", level: "warn", title: "Energy below growth target", body: `${nA(last.kcal, 1)} kcal/kg/d — target ${tKcal[0]}–${tKcal[1]} kcal/kg/d for DOL ${lastDol} (${srcKcal}, ${route}).`, dol: lastDol, ref: srcKcal });
  }

  // ── Growth velocity (D_A.growthVelocity) ────────────────────────────────
  // The rule used to be "first and last of the past seven weight rows, graded
  // against ≥15 g/kg/d", unconditionally. That fired "critically low" on every
  // normal infant through the physiological weight loss of its first week, and
  // applied a PRETERM target past 42 weeks PMA where the Fenton reference this
  // app carries has already stopped. Both states are now reported rather than
  // alarmed on — an info line saying why no velocity is being graded is worth
  // more than a red one that is wrong (2026-09-23). See data.js growthVelocity.
  const gv = D_A.growthVelocity(patient, entries);
  if (gv.status === "critical" || gv.status === "low") {
    alerts.push({
      id: "growth-velocity",
      level: gv.status === "critical" ? "crit" : "warn",
      title: gv.status === "critical" ? "Growth velocity critically low" : "Growth velocity below target",
      body: `${D_A.displayNum(gv.vel, 1)} g/kg/d (${D_A.displayNum(gv.gPerDay, 0)} g/day) over ${gv.days} d (DOL ${gv.from.dol}→${gv.to.dol}, measured from the regain of birth weight) — target ${gv.target} (ESPGHAN 2022 ≥17–20 for catch-up).`,
      dol: gv.to.dol, ref: "ESPGHAN 2022"
    });
  } else if (gv.status === "belowBirthWeight") {
    // Back under birth weight within GROWTH_VEL_MIN_DAYS of rising above it:
    // too short a span for a g/kg/d figure, but still critical (Pp, 2026-12-21).
    alerts.push({
      // Its own id: sharing "growth-velocity" would share the acknowledge key
      // growth-velocity:<dol>, so an acknowledged "low" could hide it (Vera).
      id: "growth-below-bw", level: "crit",
      title: "Weight back below birth weight",
      body: gv.reason, dol: gv.to?.dol, ref: "ESPGHAN 2022"
    });
  } else if (gv.status === "notRegained") {
    // Not yet ABOVE birth weight past DOL 14. That includes an infant sitting
    // exactly at it, which is not "not regained" in the usual sense, so it gets
    // its own title (data.js growthVelocity, point 3; 2026-09-24).
    alerts.push({
      id: "growth-regain", level: "warn",
      title: gv.atBirthWeight ? "Weight not above birth weight" : "Birth weight not regained",
      body: gv.reason, dol: gv.to?.dol, ref: "ESPGHAN 2022"
    });
  } else if (gv.status === "physiologicalLoss" || gv.status === "beyondReference") {
    alerts.push({
      id: `growth-${gv.status}`, level: "info",
      title: gv.status === "physiologicalLoss" ? "Growth velocity — not yet assessable" : "Growth velocity — beyond the Fenton reference",
      body: gv.reason, dol: gv.to?.dol, ref: "ESPGHAN 2022"
    });
  }

  // Stale weight: warn when no weight in 3+ days — the same current weight
  // every screen shows (D_A.currentWeight with the log). A ward that records
  // the weight in the daily order rather than on the growth chart used to get
  // "Weight measurement >7 days overdue", in red, on an infant weighed that
  // morning: this alert could only see patient.weights[] (2026-09-23).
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
        dol: todaysDol, ref: "ESPGHAN 2022",
        // Acknowledged per missing weight and per level, not per calendar day.
        // Keyed on today's DOL, an acknowledged caution came back every morning
        // with nothing new to say (alarm fatigue, 2026-09-24). Now it comes back
        // when it escalates past 7 days, and a new weight clears it outright.
        ack: ackKey(`weight-stale-${level}`, lastWtEntry.dol),
      });
    }
  }

  // Standing protocol reminder — NOT a computed finding. NeoFeed stores no
  // serum electrolyte results anywhere, so it cannot know when the last draw
  // was; the previous wording ("Last serum electrolytes >72 h ago") asserted
  // that anyway, on every patient, in the same visual language as the alerts
  // that ARE computed. Keep it phrased as the reminder it is until an actual
  // electrolyte-draw date is captured and this can be derived.
  // Only while on PN, which is what its own text says (2026-09-24). It was
  // pushed for every infant, orderless and on full feeds included, so every
  // list carried one line nobody could act on — and it lit the badge.
  if (last && isParenteralEntry(last)) {
    alerts.push({ id: "electrolyte-audit", level: "info", title: "Electrolyte review — protocol reminder", body: "KCMH protocol: review serum electrolytes at least weekly while on PN. NeoFeed does not track draw dates — check the chart.", dol: D_A.entryDol(patient, last), ref: "KCMH protocol" });
  }

  return alerts;
}

// ── Alarm fatigue (UX roadmap #1, 2026-09-24) ─────────────────────────────
// A badge that is always lit is a badge nobody reads. The Alerts badge counted
// every unacknowledged alert, the standing electrolyte *reminder* included, so
// it was never empty on an infant with an order, and RailItem's old
// `crit={alertCount > 0}` painted it red on every one of them. The rules now,
// each pinned by test/verify-alarm-fatigue.cjs:
//   1. Only a finding somebody can act on counts — `crit` and `warn`. `info`
//      lines stay on the Alerts page and never reach a badge or a tile.
//   2. The badge wears the worst thing it counts: red only for an
//      unacknowledged critical, amber for cautions alone.
//   3. A session that has left the unit raises nothing (computeAlerts).
const isActionableAlert = (a) => a.level === "crit" || a.level === "warn";
const ALERT_LEVEL_RANK = { crit: 0, warn: 1, info: 2 };
function alertBadgeFor(patient, entries) {
  if (!patient) return { count: 0, crit: 0, warn: 0, level: null };
  const acked = readAckedMap(patient.sessionId);
  let crit = 0, warn = 0;
  for (const a of computeAlerts(patient, entries)) {
    if (!isActionableAlert(a) || acked[alertAckKey(a)]) continue;
    if (a.level === "crit") crit++; else warn++;
  }
  return { count: crit + warn, crit, warn, level: crit ? "crit" : warn ? "warn" : null };
}
// The badge's number alone, for one infant on this device. The screens read
// alertBadgeFor (they need the level too); this stays as the stable name the
// harnesses measure the badge by, before and after the 2026-09-24 change.
function activeAlertCount(patient, entries) {
  return alertBadgeFor(patient, entries).count;
}

// ============================================================
// SyncGate — the first-load screen
// ============================================================
// Shown only while the FIRST sync of a session is still in flight (App's gate
// below explains why only the first). Everything a nurse can tell about the
// app at that moment, they tell from this screen, so it does three jobs the
// bare spinner it replaced did none of:
//
//   1. **Says how long it has been.** A spinner with no clock is the same
//      picture at 2 s and at 40 s. The elapsed seconds appear once the wait
//      stops being ordinary (SYNC_SLOW_AFTER_MS), not before — a counter that
//      starts at 0 s every load is noise on the ~95% of loads that finish
//      before anyone reads it.
//   2. **Explains a slow one.** The two real causes are an Apps Script cold
//      start and ward wifi, and they want different reactions, so the copy
//      names both rather than blaming the app. See SYNC_VERY_SLOW_AFTER_MS.
//   3. **Offers a way out.** A fetch that never settles left no control on
//      screen at all — the only exit was reloading the tab. "ลองใหม่" re-runs
//      the sync without losing the session.
//
// It never shows patient data and never lets the user past — that is the whole
// point of the gate (mock patients must not be interactable before real ones
// arrive). Offline is a distinct state rather than a spinner, because a
// spinner over a dead network is a lie the ward would sit and watch.
//
// Thai-first, like the rest of the clinical copy. Inline styles + one <style>
// for the keyframes, following the banner's rule: a change that needs no CSS
// in NeoFeed.html/index.html cannot desync the two hand-synced shells.
// ── The NeoFeed wordmark ─────────────────────────────────────
// The 2026-09-23 logo, which Praew chose from rendered sheets: the N, then "eo"
// and "Feed", with a feeding bottle and a milk drop where Feed's two e's have
// their eyes. ONE component with THREE call sites: the login hero, the topbar
// corner and the sync gate. `lockup` adds what only the login screen carries:
// the two-tone rule under the word.
//
// The N is a swaddled baby ("ศีรษะทารกนอนอยู่แล้วถูกห่อผ้า"): the circle is the
// head, the dark ribbon the cloth wrapped round it, the light stem the body.
// Every shape is a path (the letters are Poppins converted to outlines, with
// every corner rounded to match the N's), so the mark needs no font, draws the
// same on every device, and scales from the topbar to the login hero without a
// second drawing. Two greens and a gold: the N's Forest for "eo", one Sage-
// family green for "Feed" and the rule's left half, and Champagne Gold.
//
// The paths are icons/logo.svg's, character for character, and the N's three
// are icons/icon.svg's too (pinned by test/verify-neofeed-mark.cjs), so the
// icon, the logo file and the app cannot drift. Every colour is a literal: an
// SVG presentation attribute cannot read a var(), and a logo is not a UI
// colour, so it must not follow the next palette move.
//
// role="img" makes a screen reader say "NeoFeed" once. All sizing lives in CSS
// and is in em, with 1em the N's height, so a call site sets font-size and
// nothing else. There is only ever one of these on screen (the login screen
// replaces the app tree; the sync gate replaces the workspace), so a single
// set of gradient ids cannot collide.
const NeoFeedWordmark = ({ className, style, lockup = false }) => (
  <div className={className ? `nf-wordmark ${className}` : "nf-wordmark"} style={style}
    role="img" aria-label="NeoFeed">
    <svg className="nf-mark" viewBox={lockup ? "0 0 456 112.9" : "0 0 456 100.9"}
      aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nf-forest" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
          <stop offset="0" stopColor="#335A4A" />
          <stop offset="1" stopColor="#284C40" />
        </linearGradient>
        <linearGradient id="nf-sage" gradientUnits="userSpaceOnUse" x1="0" y1="22" x2="0" y2="100">
          <stop offset="0" stopColor="#99B29C" />
          <stop offset="1" stopColor="#799781" />
        </linearGradient>
      </defs>
      <path fill="url(#nf-forest)" d="M0 8 C0 13.11 2.65 19.16 6.4 24.95 A15.5 15.5 0 0 1 27.71 47.05 C40.21 56.58 50.45 66.99 58.81 80.53 C61.77 85.33 68.4 100 78 100 L81 100 A9 9 0 0 0 90 91 L90 4 A4 4 0 0 0 86 0 L66 0 A4 4 0 0 0 62 4 L62 45.01 L28 3.65 A10 10 0 0 0 20.28 0 L8 0 A8 8 0 0 0 0 8 Z" />
      <path fill="url(#nf-sage)" d="M0 21.91 C9.27 39.88 24.23 49.21 30 53.96 L30 91 A9 9 0 0 1 21 100 L9 100 A9 9 0 0 1 0 91 Z" />
      <path fill="url(#nf-sage)" d="M8.66 28.25 A11.5 11.5 0 0 1 24.5 44.65 C24.43 44.6 24.36 44.55 24.29 44.49 C19.75 41.19 13.63 35.07 8.66 28.25 Z" />
      <path fill="#284C40" fillRule="evenodd" d="M151.85 73.49L114.61 73.49C113.92 73.49 113.38 74.07 113.45 74.76Q113.98 78.87 116.13 81.03Q118.61 83.5 122.46 83.5Q126.85 83.5 129.2 80.29C129.78 79.29 130.89 78.66 132.05 78.66L149.4 78.66C151.32 78.66 152.63 80.41 152.09 82.25Q150.52 86.49 147.59 90.05Q143.47 95.05 137.2 97.91Q130.93 100.77 123.34 100.77Q114.21 100.77 107.11 96.92Q100.02 93.07 96 85.92Q91.99 78.77 91.99 69.09Q91.99 59.41 95.95 52.31Q99.91 45.22 107 41.37Q114.1 37.52 123.34 37.52Q132.47 37.52 139.51 41.26Q146.55 45 150.51 51.98Q154.47 58.97 154.47 68.43Q154.47 69.82 154.37 71.22C154.24 72.52 153.16 73.49 151.85 73.49ZM132.4 61.84Q132.05 58.73 129.83 56.83Q127.19 54.57 123.23 54.57Q119.27 54.57 116.74 56.71Q114.65 58.48 113.76 61.64C113.59 62.37 114.13 63.04 114.88 63.04L131.27 63.04C131.93 63.04 132.44 62.5 132.4 61.84ZM155.21 69.09Q155.21 59.52 159.44 52.37Q163.68 45.22 170.99 41.37Q178.31 37.52 187.55 37.52Q196.79 37.52 204.1 41.37Q211.42 45.22 215.65 52.37Q219.89 59.52 219.89 69.09Q219.89 78.66 215.65 85.86Q211.42 93.07 204.05 96.92Q196.68 100.77 187.44 100.77Q178.2 100.77 170.88 96.92Q163.57 93.07 159.39 85.92Q155.21 78.77 155.21 69.09ZM198 69.09Q198 62.82 194.97 59.52Q191.95 56.22 187.55 56.22Q183.15 56.22 180.18 59.52Q177.21 62.82 177.21 69.09Q177.21 75.47 180.07 78.77Q182.93 82.07 187.44 82.07Q191.95 82.07 194.97 78.72Q198 75.36 198 69.09Z" />
      <path fill="#476655" fillRule="evenodd" d="M273.14 25.78L273.14 34.85C273.14 36.51 271.8 37.85 270.14 37.85L242.88 37.85C242.22 37.85 241.68 38.39 241.68 39.05L241.68 52.93C241.68 53.59 242.22 54.13 242.88 54.13L262.22 54.13C263.88 54.13 265.22 55.47 265.22 57.13L265.22 65.76C265.22 67.42 263.88 68.76 262.22 68.76L242.88 68.76C242.22 68.76 241.68 69.3 241.68 69.96L241.68 97C241.68 98.66 240.34 100 238.68 100L225.87 100C224.21 100 222.87 98.66 222.87 97L222.87 25.78C222.87 24.12 224.21 22.78 225.87 22.78L270.14 22.78C271.8 22.78 273.14 24.12 273.14 25.78ZM324.99 73.82L286.2 73.82C285.5 73.82 284.96 74.41 285.04 75.11Q285.72 79.89 288.58 82.56Q291.83 85.59 296.56 85.59Q302.53 85.59 305.41 81.32C305.98 80.3 307.1 79.65 308.27 79.65L322.51 79.65C324.47 79.65 325.78 81.46 325.17 83.31Q323.58 87.21 320.81 90.54Q316.8 95.38 310.75 98.13Q304.7 100.88 297.22 100.88Q288.2 100.88 281.16 97.03Q274.12 93.18 270.16 86.03Q266.2 78.88 266.2 69.31Q266.2 59.74 270.1 52.59Q274.01 45.44 281.05 41.59Q288.09 37.74 297.22 37.74Q306.13 37.74 313.06 41.48Q319.99 45.22 323.89 52.15Q327.8 59.08 327.8 68.32Q327.8 69.8 327.7 71.35C327.57 72.76 326.4 73.82 324.99 73.82ZM297.86 49.11V46.06A0.62 0.62 0 0 1 299.09 46.06V49.11Q302.11 49.11 302.11 50.75V52.64L303.9 54.28V65.52A1.39 1.39 0 0 1 302.51 66.91H294.45A1.39 1.39 0 0 1 293.06 65.52V54.28L294.84 52.64V50.75Q294.84 49.11 297.86 49.11ZM387.57 73.82L348.78 73.82C348.08 73.82 347.55 74.41 347.62 75.11Q348.3 79.89 351.17 82.56Q354.41 85.59 359.14 85.59Q365.11 85.59 368 81.32C368.57 80.3 369.68 79.65 370.85 79.65L385.09 79.65C387.05 79.65 388.36 81.46 387.75 83.31Q386.16 87.21 383.4 90.54Q379.38 95.38 373.33 98.13Q367.28 100.88 359.8 100.88Q350.78 100.88 343.74 97.03Q336.7 93.18 332.74 86.03Q328.78 78.88 328.78 69.31Q328.78 59.74 332.69 52.59Q336.59 45.44 343.63 41.59Q350.67 37.74 359.8 37.74Q368.71 37.74 375.64 41.48Q382.57 45.22 386.48 52.15Q390.38 59.08 390.38 68.32Q390.38 69.8 390.28 71.35C390.15 72.76 388.99 73.82 387.57 73.82ZM360.63 46.07C364.13 52 366.54 55.77 366.54 59.81C366.54 62.84 363.7 66.28 360.63 66.28C357.56 66.28 354.72 62.84 354.72 59.81C354.72 55.77 357.13 52 360.63 46.07ZM418.18 37.74Q424.23 37.74 429.23 40.27Q432.31 41.82 434.57 44.04C435.33 44.96 437.1 44.31 437.1 43.13L437.1 21.6C437.1 19.94 438.44 18.6 440.1 18.6L452.91 18.6C454.56 18.6 455.91 19.94 455.91 21.6L455.91 97C455.91 98.66 454.56 100 452.91 100L440.1 100C438.44 100 437.1 98.66 437.1 97L437.1 95.16C437.1 94.05 435.38 93.46 434.71 94.35Q432.56 96.62 429.56 98.24Q424.67 100.88 418.18 100.88Q410.59 100.88 404.43 96.97Q398.27 93.07 394.69 85.86Q391.12 78.66 391.12 69.2Q391.12 59.74 394.69 52.59Q398.27 45.44 404.43 41.59Q410.59 37.74 418.18 37.74ZM423.68 54.13Q418.07 54.13 414.16 58.15Q410.26 62.16 410.26 69.2Q410.26 76.24 414.16 80.36Q418.07 84.49 423.68 84.49Q429.29 84.49 433.19 80.42Q437.1 76.35 437.1 69.31Q437.1 62.27 433.19 58.2Q429.29 54.13 423.68 54.13Z" />
      {lockup && <>
        <path fill="#476655" d="M53.03 106.59H227.95V112.81H53.03A3.11 3.11 0 0 1 53.03 106.59Z" />
        <path fill="#C5A46D" d="M227.95 106.59H402.88A3.11 3.11 0 0 1 402.88 112.81H227.95Z" />
      </>}
    </svg>
  </div>
);

const SYNC_SLOW_AFTER_MS      =  6000;
const SYNC_VERY_SLOW_AFTER_MS = 15000;

function SyncGate({ online, failed, detail, onRetry }) {
  // One tick a second, and only while it matters — the component unmounts the
  // moment the first sync lands, so this never runs under the workspace.
  const [elapsed, setElapsed] = React.useState(0);
  const startRef = React.useRef(Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setElapsed(Date.now() - startRef.current), 1000);
    return () => clearInterval(t);
  }, []);

  const slow     = elapsed >= SYNC_SLOW_AFTER_MS;
  const verySlow = elapsed >= SYNC_VERY_SLOW_AFTER_MS;
  const secs     = Math.floor(elapsed / 1000);
  // Offline and "the request came back an error" are different problems with
  // different fixes, and neither is "still loading" — don't spin over either.
  const stalled  = !online || failed;

  const head = !online ? "ไม่ได้เชื่อมต่อเครือข่าย"
             : failed  ? "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ"
             : "กำลังโหลดข้อมูลผู้ป่วย";
  const sub  = !online ? "อุปกรณ์นี้ออฟไลน์อยู่ — ตรวจสอบ Wi-Fi ของ ward แล้วลองใหม่"
             : failed  ? "เซิร์ฟเวอร์ไม่ตอบกลับ — กด “ลองใหม่” หรือแจ้ง admin หากยังไม่สำเร็จ"
             : verySlow ? "ใช้เวลานานกว่าปกติ — เซิร์ฟเวอร์ Apps Script อาจกำลังเริ่มทำงาน (cold start) หรือสัญญาณ Wi-Fi อ่อน"
             : slow     ? "กำลังซิงก์จาก Google Apps Script"
             : "กำลังเชื่อมต่อ Google Apps Script";

  const accent = !online ? "var(--crit)" : failed ? "var(--crit)" : "var(--brand)";

  return (
    <div style={{
      position:"fixed", inset:0, display:"flex", alignItems:"center", justifyContent:"center",
      background:"var(--bg)", fontFamily:"'IBM Plex Sans','IBM Plex Sans Thai','Sarabun',sans-serif",
      padding:"24px calc(20px + env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) calc(20px + env(safe-area-inset-left, 0px))",
      overflowY:"auto",
    }}>
      {/* min() keeps the card off both edges of a 320px phone and stops it
          stretching into a letterbox on a 1440px workstation. */}
      <div role="status" aria-live="polite" style={{
        width:"min(380px, 100%)", boxSizing:"border-box",
        background:"var(--surface)", border:"1px solid var(--line)",
        borderRadius:"var(--r-lg)", boxShadow:"var(--shadow-pop)",
        padding:"28px 24px 22px", textAlign:"center",
      }}>
        {/* Brandmark — the topbar's logo, at rest. Gives the screen an owner:
            "NeoFeed is loading", not "a page is loading". */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, marginBottom:20 }}>
          <NeoFeedWordmark style={{ fontSize:30 }} />
        </div>

        {/* Indeterminate bar rather than a ring: it reads as "something is
            still happening" at a glance from a metre away, which is the
            distance a workstation is actually looked at. It stops moving when
            the sync has stalled — a bar still sliding under "ออฟไลน์" would
            say the opposite of the words next to it. */}
        <div style={{
          height:4, borderRadius:999, background:"var(--line-2)",
          overflow:"hidden", marginBottom:18, position:"relative",
        }}>
          {stalled
            ? <div style={{ position:"absolute", inset:0, background:accent, opacity:0.45 }} />
            : <div className="sg-bar" style={{
                position:"absolute", top:0, bottom:0, width:"40%", borderRadius:999,
                background:"linear-gradient(90deg, transparent, var(--brand), transparent)",
              }} />}
        </div>

        <div style={{ fontSize:15, fontWeight:600, color:"var(--ink)", marginBottom:6, lineHeight:1.4 }}>
          {head}
        </div>
        <div style={{ fontSize:12.5, color:"var(--ink-3)", lineHeight:1.55 }}>
          {sub}
        </div>
        {/* The server's own words when it gave any (a quota page, a Google
            auth outage) — something concrete to read out to admin. */}
        {online && failed && detail && (
          <div style={{ marginTop:8, fontSize:12, color:"var(--crit)", lineHeight:1.5 }}>
            {detail}
          </div>
        )}

        {/* The clock, from SYNC_SLOW_AFTER_MS on. Tabular figures so the card
            doesn't reflow on every tick as the digits change width. */}
        {(slow || stalled) && (
          <div style={{
            marginTop:14, fontSize:11.5, color:"var(--ink-4)",
            fontVariantNumeric:"tabular-nums", fontFeatureSettings:"'tnum'",
          }}>
            รอมาแล้ว {secs} วินาที
          </div>
        )}

        {/* Retry waits until SYNC_VERY_SLOW_AFTER_MS — offering it at 6 s
            invites a second request the first one was about to make redundant.
            A stalled sync gets it immediately, since waiting changes nothing
            there. Full width and 44px: on a phone this is the only control on
            screen, pressed by someone already mildly annoyed. */}
        {(verySlow || stalled) && (
          <button className="btn primary" onClick={onRetry} style={{
            marginTop:16, width:"100%", minHeight:44, justifyContent:"center",
            fontSize:13.5, fontWeight:600,
          }}>
            ลองใหม่
          </button>
        )}

        <div style={{
          marginTop:18, paddingTop:14, borderTop:"1px solid var(--line-2)",
          fontSize:10.5, color:"var(--ink-4)", letterSpacing:"0.02em",
        }}>
          V2.0 · ESPGHAN 2018/2022
        </div>
      </div>

      {/* prefers-reduced-motion: the bar holds still instead of sliding. A
          vestibular trigger on the one screen nobody can navigate away from
          is not a fair trade for a loading animation. */}
      <style>{`
        @keyframes sg-slide { 0% { left: -40%; } 100% { left: 100%; } }
        .sg-bar { animation: sg-slide 1.15s cubic-bezier(.4,0,.6,1) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .sg-bar { animation: none; left: 0; width: 100%; opacity: .45; }
        }
      `}</style>
    </div>
  );
}

// Web storage can throw on every access — a browser or group policy that
// blocks site storage makes the getter itself raise SecurityError. Login used
// to die on the unguarded write right after a successful server reply
// ("The operation is insecure."), review UP-S12. Storage is a convenience that
// survives a reload; the session itself lives in App state (userRef below).
// Since 2026-12-18 the session is in localStorage, so it survives closing the tab
// for the server's 3 days; before that it was sessionStorage. A session a tab
// still holds in sessionStorage is moved across on read (readStoredSession).
function writeSession(u) {
  const text = JSON.stringify(u);
  try {
    localStorage.setItem("neofeed_session", text);
    try { sessionStorage.removeItem("neofeed_session"); } catch {}
  } catch {
    // A full localStorage (drafts and caches share it) must not lose the session:
    // this tab keeps it in sessionStorage, as before 2026-12-18. The old saved
    // session goes first: readStoredSession would prefer it over this newer one.
    try { localStorage.removeItem("neofeed_session"); } catch {}
    try { sessionStorage.setItem("neofeed_session", text); } catch {}
  }
}
// `onlyToken`: clear only if the saved session is still this tab's own, so a tab
// whose token the server refused cannot wipe a newer one another tab just saved.
function clearSession(onlyToken) {
  try {
    if (onlyToken) {
      const s = localStorage.getItem("neofeed_session");
      const saved = s ? JSON.parse(s) : null;
      if (saved && saved.token && saved.token !== onlyToken) { sessionStorage.removeItem("neofeed_session"); return; }
    }
  } catch {}
  try { localStorage.removeItem("neofeed_session"); } catch {}
  try { sessionStorage.removeItem("neofeed_session"); } catch {}
}
function readStoredSession() {
  try {
    const s = localStorage.getItem("neofeed_session");
    if (s) {
      // The tab's own old copy must not outlive this answer, or it comes back when
      // localStorage is emptied.
      try { sessionStorage.removeItem("neofeed_session"); } catch {}
      return JSON.parse(s);
    }
  } catch {}
  try {
    const old = sessionStorage.getItem("neofeed_session");
    if (old) { const u = JSON.parse(old); writeSession(u); return u; }
  } catch {}
  return null;
}

// ── A browser inside another app (2026-11-28) ─────────────────
// A NeoFeed link opened from LINE, Facebook or Instagram runs in that app's own
// browser, which may show no pop-up (a reason, a confirmation) and cannot print.
// The order screens no longer need pop-ups, but Print does, so the page says so
// before anyone starts an order, and LINE's own switch (openExternalBrowser=1)
// reopens it in Safari or Chrome.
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
  return (
    <div className="in-app-browser" role="alert" style={{ padding: "8px 12px", background: "var(--warn-bg, #fff4e0)",
      borderBottom: "1px solid var(--warn-line, #e0b060)", fontSize: 12.5, lineHeight: 1.5, color: "var(--warn-ink, #6b4400)" }}>
      กำลังเปิด NeoFeed ในหน้าเว็บของ {name} — ปุ่มพิมพ์ใบสั่งและกล่องยืนยันบางอย่างอาจใช้ไม่ได้
      เปิดใน Safari หรือ Chrome ก่อนสั่ง TPN
      {name === "LINE"
        ? <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={openOutside}>เปิดใน Safari / Chrome</button>
        : <span> (กดเมนู ⋯ แล้วเลือกเปิดใน browser)</span>}
      <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => setHidden(true)}>ปิด</button>
    </div>
  );
}

// ── AppRoot — the session boundary ────────────────────────────
// Logging out used to be `setUser(null)` on the same <App/> instance, so every
// other piece of state — patients, log, the open view and ward, lastSync, an
// admin's archive — was still there for whoever logged in next. A nurse
// logging in after an admin landed straight on the admin dashboard with the
// archive on screen, and the first-load SyncGate was skipped because
// `lastSync` was already set (review SEC-F2). Now every end of a session
// (logout, expiry, idle) remounts App under a new key: React discards the
// whole tree and its state, the same clean slate a reload gives, without
// losing the one thing that must survive it — the notice telling the next
// person at this PC why they are looking at the login screen.
function AppRoot() {
  const [epoch, setEpoch] = React.useState(0);
  const [notice, setNotice] = React.useState(null);
  const onSessionEnd = React.useCallback((n) => { setNotice(n || null); setEpoch(e => e + 1); }, []);
  const onNoticeSeen = React.useCallback(() => setNotice(null), []);
  return (
    <>
      <InAppBrowserBanner />
      <App key={epoch} notice={notice} onSessionEnd={onSessionEnd} onNoticeSeen={onNoticeSeen} />
    </>
  );
}

// ── Error boundary ────────────────────────────────────────────
// There was none, so any exception thrown while rendering — one malformed
// field in one infant's record, one unanticipated shape from the server —
// unmounted the entire tree and left the ward with a blank white page and no
// way back except a reload that often rendered the same record again
// (BACKLOG "There is no error boundary"; instances hit 2026-08-18 and in the
// 2026-09-17 review: unknown sex on the Growth chart, `weights:[null]`).
// Two layers:
//   • `variant="view"` wraps the workspace only, so the rail, topbar, sync
//     and the patient list stay usable while one view is broken, and it
//     clears itself when the user moves to another view or patient
//     (`resetKey`), instead of trapping them on the error;
//   • `variant="root"` wraps everything, for a throw outside the workspace.
// Render errors only: event handlers and async code already report through
// toasts. Saved data is never affected by a render error, and the calculator
// autosaves unsaved typing as a draft for the same user, which the fallback
// says — the person at the bedside needs to know whether to re-enter an order.
class ViewErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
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
    return (
      <div role="alert" className="card" style={{ padding: "24px 20px", maxWidth: 520, margin: root ? "12vh auto" : "24px auto", textAlign: "center" }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: "var(--crit, #b3261e)", marginBottom: 6 }}>
          {root ? "NeoFeed แสดงผลไม่ได้" : "หน้านี้แสดงผลไม่ได้"}
        </div>
        <div style={{ fontSize: 12.5, color: "var(--ink-3)", marginBottom: 16, lineHeight: 1.6 }}>
          ข้อมูลที่บันทึกแล้วไม่ได้รับผลกระทบ · งานที่ยังไม่บันทึกในหน้าคำสั่ง (Calc) ถูกเก็บเป็นร่างไว้
          {root ? " — กดโหลดใหม่ ถ้ายังเกิดซ้ำให้แจ้ง admin" : " — ลองกลับไปหน้ารายชื่อผู้ป่วย หรือโหลดใหม่ ถ้ายังเกิดซ้ำกับผู้ป่วยรายนี้ให้แจ้ง admin"}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          {!root && this.props.onGoRegistry &&
            <button className="btn" onClick={() => { this.setState({ error: null }); this.props.onGoRegistry(); }}>กลับไปหน้ารายชื่อผู้ป่วย</button>}
          <button className="btn primary" onClick={() => location.reload()}>โหลดใหม่</button>
        </div>
        <details style={{ marginTop: 14, fontSize: 11, color: "var(--ink-3)", textAlign: "left" }}>
          <summary style={{ cursor: "pointer" }}>รายละเอียดสำหรับผู้ดูแลระบบ</summary>
          <code style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{String(error && error.message || error)}</code>
        </details>
      </div>
    );
  }
}

// A patient-scoped view opened with no patient selected (bottom nav, rail)
// rendered an empty workspace — nothing on screen at all (review UP-S10).
const PATIENT_VIEWS = ["log", "calculator", "fenton", "alerts"];
function NoPatientCard({ onPick }) {
  return (
    <div className="card" style={{ padding: "28px 20px", textAlign: "center", maxWidth: 460, margin: "24px auto" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6 }}>ยังไม่ได้เลือกผู้ป่วย</div>
      <div style={{ fontSize: 12.5, color: "var(--ink-3)", marginBottom: 16, lineHeight: 1.5 }}>
        หน้านี้แสดงข้อมูลของผู้ป่วยทีละราย — เลือกผู้ป่วยก่อน
      </div>
      {/* className="btn", no inline height: the shell's touch blocks lift it
          to 44px on phones and tablets. */}
      <button className="btn primary" onClick={onPick} style={{ justifyContent: "center", minWidth: 160 }}>
        <Icon name="search" size={14} color="#fff" /> เลือกผู้ป่วย
      </button>
    </div>
  );
}

// In place of every patient page when the record's rule set is not in this release (data.js
// ruleSetKnown): each of those pages draws, grades or prints on the newborn tables.
function RuleSetUnknownCard({ patient = null }) {
  // An older child of สก. (data.js isOlderChild): registered, and its TPN is written on paper for now.
  if (D_A.isOlderChild(patient)) {
    return (
      <div className="card rule-set-unknown older-child-notice" role="status" style={{ padding: "28px 20px", textAlign: "center", maxWidth: 460, margin: "24px auto" }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6 }}>{D_A.OLDER_CHILD_NOTICE.title}</div>
        <div style={{ fontSize: 12.5, color: "var(--ink-3)", lineHeight: 1.5 }}>{D_A.OLDER_CHILD_NOTICE.body}</div>
      </div>
    );
  }
  return (
    <div className="card rule-set-unknown" role="alert" style={{ padding: "28px 20px", textAlign: "center", maxWidth: 460, margin: "24px auto" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--ink)", marginBottom: 6 }}>แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้</div>
      <div style={{ fontSize: 12.5, color: "var(--ink-3)", lineHeight: 1.5 }}>{RULE_SET_UNKNOWN_TEXT}</div>
    </div>
  );
}

function App({ notice = null, onSessionEnd, onNoticeSeen } = {}) {

  // user = { name, role, email, token } — stored in localStorage for the 3-day session
  // (a session an older tab left in sessionStorage is moved across).
  const [user, setUser] = React.useState(() => {
    const stored = readStoredSession();
    if (stored) return stored;
    // GAS_ON → require real Google login; local dev → stub user
    return GAS_ON ? null : { name: "Local user", role: "doctor", email: "", token: "" };
  });
  const role     = user?.role || null;
  const authName = user?.name || "";
  // The live session for callbacks that must not close over a stale `user`.
  // syncFromGAS used to read the token back out of sessionStorage for exactly
  // that reason, which made the whole app depend on storage being available
  // (UP-S12). Assigned during render, so it is current before any effect runs.
  const userRef = React.useRef(user);
  userRef.current = user;

  // Patient registry — empty until GAS sync completes (prevents mock patient identity confusion)
  // Read once, at mount: the test patients this browser holds (see loadTestStore).
  const [testStore0] = React.useState(() => (GAS_ON ? loadTestStore(user && user.email) : null));
  const [patients, setPatients] = React.useState(GAS_ON ? testStore0.patients : D_A.MOCK_PATIENTS);
  const [log, setLog] = React.useState(GAS_ON ? testStore0.log : D_A.MOCK_DAILY_LOG);
  // Nursing I/O records by sessionId (UX roadmap #4), and whether the backend
  // serves them at all. nursingLive follows the sync payload: it carries a
  // `nursing` map exactly while the backend's switch is on (gas-backend.gs
  // _nursingEnabled — set after the DPO's sign-off, D7), which is also exactly
  // while the server refuses a nurse's order write (D5). Its sync cache is
  // keyed on the switch, so no payload of the other shape bridges a flip.
  // Local dev has it on.
  const [nursing, setNursing] = React.useState(GAS_ON ? testStore0.nursing : {});
  const [nursingLive, setNursingLive] = React.useState(!GAS_ON);
  // D5 (Pp, 2026-09-24): "พยาบาลบันทึกหรือ submit ไม่ได้ ได้แค่ใช้ calculator".
  // Only against a backend that also refuses it — while its switch is off, the
  // Calculator's Intake/Output card is still the nurses' only way to record I/O.
  const ordersReadOnly = role === "nurse" && nursingLive;
  const [activeId, setActiveId] = React.useState(null);
  const [view, setView] = React.useState("registry");
  // Whether the infant's card at the top of a patient page is expanded on a
  // phone (PatientStrip). Collapsed until tapped (Pp, 2026-12-04: "ตั้งต้นให้
  // เป็นแบบย่อก่อน"), and kept while moving between that infant's pages.
  const [stripOpen, setStripOpen] = React.useState(false);
  // Which ward the registry is showing. null = show the ward gate, which is
  // deliberately the state every session starts in: the unit runs NICU and
  // SCN as two censuses, and the first thing a shift does is say which one it
  // is working. Held here rather than inside PatientRegistry so navigating to
  // the Dashboard and back doesn't drop the user at the gate again mid-round;
  // not persisted, so a fresh load always asks.
  const [ward, setWard] = React.useState(null);
  // The ward whose Print order list the registry is showing (registry.jsx
  // WardPrintList), or null. Kept here, beside `ward`, so the list is still
  // there after an order opened from it has printed and the user comes back.
  const [printWard, setPrintWard] = React.useState(null);
  // An order picked on that list: { sessionId, entryId, token }. The effect
  // below opens it once `activeId` points at its infant.
  const [printJob, setPrintJob] = React.useState(null);
  // Set while the Calculator holds an order opened from the print list: it
  // asks for the print preview once (token-checked in calculator.jsx) and
  // gives the page its way back to the list. Any navigation clears it.
  const [autoPrint, setAutoPrint] = React.useState(null);
  // Print ทั้งหมด on that list (Pp, 2026-10-28), as one print job (Pp,
  // 2026-11-06: "ถ้ากดปริ้นท์ทั้งหมดแล้วไม่ต้องเข้ามากดทีละคนอีกได้ไหม ให้ปริ้น
  // ออกมาเลย"): { items, index, opening, token, sheets, skipped }, items being
  // the orders ticked on the list, in bed order ({ sessionId, entryId, label }).
  // Each is opened from the list exactly as a tap on its row opens it
  // (openOrderToPrint), so each passes the calculator's Print gate and the
  // edit lock on its own. Instead of a print preview, the calculator hands back
  // a copy of the sheet it would print (CalculatorView captureSheet), or why it
  // holds the order back, and the run opens the next by itself. When the last
  // is done, the copies print as one job (printBatch). No print dialog opens
  // while an order is open, so the page never moves on under one.
  const [printQueue, setPrintQueue] = React.useState(null);
  const printQueueRef = React.useRef(null);
  printQueueRef.current = printQueue;
  // The finished run, shown in place of the list (registry.jsx WardPrintBatch):
  // { ward, sheets: [{ item, sheet, basis }], skipped: [{ item, reason }], total, day, token }.
  const [printBatch, setPrintBatch] = React.useState(null);
  // One token per order opened to print: unique within the tab, whatever the clock says.
  const printTokenSeq = React.useRef(0);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [syncState, setSyncState] = React.useState(GAS_ON ? "loading" : "local"); // local | loading | ok | error
  const [lastSync, setLastSync] = React.useState(null);
  // What the last failed sync said, for the pill's tooltip and SyncGate — a
  // bare "Sync error" gave nobody anything to report.
  const [syncError, setSyncError] = React.useState("");
  // Admin-only, off by default, never persisted (review UP-S14). The sync used
  // to send `includeArchived: role === "admin"` on every request, so every
  // admin device pulled the whole discharged archive every four minutes to
  // show a registry that hides it. Now the archive comes down only while an
  // admin has asked for it on the admin dashboard, and only for this session.
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const includeArchivedRef = React.useRef(false);
  includeArchivedRef.current = includeArchived;
  // Network reachability, as the browser reports it. Deliberately separate
  // from syncState: "the fetch failed" and "this device has no network" are
  // different problems and send the user to different fixes.
  const [online, setOnline] = React.useState(
    typeof navigator === "undefined" || navigator.onLine !== false);
  // Ticks so the staleness banner ages in place. Without it the banner only
  // re-evaluated when something else re-rendered App, so a tab sitting idle
  // (the exact case that produces stale data) would never show the warning.
  const [staleTick, setStaleTick] = React.useState(0);

  // Which existing log entry the Calculator is editing (null = creating a new entry).
  // Cleared on any ordinary navigation so it never bleeds into an unrelated Calculator visit.
  const [editEntry, setEditEntry] = React.useState(null);
  // Back-date for a brand-new entry (YYYY-MM-DD, null = today) — set when the
  // user picks "เลือกวันที่ย้อนหลัง" on the Dashboard's log button.
  const [logDate, setLogDate] = React.useState(null);
  React.useEffect(() => { setEditEntry(null); setLogDate(null); setAutoPrint(null); }, [activeId]);
  // Whether opening this patient should land on the growth page: the growth day (Monday) in
  // Bangkok, a doctor or a nurse, and no length and HC on today's DOL yet.
  const growthDueFor = (id) => D_A.weeklyGrowthDue(patients.find(p => p.sessionId === id), role);
  const goTo = (v) => { setEditEntry(null); setLogDate(null); setAutoPrint(null); setPrintWard(null); setPrintQueue(null); setPrintBatch(null); setView(v); };
  // Declared after the [activeId] reset above on purpose: effects run in
  // order, so when picking an order also switched the patient, the reset's
  // nulls land first and this effect's editEntry wins.
  React.useEffect(() => {
    if (!printJob || printJob.sessionId !== activeId) return;
    setPrintJob(null);
    const entry = (log[activeId] || []).find(e => e.entryId === printJob.entryId);
    if (!entry) {
      if (printQueueRef.current?.token === printJob.token) { printAllResult(printJob.token, { reason: "ไม่พบใบสั่งนี้แล้ว" }); return; }
      showToast("ไม่พบใบสั่งนี้แล้ว — กด Sync แล้วลองใหม่", "error"); return;
    }
    setEditEntry(entry); setLogDate(null); setAutoPrint(printJob.token); setView("calculator");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printJob, activeId]);
  // Leaving the calculator ends the print request — including by the phone's
  // bottom bar, which sets the view without goTo — so coming back to the
  // calculator later never opens a print preview on its own.
  React.useEffect(() => { if (view !== "calculator") setAutoPrint(null); }, [view]);
  // Yesterday's Need Entry holds the ward (data.js entryLockGaps; Pp, 2026-12-25).
  // The reasons given today, by infant: { [sessionId]: { reason, day, at } }. One
  // infant's reason opens that infant's order only, and is saved with it.
  const [entrySkips, setEntrySkips] = React.useState({});
  const entrySkipFor = (id) => entrySkips[id]?.day === D_A.todayLocal() ? entrySkips[id] : null;
  // The infants holding a new order for `p` today: none for an order already begun
  // today, or once a reason is given.
  const entryGapsFor = (p) => !p || entrySkipFor(p.sessionId)
    || (log[p.sessionId] || []).some(e => D_A.normalizeDateStr(e.ts) === D_A.todayLocal())
    ? [] : D_A.entryLockGaps(patients, log, D_A.patientWard(p));
  // A weight saved alone does not answer Needs entry: only a Submitted order
  // does (data.js needsEntryOn). After a measurement is saved on the Growth page,
  // or a weight with the nurses' I/O, the page says the order is still owed and offers the
  // way to it (Pp, 2026-12-27: a junior entered only the weight). The day that
  // is owed: yesterday, where the ward's lock asks for it, else today.
  const [weightNudge, setWeightNudge] = React.useState(null);   // { id, day }: whose save, and on which day
  const orderOwedDay = (p) => {
    if (!p || !D_A.isOnUnit(p)) return null;
    const today = D_A.todayLocal();
    // entryGapsFor, not the bare rule: once today's order is begun, or a reason
    // given, the lock no longer asks for yesterday, and neither does this (Vera).
    if (entryGapsFor(p).some(g => g.sessionId === p.sessionId)) return D_A.addDaysToDateStr(today, -1);
    return D_A.entryAskedOf(p, log[p.sessionId], today) ? today : null;
  };
  // A tap on a name in the notice: that infant's order for that day, or the draft
  // already there. Declared after the [activeId] reset, as printJob above.
  const [entryDayJob, setEntryDayJob] = React.useState(null);
  const openEntryDay = (sessionId, date) => { setEntryDayJob({ sessionId, date }); setActiveId(sessionId); };
  React.useEffect(() => {
    if (!entryDayJob || entryDayJob.sessionId !== activeId) return;
    setEntryDayJob(null);
    const there = (log[activeId] || []).find(e => D_A.normalizeDateStr(e.ts) === entryDayJob.date
      && e.entryId && !String(e.entryId).startsWith("tmp_"));
    setEditEntry(there || null); setLogDate(there ? null : entryDayJob.date); setAutoPrint(null); setView("calculator");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryDayJob, activeId]);
  const openOrderToPrint = (sessionId, entryId) => {
    const token = `${Date.now()}-${++printTokenSeq.current}`;
    setPrintJob({ sessionId, entryId, token });
    setActiveId(sessionId);
    return token;
  };
  // Print ทั้งหมด: the queue's current order is opened from the list, and
  // only from the list, so the calculator that held the previous one has
  // unmounted and the next mounts fresh, as after a tap on its row. Each is
  // first asked the list's own rule again (registry.jsx wardPrintableOrder)
  // against the data as it is now: an order a tap on the list could no longer
  // reach — the infant discharged or moved, a second order that day, the
  // order deleted, the day rolled over — is skipped, by name, and the run
  // goes on (Vera, 2026-10-28). Past the last, the sheets collected go to
  // the one print job.
  React.useEffect(() => {
    if (view !== "registry" || !printWard || !printQueue?.opening) return;
    const item = printQueue.items[printQueue.index];
    if (!item) {
      setPrintBatch({ ward: printWard, sheets: printQueue.sheets, skipped: printQueue.skipped,
        total: printQueue.items.length, day: D_A.todayLocal(), token: `${Date.now()}-${++printTokenSeq.current}` });
      setPrintQueue(null);
      return;
    }
    const p = patients.find(x => x.sessionId === item.sessionId);
    if (p && !D_A.ruleSetKnown(p)) {
      setPrintQueue({ ...printQueue, index: printQueue.index + 1,
        skipped: [...printQueue.skipped, { item, reason: D_A.isOlderChild(p) ? D_A.OLDER_CHILD_NOTICE.title : "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้" }] });
      return;
    }
    const order = wardPrintableOrder(p, log[item.sessionId], printWard, D_A.todayLocal());
    if (!order || order.entryId !== item.entryId) {
      setPrintQueue({ ...printQueue, index: printQueue.index + 1,
        skipped: [...printQueue.skipped, { item, reason: "ไม่อยู่ในรายการ Print order แล้ว" }] });
      return;
    }
    const token = openOrderToPrint(item.sessionId, item.entryId);
    setPrintQueue({ ...printQueue, opening: false, token });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, printWard, printQueue]);
  // Back at the ward gate by any route, the queue and its sheets are over.
  React.useEffect(() => { if (!printWard) { setPrintQueue(null); setPrintBatch(null); } }, [printWard]);
  // So is a run the user leaves for any other page (the phone's bottom bar
  // sets the view without goTo): the run never pulls them back to the list.
  React.useEffect(() => {
    if (view !== "registry" && view !== "calculator") { setPrintQueue(null); setPrintBatch(null); }
  }, [view]);
  const startPrintAll = (items) => {
    if (!items?.length) return;
    setPrintBatch(null);
    setPrintQueue({ items, index: 0, opening: true, token: null, sheets: [], skipped: [] });
  };
  // What the calculator hands back for the queue's open order: { sheet } (a
  // copy of its #print-form) or { reason } it is held back. Taken only for the
  // order open now (its token), and a sheet only if it names that order's
  // infant and entry; anything else is that order skipped, by name.
  const printAllResult = (token, result) => {
    const q = printQueueRef.current;
    if (!q || q.opening || !token || q.token !== token) return;
    const item = q.items[q.index];
    const sheet = result?.sheet;
    const sheetOk = !!sheet && !!item && sheet.getAttribute("data-session-id") === item.sessionId
      && sheet.getAttribute("data-entry-id") === item.entryId;
    const next = { ...q, index: q.index + 1, opening: true, token: null,
      sheets: sheetOk ? [...q.sheets, { item, sheet, basis: result.basis || "" }] : q.sheets,
      skipped: sheetOk ? q.skipped
        : [...q.skipped, { item, reason: (!sheet && result?.reason) || "ใบที่ได้ไม่ตรงกับใบสั่งที่เปิด" }] };
    printQueueRef.current = next;
    setPrintQueue(next);
    setView("registry");
  };
  // An order that never answers (the edit lock's first reply lost on a slow
  // network, the order gone before it opened) is skipped after a while, by
  // name, so the run still finishes.
  React.useEffect(() => {
    const token = printQueue && !printQueue.opening ? printQueue.token : null;
    if (!token) return;
    const t = setTimeout(() => printAllResult(token,
      { reason: "เปิดใบสั่งไม่สำเร็จภายในเวลา (เครือข่ายช้า?)" }), PRINT_ALL_STEP_MS);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printQueue?.token, printQueue?.opening]);
  const backToPrintList = () => { setPrintQueue(null); setPrintBatch(null); setView("registry"); };
  // The calculator's Print ทั้งหมด bar, and the copy of its sheet: only while it
  // holds the queue's current order, opened from the list, so a stale queue
  // can never collect some other order.
  const queuedOrder = printQueue && !printQueue.opening ? printQueue.items[printQueue.index] : null;
  const printAllStep = queuedOrder && view === "calculator" && autoPrint && printWard && editEntry
    && autoPrint === printQueue.token
    && editEntry.entryId === queuedOrder.entryId && activeId === queuedOrder.sessionId
    ? { position: printQueue.index + 1, total: printQueue.items.length, label: queuedOrder.label || "" }
    : null;

  const active = patients.find((p) => p.sessionId === activeId);
  // The infant a patient page may draw: null for one whose rule set this release does not hold.
  const shown = active && D_A.ruleSetKnown(active) ? active : null;
  // Today's DOL, from the anchor (data.js liveDol → dolAtDate) — the one every
  // patient view shows.
  const dol = D_A.liveDol(active);

  // Bumped whenever AlertCenter acknowledges something for the active patient,
  // so this memo (which reads localStorage directly) knows to recompute.
  const [ackVersion, setAckVersion] = React.useState(0);

  // { count, level } — actionable, unacknowledged alerts only (alertBadgeFor).
  const alertBadge = React.useMemo(
    () => alertBadgeFor(active, (active && log[active.sessionId]) || []),
    [active, log, dol, ackVersion]);

  // ── The phone's Back button moves back inside the app ─────────
  // Pp, 2026-10-12: "ให้ปุ่ม back ย้อนกลับในแอป". The app is one page, so the
  // first Back on Android left it, and with it the sign-in, which lives in
  // sessionStorage. Now one history entry (the guard) sits on top of the
  // page while someone is signed in; Back pops it and `goBack` takes one
  // step: an open dialog closes, a patient screen returns to its Dashboard,
  // the Dashboard to the ward list, the list (or the print list) to the ward
  // gate.
  // On the gate, Back asks for a second Back within EXIT_WINDOW_MS (Pp,
  // 2026-10-12: leaving by accident costs a new login). A page cannot close
  // itself, so an "ออกจากแอป?" dialog could not offer a working ออก button;
  // instead the guard stays off for those 2 s, and a second Back leaves the
  // app the browser's own way.
  const dialogOpen = useDialogOpen();
  const prevViewRef = React.useRef(null);
  const viewRef = React.useRef(view);
  if (viewRef.current !== view) { prevViewRef.current = viewRef.current; viewRef.current = view; }
  // Whether the calculator, as last shown, held an edit or a back-fill. goTo
  // clears both on the way to Reference values, so Back cannot reopen them;
  // it goes to the Dashboard instead of a new order for today, which looks
  // the same and would save on the wrong day (Vera, 2026-10-12).
  const calcHeldOrderRef = React.useRef(false);
  if (view === "calculator") calcHeldOrderRef.current = !!(editEntry || logDate);
  const atRoot = view === "registry" && !ward && !printWard && !dialogOpen;
  const goBack = () => {
    // A dialog closes as a tap outside it would, so a dialog that refuses
    // that (one with typed text, a forced password change) refuses Back too.
    // A form dialog marked data-back-confirm asks first (Pp, 2026-10-12: "ให้
    // alert ขึ้นมาว่า ต้องการออกจากหน้า ... ? ข้อมูลที่พิมพ์ไว้จะหายไป"). A tap
    // outside it still closes it at once: she asked about Back.
    const backdrops = document.querySelectorAll(".picker-backdrop, .modal-backdrop");
    if (backdrops.length) {
      const top = backdrops[backdrops.length - 1];
      const page = top.getAttribute("data-back-confirm");
      const close = () => top.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
      if (page) window.NEOFEED_ASK.askThen(`ต้องการออกจากหน้า ${page} ?\nข้อมูลที่พิมพ์ไว้จะหายไป`, close);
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
      // Reference, formulas, quick calc, admin: back to where they were opened from.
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
  const guardRef = React.useRef(false);        // our entry is on top of the history
  // After a Back, our entry is the next one forward, and the guard returns by
  // history.forward() onto it rather than a new pushState. Chrome's
  // history-manipulation intervention makes Back skip the entry a page was on
  // when it pushed without a user activation, and popstate is not one: a
  // re-push after each Back made the second Back in a row leave NeoFeed
  // (Chromium, dev-local run of release #155). Moving forward adds no entry,
  // so nothing is marked. A push is left for the first arming, after a tap.
  const fwdRef = React.useRef(false);          // our entry is the one forward
  const rearmRef = React.useRef(null);         // a forward() on its way: its fallback timer
  const [guardTick, setGuardTick] = React.useState(0);
  const [exitWindow, setExitWindow] = React.useState(false);
  const exitWindowRef = React.useRef(false);
  exitWindowRef.current = exitWindow;
  React.useEffect(() => {
    // The 2 s after a Back on the gate: no guard, so a second Back leaves.
    // Moving off the gate in that time ends it, so coming back to the gate
    // later asks again (Vera, 2026-10-12).
    if (exitWindow && !atRoot) setExitWindow(false);
    if (!user || guardRef.current || rearmRef.current) return;
    if (exitWindow && atRoot) return;
    if (fwdRef.current) {
      // If the entry is gone (something pushed over it), push after all.
      rearmRef.current = setTimeout(() => {
        rearmRef.current = null;
        fwdRef.current = false;
        setGuardTick(t => t + 1);
      }, 600);
      try { window.history.forward(); } catch {}
      return;
    }
    // Chrome skips, on Back, an entry pushed before the page had any user
    // activation (its history-manipulation intervention), and the guard would
    // do nothing. A session restored on reload has had no tap yet: wait for one.
    // A touch grants activation on pointerup, not pointerdown; the effect
    // re-checks after each and keeps waiting until it holds.
    const ua = typeof navigator !== "undefined" && navigator.userActivation;
    if (ua && !ua.hasBeenActive) {
      const evs = ["pointerup", "keydown", "click"];
      const arm = () => setGuardTick(t => t + 1);
      evs.forEach(e => window.addEventListener(e, arm, { once: true, capture: true }));
      return () => evs.forEach(e => window.removeEventListener(e, arm, { capture: true }));
    }
    try {
      window.history.pushState({ neofeedBack: true }, "");
      guardRef.current = true;
    } catch {}
  }, [atRoot, user, guardTick, exitWindow]);
  React.useEffect(() => {
    if (!exitWindow) return;
    const t = setTimeout(() => setExitWindow(false), EXIT_WINDOW_MS);
    return () => clearTimeout(t);
  }, [exitWindow]);
  React.useEffect(() => {
    const onPop = (e) => {
      // Our own forward() landing back on the guard: armed again, no step.
      if (rearmRef.current && e.state && e.state.neofeedBack) {
        clearTimeout(rearmRef.current);
        rearmRef.current = null;
        fwdRef.current = false;
        guardRef.current = true;
        return;
      }
      // The second Back of an exit, landing on an older entry of this page
      // (a guard left by an earlier sign-in at this tab): keep leaving.
      if (exitWindowRef.current && !guardRef.current) { try { window.history.back(); } catch {} return; }
      if (!guardRef.current || !userRef.current) return;   // not our entry
      guardRef.current = false;
      fwdRef.current = true;
      if (atRootRef.current) {
        setExitWindow(true);
        showToast("กด Back อีกครั้งเพื่อออกจาก NeoFeed — ออกแล้วต้อง login ใหม่", "info");
        return;
      }
      goBackRef.current();
      // Re-arm even when the step changed nothing (a dialog that kept itself
      // open): the effect above moves forward onto the guard again.
      setGuardTick(t => t + 1);
    };
    window.addEventListener("popstate", onPop);
    return () => { window.removeEventListener("popstate", onPop); clearTimeout(rearmRef.current); };
  }, []);

  // ── GAS fetch (initial + manual sync) ────────────────────────
  // Token is sent in POST body — never in URL (prevents token leakage in server logs)
  // Shared by syncFromGAS and gasPost — the two independent request paths in
  // this file. Since 2026-08-21 the server refuses every action except
  // changePassword while Staff col G is set (gas-backend.gs's doPost gate).
  // In the normal flow the client never meets that refusal: App renders
  // <ChangePasswordModal forced> before any request goes out. It shows up when
  // col G is flagged **mid-session** — this browser still holds
  // mustChangePassword:false from its login response. Flipping the flag
  // re-renders into the same forced modal the login path would have produced,
  // and persisting it means a reload does not bounce straight back out.
  // Deliberately NOT a logout: the session is still valid, it just cannot do
  // anything until the password is replaced.
  const flagPasswordChangeRequired = React.useCallback(() => {
    setUser(u => {
      if (!u || u.mustChangePassword) return u;
      const flagged = { ...u, mustChangePassword: true };
      writeSession(flagged);
      return flagged;
    });
  }, []);

  // ── Ending a session ─────────────────────────────────────────
  // One path for every way a session ends, so none of them can forget a
  // step (review SEC-F2 / UP-S7 / UP-S13):
  //   manual  — the user chose ออกจากระบบ. Revoke the token, clear every
  //             neofeed_* clinical key on this device, drafts included (PDPA
  //             data minimisation on a shared NICU workstation).
  //   expired / maxAge / elsewhere — the server already refused the token (maxAge:
  //             3 days; elsewhere: the account signed in on another device).
  //             Nothing to revoke; the saved session is cleared, nothing else.
  //   otherTab — another tab of this browser ended or replaced the shared
  //             session: this tab just leaves, and touches no storage.
  //   pharmacy — the sync answered Forbidden: the role is pharmacy now. The
  //             token still opens the TPN room's actions, so revoke and clear
  //             all but drafts (this user did not choose to abandon that
  //             order; 2026-10-30).
  // Then AppRoot remounts App, which is what actually wipes the previous
  // user's patients, log, view, ward and sync state off the screen.
  // Held in a ref so the sync/write callbacks can end a session without
  // depending on its identity.
  //
  // endedRef: set once this session has ended, so a request that was already
  // on its way (or a handler still running in the same tick) does nothing more.
  const endedRef = React.useRef(false);
  const endSession = React.useCallback((reason) => {
    // Once only, per App instance. A request this session sent before it ended
    // can still come back — a sync refused as Unauthorized because the logout
    // just revoked its token — and without this it would end the NEXT user's
    // session too: AppRoot's remount does not care which instance asked.
    if (endedRef.current) return;
    endedRef.current = true;
    // A page question still open (NEOFEED_ASK, outside React) names an infant and
    // would run this session's action on yes: it goes as a "no" (Vera, 2026-11-29).
    window.NEOFEED_ASK.dismissAll();
    const tok = userRef.current?.token || "";
    // "pharmacy": the token still works for the TPN room's actions, so it is
    // revoked here as at sign-in (loginRequest), and the calculator caches go
    // as on a manual logout (drafts stay).
    if (GAS_ON && tok && (reason === "manual" || reason === "pharmacy")) {
      gasRequest({ action: "logout", token: tok }, { timeoutMs: 10000 }).catch(() => {});
    }
    // "otherTab" means another tab already wrote the storage this would clear
    // (a sign-out, or a new account's sign-in): leave what it wrote alone.
    if (reason !== "otherTab") clearSession(reason === "manual" || reason === "pharmacy" ? "" : tok);
    if (reason === "manual" || reason === "pharmacy") {
      // The test store goes too (Vera, 2026-11-14): it holds names and orders,
      // and a ward PC is shared, so the next account must not inherit them.
      const prefixes = reason === "manual"
        ? ["neofeed_calc_", "neofeed_acked_", "neofeed_draft_", D_A.TEST_STORE_KEY]
        : ["neofeed_calc_", "neofeed_acked_", D_A.TEST_STORE_KEY];
      try {
        Object.keys(localStorage)
          .filter(k => prefixes.some(p => k.startsWith(p)))
          .forEach(k => localStorage.removeItem(k));
      } catch {}
    }
    try { if (window.google?.accounts?.id) google.accounts.id.disableAutoSelect(); } catch {}
    if (onSessionEnd) onSessionEnd(SESSION_NOTICES[reason] || null);
    else setUser(null);
  }, [onSessionEnd]);
  const endSessionRef = React.useRef(endSession);
  endSessionRef.current = endSession;

  // ── Another tab on this device ended or replaced the session ─────
  // The session is in localStorage now, shared by every tab of this browser, so a
  // sign-out in one tab ends the others at once (a ward PC is shared). Only the
  // token matters: a profile write that keeps the token changes nothing here.
  React.useEffect(() => {
    if (!GAS_ON || !user) return;
    const onStorage = (ev) => {
      if (ev.key !== null && ev.key !== "neofeed_session") return; // null = localStorage.clear()
      let next = null;
      try { next = ev.newValue ? JSON.parse(ev.newValue) : null; } catch {}
      if (!next || next.token !== userRef.current?.token) endSessionRef.current("otherTab");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [user?.email]);

  // Guards on the ONE request path that replaces client state wholesale.
  //
  // syncFromGAS has seven callers — four automatic (login, tab focus, day
  // rollover, the poll below) and three manual (the topbar button, the
  // banner's Sync now, SyncGate's retry) — and until 2026-09-16 no request had
  // any identity at all. Two in flight at once is not hypothetical: focus plus
  // the manual button, a second apart, against an Apps Script backend that can
  // take seconds to answer.
  //
  // `syncSeqRef` is the correctness half. Both responses call
  // setPatients/setLog unconditionally, so the LAST to arrive won rather than
  // the NEWEST: a slow request landing after a fast one silently rolled the
  // registry back to older data, with a fresh green "GAS · HH:MM" beside it
  // saying it was current. Every response now carries its own request's
  // sequence number and is dropped if a later request has been issued since.
  //
  // `inFlightRef` is only an economy measure, and it is deliberately NOT an
  // early return inside syncFromGAS: a fetch that never settles (Apps Script
  // occasionally just doesn't answer) would wedge it on forever and swallow
  // every later sync — including the "Sync now" button and SyncGate's retry,
  // the two controls someone reaches for precisely because a sync appears
  // stuck. Superseding is always safe, so a manual sync always goes through;
  // the AUTOMATIC callers skip while one is in flight, since they have nobody
  // waiting on them. It holds the request's start time rather than a boolean
  // so that even for them it expires: a request still unanswered after
  // SYNC_INFLIGHT_MAX_MS stops suppressing the poll, or one hung fetch would
  // silently end background syncing for the rest of the shift.
  const SYNC_INFLIGHT_MAX_MS = 60000;
  const inFlightRef = React.useRef(0);
  const syncSeqRef  = React.useRef(0);
  const syncInFlight = React.useCallback(
    () => inFlightRef.current > 0 && Date.now() - inFlightRef.current < SYNC_INFLIGHT_MAX_MS, []);
  // Round-trip of the last completed sync, in ms. Read by the topbar pill's
  // tooltip — a number the ward can quote when reporting "it's slow", instead
  // of everyone guessing. Not state: it must not re-render anything.
  const syncMsRef   = React.useRef(null);

  // ── Writes vs. the sync that replaces everything (review UP-S3) ─────────
  // syncSeqRef orders syncs against syncs, and nothing ordered them against
  // WRITES. A sync issued before Save was pressed returns a snapshot taken
  // before the row existed, and applying it wholesale deleted the entry the
  // nurse had just saved: the Dashboard said "No log entries yet", the
  // registry said NEEDS ENTRY, and saving again was refused by the server's
  // one-entry-per-date guard — the saved entry was unreachable until the next
  // poll. Every data write now registers here:
  //   writeGenRef     bumps when a write starts,
  //   pendingWritesRef counts writes still waiting for an answer.
  // A sync response is applied only if no write was pending when that sync was
  // issued AND none has started since; otherwise it is dropped (it may predate
  // a write) and a fresh sync goes out once every write has settled.
  //
  // unknownWriteRef is the other half (UP-S8 / UP-B10): a write whose answer
  // never came back readable — timeout, dropped connection, HTML error page —
  // may or may not have landed. Rolling its optimistic change back and letting
  // the user press Save again is how a duplicate gets made; keeping it and
  // pretending it saved is how a lost order looks saved. Neither: leave the
  // optimistic state as it is, re-sync, and let the server's snapshot decide —
  // an applied sync replaces patients and log wholesale, which keeps what
  // landed and drops what did not. Until that sync lands, further writes are
  // refused with a message saying why.
  const writeGenRef          = React.useRef(0);
  const pendingWritesRef     = React.useRef(0);
  const resyncAfterWritesRef = React.useRef(false);
  const unknownWriteRef      = React.useRef(false);
  const syncRef              = React.useRef(null);
  const beginWrite = React.useCallback(() => {
    writeGenRef.current++;
    pendingWritesRef.current++;
    let done = false;
    return (res) => {
      if (done) return;
      done = true;
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
      if (res && res.unknown) unknownWriteRef.current = true;
      // A server refusal means this device's picture disagrees with the
      // sheet's (a bed taken elsewhere, an entry already there, a deleted
      // session) — pull the sheet's version once the writes are done.
      if (res && !res.ok && res.refused) resyncAfterWritesRef.current = true;
      if (pendingWritesRef.current === 0 && (resyncAfterWritesRef.current || unknownWriteRef.current)) {
        resyncAfterWritesRef.current = false;
        if (!endedRef.current && syncRef.current) syncRef.current();
      }
    };
  }, []);

  // ── Backoff for automatic syncs during an outage (review UP-S6) ─────────
  // The poll's own gate is "SYNC_POLL_MS since the last SUCCESSFUL sync", and
  // a failure never moves that — so while Apps Script was down, every 30 s
  // tick was due and fired another request (20 in ten minutes from one tab,
  // each one an Audit_Log attempt against a backend already in trouble). Now
  // consecutive failures back off 1 → 2 → 4 min, capped at SYNC_POLL_MS.
  // Manual syncs (the Sync buttons, SyncGate's retry) never wait.
  const syncFailsRef       = React.useRef(0);
  const lastSyncAttemptRef = React.useRef(0);
  const syncBackingOff = React.useCallback(() => {
    const fails = syncFailsRef.current;
    if (!fails) return false;
    const wait = Math.min(D_A.SYNC_POLL_MS, 30000 * Math.pow(2, fails));
    return Date.now() - lastSyncAttemptRef.current < wait;
  }, []);

  // The patient records exactly as this device last received them from the
  // server, by sessionId — the `base` half of the three-way merge contract
  // with gas-backend.gs (review UP-S1). See handleEditPatient.
  const serverPatientsRef = React.useRef(new Map());
  // The wards the last sync said this account holds (ward-scoped access); null
  // until a sync names them, or when the backend predates the list.
  const [myWards, setMyWards] = React.useState(null);
  // Sequence number of the last sync whose snapshot was applied.
  const appliedSeqRef = React.useRef(0);

  // ── Sign-in: the snapshot it carried, and its timing (login speed, 2026-09-24)
  // A login reply can carry the first registry snapshot (loginRequest,
  // `wantSync`). It waits in loginSyncRef, in memory only and never in
  // sessionStorage, until the first-sync effect below applies it through
  // applySnapshot. signInRef holds the sign-in's timing marks until that first
  // snapshot lands. Then the admin dashboard shows the result (signInTiming), and
  // so does the console, so "login is slow" becomes a number. Seconds and a
  // character count only: no email, no patient.
  const loginSyncRef = React.useRef(null);   // { email, data } | null
  const signInRef    = React.useRef(null);   // { clickAt, replyAt, serverMs, chars, embedded } | null
  const [signInTiming, setSignInTiming] = React.useState(null);
  const finishSignInTiming = React.useCallback(() => {
    const s = signInRef.current;
    if (!s) return;
    signInRef.current = null;
    const appliedAt = perfNowMs();
    const t = {
      totalMs: Math.round(appliedAt - s.clickAt), loginMs: Math.round(s.replyAt - s.clickAt),
      dataMs: Math.round(appliedAt - s.replyAt), serverMs: s.serverMs, chars: s.chars, embedded: !!s.embedded,
    };
    try { console.info("[NeoFeed] sign-in timing " + JSON.stringify(t)); } catch (e) { /* no console: nothing to do */ }
    setSignInTiming(t);
  }, []);

  // ── Apply one registry snapshot ─────────────────────────────────────────
  // The body of a successful sync, and of the first snapshot a sign-in may
  // carry (login speed, 2026-09-24). Both go through this one path, so they can
  // never normalize a record differently. `seq` is the snapshot's place in
  // syncSeqRef's order.
  const applySnapshot = React.useCallback((data, seq) => {
    if (Array.isArray(data.patients)) {
      // Replace mock data with real GAS data (even if empty registry).
      // Bed labels are canonicalized here, at the single point every
      // patient record enters client state, so the registry cards, the
      // patient strip, the calculator's print header and the admin
      // dashboard all show one spelling without each having to normalize
      // (see D.normalizeBed — legacy rows carry "NICU 1-1"/"NICU-1").
      // Sex the same way, for the same reason (normalizeSex, UP-S4).
      // And the measurement arrays: a record already in the Sheet can hold
      // a null or non-object element (nothing validated them server-side
      // until the 2026-09-17 review, SEC-B3), and a dozen readers do
      // `x.w` / `x.dol` — one bad element blanked every device on the next
      // sync. Dropping them here keeps the ward working; the server still
      // holds the bad cell, which `sheetHealthReport()` counts, and refuses
      // edits to that record until it is corrected.
      const cleanMeasures = (arr) => Array.isArray(arr)
        ? arr.filter(x => x && typeof x === "object" && !Array.isArray(x)) : arr;
      const incoming = data.patients.map(p =>
        ({ ...p, currentBed: D_A.normalizeBed(p.currentBed), sex: normalizeSex(p.sex),
           weights: cleanMeasures(p.weights), lengths: cleanMeasures(p.lengths),
           hcs: cleanMeasures(p.hcs), bedHistory: cleanMeasures(p.bedHistory) }));
      // The merge base is what the SERVER holds — normalizations of its own
      // values only (bed, sex, bad array elements). Nothing derived goes in
      // here, or a value this device invented would read as "unchanged" and
      // never be written back. See handleEditPatient.
      serverPatientsRef.current = new Map(incoming.map(p => [p.sessionId, p]));
      // …then, for state only, give every record a date of birth.
      //
      // D_A.dolAtDate anchors DOL on dob (see data.js). A record registered
      // through NewPatientModal always has one, but a legacy or imported row
      // may not, and without it DOL falls back to admissionDate + the first
      // weights[] row's DOL — the anchor that moves when someone records a
      // birth measurement for an outborn infant. dob is exactly what that
      // pair encodes (dob = admitDate − (admitDol − 1)), so deriving it once
      // here puts every record on the anchor that cannot move. The first
      // edit of that record persists it for real.
      const withDob = incoming.map(D_A.withDerivedDob);
      // The server's patients replace the server's; the test ones stay.
      const fromServer = withDob.filter(p => !D_A.isTestSession(p.sessionId));
      setPatients(prev => [...fromServer, ...prev.filter(p => D_A.isTestSession(p.sessionId))]);
      // Never auto-pick a patient — keep the current selection only if it
      // still exists in the fresh data, otherwise fall back to none (registry list).
      setActiveId(prev => (D_A.isTestSession(prev) || data.patients.some(p => p.sessionId === prev)) ? prev : null);
      // The wards this account holds, as the server names them with every sync
      // (ward-scoped access, 2026-11-24). A backend from before sends no list:
      // null, every ward, as it was then.
      setMyWards(Array.isArray(data.wards) ? data.wards.filter(k => D_A.wardByKey(k)) : null);
    }
    // Normalize before anything reads it: Sheets hands `ts` back as a date
    // value (stringified to "Sun Aug 17 2026 …"), which never matches a
    // YYYY-MM-DD comparison, and rows arrive in insertion order rather
    // than date order. See D.normalizeLogMap.
    if (data.log) setLog(prev => ({ ...D_A.normalizeLogMap(data.log), ...onlyTestKeys(prev) }));
    // Both ways: switched on, the card appears and a nurse's Submit goes;
    // switched off again, both come back on the same sync.
    const nursingServed = !!data.nursing && typeof data.nursing === "object" && !Array.isArray(data.nursing);
    setNursingLive(nursingServed);
    setNursing(prev => ({ ...(nursingServed ? D_A.normalizeNursingMap(data.nursing) : {}), ...onlyTestKeys(prev) }));
    // Every write this device made has now been checked against the sheet.
    unknownWriteRef.current = false;
    appliedSeqRef.current = seq;
    syncFailsRef.current = 0;
    setSyncError("");
    setSyncState("ok");
    setLastSync(new Date());
    // The first snapshot after a sign-in closes its timing (see signInRef).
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
    // A response from a superseded request must not touch state at all; the
    // request that superseded it owns both the state and the flag.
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
      action: "getActivePatients", token: u.token || "",
      // The server returns only patients within its sync window (active, or
      // discharged ≤30 days) unless an admin asks for the archive — admins
      // handle data-subject requests and readmissions. The server re-checks
      // the role; this flag alone grants nothing. Sent only while an admin
      // has switched the archive on (UP-S14).
      includeArchived: u.role === "admin" && includeArchivedRef.current,
    })
      .then(data => {
        if (stale()) return;
        settle();
        // Auth expired → end the session: back to the login screen, with every
        // piece of the previous user's state gone (SEC-F2) and a notice saying
        // why (UP-S7).
        if (data.error === "Unauthorized") {
          endSessionRef.current(unauthorizedReason(data));
          return;
        }
        // The pharmacy allow-list is the one thing that answers this action
        // Forbidden: the account's role became pharmacy mid-session. It used
        // to leave the registry, names included, on screen until the idle
        // logout (attack pass, 2026-10-30).
        if (data.error === "Forbidden") {
          endSessionRef.current("pharmacy");
          return;
        }
        // This path, not gasPost, is where a mid-session col G flag actually
        // lands: syncFromGAS is the call that fires on login, on tab focus and
        // on day rollover, and it does its own fetch. Without this branch the
        // refusal fell into the generic `data.error` case below and did nothing
        // but turn the sync pill red — the server secure, the app apparently
        // just broken.
        if (data.error === "PasswordChangeRequired") {
          flagPasswordChangeRequired();
          setSyncState("error");
          return;
        }
        if (data.error) {
          // ServiceUnavailable (a Google auth hiccup) lands here too, and on
          // purpose: it is a failed sync — backoff, red pill, the server's own
          // words — and never a logout. Said once per outage, not every retry.
          if (syncFailsRef.current === 0 && data.code) showToast(String(data.error), "error");
          failed(String(data.error));
          return;
        }

        // UP-S3: this snapshot may predate a write — drop it and ask again
        // once the writes have answered. Not a failure, so no backoff.
        if (pendingAtStart > 0 || writeGenRef.current !== genAtStart) {
          if (pendingWritesRef.current > 0) resyncAfterWritesRef.current = true;
          else if (syncRef.current) syncRef.current();
          return;
        }

        applySnapshot(data, seq);
      })
      .catch(err => {
        if (stale()) return;
        settle();
        console.warn("GAS sync failed:", err);
        failed(err && err.kind ? err.message : "");
      });
  }, [flagPasswordChangeRequired, applySnapshot]);
  syncRef.current = syncFromGAS;

  // Sync after login. Fires when the user changes (null → logged-in object) and
  // when a pending temp password clears. Two rules (login speed, 2026-09-24):
  //
  // - Not while a temp password is pending. The server refuses every request
  //   but changePassword then, so this sync could only fail. And nothing ran it
  //   again once the password was changed: the effect was keyed on email alone,
  //   so a new account sat on a "server error" until the next poll. Keyed on
  //   the flag too, so clearing it syncs at once.
  // - A sign-in whose reply carried the first snapshot applies that instead of
  //   asking for it again.
  React.useEffect(() => {
    if (!user) return;
    // (Its timing is dropped too: it would count the time spent choosing a
    // new password.)
    if (user.mustChangePassword) { loginSyncRef.current = null; signInRef.current = null; return; }
    const carried = loginSyncRef.current;
    loginSyncRef.current = null;
    if (carried && carried.email === user.email && GAS_ON && !endedRef.current) {
      // Its own place in the sync order, so any sync issued earlier and still
      // in flight is recognised as older and dropped when it lands.
      const seq = ++syncSeqRef.current;
      lastSyncAttemptRef.current = Date.now();
      if (signInRef.current) syncMsRef.current = Math.round(signInRef.current.replyAt - signInRef.current.clickAt);
      applySnapshot(carried.data, seq);
      return;
    }
    syncFromGAS();
  }, [user?.email, user?.mustChangePassword]);

  // Keep the registry honest without a manual refresh. The app used to fetch
  // once at login and then never again, so on a workstation left open all
  // shift the "Active / Logged today / Needs entry" strip showed whatever was
  // true when the tab was opened — entries logged from another device (or a
  // patient discharged elsewhere) simply never appeared. Refetch when the tab
  // comes back to the foreground, and when the local day rolls over.
  const today = D_A.useTodayLocal();
  const lastSyncRef = React.useRef(0);
  React.useEffect(() => { if (lastSync) lastSyncRef.current = lastSync.getTime(); }, [lastSync]);
  React.useEffect(() => {
    if (!GAS_ON || !user) return;
    const RESYNC_AFTER_MS = 60000;   // don't re-hit GAS on every tab flick
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      // A pending temp password: the server would refuse it (see the
      // first-sync effect, which syncs the moment the flag clears).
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

  // ── Background poll ──────────────────────────────────────────
  // The refetch above only fires on an event the ward's own workstation never
  // raises. That machine sits on the registry, focused, for a whole shift:
  // no visibilitychange, no focus, no day rollover until midnight — so after
  // the login sync it never pulled again, and the "ข้อมูลไม่เป็นปัจจุบัน"
  // banner appeared at the 15-minute mark and then simply stayed, since the
  // only thing that could clear it was a human clicking Sync. That is the
  // reported "sync ใช้เวลานานกว่าปกติ": not a slow round trip, a sync nothing
  // ever asked for. (The screenshot that opened this: pill and rail both
  // reading 14:43, wall clock 15:02, banner at 18 minutes.)
  //
  // Every condition here is a reason NOT to spend a request, and each one is
  // load-bearing:
  //   hidden tab     — a backgrounded PWA or a second monitor's tab must cost
  //                    nothing; the focus handler above covers its return.
  //   offline        — the fetch can only fail, and a failure flips syncState
  //                    to "error", which downgrades the banner's own message
  //                    from "ออฟไลน์" to a generic stale one. Worse, not better.
  //   in flight      — see syncInFlight; the poll has nobody waiting on it,
  //                    and the check expires so a hung fetch cannot end
  //                    background syncing for the rest of the shift.
  //   synced just now— a manual Sync or a focus refresh seconds ago already
  //                    did this poll's job.
  //   backing off    — the last attempts failed; see syncBackingOff.
  //
  // setInterval, not setTimeout chaining: a laptop that suspends fires this
  // once on wake rather than accumulating a backlog, which is what we want.
  React.useEffect(() => {
    if (!GAS_ON || !user) return;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (userRef.current?.mustChangePassword) return;   // refused until changed
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      if (syncInFlight()) return;
      if (syncBackingOff()) return;
      if (Date.now() - lastSyncRef.current < D_A.SYNC_POLL_MS) return;
      syncFromGAS();
    };
    // Checked every 30 s but only ACTS every SYNC_POLL_MS (the lastSyncRef
    // guard above). The gap matters: a tab that was hidden or offline when its
    // slot came round picks the sync up within half a minute of coming back,
    // instead of waiting out another full four.
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [user?.email, syncFromGAS, syncInFlight]);
  // ── Staleness signal ─────────────────────────────────────────
  // Two inputs, both needed. `online`/`offline` fire immediately when the
  // network drops, which is the fast path; the 30 s tick covers everything
  // else — a server that stopped answering, a session that expired, a laptop
  // that woke from sleep with the wifi still "connected" but going nowhere.
  //
  // 30 s is chosen against SYNC_WARN_MS (5 min): fine enough that the banner
  // appears within a small fraction of the threshold it is announcing, coarse
  // enough to be invisible. The interval is unconditional — a device can go
  // offline before login, and the login screen is exactly where "you have no
  // network" is the useful message.
  React.useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    const t = setInterval(() => setStaleTick(n => n + 1), 30000);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      clearInterval(t);
    };
  }, []);

  // The decision itself lives in data.js so it can be pinned by a test —
  // see test/verify-sync-freshness.cjs. This only reads it.
  // staleTick is referenced so the memo actually re-runs on the interval.
  const freshness = React.useMemo(
    () => D_A.syncFreshness({
      gasOn: GAS_ON, online, syncState,
      lastSyncMs: lastSync ? lastSync.getTime() : null,
      nowMs: Date.now(),
    }),
    [online, syncState, lastSync, staleTick]);

  // Day rollover: everything DOL- and today-derived needs re-deriving, and a
  // fresh pull makes sure the new day starts from the sheet's current truth.
  const firstDayRef = React.useRef(true);
  React.useEffect(() => {
    if (firstDayRef.current) { firstDayRef.current = false; return; }
    if (GAS_ON && user && !syncBackingOff()) syncFromGAS();
  }, [today]);

  // Ctrl/Cmd+K dispatches __open_picker (bottom of this file) and nothing was
  // listening, so the shortcut was swallowed for nothing (review UP-S17).
  // Only once the workspace is actually on screen — never over the login
  // screen, the forced password change or the first-load gate.
  const shellReadyRef = React.useRef(false);
  React.useEffect(() => {
    const open = () => { if (shellReadyRef.current) setPickerOpen(true); };
    document.addEventListener("__open_picker", open);
    return () => document.removeEventListener("__open_picker", open);
  }, []);

  // A create refused because that date already has an entry (DuplicateDate)
  // used to be a dead end: the entry was on the server, not on this device, so
  // the Dashboard could not open it. The refusal now asks for a re-sync, and
  // when that lands the existing entry is opened for editing — if the user is
  // still on that patient's new-order form. Any typed values are not lost:
  // calculator.jsx keeps them as a draft for that patient and date and offers
  // it on the entry it opens.
  const [pendingOpen, setPendingOpen] = React.useState(null);

  // ── Brand accent ─────────────────────────────────────────────
  // Was driven by tweaks-panel.jsx, a design-tool panel (postMessage to/from
  // any origin) that shipped to every clinical page load for a colour picker.
  // Removed 2026-09-11 (review C5); the default accent it always resolved to
  // stays.
  React.useEffect(() => {
    document.documentElement.style.setProperty("--brand", `oklch(38.5% 0.047 170)`);
  }, []);

  // ── Shared GAS write helper ───────────────────────────────────
  // Sorts every outcome of a request into one result shape, so a caller can
  // tell "refused" from "never sent" from "nobody knows":
  //   { ok: true, ...reply }                   landed
  //   { ok: false, conflict: true, current }   optimistic-lock conflict — no
  //                                            toast; the Calculator shows it
  //   { ok: false, unauthorized: true }        session over → login screen
  //   { ok: false, mustChangePassword: true }  see flagPasswordChangeRequired
  //   { ok: false, refused: true, code, … }    the server answered and did NOT
  //                                            write (Busy, ServiceUnavailable,
  //                                            SchemaMismatch, DuplicateDate,
  //                                            and every older refusal)
  //   { ok: false, offline: true }             nothing was sent
  //   { ok: false, unknown: true }             may or may not have landed —
  //                                            see unknownWriteRef
  // Every failure carries a Thai `error` a modal can show in place. With
  // { quiet: true } the caller shows it and no toast fires (UP-S9).
  const gasPost = React.useCallback(async (payload, { quiet = false } = {}) => {
    if (!GAS_ON) return { ok: true };
    const toast = (msg) => { if (!quiet) showToast(msg, "error"); };
    let data;
    try {
      data = await gasRequest({ ...payload, token: userRef.current?.token });
    } catch (e) {
      if (endedRef.current) return { ok: false, ended: true, error: "" };
      console.warn("GAS POST failed:", e);
      const kind = (e && e.kind) || "network";
      if (kind === "offline") {
        const error = `บันทึกไม่สำเร็จ — ${gasErrorText("offline")}`;
        toast(error);
        return { ok: false, offline: true, networkError: true, error };
      }
      const error = `ไม่ทราบผลการบันทึก — ${gasErrorText(kind)} · กำลังซิงก์ตรวจสอบกับเซิร์ฟเวอร์ก่อนให้บันทึกซ้ำ`;
      toast(error);
      return { ok: false, unknown: true, networkError: kind === "network", timeout: kind === "timeout", error };
    }
    // The answer to a request from a session that has since ended belongs to
    // nobody on screen now — no toast, no logout of whoever is signed in.
    if (endedRef.current) return { ok: false, ended: true, error: "" };
    if (data.error === "Unauthorized") {
      const reason = unauthorizedReason(data);
      if (!quiet) showToast(SESSION_NOTICES[reason].title, "error");
      endSessionRef.current(reason);
      return { ok: false, unauthorized: true, error: SESSION_NOTICES[reason].title };
    }
    // Without this the refusal would fall through to the generic handler
    // below and toast "บันทึกไม่สำเร็จ: PasswordChangeRequired" — an
    // untranslated error code — at a user with no route to the
    // change-password screen. See flagPasswordChangeRequired above.
    if (data.error === "PasswordChangeRequired") {
      flagPasswordChangeRequired();
      return { ok: false, mustChangePassword: true };
    }
    if (data.conflict) return { ok: false, conflict: true, current: data.current };
    if (data.error) {
      // SchemaMismatch is the server telling staff exactly what is wrong with
      // the sheet — shown verbatim, not wrapped in a generic prefix.
      const error = data.code === "SchemaMismatch" ? String(data.error) : `บันทึกไม่สำเร็จ: ${data.error}`;
      toast(error);
      // `needsConfirm` (registerPatient: the id is taken, or the infant looks
      // like one already on file) used to be dropped right here, so the one
      // caller that asks about it, handleAddPatient, never saw it (2026-09-27
      // audit). `message` is the server's own sentence, for a dialog.
      // `serverError` is the refusal without the "บันทึกไม่สำเร็จ" prefix, for
      // a caller whose action is not a save (HelpRequestModal).
      return { ok: false, refused: true, error, serverError: String(data.error), code: data.code || "", retryable: !!data.retryable,
        ...(data.needsConfirm ? { needsConfirm: true, message: String(data.error) } : {}),
        ...(data.entryId ? { entryId: data.entryId } : {}) };
    }
    return { ok: true, ...data };
  }, [flagPasswordChangeRequired]);

  // Every DATA write goes through here, so the sync guard (beginWrite) knows
  // it is in flight. changePassword and the edit-lock heartbeat are not data
  // writes and do not.
  const writeGAS = (payload, opts) => {
    // The test area's last line (2026-11-14): a TEST- id never leaves this
    // browser, whichever handler forgot to take its local branch.
    const sid = payload && (payload.sessionId || (payload.patient && payload.patient.sessionId));
    if (D_A.isTestSession(sid)) {
      console.error("[NeoFeed] refused a backend write for a test session: " + (payload.action || ""));
      return Promise.resolve({ ok: false, refused: true, error: TEST_BLOCKED_MSG });
    }
    const end = beginWrite();
    return gasPost(payload, opts).then(res => { end(res); return res; });
  };
  // A TEST- id saves locally (the same branch a no-backend dev build takes).
  const isLocalId = (id) => !GAS_ON || D_A.isTestSession(id);
  // A server record in "อื่นๆ" takes no saves until it has a real bed.
  const readOnlyRefusal = (id, quiet = false) => {
    if (!GAS_ON) return null;
    const rec = patients.find(x => x.sessionId === id);
    if (!D_A.isReadOnlyOther(rec)) return null;
    if (!quiet) showToast(READ_ONLY_OTHER_MSG, "error");
    return { ok: false, refused: true, error: READ_ONLY_OTHER_MSG };
  };
  // The test patients follow every change into localStorage.
  // Never after the session ended: a late render must not write back what
  // endSession just cleared.
  React.useEffect(() => {
    if (GAS_ON && !endedRef.current) saveTestStore(user && user.email, patients, log, nursing);
  }, [patients, log, nursing]);
  // A sign-in inside this mount (the login screen is part of App): load that
  // account's test patients, or delete another account's.
  const testOwnerRef = React.useRef(user && user.email);
  React.useEffect(() => {
    const email = user && user.email;
    if (!GAS_ON || !email || testOwnerRef.current === email) return;
    testOwnerRef.current = email;
    // Replaces, never adds to, the test patients on screen: whatever another
    // account left in state goes, remount or not (Vera, 2026-11-14).
    const st = loadTestStore(email);
    const notTest = (map) => Object.fromEntries(Object.entries(map || {}).filter(([k]) => !D_A.isTestSession(k)));
    setPatients(prev => [...prev.filter(p => !D_A.isTestSession(p.sessionId)), ...st.patients]);
    setLog(prev => ({ ...notTest(prev), ...st.log }));
    setNursing(prev => ({ ...notTest(prev), ...st.nursing }));
  }, [user && user.email]);

  // NF-02's weekly counts for the Admin page: a read, so not a writeGAS, and
  // quiet, because the card shows its own state (UsageCard).
  const loadUsage = React.useCallback(() => gasPost({ action: "getUsageWeekly" }, { quiet: true }), [gasPost]);
  // The Admin page's ward control (ward-scoped access, 2026-11-24). Both quiet:
  // the card shows its own state and the server's refusal in its own words.
  const staffWardsApi = React.useMemo(() => ({
    load: () => gasPost({ action: "getStaffWards" }, { quiet: true }),
    save: (email, wards) => gasPost({ action: "setStaffWards", email, wards }, { quiet: true }),
  }), [gasPost]);

  // While an earlier write's result is unknown, a new write may be that same
  // order or registration a second time — refuse it, and make sure the sync
  // that settles the question is on its way.
  const blockedByUnknownWrite = (quiet = false) => {
    if (!GAS_ON || !unknownWriteRef.current) return null;
    const error = "ยังไม่ทราบผลการบันทึกครั้งก่อน — กำลังซิงก์ตรวจสอบกับเซิร์ฟเวอร์ รอสักครู่แล้วลองใหม่";
    if (!quiet) showToast(error, "error");
    if (pendingWritesRef.current === 0 && !syncInFlight()) syncFromGAS();
    return { ok: false, blocked: true, error };
  };

  // ── Handlers ─────────────────────────────────────────────────
  // Creates a brand-new Daily_Log row. Returns a promise resolving to
  // { ok, entryId, lastModified } so the Calculator can remember the id and
  // switch to handleUpdateToGAS for any further save within the same visit
  // (prevents the old "draft" + "submit" duplicate-row behavior).
  const handleLogToGAS = (sent) => {
    const id = active.sessionId;
    // By the order's own date: a form opened before midnight may be saved after it.
    const skip = entrySkips[id];
    const entry = withEntrySkip(sent, skip?.day === D_A.normalizeDateStr(sent.ts || D_A.todayLocal()) ? skip : null);
    // todayLocal(), not toISOString() — the latter is the UTC date, so an entry
    // saved on night shift (before 07:00 ICT) was stamped with yesterday.
    const ts = entry.ts || D_A.todayLocal();
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    // Taken before the request: the re-sync a refusal triggers is issued
    // before reconcile runs, and that is exactly the sync that must count.
    const seqAtSave = syncSeqRef.current;
    const tempId = "tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const who = user?.email || "";
    // Optimistic insert under a temp id — reconciled with the real entryId below,
    // or rolled back if the write never actually lands.
    // Re-sorted on insert, not just appended: a back-filled past date would
    // otherwise sit at the end of the array, where every "latest entry" read
    // (`entries[entries.length - 1]`) would mistake it for the newest one.
    setLog(prev => ({ ...prev, [id]: D_A.normalizeLogEntries(
      [...(prev[id] || []), { ...entry, ts, entryId: tempId, lastModified: ts, submittedBy: who, lastModifiedBy: who }]) }));

    const reconcile = (res) => {
      if (res.ok) {
        setLog(prev => ({ ...prev, [id]: (prev[id] || []).map(e =>
          e.entryId === tempId ? { ...e, entryId: res.entryId, lastModified: res.lastModified } : e) }));
        showToast(`Logged DOL ${D_A.entryDol(active, { ...entry, ts })} · ${entry.status === "submitted" ? "Submitted" : "Draft saved"}`);
      } else if (res.unknown) {
        // UP-B10: not rolled back. The provisional row stays until the
        // verification sync replaces this patient's log with the sheet's —
        // which keeps the row if it landed and drops it if it did not.
      } else {
        setLog(prev => ({ ...prev, [id]: (prev[id] || []).filter(e => e.entryId !== tempId) }));
        if (isDuplicateDate(res)) {
          setPendingOpen({ sessionId: id, entryId: res.entryId || "",
            date: D_A.normalizeDateStr(ts), afterSeq: seqAtSave });
        }
      }
      return res;
    };

    if (isLocalId(id)) return Promise.resolve(reconcile({ ok: true, entryId: localEntryId(tempId), lastModified: ts }));
    return writeGAS({ action: "logDailyNutrition", sessionId: id, entry: { ...entry, ts } }).then(reconcile);
  };

  // Updates an existing Daily_Log row in place (optimistic-locked by entryId+lastModified).
  // On conflict, does NOT touch local state or the caller's form — the Calculator keeps
  // whatever the user typed and decides how to surface the conflict.
  const handleUpdateToGAS = (entryId, expectedLastModified, sent) => {
    const id = active.sessionId;
    // The reason stays with its order: a calcInput key that goes missing reads as a
    // changed order in gas-backend.gs (_orderWithoutIo).
    const replaced = (log[id] || []).find(e => e.entryId === entryId);
    const entry = withEntrySkip(sent, replaced?.calcInput?.entryLockSkip);
    const ts = entry.ts || D_A.todayLocal();   // local date, not UTC — see handleLogToGAS
    const who = user?.email || "";
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);

    const apply = (res) => {
      if (res.ok && res.revised) {
        // Editing a published row never overwrote it — gas-backend.gs
        // appended a new revision instead. Match that locally: mark the old
        // row superseded and add the new one, rather than overwriting the
        // old row's own content with the edit (which would show data the
        // sheet no longer agrees with until the next resync).
        // normalizeLogEntries both sorts the result AND drops the row just
        // marked superseded, so the visible list ends up exactly like a
        // fresh sync would show it.
        setLog(prev => ({ ...prev, [id]: D_A.normalizeLogEntries([
          ...(prev[id] || []).map(e => e.entryId === entryId ? { ...e, supersededAt: res.lastModified } : e),
          { ...entry, ts, entryId: res.entryId, lastModified: res.lastModified, lastModifiedBy: who,
            submittedBy: who, published: "", publishedBy: "",
            revisionNumber: res.revisionNumber, revisionOf: entryId, supersededAt: "" },
        ]) }));
        // A row of its own on the sheet, and the same order when its number stayed (an
        // I/O-only save, Current weight corrected with the TPN as it was): then the day
        // was updated, no new version made (Vera, 2026-12-27).
        showToast(D_A.savedSameOrder(replaced, res)
          ? `อัปเดต DOL ${D_A.entryDol(active, { ...entry, ts })} แล้ว`
          : `สร้างฉบับแก้ไขใหม่สำหรับ DOL ${D_A.entryDol(active, { ...entry, ts })}`);
      } else if (res.ok) {
        setLog(prev => ({ ...prev, [id]: (prev[id] || []).map(e =>
          e.entryId === entryId ? { ...e, ...entry, ts, lastModified: res.lastModified, lastModifiedBy: who } : e) }));
        showToast(`อัปเดต DOL ${D_A.entryDol(active, { ...entry, ts })} แล้ว`);
      }
      // Nothing was applied before the answer, so an unknown result has
      // nothing to roll back — the verification sync shows what the row is.
      return res;
    };

    if (isLocalId(id)) return Promise.resolve(apply({ ok: true, lastModified: new Date().toISOString() }));
    return writeGAS({ action: "updateDailyNutrition", sessionId: id, entryId, expectedLastModified, entry: { ...entry, ts } }).then(apply);
  };

  // Current weight of a submitted order, corrected from the log page (Pp, 2026-12-27:
  // "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น"). One number goes out; the backend
  // writes the stored order with it and keeps the order's number (gas-backend.gs
  // correctCurrentWeight), so there is no Submit and no new version. Quiet: the
  // dialog shows a refusal, with what was typed still in it.
  const handleCorrectWeight = async (entry, wtG) => {
    const id = active.sessionId;
    const who = user?.email || "";
    const blocked = blockedByUnknownWrite(true);
    if (blocked) return blocked;
    const readOnly = readOnlyRefusal(id, true);
    if (readOnly) return readOnly;
    const check = D_A.weightFixCheck(active, entry, wtG);
    if (!check.ok) return { ok: false, error: check.why || "ใส่ Current weight ก่อน" };
    const res = isLocalId(id)
      ? { ok: true, revised: true, entryId: localEntryId("tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2)),
          lastModified: new Date().toISOString(), revisionNumber: (Number(entry.revisionNumber) || 1) + 1,
          weight: check.wtG, tpnWtOverrideG: check.heldG }
      : await writeGAS({ action: "correctCurrentWeight", sessionId: id, entryId: entry.entryId,
          expectedLastModified: entry.lastModified, curWtG: check.wtG }, { quiet: true });
    if (res.conflict) {
      syncFromGAS();
      return { ok: false, error: `ใบสั่งนี้ถูกแก้จากอีกเครื่อง (${res.current?.lastModifiedBy || "ผู้ใช้อื่น"}) — ปิดแล้วเปิดใหม่อีกครั้ง` };
    }
    if (!res.ok) return res;
    // A row of its own on the sheet, as every save on a submitted order is: the
    // old one is superseded and the new one is the same order with the weight.
    const weight = Number(res.weight) > 0 ? Number(res.weight) : check.wtG;
    const held = res.tpnWtOverrideG == null ? check.heldG : Number(res.tpnWtOverrideG) || 0;
    setLog(prev => ({ ...prev, [id]: D_A.normalizeLogEntries([
      ...(prev[id] || []).map(e => e.entryId === entry.entryId ? { ...e, supersededAt: res.lastModified } : e),
      { ...entry, weight, calcInput: { ...entry.calcInput, curWtG: weight, tpnWtOverrideG: held },
        entryId: res.entryId, lastModified: res.lastModified, lastModifiedBy: who, published: "", publishedBy: "",
        revisionNumber: res.revisionNumber, revisionOf: entry.entryId, supersededAt: "" },
    ]) }));
    showToast(`แก้ Current weight DOL ${D_A.entryDol(active, entry)} เป็น ${weight} g แล้ว · ใบสั่งฉบับเดิม`);
    return res;
  };

  // Marks an existing Daily_Log row published — locks it against further
  // in-place edits (gas-backend.gs publishDailyLog; further edits go through
  // handleUpdateToGAS's res.revised branch above instead). One-directional:
  // there is no unpublish.
  // `quiet`: the lock Submit takes after its own save, which has already said
  // what happened (2026-10-28).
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
        setLog(prev => ({ ...prev, [id]: (prev[id] || []).map(e =>
          e.entryId === entryId ? { ...e, published: res.publishedAt, publishedBy: who } : e) }));
        if (!quiet) showToast(`ส่งรายการเพื่อตรวจทานแล้ว`);
      }
      return res;
    };

    if (isLocalId(id)) return Promise.resolve(apply({ ok: true, publishedAt: new Date().toISOString() }));
    return writeGAS({ action: "publishLog", sessionId: id, entryId, expectedLastModified }).then(apply);
  };

  // Permanently removes a Daily_Log row — admin-only (gated where this is passed
  // down to DailyLog), audited server-side. Optimistic delete with rollback on
  // a definite failure; an unknown one waits for the verification sync.
  const handleDeleteEntry = (entry) => {
    const id = active.sessionId;
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    const prevEntries = log[id] || [];
    setLog(prev => ({ ...prev, [id]: (prev[id] || []).filter(e => e.entryId !== entry.entryId) }));
    // The DOL the table showed for this row — from its date, not its stored column.
    const shownDol = D_A.entryDol(active, entry);

    if (isLocalId(id)) { showToast(`ลบบันทึก DOL ${shownDol} แล้ว`); return Promise.resolve({ ok: true }); }
    return writeGAS({ action: "deleteDailyNutrition", sessionId: id, entryId: entry.entryId }).then(res => {
      if (res.ok) showToast(`ลบบันทึก DOL ${shownDol} แล้ว`);
      else if (!res.unknown) setLog(prev => ({ ...prev, [id]: prevEntries }));
      return res;
    });
  };

  // ── Nursing I/O (UX roadmap #4) ──────────────────────────────
  // The modal hands back { entry, weightG, dol, record }: entry is null when
  // only a weight was typed, record is the row being edited (null = new). The
  // weight goes through handleWeightUpdate — the growth chart's own path — so a
  // nurse's weight is an ordinary measurement in weights[], seen by the chart,
  // "Wt now", the stale-weight alert and the Calculator alike. Resolves
  // { ok: true } or { ok: false, error } for the modal to show in place.
  const handleNursingSave = async ({ entry, weightG, dol, record }) => {
    const id = active.sessionId;
    const who = user?.email || "";
    const readOnly = readOnlyRefusal(id, true);
    if (readOnly) return readOnly;
    if (entry) {
      const blocked = blockedByUnknownWrite(true);
      if (blocked) return blocked;
      if (record && record.entryId && !String(record.entryId).startsWith("tmp_")) {
        const res = !isLocalId(id)
          ? await writeGAS({ action: "updateNursingEntry", sessionId: id, entryId: record.entryId,
              expectedLastModified: record.lastModified, entry }, { quiet: true })
          : { ok: true, lastModified: new Date().toISOString() };
        if (res.conflict) {
          syncFromGAS();
          return { ok: false, error: `บันทึกนี้ถูกแก้จากอีกเครื่อง (${res.current?.lastModifiedBy || "ผู้ใช้อื่น"}) — ปิดแล้วเปิดใหม่หลังซิงก์` };
        }
        if (!res.ok) return res;
        setNursing(prev => ({ ...prev, [id]: (prev[id] || []).map(r => r.entryId === record.entryId
          ? { ...r, ...entry, ts: record.ts, lastModified: res.lastModified, lastModifiedBy: who } : r) }));
      } else {
        const tempId = "tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2);
        const now = new Date().toISOString();
        setNursing(prev => D_A.normalizeNursingMap({ ...prev, [id]: [...(prev[id] || []),
          { ...entry, entryId: tempId, enteredBy: who, lastModified: now, lastModifiedBy: who }] }));
        const res = !isLocalId(id)
          ? await writeGAS({ action: "logNursingEntry", sessionId: id, entry }, { quiet: true })
          : { ok: true, entryId: localEntryId(tempId), lastModified: now };
        if (res.ok) {
          setNursing(prev => ({ ...prev, [id]: (prev[id] || []).map(r =>
            r.entryId === tempId ? { ...r, entryId: res.entryId, lastModified: res.lastModified } : r) }));
        } else if (!res.unknown) {
          // An unknown result keeps the provisional row for the verification
          // sync to settle, as an order save does (UP-B10).
          setNursing(prev => ({ ...prev, [id]: (prev[id] || []).filter(r => r.entryId !== tempId) }));
          if (isDuplicateDate(res)) {
            syncFromGAS();
            return { ok: false, error: "มีบันทึก I/O ของวันที่นี้แล้ว (อาจบันทึกจากอีกเครื่อง) — ปิดหน้าต่างนี้แล้วแตะรายการเดิมเพื่อแก้ไข" };
          }
          return res;
        } else return res;
      }
    }
    if (weightG != null) {
      const rec = patients.find(p => p.sessionId === id);
      const sent = handleWeightUpdate(id, D_A.upsertWeight(rec?.weights || [], dol, weightG), { quiet: true });
      // Awaited, not fire-and-forget: a refusal must reach the form while it
      // still holds the typed weight (review of 2026-09-24 — a weight-only
      // save said "saved", closed, and then lost the weight to a Busy).
      const wres = sent === false
        ? { ok: false, error: "ยังบันทึกน้ำหนักไม่ได้ — รอผลการบันทึกครั้งก่อนแล้วลองใหม่" }
        : await sent;
      if (!wres || !wres.ok) {
        // Once the I/O row has landed the form must close anyway: a second
        // Save from it would be a second record for the date, or an edit
        // against a stamp that has since moved. The weight is the one thing to
        // re-type.
        if (!entry) return { ok: false, error: (wres && wres.error) || "บันทึกน้ำหนักไม่สำเร็จ — ลองใหม่อีกครั้ง" };
        showToast("บันทึก I/O แล้ว แต่ยังบันทึกน้ำหนักไม่ได้ — ใส่น้ำหนักอีกครั้งหลังซิงก์", "error");
        return { ok: true };
      }
    }
    // A weight alone leaves the order owed (see weightNudge): say so here too,
    // as a warning, which stays up long enough to read and carries no "✓".
    const saved = entry ? "บันทึก I/O ประจำวันแล้ว" : "บันทึกน้ำหนักแล้ว";
    const owed = weightG != null ? orderOwedDay(patients.find(p => p.sessionId === id)) : null;
    if (!owed) showToast(saved);
    else {
      const day = owed !== D_A.todayLocal() ? "เมื่อวาน" : "วันนี้";
      showToast(ordersReadOnly || role === "nurse"
        ? `${saved} แต่ยังค้างใน Needs entry แจ้งแพทย์ให้ Submit ใบสั่งของ${day}`
        : `${saved} แต่ยังไม่ได้ลงใบสั่งของ${day} ยังค้างใน Needs entry`, "error");
    }
    return { ok: true };
  };
  // Admin only (gated where this is passed down), audited server-side.
  const handleNursingDelete = (record) => {
    const id = active.sessionId;
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const readOnly = readOnlyRefusal(id);
    if (readOnly) return Promise.resolve(readOnly);
    const prevRecords = nursing[id] || [];
    setNursing(prev => ({ ...prev, [id]: (prev[id] || []).filter(r => r.entryId !== record.entryId) }));
    if (isLocalId(id)) { showToast("ลบบันทึก I/O แล้ว"); return Promise.resolve({ ok: true }); }
    return writeGAS({ action: "deleteNursingEntry", sessionId: id, entryId: record.entryId }).then(res => {
      if (res.ok) showToast("ลบบันทึก I/O แล้ว");
      else if (!res.unknown) setNursing(prev => ({ ...prev, [id]: prevRecords }));
      return res;
    });
  };

  // Permanently deletes the session — removes it from Patient_Registry and
  // every Daily_Log row for it server-side (`deletePatient` GAS action), not
  // just this browser's state. Used to be local-state-only, which looked
  // like it worked until the next sync pulled the same row straight back in
  // from the sheet (see HANDOFF.md); the confirm dialog in EditPatientModal
  // is unchanged, so it's still one deliberate click, but that click now
  // sticks. Optimistic removal with rollback on failure, same pattern as
  // handleDeleteEntry. Doctor or admin (canDeletePatient below). If the deleted patient was active, clear the
  // selection and back out of any patient-specific view so nothing keeps
  // rendering against a sessionId that's no longer in `patients`.
  // Delete session: doctor or admin (Pp, 2026-11-15). The backend's doPost
  // gate is the same two roles; a nurse never sees the button.
  const canDeletePatient = role === "doctor" || role === "admin";
  const handleDeletePatient = (patient) => {
    const id = patient.sessionId;
    const blocked = blockedByUnknownWrite();
    if (blocked) return Promise.resolve(blocked);
    const prevPatients = patients;
    const prevLog = log;
    const wasActive = activeId === id;
    setPatients(prev => prev.filter(p => p.sessionId !== id));
    setLog(prev => { const next = { ...prev }; delete next[id]; return next; });
    if (wasActive) { setActiveId(null); goTo("registry"); }

    if (isLocalId(id)) { showToast(`ลบ session ${D_A.patientName(patient) || id} แล้ว`); return Promise.resolve({ ok: true }); }
    // A submitted order needs a second yes (Pp, 2026-11-12). The backend
    // counts them from the Sheet and answers needsConfirm; only then ask, and
    // resend with confirmPublished. Pharmacy may already hold the order.
    const send = (confirmPublished) => writeGAS({ action: "deletePatient", sessionId: id,
      ...(confirmPublished ? { confirmPublished: true } : {}) });
    const askAgain = (res) => {
      if (!res || !res.needsConfirm || res.code !== "HasPublished") return res;
      // Asked after the server's answer, where an iPhone shows no pop-up: the
      // question then comes on the page (NEOFEED_ASK, icons.jsx).
      return new Promise((resolve) => window.NEOFEED_ASK.askThen(
        `ยืนยันอีกครั้ง: ${D_A.patientName(patient) || id} มีใบสั่งที่ Submit แล้ว ${res.publishedCount} ฉบับ` + "\n" +
        `เภสัชอาจได้ใบสั่งไปแล้ว ตรวจกับเภสัชก่อนลบ การลบนี้ไม่สามารถย้อนกลับได้`,
        () => resolve(send(true)),
        () => resolve({ ok: false, cancelled: true })));
    };
    return send(false).then(askAgain).then(res => {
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

  // One infant per bed. The modals disable an occupied bed in the picker and
  // refuse it on save, but every one of them works off a `patients` snapshot
  // taken when it opened — on a ward with several tablets in use, the bed can
  // be taken between opening the modal and pressing save. This is the last
  // client-side point where a patient record is written, so it re-checks
  // against live state; the backend refuses it once more (registerPatient in
  // gas-backend.gs), which is the only check that sees other devices' writes.
  // Returns the message (shown inside the modal, UP-S9), or null.
  // The server's copy of one record, as of right now — captured by a patient
  // editor when it OPENS and handed back with the submission, so a background
  // sync cannot move the merge base out from under an open modal. See
  // handleEditPatient for what that cost before it did.
  const mergeBaseFor = React.useCallback(
    (sessionId) => serverPatientsRef.current.get(sessionId) ?? null, []);

  const bedConflict = (p) => {
    const holder = D_A.bedBlocker(patients, p);
    if (!holder) return null;
    return D_A.bedTakenMsg(D_A.normalizeBed(p.currentBed), holder);
  };

  // Both patient handlers return the request's promise, and the modals stay
  // open until it answers (UP-S9): they used to close the moment Register /
  // Save was pressed, so a refusal (a bed taken on another device, a duplicate
  // sessionId) was a toast over an empty screen and everything typed was gone.
  const handleAddPatient = (pIn, extra) => {
    // No bed → a test patient (2026-11-14): a TEST- id, kept in this browser. Refused while the area is closed.
    const noBed = D_A.wardGroup(pIn.currentBed) === "other";
    if (noBed && !D_A.TEST_AREA_OPEN) return Promise.resolve({ ok: false, refused: true, error: "เลือกเตียงก่อนลงทะเบียน" });
    const asTest = GAS_ON && noBed;
    const p0 = asTest ? { ...pIn, sessionId: D_A.testSessionId(), currentBed: "" } : pIn;
    const older = D_A.olderChildStop(p0);
    if (older) return Promise.resolve({ ok: false, refused: true, error: older });
    const clash = bedConflict(p0);
    if (clash) return Promise.resolve({ ok: false, refused: true, error: clash });
    // The ward list asked about its own ward (EntryLockNotice). A bed picked in
    // another ward is asked about here, unless a reason was given.
    const bedWard = D_A.wardGroup(p0.currentBed);
    const entrySkip = (extra && extra.entryLockSkip) || null;
    const gaps = entrySkip || (extra && extra.entryLockWard === bedWard) ? [] : D_A.entryLockGaps(patients, log, bedWard);
    if (gaps.length) return Promise.resolve({ ok: false, refused: true,
      error: `${bedWard} ยังไม่ได้ลง Need Entry ของเมื่อวาน ${gaps.length} ราย ลงให้ครบก่อน ถ้าเป็นเคสด่วน กด New session จากหน้า ${bedWard} แล้วใส่เหตุผล` });
    const blocked = blockedByUnknownWrite(true);
    if (blocked) return Promise.resolve(blocked);
    // The same baby registered twice (Pp, 2026-09-27)? The id is random now, so
    // a second registration no longer lands on the first one's id the way the
    // initials-and-weight id made it. The server asks (PossibleDuplicate): it
    // sees every row, stored dates of birth included, and it is the one place
    // the question is asked and worded. This device only shows its words.
    const cancelled = { ok: false, refused: true, error: "ยกเลิก — ยังไม่ได้ลงทะเบียน" };
    const askNewInfant = (msg) => typeof window !== "undefined" && typeof window.confirm === "function"
      && window.confirm(`${msg}\n\nถ้าเป็นคนละคน กด OK เพื่อลงทะเบียนเป็นรายใหม่`);
    // The question came after a wait on the server, and iPhone Safari (and LINE's browser)
    // then show no pop-up and answer "no" unseen: every retry ended in "ยกเลิก" and the infant
    // could not be registered (audit 2026-11-28). The refusal now carries the server's words,
    // and the form offers "เป็นคนละคน — ลงทะเบียนเป็นรายใหม่", which sends again with
    // { confirmDuplicate: true } from a tap.
    let confirmDuplicate = !!(extra && extra.confirmDuplicate);
    let p = p0;
    setPatients(prev => [p0, ...prev]);
    setActiveId(p0.sessionId);
    if (asTest) {
      showToast("ลงทะเบียนคนไข้ทดสอบแล้ว เก็บไว้ในเครื่องนี้ ไม่บันทึกเข้าระบบ");
      return Promise.resolve({ ok: true, test: true });
    }
    if (!GAS_ON) {
      showToast(`Session ${p.sessionId} registered (local)`);
      return Promise.resolve({ ok: true });
    }
    // isNew tells the backend this is a registration, not an edit: an id that
    // already exists is refused rather than written over (IdTaken), and the
    // server asks whether the infant is one already on file
    // (PossibleDuplicate). See _sessionIdConflict and _possibleDuplicate in
    // gas-backend.gs. No `base`: there is no earlier server copy to merge
    // against.
    const rollback = () => {
      const gone = p;
      setPatients(prev => prev.filter(x => x !== gone));
      setActiveId(prev => (prev === gone.sessionId ? null : prev));
    };
    const settle = (res) => {
      if (res.ok) {
        serverPatientsRef.current.set(p.sessionId, p);
        // The reason covers the new infant's first order too, and is saved with it.
        if (entrySkip) setEntrySkips(prev => ({ ...prev, [p.sessionId]: entrySkip }));
        showToast(`Session ${p.sessionId} registered → GAS`);
      } else if (!res.unknown) {
        // A definite failure rolls the optimistic insert back. The network
        // case used to keep the patient on screen as "local only", but
        // nothing ever queued it: an order could be saved against it (the
        // server then held log rows for a patient it had never registered)
        // and the next sync silently dropped the patient (2026-09-11
        // review, B5). An UNKNOWN result is different (UP-B10): it stays
        // until the verification sync shows whether it landed, and the
        // unknown-write gate refuses any order against it meanwhile — so
        // B5 cannot come back through this door.
        rollback();
      }
      return res;
    };
    // An id that is already taken is a coincidence of the draw (IdTaken, or an
    // older server's collision reply, which carries no code): draw another and
    // send again, a few times, before anything is shown. Nothing is ever
    // written over the record that holds it. The 2026-09-24 "confirm, then
    // overwrite" never reached anyone (gasPost dropped needsConfirm), and an
    // overwrite would have filed one infant's Daily_Log under another's name.
    const redraw = () => {
      const prev = p;
      const next = { ...prev, sessionId: D_A.newSessionId() };
      p = next;
      setPatients(list => list.map(x => (x === prev ? next : x)));
      setActiveId(id => (id === prev.sessionId ? next.sessionId : id));
    };
    const attempt = (draws) => writeGAS({ action: "registerPatient", patient: p, isNew: true,
        ...(confirmDuplicate ? { confirmDuplicate: true } : {}) }, { quiet: true })
      .then(res => {
        if (res.needsConfirm && res.code === "PossibleDuplicate" && !confirmDuplicate) {
          if (!askNewInfant(res.message || res.error)) {
            rollback();
            return { ...cancelled, duplicateQuestion: res.message || res.error || "มีทารกที่ข้อมูลคล้ายกันอยู่ในระบบแล้ว" };
          }
          confirmDuplicate = true;
          return attempt(draws);
        }
        if (res.needsConfirm && res.code !== "PossibleDuplicate" && draws < 3) { redraw(); return attempt(draws + 1); }
        return settle(res);
      });
    return attempt(0);
  };

  // ── Edit patient (update bed, dx, status, admitDOL) ──────────
  // `base` (review UP-S1): the record as this device last received it from
  // the server, before this edit. gas-backend.gs merges three-way — a field
  // the edit did not change (patient === base) keeps whatever the sheet holds
  // now, and measurement arrays merge per DOL. Without it the whole record was
  // written from this device's snapshot, so a transfer from a workstation that
  // had not re-synced erased a weight saved from a phone two minutes earlier,
  // and a stale diagnosis edit put a discharged infant back to Active. An older
  // server ignores the field.
  //
  // What `base` holds: the record as syncFromGAS put it into state (bed and
  // sex already normalised — the only form any modal ever saw), replaced by
  // what this device sent once a save of its own succeeds, since that is the
  // latest the server is known to hold for the fields it changed.
  //
  // ── The base is the one the EDITOR OPENED ON, not the newest one ─────────
  // `base` used to be read out of serverPatientsRef at SAVE time. That ref is
  // replaced wholesale by every background sync, so a sync landing while the
  // modal sat open swapped the merge base for a record NEWER than the one the
  // user was editing — and the three-way merge then read the other device's
  // changes as this device's, in both directions (2026-09-23):
  //
  //   • another device discharged the infant → status differed from the (new)
  //     base, so the merge took the modal's stale "Active" and RE-ACTIVATED a
  //     discharged patient;
  //   • another device saved a weight → that DOL was in base but not in the
  //     modal's copy, which _mergeByDol reads as "deleted here", and the
  //     weight was DELETED.
  //
  // A merge base is only a base if it is the common ancestor of both edits, so
  // it is captured when the editor opens (mergeBaseFor, passed to every modal)
  // and travels with the submission. The save-time lookup remains only for
  // callers that pass none — which are the ones editing nothing they could
  // have raced on.
  // After a patient save the server's record is the truth. Its three-way merge
  // keeps whatever another device wrote to a field this save did not change —
  // a bed move, a discharge — so it can differ from `p`. This device used to
  // show `p`, and build the next save's base and the bed occupancy on it, until
  // the next poll, up to SYNC_POLL_MS later: a ⇄ in that window recorded the
  // wrong "Previous bed" (2026-09-27; Pp: sync straight after a successful
  // save). If other writes are still out, the last one to answer asks.
  const resyncAfterSave = () => {
    if (!GAS_ON || endedRef.current) return;
    if (pendingWritesRef.current > 0) { resyncAfterWritesRef.current = true; return; }
    if (syncRef.current) syncRef.current();
  };

  const handleEditPatient = (p, openedFromBase) => {
    // The test area (2026-11-14): a test patient stays without a bed, and a
    // server record in "อื่นๆ" saves only the edit that gives it a real bed.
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
    const previous = patients.find(x => x.sessionId === p.sessionId);
    const base = openedFromBase !== undefined
      ? openedFromBase
      : serverPatientsRef.current.get(p.sessionId);
    setPatients(prev => prev.map(x => x.sessionId === p.sessionId ? p : x));
    if (isLocalId(p.sessionId)) {
      showToast(`${D_A.patientName(p) || p.sessionId} อัปเดตแล้ว`);
      return Promise.resolve({ ok: true });
    }
    return writeGAS({ action: "registerPatient", patient: p, ...(base ? { base } : {}) }, { quiet: true })
      .then(res => {
        if (res.ok) {
          serverPatientsRef.current.set(p.sessionId, p);
          showToast(`${D_A.patientName(p) || p.sessionId} อัปเดตแล้ว`);
          resyncAfterSave();
        } else if (!res.unknown && previous) {
          // A refused/failed edit must not stay on screen looking saved —
          // BW and GA drive every target. Roll back only this exact edit.
          setPatients(prev => prev.map(x => x === p ? previous : x));
        }
        return res;
      });
  };

  // ── Start "add today" / "add for a past date" / "edit an entry" from the
  // Log dashboard. dateStr is only set when the user picked a back-date.
  // Duplicate-date guard: a patient can only have one Daily_Log entry per
  // calendar date. If one already exists for the requested date, don't open
  // a second blank Calculator that would create a duplicate row — link
  // straight into editing the entry that's already there instead.
  const startAddToday = (dateStr) => {
    const targetDate = dateStr || D_A.todayLocal();
    const existing = (log[activeId] || []).find(e =>
      D_A.normalizeDateStr(e.ts) === targetDate && e.entryId && !String(e.entryId).startsWith("tmp_"));
    if (existing) {
      showToast(`มีบันทึกของวันที่ ${fmtDate(targetDate)} อยู่แล้ว — เปิดให้แก้ไขรายการเดิม`);
      startEditEntry(existing);
      return;
    }
    // LogDateModal hands back today's date string for "วันนี้" too, and a
    // non-null logDate is what makes the Calculator announce a back-fill —
    // so today's ordinary order used to open under "กำลังบันทึกย้อนหลัง"
    // (found 2026-09-17 while capturing the user guide). Only a date that is
    // not today is a back-fill; today opens as a normal new order, whose date
    // the Calculator freezes itself (UP-C11).
    setEditEntry(null); setLogDate(dateStr && dateStr !== D_A.todayLocal() ? dateStr : null); setView("calculator");
  };
  const startEditEntry = (entry) => { setEditEntry(entry); setLogDate(null); setView("calculator"); };

  // The DuplicateDate follow-through (see pendingOpen). Runs on each applied
  // sync; acts only on one that landed after the refusal.
  React.useEffect(() => {
    // By sequence number, not clock: only a sync ISSUED after the refusal can
    // hold the entry that caused it.
    if (!pendingOpen || !lastSync || appliedSeqRef.current <= pendingOpen.afterSeq) return;
    const want = pendingOpen;
    setPendingOpen(null);
    const entries = log[want.sessionId] || [];
    const real = (e) => e.entryId && !String(e.entryId).startsWith("tmp_");
    const hit = (want.entryId && entries.find(e => e.entryId === want.entryId))
      || entries.find(e => real(e) && D_A.normalizeDateStr(e.ts) === want.date);
    if (!hit) return;
    if (view === "calculator" && activeId === want.sessionId && !editEntry) {
      showToast(`มีบันทึกของวันที่ ${fmtDate(want.date)} อยู่แล้ว — เปิดรายการเดิมให้แก้ไข`);
      startEditEntry(hit);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSync]);

  // ── Weight update (from Fenton chart logger) ──────────────────
  // Sends `baseWeights` — the weights array as this device last received it —
  // so the server can merge per DOL instead of replacing the whole array with
  // this device's copy (UP-S1; see handleEditPatient).
  // Returns false when the save was not attempted, so MeasurementLogger keeps
  // what was typed instead of clearing it.
  // Returns false when the save was not attempted; otherwise a promise of the
  // write's result, for a caller that must know how it ended (the nursing
  // form keeps its typed weight on a refusal). `opts` is gasPost's.
  const handleWeightUpdate = (sessionId, weights, opts) => {
    if (blockedByUnknownWrite(!!opts?.quiet)) return false;
    if (readOnlyRefusal(sessionId, !!opts?.quiet)) return false;
    const rec0 = patients.find(p => p.sessionId === sessionId);
    const previousWeights = rec0?.weights || [];
    // Send the derived dob so the server can capture it into an empty dob cell
    // (F2): a legacy record with no stored dob otherwise re-dates on the next
    // sync once this birth/early measurement lands and becomes weights[0]. It is
    // only correct to capture it now, while weights[0] is still the admission
    // weight — which is exactly this save. The server writes it only if empty.
    // Never for an erased record: its dob is empty because the PDPA erasure
    // emptied it, and the one sync derived from its admission date is the
    // erased birth date. The server refuses it too (_isPdpaErased).
    const erased = String(rec0?.name || "").startsWith("[PDPA-erased");
    const derivedDob = erased ? "" : (rec0?.dob || "");
    const baseRecord = serverPatientsRef.current.get(sessionId);
    setPatients(prev => prev.map(p =>
      p.sessionId === sessionId ? { ...p, weights } : p
    ));
    const remember = () => {
      const rec = serverPatientsRef.current.get(sessionId);
      if (rec) serverPatientsRef.current.set(sessionId, { ...rec, weights });
    };
    if (!isLocalId(sessionId)) {
      // Do not leave an unsaved measurement looking authoritative. A definite
      // failure rolls back only this exact optimistic update (a newer edit made
      // while the request was in flight must win); an unknown result is left
      // for the verification sync to settle (UP-B10).
      // Weight saves are silent on success; errors surface via gasPost's toast.
      return writeGAS({ action: "updateWeights", sessionId, weights,
        ...(derivedDob ? { dob: derivedDob } : {}),
        ...(baseRecord ? { baseWeights: baseRecord.weights || [] } : {}) }, opts).then(res => {
        if (res.ok) { remember(); return res; }
        if (res.unknown) return res;
        setPatients(prev => prev.map(p =>
          p.sessionId === sessionId && p.weights === weights ? { ...p, weights: previousWeights } : p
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

  // Re-computed on every render below: true only on the render that returns
  // the workspace itself.
  shellReadyRef.current = false;

  if (!user) {
    return <LoginScreen notice={notice} onLogin={(u, extra) => {
      // Only the user goes to sessionStorage. The snapshot the reply carried
      // (patient data) stays in memory, for the first-sync effect.
      writeSession(u);
      if (onNoticeSeen) onNoticeSeen();
      loginSyncRef.current = extra && extra.sync ? { email: u.email, data: extra.sync } : null;
      signInRef.current = extra && extra.timing ? { ...extra.timing, embedded: !!(extra && extra.sync) } : null;
      setUser(u);
    }} />;
  }

  // Accounts auto-provisioned with a random temp password (gas-backend.gs's
  // onEdit/backfillDefaultPasswords) come back from login with
  // mustChangePassword: true. Block everything else — including the GAS
  // sync below — until they set a real password; there's no dismiss path
  // other than logging out, since the token is already valid and would
  // otherwise grant full access on the temp password indefinitely.
  if (user.mustChangePassword) {
    return (
      <ChangePasswordModal
        forced
        onLogout={handleLogout}
        onSave={async (oldPwd, newPwd) => {
          // quiet: the modal shows a refusal in place, next to the fields.
          const res = await gasPost({ action: "changePassword", oldPassword: oldPwd, newPassword: newPwd }, { quiet: true });
          if (res.ok) {
            const updated = { ...user, token: res.token || user.token, mustChangePassword: false };
            writeSession(updated);
            setUser(updated);
            showToast("ตั้งรหัสผ่านใหม่สำเร็จ");
          }
          return res;
        }}
      />
    );
  }

  // Block the main UI until the FIRST GAS sync completes — prevents mock patients
  // from being visible or interactable before real patient data arrives.
  //
  // `!lastSync`, not `syncState === "loading"` on its own: syncFromGAS also runs
  // on tab focus (throttled to once a minute) and on day rollover, and gating
  // the whole tree on "loading" tore the app down and rebuilt it on every one of
  // those. Everything below unmounted — so a half-finished Calculator lost every
  // typed field back to its prefill, an open modal/picker closed, and the
  // accordion collapsed, merely because someone glanced at another app and came
  // back. Only the very first load has nothing to protect; after that the
  // refresh is a background one, surfaced by the topbar's own "Syncing…" pill.
  //
  // `syncState !== "ok"` rather than `=== "loading"`: a first sync that FAILS
  // leaves the state at "error" with lastSync still null, and the old gate let
  // that fall straight through to the workspace — an empty registry, rendered
  // as fact, with nothing but the topbar pill saying the fetch had failed.
  // "ยังไม่มีผู้ป่วยในระบบ" is what the ward saw when the server was down.
  // The gate now holds, and SyncGate says which of the two it is.
  if (GAS_ON && syncState !== "ok" && !lastSync) {
    return <SyncGate online={online} failed={syncState === "error"} detail={syncError} onRetry={() => syncFromGAS()} />;
  }

  shellReadyRef.current = true;
  // The quick-calc button's one page — see QuickCalcFab. Also read by the
  // root's class, which pads the workspace so the button never sits over the
  // last rows of the list it floats above. Not on a ward's Print order list
  // (Pp, 2026-10-28: "ไม่ต้องมีแคลคูเลเตอร์ด้านขวาล่าง"): that page is for
  // printing only. Nor inside a ward (Pp, 2026-11-06: "ถ้าเข้ามาในหน้าวอร์ดแล้ว
  // ไม่ต้องมีแคลคูเลเตอร์"): it floated over the patient cards' Open buttons.
  // The ward gate keeps it.
  const showQuickFab = view === "registry" && !printWard && !ward;
  return (
    <div className={showQuickFab ? "app has-quick-fab" : "app"}>
      {/* Top bar */}
      <div className="topbar">
        {/* The wordmark itself, no icon tile (Praew, 2026-09-22). */}
        <div className="brandmark"><NeoFeedWordmark /></div>

        <button
          className="switch-patient"
          onClick={() => setPickerOpen(true)}>
          <span className="sp-icon"><Icon name="search" size={13} color="var(--ink-2)" /></span>
          <span className="sp-label">Switch patient</span>
        </button>

        <div className="spacer" />

        <div className="topbar-sync">
          {/* The tooltip carries the last round trip, so "it's slow today" can
              be reported as a number. syncMsRef is a ref, but settle() writes
              it before setSyncState("ok"), so the re-render that paints the
              new time reads the matching duration. */}
          <div className="pill" title={
            !GAS_ON ? "GAS_URL not configured"
            : syncState === "error" && syncError ? `Sync error · ${syncError}`
            : syncMsRef.current == null ? "Google Apps Script"
            : `Google Apps Script · ซิงก์ล่าสุดใช้เวลา ${D_A.displayNum(syncMsRef.current / 1000, 1)} วินาที`}>
            {syncState === "loading"
              ? <span className="dot dot-spin" style={{ width:7, height:7 }} />
              : <span className="dot" style={{ background:
                  syncState === "ok"    ? "var(--ok)"   :
                  syncState === "error" ? "var(--crit)" : "var(--line)" }} />
            }
            {syncState === "loading" ? "Syncing…" :
             syncState === "ok"      ? `GAS · ${lastSync ? lastSync.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }) : ""}` :
             syncState === "error"   ? "Sync error" : "Local only"}
          </div>
          {GAS_ON && (
            <button className="icon-btn" title="Sync now from GAS"
              onClick={() => syncFromGAS()}
              style={{ opacity: syncState === "loading" ? 0.4 : 1, pointerEvents: syncState === "loading" ? "none" : "auto" }}>
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M13.5 8A5.5 5.5 0 1 1 8 2.5c1.8 0 3.4.87 4.4 2.2" />
                <polyline points="14,2 14,5 11,5" />
              </svg>
            </button>
          )}
        </div>



        {/* Help, in sight beside the login name (Pp, 2026-10-09: "ให้ปุ่ม help
            button อยู่บนขวา ใกล้ชื่อ login"). The user menu keeps its item, and
            on a screen too narrow for this button that item is the way in. */}
        <button type="button" className="help-btn" title="ขอความช่วยเหลือ" aria-label="ขอความช่วยเหลือ"
          onClick={() => { setShowUserMenu(false); setShowHelp(true); }}>
          <Icon name="help" size={18} stroke={1.8} />
          <span className="hb-long">ขอความช่วยเหลือ</span>
          <span className="hb-short">ช่วยเหลือ</span>
        </button>

        <div style={{ position: "relative" }}>
          <div className="user" onClick={() => setShowUserMenu(m => !m)} style={{ cursor: "pointer" }} title="เมนูผู้ใช้">
            <div className="av">{firstChar(authName || user?.email || "?")}</div>
            <div>
              <div className="name">{authName || user?.email || "—"}</div>
              <div className="role">{role === "admin" ? "Administrator · KCMH" : "Neonatology · KCMH"}</div>
            </div>
          </div>
          {showUserMenu && (
            <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 10, boxShadow: "0 4px 16px #0002", minWidth: 170, zIndex: 999, overflow: "hidden" }}>
              {user?.authMethod !== "google" && <>
                <button className="btn" style={{ width: "100%", justifyContent: "flex-start", borderRadius: 0, padding: "10px 14px", fontSize: 13 }}
                  onClick={() => { setShowChangePwd(true); setShowUserMenu(false); }}>
                  เปลี่ยนรหัสผ่าน
                </button>
                <div style={{ height: 1, background: "var(--line)" }} />
              </>}
              <button className="btn" style={{ width: "100%", justifyContent: "flex-start", borderRadius: 0, padding: "10px 14px", fontSize: 13 }}
                onClick={() => { setShowHelp(true); setShowUserMenu(false); }}>
                ขอความช่วยเหลือ
              </button>
              <div style={{ height: 1, background: "var(--line)" }} />
              <button className="btn" style={{ width: "100%", justifyContent: "flex-start", borderRadius: 0, padding: "10px 14px", fontSize: 13, color: "var(--crit-ink)" }}
                onClick={() => { setShowUserMenu(false); handleLogout(); }}>
                ออกจากระบบ
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Staleness banner ──────────────────────────────────────
          Shown ONLY when something is wrong. A banner that is always there
          is wallpaper, and wallpaper is what the topbar sync pill already
          became — small, peripheral, and easy to read past while typing a
          fluid balance.

          What it is for: silence about staleness is the failure mode. A round
          reading an intake/output figure that is twenty minutes old, with
          nothing on screen saying so, is "stale data appearing as current" —
          and unlike a wrong dose there is no arithmetic error to catch it.

          Inline styles, not a shell class, deliberately: NeoFeed.html and
          index.html are hand-synced and drift silently (REFERENCE.md), so a
          change that needs no CSS in either shell is a change that cannot
          desync them. The CSS variables used here already exist in both. */}
      {/* "warn" (5–15 min) is deliberately NOT a banner. The app only
          re-syncs on tab focus, so ordinary uninterrupted use crosses five
          minutes constantly — a banner there would be on screen most of the
          day and would train everyone to read past it, including on the days
          it means something. It stays a tier in syncFreshness() because it is
          a truthful description of the data's age and the topbar pill can use
          it; the banner is reserved for the two states that are actually
          actionable. If this turns out to be tuned wrong in the ward, the
          thresholds are SYNC_WARN_MS / SYNC_STALE_MS in data.js. */}
      {(freshness.level === "offline" || freshness.level === "stale") && (() => {
        // offline = writes are definitely not reaching the sheet.
        // stale    = data is old; writes are probably fine. Different colour,
        //            because they need different reactions.
        const crit = freshness.level === "offline";
        const mins = freshness.ageMs == null ? null : Math.floor(freshness.ageMs / 60000);
        const age  = mins == null ? "ยังไม่เคยซิงก์" : mins < 1 ? "ไม่ถึง 1 นาที" : `${mins} นาที`;
        const line = crit ? "var(--crit-line)" : "var(--warn-line)";
        // Two rows on a phone, one on a workstation, from a single flex box:
        // the text column is `flex: 1 1 260px`, so it takes the rest of a wide
        // banner and forces the button onto its own line below 260px + the
        // button's own width. Before this the button was pinned by
        // `marginLeft: auto` inside a wrapping row, which on a 390px screen
        // put "Sync now" alone on a second line, right-aligned, ~25px tall —
        // under the finger of someone who has just been told the numbers on
        // screen are stale. It is a 44px target now, on both layouts.
        return (
          <div role="status" aria-live="polite" style={{
            display:"flex", alignItems:"center", gap:"8px 12px", flexWrap:"wrap",
            padding:"8px 14px", fontSize:12.5, lineHeight:1.45,
            background: crit ? "var(--crit-bg)" : "var(--warn-bg)",
            color:      crit ? "var(--crit)"    : "var(--warn)",
            borderBottom: `1px solid ${line}`,
          }}>
            <span style={{ width:7, height:7, borderRadius:"50%", flex:"0 0 auto",
              background: crit ? "var(--crit)" : "var(--warn)" }} />
            {/* minWidth:0 so a long Thai sentence wraps inside the column
                instead of widening it past the banner and pushing the button
                off the edge. */}
            <div style={{ flex:"1 1 260px", minWidth:0, display:"flex",
              alignItems:"baseline", gap:"0 8px", flexWrap:"wrap" }}>
              <strong style={{ fontWeight:600 }}>
                {crit ? "ออฟไลน์ — ไม่ได้เชื่อมต่อเครือข่าย" : "ข้อมูลไม่เป็นปัจจุบัน"}
              </strong>
              <span style={{ opacity:0.95 }}>
                {crit
                  ? `ตัวเลขที่แสดงคือข้อมูลล่าสุดเมื่อ ${age} ที่แล้ว และการบันทึกจะยังไม่ถูกส่งขึ้นเซิร์ฟเวอร์ — ตรวจสอบกับแฟ้มผู้ป่วยก่อนใช้สั่งการรักษา`
                  : `ซิงก์ล่าสุดเมื่อ ${age} ที่แล้ว — กด Sync ก่อนใช้ตัวเลขนี้`}
              </span>
            </div>
            {GAS_ON && online && (
              // className="btn", so the shell's own sizing applies: 40px on a
              // desktop, and 44px under the (hover:none)(pointer:coarse) block
              // that covers every touch device. Height is deliberately NOT set
              // inline — an inline min-height would outrank that media query
              // and shrink the target back on exactly the devices it is for.
              <button className="btn sync-banner-btn" onClick={() => syncFromGAS()} disabled={syncState === "loading"}
                style={{ padding:"0 14px", justifyContent:"center", gap:6,
                  background:"transparent", color:"inherit", fontSize:12.5, fontWeight:600,
                  border:`1px solid ${line}`, borderRadius:6,
                  cursor: syncState === "loading" ? "default" : "pointer",
                  opacity: syncState === "loading" ? 0.55 : 1 }}>
                {syncState === "loading"
                  ? <span className="dot dot-spin" style={{ width:7, height:7 }} />
                  : null}
                {syncState === "loading" ? "กำลังซิงก์…" : "Sync now"}
              </button>
            )}
          </div>
        );
      })()}

      {/* Rail */}
      <nav className="rail">
        <div className="rail-section">Workspace</div>
        <RailItem icon="users" label="Patients" active={view === "registry"} count={patients.length} onClick={() => goTo("registry")} />
        <RailItem icon="log" label="Dashboard" active={view === "log"} count={(log[activeId] || []).length} onClick={() => goTo("log")} />
        {/* One ward's infants on TPN on one page (Pp, 2026-11-14), beside the
            per-infant Dashboard. Every role that sees the ward list sees it:
            it shows what the ward list and each Dashboard already show. */}
        <RailItem icon="drop" label="TPN ทั้งหอ" active={view === "wardtpn"} onClick={() => goTo("wardtpn")} />
        {(role === "doctor" || role === "nurse") && <RailItem icon="calc" label="Calculator" active={view === "calculator"} onClick={() => goTo("calculator")} />}
        <RailItem icon="chart" label="Growth chart" active={view === "fenton"} onClick={() => goTo("fenton")} />
        <RailItem icon="bell" label="Alerts" active={view === "alerts"} count={alertBadge.count || null}
          crit={alertBadge.level === "crit"} warn={alertBadge.level === "warn"} onClick={() => goTo("alerts")} />
        {role === "admin" && <RailItem icon="dashboard" label="Admin dashboard" active={view === "admin"} onClick={() => goTo("admin")} />}

        <div className="rail-section">Reference</div>
        <RailItem icon="info" label="Guidelines (ESPGHAN)" active={view === "guidelines"} onClick={() => goTo("guidelines")} />
        <div className="rail-item" style={{ opacity:0.45, cursor:"default", pointerEvents:"none" }}>
          <Icon name="info" size={15} />
          <span>Drug compatibility</span>
          <span className="count" style={{ marginLeft:"auto", fontSize:10 }}>soon</span>
        </div>
        <RailItem icon="info" label="Formulas + products" active={view === "formulas"} onClick={() => goTo("formulas")} />

        <div className="rail-foot">
          {/* Bound to the real sync state — this said "just now" permanently,
              beside a staleness banner built to say otherwise (review F8). */}
          <div className="conn"><span className="dot" style={{ background:
            freshness.level === "ok" ? "var(--ok)" : freshness.level === "local" ? "var(--line)"
            : freshness.level === "warn" ? "var(--warn)" : "var(--crit)" }} />
            {!GAS_ON ? "Local only"
              : lastSync ? `Sync · ${lastSync.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "Not synced"}</div>
          <div style={{ marginTop: 4 }}>V2.0 · ESPGHAN 2018/2022</div>
        </div>
      </nav>

      {/* Workspace */}
      <main className="work">
        <div className="work-inner">
          <ViewErrorBoundary variant="view" resetKey={`${view}|${activeId || ""}`} onGoRegistry={() => goTo("registry")}>
          {/* Banner: GAS connected but no real patients yet. Not for an
              account with no ward: the ward page says why it sees no one, and
              registering is not the answer (ward-scoped access). */}
          {GAS_ON && syncState === "ok" && patients.length === 0 && !(Array.isArray(myWards) && myWards.length === 0) && (
            <div style={{ padding:"12px 16px", background:"var(--brand-bg)", border:"1px solid var(--brand-line)",
              borderRadius:8, marginBottom:14, fontSize:13, color:"var(--brand-2)", display:"flex", alignItems:"center", gap:10 }}>
              <Icon name="info" size={14} color="var(--brand)" />
              ยังไม่มีผู้ป่วยในระบบ — ไปที่ <strong>Patients</strong> เพื่อลงทะเบียนผู้ป่วยใหม่
            </div>
          )}
          {/* PATIENT_VIEWS, not "any view that isn't the registry": the quick
              calculator is deliberately patient-less (SCRATCH_PATIENT, no PHI,
              nothing saved), and the old gate still hung the last-opened
              infant's name, bed, DOL, GA and weight above it — an identity
              strip over a calculator that knows nothing about that infant, on
              the one screen whose whole point is that it is not about anyone
              (2026-09-23). Any future non-patient view is covered by the same
              rule rather than needing another exception. */}
          {PATIENT_VIEWS.includes(view) && active &&
          <PatientStrip patient={active} entries={log[activeId] || []} onSwitch={() => setPickerOpen(true)} currentDol={dol} onEdit={() => setEditingPatient(active)}
            open={stripOpen} onToggle={() => setStripOpen(o => !o)} />
          }
          {/* The modal waits for the server and closes itself on success (UP-S9). */}
          {editingPatient && <EditPatientModal patient={editingPatient} patients={patients} onClose={() => setEditingPatient(null)}
            onSubmit={handleEditPatient} mergeBaseFor={mergeBaseFor}
            onDelete={canDeletePatient ? handleDeletePatient : undefined}
            canDeleteHop={role === "doctor" || role === "admin"} />}

          {/* Print ทั้งหมด's one print job, in place of the list it came from. */}
          {view === "registry" && printBatch && printWard === printBatch.ward &&
            <WardPrintBatch batch={printBatch} patients={patients} log={log} onBack={() => setPrintBatch(null)} />}
          {view === "registry" && !(printBatch && printWard === printBatch.ward) && <PatientRegistry patients={patients} activeId={activeId} role={role} userEmail={user?.email || ""} log={log} ward={ward} onWardChange={setWard} wards={myWards}
            printWard={printWard} onPrintWard={setPrintWard} onPrintOrder={openOrderToPrint} onPrintAll={startPrintAll}
            onSelect={(id) => {setEditEntry(null);setActiveId(id);setView(growthDueFor(id) ? "fenton" : "log");}} onAdd={handleAddPatient} onEdit={handleEditPatient} mergeBaseFor={mergeBaseFor} onDelete={canDeletePatient ? handleDeletePatient : undefined}
            onOpenWardTpn={() => goTo("wardtpn")}
            onOpenEntryDay={ordersReadOnly || role === "nurse" ? undefined : openEntryDay}
            onSync={GAS_ON ? () => syncFromGAS() : undefined} syncing={syncState === "loading"} />}
          {/* "TPN ทั้งหอ" opens on the ward the list was on; a tap on an infant
              opens their Dashboard, as a ward-list row does (the Growth view
              first on the growth day (Monday) its length and head are due, growthDueFor). */}
          {view === "wardtpn" && <WardTpnPage patients={patients} log={log} ward={ward} wards={myWards}
            onSelect={(id) => { setEditEntry(null); setActiveId(id); setView(growthDueFor(id) ? "fenton" : "log"); }} />}
          {/* Role-checked here as well as in the rail: `view` is plain state,
              and before sessions remounted App an admin's "admin" view was
              still selected for the next user of the tab (SEC-F2). */}
          {/* A tap on an infant in a census list opens their Dashboard, as a
              ward-list row does (Pp, 2026-12-04). */}
          {view === "admin" && role === "admin" && <AdminDashboard patients={patients.filter(p => !D_A.isTestSession(p.sessionId))} log={log} lastSync={lastSync}
            onSelect={(id) => { setEditEntry(null); setActiveId(id); setView(growthDueFor(id) ? "fenton" : "log"); }}
            signInTiming={signInTiming} loadUsage={GAS_ON ? loadUsage : null} staffWards={GAS_ON ? staffWardsApi : null}
            includeArchived={includeArchived}
            onToggleArchived={() => {
              includeArchivedRef.current = !includeArchived;
              setIncludeArchived(v => !v);
              // Both directions re-sync: on, to fetch the archive; off, to drop
              // it from this device again rather than keep it until the poll.
              syncFromGAS();
            }} />}
          {PATIENT_VIEWS.includes(view) && !active && (view !== "calculator" || role === "doctor" || role === "nurse") &&
            <NoPatientCard onPick={() => setPickerOpen(true)} />}
          {PATIENT_VIEWS.includes(view) && active && !shown && <RuleSetUnknownCard patient={active} />}
          {view === "calculator" && shown && (
            // One form per order: from a saved or back-filled order to a new one, the
            // form is built again, or the new one keeps the other's weight and
            // starts from the order before that day (2026-12-24).
            <EntryLockGate key={`${activeId}·${editEntry?.entryId || "new"}·${logDate || ""}`}
              gaps={ordersReadOnly || editEntry || logDate ? [] : entryGapsFor(active)} log={log} ward={D_A.patientWard(active)}
              onOpen={role === "nurse" ? undefined : openEntryDay}
              onSkip={(skip) => setEntrySkips(prev => ({ ...prev, [activeId]: skip }))}
              onSync={GAS_ON ? () => syncFromGAS() : undefined} syncing={syncState === "loading"}>
            <CalculatorView active={active} dol={dol} editEntry={editEntry} logDate={logDate}
              log={log} activeId={activeId} token={user?.token} role={role}
              nursing={nursingLive ? (nursing[activeId] || []) : null} ordersReadOnly={ordersReadOnly}
              userLabel={user?.name ? `${user.name}${user.email ? ` (${user.email})` : ""}` : (user?.email || "")}
              userEmail={user?.email || ""}
              handleLogToGAS={handleLogToGAS} handleUpdateToGAS={handleUpdateToGAS}
              handlePublishToGAS={handlePublishToGAS}
              handleDeleteEntry={handleDeleteEntry}
              autoPrint={autoPrint}
              onBackToPrintList={autoPrint && printWard ? backToPrintList : null}
              printAll={printAllStep} onPrintAllResult={printAllResult}
              goTo={goTo} />
            </EntryLockGate>
          )}
          {view === "fenton" && shown &&
          <>
              <div className="page-head">
                <div>
                  <h1>Fenton 2025 growth chart</h1>
                  <div className="sub">Plot weight, length, and HC by post-menstrual age · Fenton TR et al. 2025 (PMID 40534585)</div>
                </div>
              </div>
              {/* Monday, and today has no length or no head circumference yet
                  (data.js weeklyGrowthDue). It can be put off; opening the
                  patient again asks again, until both are entered. */}
              {D_A.weeklyGrowthDue(active, role) && (() => {
                // A value of the last 6 days counts (data.js GROWTH_FRESH_DAYS, Pp 2026-11-22).
                const missing = (D_A.weeklyGrowthMissing(active)?.missing || []).join(" และ ");
                return (
                  <div className="growth-due" role="status" style={{ padding: "12px 14px", background: "var(--warn-bg)",
                    border: "1px solid var(--warn-line)", borderRadius: 10, marginBottom: 12, display: "flex",
                    alignItems: "center", gap: 12, flexWrap: "wrap", color: "var(--warn-ink)", fontSize: 13.5, lineHeight: 1.5 }}>
                    <span style={{ flex: "1 1 220px" }}>
                      <strong>วันจันทร์: วัด Length และ HC ประจำสัปดาห์</strong>
                      <span style={{ display: "block", fontSize: 12.5 }}>
                        ยังไม่มี {missing} ของสัปดาห์นี้ (วัดล่าสุดเกิน {D_A.GROWTH_FRESH_DAYS} วัน) กรอกในช่อง Length กับ HC ของหน้านี้ แล้วกด Save measurement
                      </span>
                    </span>
                    <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => goTo("log")}>ไว้ทีหลัง</button>
                  </div>
                );
              })()}
              {weightNudge?.id === activeId && weightNudge.day === D_A.todayLocal() && orderOwedDay(active) && (() => {
                const day = orderOwedDay(active), yesterday = day !== D_A.todayLocal();
                return (
                  <div className="weight-only-nudge" role="status" style={{ padding: "12px 14px", background: "var(--warn-bg)",
                    border: "1px solid var(--warn-line)", borderRadius: 10, marginBottom: 12, display: "flex",
                    alignItems: "center", gap: 12, flexWrap: "wrap", color: "var(--warn-ink)", fontSize: 13.5, lineHeight: 1.5 }}>
                    <span style={{ flex: "1 1 220px" }}>
                      <strong>บันทึกแล้ว แต่ยังไม่ได้ลงใบสั่งของ{yesterday ? "เมื่อวาน" : "วันนี้"}</strong>
                      <span style={{ display: "block", fontSize: 12.5 }}>
                        ยังค้างใน Needs entry {ordersReadOnly || role === "nurse"
                          ? "แจ้งแพทย์ให้เช็กนมและสารน้ำ แล้วให้แพทย์กด Submit"
                          : "เช็กนมและสารน้ำที่ Calculator แล้วกด Submit"}
                      </span>
                    </span>
                    {!(ordersReadOnly || role === "nurse") && (
                      <button type="button" className="btn primary" style={{ minHeight: 44 }}
                        onClick={() => (yesterday ? openEntryDay(activeId, day) : startAddToday())}>ไปลงใบสั่ง</button>
                    )}
                  </div>
                );
              })()}
              <FentonChart patient={active} entries={log[activeId] || []} currentDol={dol} onUpdate={(weights) => {
                const id = active.sessionId;
                const sent = handleWeightUpdate(id, weights);
                // Only once the server has taken it: a refused weight is rolled
                // back, and the notice must not say it was saved (Vera).
                setWeightNudge(null);
                if (sent !== false) sent.then(res => { if (res && res.ok) setWeightNudge({ id, day: D_A.todayLocal() }); });
                return sent;
              }} onPrint={() => window.print()} />
              <GrowthPrintSheet patient={active} entries={log[activeId] || []} currentDol={dol} />
            </>
          }
          {view === "log" && shown && <DailyLog patient={active} log={log} dol={dol}
            // "New log" opens a new ORDER, which a nurse no longer writes (D5).
            onAddToday={ordersReadOnly ? undefined : startAddToday} onEditEntry={startEditEntry}
            onDeleteEntry={role === "admin" ? handleDeleteEntry : undefined}
            // A doctor's (or an admin's) alone, whatever the nursing switch says.
            onCorrectWeight={role === "doctor" || role === "admin" ? handleCorrectWeight : undefined}
            nursing={nursingLive ? (nursing[activeId] || []) : null}
            onSaveNursing={handleNursingSave}
            onDeleteNursing={role === "admin" ? handleNursingDelete : undefined} />}
          {view === "alerts" && shown && <AlertCenter patient={active} log={log} onAckChange={() => setAckVersion(v => v + 1)} />}
          {/* Quick calc — no patient, no role gate: it is a calculator over a
              typed weight, it reads no record and writes nothing, so there is
              no access it could grant that the ESPGHAN reference panels below
              don't already. (The patient Calculator stays doctor/nurse — that
              one writes orders.) */}
          {view === "quickcalc" && <QuickCalcView onBack={() => goTo("registry")} />}
          {view === "guidelines" && <GuidelinesPanel />}
          {view === "formulas" && <FormulasPanel />}
          </ViewErrorBoundary>
        </div>
      </main>

      {/* A pick on a patient screen stays on that screen, now about the new
          infant. On the ward list, Admin or a reference page it opens their
          Dashboard, as a tap on a ward-list row does: the pick used to change
          nothing on screen there, so an infant found in the search could not
          be opened, nor a discharged one brought back through Edit session
          (Pp, 2026-10-22). The quick calc stays put: its typed figures live
          only in that page, and leaving it would lose them (Vera). On a
          Monday a pick of an infant whose length and HC are due goes to the
          growth page instead, from any of these but the quick calc (Pp,
          2026-11-16: every time the patient is opened). */}
      {pickerOpen &&
      <PatientPicker patients={patients} activeId={activeId}
        onSelect={(id) => {
          setActiveId(id);
          // the weekly length and head circumference come first (growthDueFor),
          // from any page but the quick calc, whose typed figures would be lost.
          if (!["quickcalc"].includes(view) && growthDueFor(id)) goTo("fenton");
          else if (![...PATIENT_VIEWS, "quickcalc"].includes(view)) goTo("log");
        }}
        onClose={() => setPickerOpen(false)} />
      }

      {showChangePwd &&
      <ChangePasswordModal
        onClose={() => setShowChangePwd(false)}
        onSave={async (oldPwd, newPwd) => {
          const res = await gasPost({ action: "changePassword", oldPassword: oldPwd, newPassword: newPwd }, { quiet: true });
          if (res.ok) {
            // Backend rotates the session token on password change (invalidates
            // any other token issued for this user) — persist the new one so
            // this device doesn't get logged out by its own password change.
            if (res.token) {
              const updated = { ...user, token: res.token };
              writeSession(updated);
              setUser(updated);
            }
            showToast("เปลี่ยนรหัสผ่านสำเร็จ");
            setShowChangePwd(false);
          }
          // Returned so a refusal shows inside the modal, as the forced
          // variant's already did (UP-S5).
          return res;
        }}
      />
      }

      {showHelp &&
      <HelpRequestModal
        onClose={() => setShowHelp(false)}
        onSend={async (category, detail, imageData) => {
          // The context is four lines about the app, never the patient on
          // screen: this request leaves as an email (HelpRequestModal). The
          // picture, when there is one, is the one the sender cropped and saw.
          const req = { action: "sendHelpRequest", category, detail, context: {
            view,
            appVersion: D_A.appVersion(),
            userAgent: (typeof navigator !== "undefined" && navigator.userAgent) || "",
            clientTime: new Date().toISOString(),
          } };
          if (imageData) req.image = { mimeType: "image/jpeg", data: imageData };
          const res = await gasPost(req, { quiet: true });
          if (res.ok) {
            showToast("ส่งถึงทีม Valhalla แล้ว");
            setShowHelp(false);
          }
          return res;
        }}
      />
      }

      {/* The Ward page only, and it always hands back to the Ward page — see
          QuickCalcFab. */}
      {showQuickFab && <QuickCalcFab onClick={() => goTo("quickcalc")} />}

      <BottomNav
        view={view}
        setView={goTo}
        alertCount={alertBadge.count}
        alertLevel={alertBadge.level}
        logCount={(log[activeId] || []).length}
        role={role}
      />
      {/* No #toast-host here any more: showToast keeps its own on
          document.body, so a toast survives the login screen replacing this
          tree (UP-S7). */}
    </div>);

}

// ── Daily-log edit lock ──────────────────────────────────────
// Courtesy-only presence check: acquires a short server-side lock
// (gas-backend.gs's acquireLogLock, CacheService-backed, ~90s TTL) when the
// Calculator opens for a given patient+date, heartbeats it while mounted so
// a genuine in-progress edit doesn't lapse, and releases it on unmount. If
// someone else already holds it, this does NOT block the form — it only
// surfaces who — the real safety net against a lost edit is the existing
// expectedLastModified conflict check in handleUpdateToGAS.
//
// Deliberately bypasses the shared gasPost() helper: gasPost shows an error
// toast ("บันทึกไม่สำเร็จ: ...") and force-logs-out on any server error,
// which is right for an actual save but wrong for a background heartbeat —
// it would fire on every Calculator open (e.g. against a gas-backend.gs that
// hasn't been redeployed with this action yet) for a feature that isn't
// saving anything. Any failure here (GAS off, network hiccup, unknown
// action) is silently treated as "no lock info" — fails open, no toast,
// never blocks clinical work over a courtesy feature.
const LOG_LOCK_HEARTBEAT_MS = 45000;
// How long Print ทั้งหมด waits for one order to open and answer before it skips
// it by name: the edit lock's first reply (gasRequest's own timeout is 30 s on
// a bad line) plus the calculator's 1.5 s wait for a held order.
const PRINT_ALL_STEP_MS = 40000;
// Returns { holder, checked }: `checked` turns true once the first answer is
// in (or there is no lock to ask about), so a caller that must not act before
// knowing whether a colleague has this order open — the print list's
// automatic print — can wait for it. A failed or timed-out call counts as
// answered, with no holder, as it always has.
function useDailyLogLock(sessionId, dateStr, token) {
  const [holder, setHolder] = React.useState(null);
  const [checked, setChecked] = React.useState(false);
  React.useEffect(() => {
    if (!GAS_ON || !sessionId || D_A.isTestSession(sessionId) || !dateStr || !token) { setHolder(null); setChecked(true); return; }
    setChecked(false);
    let cancelled = false;
    // Through gasRequest for its timeout (UP-S8); any failure is still "no
    // lock info", never an error the user sees.
    const call = (action) => gasRequest({ action, sessionId, date: dateStr, token }).catch(() => null);
    const touch = () => call("acquireLogLock").then(data => {
      if (cancelled) return;
      setChecked(true);
      if (!data) return;
      setHolder(data.locked ? (data.holder || null) : null);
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

// Whether a dialog (.picker-backdrop / .modal-backdrop) is on screen. Dialogs
// keep their open state in the component that owns them, so the Back guard
// above reads the page rather than asking each of them.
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

// The order with the reason given for going past yesterday's open Need Entry, kept
// in calcInput and not printed. No reason: the order as it was.
function withEntrySkip(entry, skip) {
  return skip ? { ...entry, calcInput: { ...entry.calcInput, entryLockSkip: skip } } : entry;
}

// Before a new order dated today: the notice while yesterday's Need Entry is open
// in the ward, else the form. Asked only on the way in. Once the form is open it
// stays open, so a Sync or midnight never takes typed figures away.
function EntryLockGate({ gaps, log, ward, onOpen, onSkip, onSync, syncing, children }) {
  const [open, setOpen] = React.useState(gaps.length === 0);
  React.useEffect(() => { if (gaps.length === 0) setOpen(true); }, [gaps.length]);
  if (open || gaps.length === 0) return children;
  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <EntryLockNotice gaps={gaps} log={log} ward={ward} what="เขียนใบสั่งของวันนี้"
        onOpen={onOpen} onSkip={onSkip} onSync={onSync} syncing={syncing} />
    </div>
  );
}

// ── Calculator view — wraps <Calculator> with the duplicate-edit lock notice
// and the page header. A separate component (not an inline IIFE in App's
// JSX) so useDailyLogLock's hook calls follow React's rules: it only mounts
// while view === "calculator", so its own hook-call sequence is consistent
// across its own renders, independent of App's much larger render.
function CalculatorView({ active, dol, editEntry, logDate, log, activeId, token, role, userLabel, userEmail,
  handleLogToGAS, handleUpdateToGAS, handlePublishToGAS, handleDeleteEntry, goTo,
  nursing = [], ordersReadOnly = false, autoPrint = null, onBackToPrintList = null,
  printAll = null, onPrintAllResult = null }) {
  // The day this order is for, as the Calculator reports it (onOrderDate): an
  // edit's own date, a back-fill's, or the day a new order was opened on —
  // which stays put if the form is left open past midnight. The header chip
  // and the previous-order lookup follow it, so neither moves to the next day
  // while the order below is still for the one before (2026-09-24).
  const today = D_A.todayLocal();
  const [reportedOrderDate, setReportedOrderDate] = React.useState(null);
  const orderDate = editEntry ? (D_A.normalizeDateStr(editEntry.ts) || today) : (logDate || reportedOrderDate || today);
  // Editing an existing row re-derives its DOL from the row's date rather
  // than trusting the stored `dol` column (D_A.entryDol) — otherwise a row
  // saved before this patient had an admission date keeps re-saving that
  // wrong DOL every time it is edited, and the wizard's DOL-indexed targets
  // are computed for the wrong day.
  const displayDol = editEntry ? D_A.entryDol(active, editEntry) : (orderDate === today ? dol : D_A.dolAtDate(active, orderDate));
  const lockDate = orderDate;
  // The order strictly before this one's date — the new day's starting point,
  // and (for new and edited orders alike) the "changes vs previous" reference.
  const previousEntry = previousLogEntry(log[activeId] || [], lockDate);
  const baselineEntry = !editEntry ? previousEntry : null;
  // The courtesy lock announces "someone is editing this order" — which a nurse
  // computing without saving (D5) is not, so the nurse takes none.
  const { holder, checked: lockChecked } = useDailyLogLock(active.sessionId, lockDate, ordersReadOnly ? "" : token);
  // The Print order button, and the print list's automatic request: the
  // Calculator's own handler decides whether this order may print.
  const requestPrint = () => {
    document.querySelector('.work-inner')?.setAttribute('data-date', new Date().toLocaleDateString('th-TH'));
    document.dispatchEvent(new CustomEvent('__neofeed_print'));
  };
  // On a phone or tablet Print order opens the two ways to print, the steps to
  // the ward printer among them (Pp, 2026-12-24: "พิมพ์จากมือถือให้ไปซ่อนอยู่ใน Print
  // Order"). With a mouse it prints at once, as before.
  const [printOpen, setPrintOpen] = React.useState(false);
  const pressPrint = () => {
    if (window.matchMedia?.("(pointer: coarse)")?.matches) setPrintOpen(v => !v);
    else requestPrint();
  };
  // The print list's automatic print waits for the edit lock's first answer,
  // and never goes while a colleague has this order open: the banner below
  // is how the user learns someone may be amending it, and a preview opened
  // before it arrived would send the sheet to pharmacy unseen (Vera,
  // 2026-10-12). Once a holder is seen for a request, that request is off
  // for good — the lock clearing later must not print out of nowhere. The
  // Print order button stays for the user to decide.
  const [autoPrintHeld, setAutoPrintHeld] = React.useState(null);
  // The request the Calculator has already sent: a lock taken by a colleague
  // AFTER it printed is the ordinary banner, not a held print.
  const autoPrintSent = React.useRef(null);
  // Print ทั้งหมด (app.jsx printQueue): the order's sheet is copied for the one
  // print job instead of printed here. The copy is the #print-form the
  // Calculator renders only while the order may print (calculator.jsx
  // `printable`), taken two frames on as the Print handler prints, and only if
  // it names this infant and this entry. No sheet, or a reason given (the
  // Calculator's 1.5 s wait ran out on a held order): the reason goes back
  // instead, and the order is skipped by name.
  const captureSheet = (token, reason) => {
    const sid = active.sessionId, eid = editEntry?.entryId;
    // What this render's sheet was drawn from (registry.jsx printSheetBasis).
    const basis = printSheetBasis(active, log[activeId] || []);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const form = document.getElementById("print-form");
      if (reason || !form || !eid || form.getAttribute("data-session-id") !== sid || form.getAttribute("data-entry-id") !== eid) {
        onPrintAllResult?.(token, { reason: reason || "ยังพิมพ์ไม่ได้ — เปิดใบสั่งนี้เพื่อดูเหตุผล" });
        return;
      }
      const sheet = form.cloneNode(true);
      sheet.removeAttribute("id");
      sheet.classList.add("print-batch-sheet");
      sheet.style.display = "";
      onPrintAllResult?.(token, { sheet, basis });
    }));
  };
  const autoRequestPrint = (reason) => {
    autoPrintSent.current = autoPrint;
    if (printAll) captureSheet(autoPrint, reason); else requestPrint();
  };
  React.useEffect(() => {
    if (!autoPrint || !holder || autoPrintHeld === autoPrint || autoPrintSent.current === autoPrint) return;
    setAutoPrintHeld(autoPrint);
    const who = holder.name || holder.email || "ผู้ใช้งานอื่น";
    if (printAll) { onPrintAllResult?.(autoPrint, { reason: `${who} กำลังเปิดบันทึกนี้อยู่` }); return; }
    showToast(`ไม่ได้เปิดหน้าพิมพ์อัตโนมัติ — ${who} กำลังเปิดบันทึกนี้อยู่ ตรวจสอบก่อนกด Print order`, "error");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, holder]);
  const autoPrintNow = editEntry && autoPrint && lockChecked && !holder && autoPrintHeld !== autoPrint ? autoPrint : null;

  return (
    <>
      <div className="page-head">
        <div>
          {editEntry && (onBackToPrintList ? (
            <button className="login-alt-link" style={{ padding: 0, marginBottom: 4 }} onClick={onBackToPrintList}>
              ← กลับไปรายการ Print order
            </button>
          ) : (
            <button className="login-alt-link" style={{ padding: 0, marginBottom: 4 }} onClick={() => goTo("log")}>
              ← กลับไป Dashboard
            </button>
          ))}
          <h1 style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {editEntry ? "แก้ไขบันทึกโภชนาการ" : "TPN + Enteral nutrition order"}
            {/* Today's order reads just its DOL, which the strip above also
                shows; any other day's names its date, so "DOL 16" under a
                strip reading "DOL 21" says which day it belongs to. */}
            <span className="chip brand" style={{ fontSize: 13, fontWeight: 700 }}>
              DOL {displayDol}{orderDate !== today ? ` · ${fmtDate(orderDate)}` : ""}
            </span>
          </h1>
          <div className="sub">Real-time targets vs. ESPGHAN 2018 thresholds</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {/* Not while Print ทั้งหมด collects this order (printAll): the run
              puts its sheet in the one job, and a tap here printed it at once
              as well, so pharmacy got it twice (Pp's review of #224). */}
          {!printAll && (
            <button className="btn" onClick={pressPrint} aria-expanded={printOpen || undefined}>
              <Icon name="pdf" size={14} /> Print order
            </button>
          )}
          <button className="btn" onClick={() => goTo("guidelines")}><Icon name="info" size={14} /> Reference values</button>
        </div>
      </div>

      {!printAll && printOpen && <PrinterHelp onPrint={() => { setPrintOpen(false); requestPrint(); }} />}

      {/* Print ทั้งหมด from the ward's list (app.jsx printQueue): which order
          of the run is being collected. Nothing to tap: the run goes on by
          itself and prints once at the end. ยกเลิก ends it. Never printed: it
          is a .work-inner child other than #print-form. */}
      {printAll && (
        <div className="print-all-bar" role="status">
          <span>
            กำลังเตรียม Print ทั้งหมด · ใบที่ <span className="num">{printAll.position}</span> จาก <span className="num">{printAll.total}</span>
            {printAll.label ? ` · ${printAll.label}` : ""}
            <span className="print-all-hint"> — ไม่ต้องกดอะไร จะเปิดหน้าพิมพ์ครั้งเดียวเมื่อครบ</span>
          </span>
          <button type="button" className="btn" onClick={onBackToPrintList}>ยกเลิก</button>
        </div>
      )}

      {holder && (
        <div style={{ padding: "10px 12px", background: "var(--warn-bg)",
          border: "1px solid var(--warn-line)", borderRadius: 8, marginBottom: 10,
          fontSize: 12.5, color: "var(--warn)", display: "flex", alignItems: "center", gap: 8 }}>
          <Icon name="info" size={13} color="var(--warn)" />
          <span>
            <strong>{holder.name || holder.email || "ผู้ใช้งานอื่น"}</strong> กำลังเปิดบันทึกวันที่ {fmtDate(lockDate)} ของผู้ป่วยนี้อยู่ —
            หากบันทึกพร้อมกัน ระบบจะแจ้งเตือนความขัดแย้งตอนบันทึกทับ
          </span>
        </div>
      )}

      <Calculator patient={active} entries={log[activeId] || []} dol={displayDol}
        autoPrint={autoPrintNow} requestPrint={autoRequestPrint}
        onOrderDate={setReportedOrderDate}
        editEntry={editEntry} baselineEntry={baselineEntry} previousEntry={previousEntry}
        logDate={logDate} userLabel={userLabel}
        // The signed-in email, so calculator.jsx can offer a draft back only to
        // the user who wrote it (SEC-F3, calculator branch). Unused until then.
        userEmail={userEmail}
        onLog={handleLogToGAS} onUpdate={handleUpdateToGAS} onPublish={handlePublishToGAS}
        onSaved={() => goTo("log")}
        // the weekly length and HC hold the order (calculator.jsx growthStop): its
        // line offers the growth page, where both are entered. Typed work stays
        // in this user's draft (writeDraft), as on any other way out.
        onOpenGrowth={() => goTo("fenton")}
        nursing={nursing} ordersReadOnly={ordersReadOnly}
        // N1 (stakeholder walk, 2026-11-07): a nurse saves only I/O on a doctor's order.
        nurseAccount={role === "nurse"}
        onDelete={role === "admin" ? (entry) => handleDeleteEntry(entry).then(res => { if (res.ok) goTo("log"); return res; }) : undefined} />
    </>
  );
}

// ── Quick calc — the floating-button entry ───────────────────
// Ward request 2026-09-21: "เพิ่มปุ่มขวาล่าง ให้เป็นสำหรับแคลคูเลเตอร์ ใส่ข้อมูล
// แค่น้ำหนักและคำนวณตามแคลคูเลเตอร์ได้เลย โดยข้อมูลในนี้จะไม่เซฟลงกูเกิลชีท."
//
// This is the SAME <Calculator/>, not a second one. Every dose, mL of stock,
// GIR and target band on the screen is calculator.jsx's own `calc`. A separate
// "quick" calculator would be a second implementation of KCMH's dosing
// arithmetic living beside the first, and the two would drift the first time
// either moved — in the one file in this app that prints pharmacy orders.
// What the `scratch` prop changes is only what the mode may PERSIST: no Save,
// no Submit, no unsaved-draft store, no previous-submission store, no edit
// lock, no printed pharmacy form, no Intake/Output card. Nothing in here
// reaches the Google Sheet, and nothing survives leaving the page.
//
// No patient is attached, so there is no PHI in it to protect (PDPA) and no
// Daily_Log row it could be mistaken for. Two numbers are still needed, and
// only two: the weight — typed into Step 1's "Current weight" like any other
// order — and the DOL, because every ESPGHAN band the wizard grades against
// is DOL-indexed. Without it a quick calc would quietly read day-1 protein,
// Na, K, Ca and P targets for a two-week-old.
const SCRATCH_PATIENT = Object.freeze({
  sessionId: null, name: null, initials: null,
  // bw 0 switches off calculator.jsx's birth-weight floor: with no birth
  // weight on record, the weight typed here IS the dosing weight and there is
  // nothing to floor it against. The "TPN calc. weight" override still works.
  bw: 0, ga: 0, sex: "", currentBed: "", diagnosis: "",
  weights: [], lengths: [], hcs: [],
});

// Same span the Calculator's own DOL-indexed targets distinguish (day 1, 2,
// 3–7, 8+) with room past it; a quick calc past four weeks is a growing infant
// whose bands no longer move.
const QUICK_DOL_MAX = 60;

function QuickCalcView({ onBack }) {
  // Held as a STRING so the box can be empty while being retyped. As a number
  // it could not: clearing "14" re-rendered the input as "1" the moment the
  // 4 was deleted (Math.max(1, …) on an empty string), so typing 5 next gave
  // 15 — a two-week-old's targets silently applied to a quick calc meant for
  // day 5 (2026-09-23). The calculator still receives a real day: `dolValue`
  // holds the last valid one while the box is empty.
  const [dolText, setDolText] = React.useState("1");
  const dolValue = Math.min(QUICK_DOL_MAX, Math.max(1, parseInt(dolText, 10) || 1));
  const dol = dolValue;
  return (
    <>
      <div className="page-head">
        <div>
          {/* Always the Ward page — the page the button is on. */}
          <button className="login-alt-link" style={{ padding: 0, marginBottom: 4 }} onClick={onBack}>
            ← กลับไป Ward
          </button>
          <h1 style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            Calculator
            <span className="chip" style={{ fontSize: 12, fontWeight: 700,
              background: "var(--warn-bg)", color: "var(--warn)", borderColor: "var(--warn-line)" }}>
              ไม่บันทึก
            </span>
          </h1>
          <div className="sub">ใส่น้ำหนักแล้วคำนวณได้เลย — ไม่ผูกกับผู้ป่วย ไม่เซฟลง Google Sheets</div>
        </div>
        <div className="quick-dol">
          <label htmlFor="quick-dol-input">DOL</label>
          <input id="quick-dol-input" className="num" type="number" inputMode="numeric"
            min={1} max={QUICK_DOL_MAX} step={1} value={dolText}
            onChange={(e) => {
              const raw = e.target.value;
              // An empty box stays empty; the targets keep using the last valid
              // day (dolValue) until a new one is typed.
              if (raw === "") { setDolText(""); return; }
              const v = Math.round(Number(raw));
              if (!isFinite(v)) return;
              setDolText(String(Math.min(QUICK_DOL_MAX, Math.max(1, v))));
            }}
            onBlur={() => setDolText(String(dolValue))} />
        </div>
      </div>

      {/* No banner between the head and Step 1 (Praew, 2026-09-21: "ไม่ต้อง
          ขึ้นกรอบสีเหลืองกลาง"). The ไม่บันทึก chip and the subtitle above
          already say it on arrival, and the one place it has to be read
          rather than glanced at — next to Copy, the only way a number here
          leaves the page — still carries it, in the footer card. A third
          copy pushed Step 1 below the fold on a phone for no new
          information. */}
      <Calculator patient={SCRATCH_PATIENT} dol={dol} scratch
        editEntry={null} baselineEntry={null} previousEntry={null} logDate={null}
        userLabel="" userEmail="" />
    </>
  );
}

// ── Quick-calc floating button ───────────────────────────────
// Bottom-right, and on the WARD GATE ONLY — `view === "registry"` with no ward
// open (Praew, 2026-09-22, second round: "ให้ calculator มาอยู่หน้า patient
// ward แทน"). Not a ward's Print order list, which is for printing only (Pp,
// 2026-10-28), and not a ward's patient list, where it sat over the cards'
// Open buttons (Pp, 2026-11-06: "ถ้าเข้ามาในหน้าวอร์ดแล้ว ไม่ต้องมีแคลคูเลเตอร์"). Earlier that day it had gone
// to the Dashboard alone ("calculator ให้มีเฉพาะหน้าแรก ต้องกลับมาที่ dashboard
// เท่านั้น"); before that it rode every view except the two calculators, which
// put a second, unsaveable calculator in the corner of the growth chart and
// the alert list — five chances to reach for the scratchpad when the order
// screen was meant. The Ward page is the first screen of a shift, and the one
// view with no patient open, so it is where a patient-less calculator belongs.
//
// One page in, one page out: the two directions are deliberately the same
// page, so the button is never a one-way door out of a screen it cannot
// return you to — the ← on the quick calc lands back on the Ward page, on
// whichever ward was open (`ward` is App state, and goTo leaves it alone).
//
// On a phone it clears the bottom nav and the home-indicator inset; on a
// workstation it sits in the corner of the viewport. Both are clear of the
// left/right safe-area insets as of 2026-09-22.
function QuickCalcFab({ onClick }) {
  return (
    <button type="button" className="quick-fab" onClick={onClick}
      aria-label="Calculator — ไม่บันทึก" title="Calculator (ไม่บันทึก)">
      {/* `calculator`, not `calc`: see icons.jsx — the filled `calc` glyph
          collapses to a plain rounded square in white at this size. */}
      <Icon name="calculator" size={22} color="#fff" stroke={1.9} />
      <span className="quick-fab-label">Calculator</span>
    </button>
  );
}

// ── Gestational/post-menstrual age formatter ─────────────────
// Input: decimal weeks (e.g. 28.43). Output: "28+3"
// Uses integer days internally → no floating point overflow (28+7 → 29+0)
// Format ISO date → Thai BE short, e.g. "15 พ.ค. 2569"
const THAI_MONTHS_SHORT = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
function fmtDate(iso) {
  if (!iso) return "—";
  // A plain calendar date is formatted from its own digits (review UP-S15).
  // `new Date("2026-09-17")` is UTC midnight, so on any device whose clock
  // zone sits west of UTC it printed the day BEFORE — the admission date on
  // the patient strip, the date in the duplicate-entry toast. Only an exact
  // YYYY-MM-DD with a real month/day takes this path; anything else (a
  // timestamp, a stringified Date from the sheet) goes through the Date
  // parsing below exactly as before.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), dd = Number(m[3]);
    // Real calendar day only (checked in UTC, so zone-free); an impossible
    // one like 2026-02-31 keeps its old handling below.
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
    const yyyy = d.getFullYear() + 543; // Gregorian → พ.ศ.
    return `${dd} ${mo} ${yyyy}`;
  } catch { return iso; }
}
// Expose globally so registry.jsx / other modules can use the same formatter
window.NEOFEED_FMT_DATE = fmtDate;

// fmtGA: GA stored as WW.D shorthand (26.4 = 26 wk 4 d). Display "W+D".
// Delegates to D_A.fmtGA for single source of truth.
function fmtGA(ga) { return D_A.fmtGA(ga); }

function RailItem({ icon, label, active, count, crit, warn, onClick }) {
  return (
    <div className={`rail-item ${active ? "active" : ""} ${crit ? "crit" : warn ? "warn" : ""}`} onClick={onClick}>
      <Icon name={icon} size={15} />
      <span>{label}</span>
      {count && <span className="count">{count}</span>}
    </div>);

}

// The strip of an older child of สก. (data.js isOlderChild): the bed, the age today and the weight at the
// start in kg. DOL, GA at birth, PMA and the birth-weight class are a newborn's readings: on a 10-year-old the
// strip below read "DOL 3692 · 50,000 g · PMA 527+2" (dev local, 2026-12-29). Five cells, as the newborn strip,
// so the phone's two-column grid lays out the same.
function OlderChildStrip({ patient, onEdit, open, onToggle }) {
  const bedText = D_A.bedLabelOf(patient.currentBed) || (D_A.isParked(patient) ? "รอเตียง" : "—");
  const age = D_A.ageLabel(patient.dob, D_A.todayLocal()) || "—";
  const kg = D_A.kgLabel(patient.bw);
  const sex = patient.sex === "boys" ? "Male" : patient.sex === "girls" ? "Female" : "—";
  const start = (patient.weights || [])[0] || {};
  return (
    <div className={`patient-head older-child-head${open ? " open" : ""}`}>
    <button type="button" className="ps-compact" onClick={onToggle || undefined}
      aria-expanded={open} aria-controls="patient-strip-full"
      aria-label={open ? "ย่อข้อมูลผู้ป่วย" : "ขยายข้อมูลผู้ป่วย"}>
      <span className="psc-name">{D_A.patientName(patient) || "—"}</span>
      <span className="psc-meta">
        <span className="num">{bedText}</span>
        <span className="psc-sep">·</span><span className="num psc-age">{age}</span>
        <span className="psc-sep">·</span><span className="num psc-wt">{kg} kg</span>
      </span>
      <span className="psc-toggle" aria-hidden="true">
        <Icon name={open ? "chevronUp" : "chevronDown"} size={18} stroke={2.2} />
      </span>
    </button>
    <div className="patient-strip" id="patient-strip-full">
      <div className="lead">
        <div className="lbl">Active session</div>
        <div className="pid">
          <div>
            <div className="id">{D_A.patientName(patient) || "—"}</div>
            <div className="bed">Bed <span className="num">{bedText}</span></div>
            <div className="bed">Admit {fmtDate(patient.admissionDate)}</div>
            {onEdit && (
              <button className="btn sm" style={{ marginTop:6, fontSize:11 }} onClick={onEdit}>
                <Icon name="edit" size={11} /> Edit session
              </button>
            )}
          </div>
        </div>
      </div>
      <div>
        <div className="lbl">Age</div>
        <div className="val num" style={{ color:"var(--brand-2)" }}>{age}</div>
        <div className="sub">{sex}</div>
      </div>
      <div>
        <div className="lbl">Weight at start</div>
        <div className="val num">{kg}<span style={{ fontSize:11, color:"var(--ink-3)", marginLeft:3 }}>kg</span></div>
        {(start.l || start.hc) ? <div className="sub">{[start.l ? `Height ${start.l} cm` : "", start.hc ? `HC ${start.hc} cm` : ""].filter(Boolean).join(" · ")}</div> : null}
      </div>
      <div>
        <div className="lbl">Date of birth</div>
        <div className="val num">{fmtDate(patient.dob)}</div>
      </div>
      <div>
        <div className="lbl">Diagnosis</div>
        <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <div className="val" style={{ fontSize:13, lineHeight:1.3, fontWeight:700, minWidth:0, overflowWrap:"anywhere" }}>{patient.diagnosis}</div>
          <span className={"chip chip-unit" + (D_A.isOnUnit(patient) ? " ok" : "")} style={{ fontSize:11 }}><span className="d" />{D_A.patientStatus(patient)}</span>
        </div>
      </div>
    </div>
    </div>);
}

function PatientStrip({ patient, entries, onSwitch, currentDol, onEdit, open = false, onToggle = null }) {
  if (D_A.isOlderChild(patient)) return <OlderChildStrip patient={patient} onEdit={onEdit} open={open} onToggle={onToggle} />;
  // The infant's weight from the one place every screen reads it
  // (D_A.currentWeight with the log — Praew, 2026-09-24): the latest recorded
  // weight, from the growth chart or a saved order. It used to prefer the
  // number being typed in the Calculator — unsaved, a draft, a back-fill's —
  // and kept showing it on the Dashboard, Growth and Alerts
  // pages until the patient changed, beside an alert quoting the real one.
  // `?? patient.bw` for a record with no weighed row at all (a length/HC-only
  // history): reading `.w` off nothing took the app down.
  const last = D_A.currentWeight(patient, entries);
  const currentW = last?.w ?? patient.bw;
  // Today's DOL (App's liveDol). An order for another day names its own DOL
  // and date in the Calculator's header, never here.
  const displayDol = currentDol;
  const delta = currentW - patient.bw;
  const deltaPct = delta / patient.bw * 100;
  // ELBW < 1000 g, VLBW 1000–1499 g, LBW 1500–2499 g, and no label from
  // 2500 g. LBW had no upper bound, so a 4,400 g term infant read "LBW"
  // (2026-10-19, release #163's dev-local run).
  const [wtLabel, wtColor] = patient.bw < 1000 ? ["ELBW", "var(--crit)"]
    : patient.bw < 1500 ? ["VLBW", "var(--warn)"]
    : patient.bw < 2500 ? ["LBW", "var(--ink-3)"]
    : [null, null];
  const deltaColor = deltaPct < -10 ? "var(--crit)" : deltaPct < 0 ? "var(--warn-ink)" : "var(--ok)";
  const bedText = D_A.bedLabelOf(patient.currentBed) || (D_A.isParked(patient) ? "รอเตียง" : "—");
  return (
    <div className={`patient-head${open ? " open" : ""}`}>
    {/* On a phone the card below starts collapsed to this one line (Pp,
        2026-12-04: "ย่อ ... ให้เป็นแบบกดมินิไมซ์หรือขยายได้ โดยตั้งต้นให้เป็นแบบ
        ย่อก่อน"): name, bed, DOL, the current weight and PMA, the figures an
        order is written against. A tap expands it. A wider screen never shows
        this line and always shows the card (index.html .ps-compact). */}
    <button type="button" className="ps-compact" onClick={onToggle || undefined}
      aria-expanded={open} aria-controls="patient-strip-full"
      aria-label={open ? "ย่อข้อมูลผู้ป่วย" : "ขยายข้อมูลผู้ป่วย"}>
      <span className="psc-name">
        {D_A.patientName(patient) || "—"}
        {D_A.isTestSession(patient.sessionId) && <span className="chip warn" style={{ marginLeft: 6, fontSize: 10.5 }}>TEST</span>}
      </span>
      <span className="psc-meta">
        <span className="num">{bedText}</span>
        <span className="psc-sep">·</span>DOL <span className="num psc-dol">{displayDol}</span>
        {/* Red when more than 10 % under birth weight, the full card's own
            red line for its weight change (deltaColor), so collapsing the card
            never hides that flag (Vera, 2026-12-04). */}
        <span className="psc-sep">·</span><span className="num psc-wt" style={deltaPct < -10 ? { color: "var(--crit)" } : undefined}>{currentW.toLocaleString()} g</span>
        <span className="psc-sep">·</span>PMA <span className="num">{fmtGA(D_A.pmaShort(patient.ga, displayDol))}</span>
      </span>
      <span className="psc-toggle" aria-hidden="true">
        <Icon name={open ? "chevronUp" : "chevronDown"} size={18} stroke={2.2} />
      </span>
    </button>
    <div className="patient-strip" id="patient-strip-full">

      {/* ── Identity ── */}
      <div className="lead">
        <div className="lbl">Active session</div>
        <div className="pid">
          <div>
            <div className="id">{D_A.patientName(patient) || "—"}{D_A.isTestSession(patient.sessionId) && <span className="chip warn" style={{ marginLeft: 6, fontSize: 10.5 }}>TEST</span>}</div>
            <div className="bed">
              Bed <span className="num">{D_A.bedLabelOf(patient.currentBed) || (D_A.isParked(patient) ? "รอเตียง" : "—")}</span>
              {" · DOL "}
              <span className="num" style={{ color:"var(--brand-2)", fontWeight:700 }}>{displayDol}</span>
            </div>
            <div className="bed">Admit {fmtDate(patient.admissionDate)}</div>
            {onEdit && (
              <button className="btn sm" style={{ marginTop:6, fontSize:11 }}
                onClick={onEdit}>
                <Icon name="edit" size={11} /> Edit session
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── GA ── */}
      <div>
        <div className="lbl">GA at birth</div>
        <div className="val num" style={{ color:"var(--brand-2)" }}>
          {fmtGA(patient.ga)}<span style={{ fontSize:11, color:"var(--ink-3)", marginLeft:4 }}>wk</span>
        </div>
        {/* Anything but the two values normalizeSex produces is unknown —
            "M" used to read "Female" here (UP-S4). */}
        <div className="sub">{patient.sex === "boys" ? "Male" : patient.sex === "girls" ? "Female" : "—"}{patient.twinSuffix ? ` · Twin ${patient.twinSuffix}` : ""}</div>
      </div>

      {/* ── BW + Current weight — merged column ── */}
      {/* The two halves sit side by side where they fit and stack where they
          do not (flex-wrap: a 280px phone, or large text, gave Birth weight a
          38% it could not fit "1,180 g" into, and the strip clipped it —
          2026-09-25 phone sweep). The divider is Current weight's own left
          border, pulled 1px left: beside Birth weight it is the line between
          them, and at the start of a line of its own it falls outside this box,
          whose overflow: hidden then hides it. */}
      <div style={{ padding:0, flexDirection:"row", flexWrap:"wrap", overflow:"hidden" }}>
        {/* BW — narrower half */}
        <div style={{ flex:"1 1 38%", padding:"10px 8px 10px 14px", display:"flex", flexDirection:"column" }}>
          <div className="lbl">Birth weight</div>
          <div className="val num">
            {patient.bw.toLocaleString()}<span style={{ fontSize:11, color:"var(--ink-3)", marginLeft:3 }}>g</span>
          </div>
          {wtLabel && <div className="sub" style={{ color:wtColor, fontWeight:600 }}>{wtLabel}</div>}
        </div>
        {/* Current weight — wider half, val + delta on one line where it
            fits. It wraps the delta under the weight where it does not: on a
            430px phone "+70g (5.9%)" ran 18px past the strip, whose
            overflow: hidden cut it off mid-bracket (2026-09-25 phone sweep). */}
        <div style={{ flex:"1 1 62%", padding:"10px 14px 10px 10px", marginLeft:-1, borderLeft:"1px solid var(--line-2)", display:"flex", flexDirection:"column" }}>
          <div className="lbl">Current weight</div>
          <div style={{ display:"flex", alignItems:"baseline", columnGap:7, rowGap:2, marginTop:1, flexWrap:"wrap" }}>
            <span className="num" style={{ fontFamily:"IBM Plex Mono,monospace", fontSize:17, fontWeight:500, letterSpacing:"-0.01em" }}>
              {currentW.toLocaleString()}<span style={{ fontSize:11, color:"var(--ink-3)", marginLeft:3 }}>g</span>
            </span>
            {/* May break at its space ("+70g" / "(5.9%)"): at 360px the cell is
                narrower than the whole delta, which was 4px too wide unbroken. */}
            <span style={{ fontSize:12, color:deltaColor, fontWeight:700, minWidth:0 }}>
              {delta >= 0 ? "+" : ""}{delta}g ({D_A.displayNum(deltaPct, 1)}%)
            </span>
          </div>
        </div>
      </div>

      {/* ── PMA + Corrected Age ── */}
      {(() => {
        const caDays = D_A.correctedAge(patient.ga, displayDol);
        const caLabel = caDays >= 0
          ? `CA ${Math.floor(caDays / 7)}+${caDays % 7} wk`
          : null;
        return (
          <div>
            <div className="lbl">PMA</div>
            <div className="val num" style={{ color:"var(--brand-2)" }}>
              {fmtGA(D_A.pmaShort(patient.ga, displayDol))}<span style={{ fontSize:11, color:"var(--ink-3)", marginLeft:4 }}>wk</span>
            </div>
            {caLabel && <div className="sub" style={{ color:"var(--ok)", fontWeight:600 }}>{caLabel}</div>}
          </div>
        );
      })()}

      {/* ── Diagnosis + Status — merged column ── */}
      <div>
        <div className="lbl">Diagnosis</div>
        <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          {/* A long word ("hyperbilirubinemia") breaks rather than running
              past the strip's clipped edge in a narrow column (tablet). */}
          <div className="val" style={{ fontSize:13, lineHeight:1.3, fontWeight:700, minWidth:0, overflowWrap:"anywhere" }}>{patient.diagnosis}</div>
          {/* D_A.patientStatus, as the ward list's chip: a blank status is
              Active there, and this chip read blank. */}
          <span className={"chip chip-unit" + (D_A.isOnUnit(patient) ? " ok" : "")} style={{ fontSize:11 }}><span className="d" />{D_A.patientStatus(patient)}</span>
        </div>
      </div>

    </div>
    </div>);
}

// ============================================================
// Alert center (cross-cutting view)
// ============================================================
function AlertCenter({ patient, log, onAckChange }) {
  const entries = log[patient.sessionId] || [];

  // Each alert carries a stable `id` (independent of dol/wording) — combined
  // with dol below to form the acknowledge key, so an ack only silences that
  // specific day's instance and a fresh recurrence (new dol) surfaces again.
  // An alert that names its own key (`ack`) is acknowledged on that instead.
  // computeAlerts() is the single shared source of truth (see its definition
  // near the top of this file) — also used by the nav badge and admin tile.
  const alerts = computeAlerts(patient, entries);
  const onUnit = D_A.isOnUnit(patient);

  // ── Acknowledge state — per-device, keyed by patient session (localStorage).
  // Not yet synced server-side (would need a new Patient sheet column); a
  // second reviewer on another device won't see this device's acknowledgments.
  const ackKeyFor = alertAckKey;
  const storageKey = `neofeed_acked_${patient.sessionId}`;
  const [acked, setAcked] = React.useState(() => readAckedMap(patient.sessionId));
  React.useEffect(() => { setAcked(readAckedMap(patient.sessionId)); }, [storageKey]);
  const persistAcked = (next) => {
    setAcked(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
    onAckChange && onAckChange();
  };
  const acknowledge = (a) => persistAcked({ ...acked, [ackKeyFor(a)]: new Date().toISOString() });
  const acknowledgeAll = () => {
    const next = { ...acked };
    alerts.forEach(a => { if (!next[ackKeyFor(a)]) next[ackKeyFor(a)] = new Date().toISOString(); });
    persistAcked(next);
  };
  const activeAlerts = alerts.filter(a => !acked[ackKeyFor(a)]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Alert center</h1>
          <div className="sub">Cross-cutting safety signals based on latest logged values · <span>{D_A.patientName(patient) || "—"}</span></div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn" disabled={activeAlerts.length === 0} onClick={acknowledgeAll}>
            <Icon name="check" size={14} /> Acknowledge all
          </button>
        </div>
      </div>

      <div className="alert-summary-tiles">
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 }}>Active critical</div>
          <div className="num" style={{ fontSize: 32, fontWeight: 500, color: "var(--crit)" }}>{activeAlerts.filter((a) => a.level === "crit").length}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 }}>Cautions</div>
          <div className="num" style={{ fontSize: 32, fontWeight: 500, color: "var(--warn-ink)" }}>{activeAlerts.filter((a) => a.level === "warn").length}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 }}>Info / reminders</div>
          <div className="num" style={{ fontSize: 32, fontWeight: 500, color: "var(--brand)" }}>{activeAlerts.filter((a) => a.level === "info").length}</div>
        </div>
      </div>
      {/* Says what the badge counts, once, where someone checking it lands. */}
      <div className="alert-badge-note" style={{ fontSize: 12, color: "var(--ink-3)", margin: "-4px 0 12px" }}>
        ตัวเลขบนเมนู Alerts นับเฉพาะ Critical และ Caution ที่ยังไม่ได้ Acknowledge — Info / reminders ไม่นับ
      </div>

      <div className="card">
        <div className="card-h">
          <Icon name="bell" size={14} color="var(--brand)" /> Patient alerts
          <span className="h-meta">{activeAlerts.length} active · {alerts.length} total</span>
        </div>
        <div className="card-b" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {/* An empty list says why it is empty: a discharged session raises
              nothing by design (computeAlerts), which is not the same news as
              an infant on the unit with nothing wrong. */}
          {alerts.length === 0 && (
            <div className="alert-empty" style={{ fontSize: 13, color: "var(--ink-3)", padding: "6px 2px" }}>
              {onUnit
                ? "ไม่มีการแจ้งเตือนสำหรับผู้ป่วยรายนี้"
                : `ผู้ป่วยรายนี้ไม่ได้อยู่ใน unit แล้ว (${patient.status}) — ไม่มีการแจ้งเตือน`}
            </div>
          )}
          {/* Unacknowledged first, then worst first: critical, caution, info. */}
          {alerts.slice().sort((a, b) =>
            ((acked[ackKeyFor(a)] ? 1 : 0) - (acked[ackKeyFor(b)] ? 1 : 0)) ||
            (ALERT_LEVEL_RANK[a.level] - ALERT_LEVEL_RANK[b.level])).map((a, i) => {
            const ackedAt = acked[ackKeyFor(a)];
            return (
            <div key={ackKeyFor(a)} className={`alert-row ${a.level}`} style={ackedAt ? { opacity: 0.5 } : undefined}>
              <div className="ico">{a.level === "crit" ? "!" : a.level === "warn" ? "!" : "i"}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span className="title">{a.title}</span>
                  <span style={{ fontSize: 11, color: "var(--ink-3)" }} className="mono">DOL {a.dol}</span>
                </div>
                <div className="body">{a.body}</div>
                <div className="meta">Ref: {a.ref}</div>
              </div>
              {ackedAt
                ? <span style={{ fontSize: 11, color: "var(--ink-3)", whiteSpace: "nowrap" }}>
                    <Icon name="check" size={12} color="var(--ok)" /> Acknowledged
                  </span>
                : <button className="btn sm" onClick={() => acknowledge(a)}>Acknowledge</button>}
            </div>
          );})}
        </div>
      </div>
    </>);

}

// ============================================================
// Login screen — hybrid auth
//   Default : Google Sign-In (Gmail / Google Workspace)
//   Toggle  : email + password for non-Google domains
// ============================================================
// ============================================================
// ChangePasswordModal
// ============================================================
const MIN_PASSWORD_LENGTH = 10;
function ChangePasswordModal({ onClose, onSave, forced, onLogout }) {
  const [oldPwd, setOldPwd] = React.useState("");
  const [newPwd, setNewPwd] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [err, setErr] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  // A second Enter while the first change was still in flight sent a second
  // changePassword with the pre-rotation token. The server had already bumped
  // the epoch, answered Unauthorized, and the user was logged out straight
  // after a SUCCESSFUL change (review UP-S5). The ref closes the gap before
  // React has re-rendered with loading = true.
  const busyRef = React.useRef(false);

  const handleSubmit = async () => {
    if (loading || busyRef.current) return;
    if (!oldPwd || !newPwd) return setErr("กรุณากรอกข้อมูลให้ครบ");
    // Mirrors gas-backend.gs MIN_PASSWORD_LENGTH (raised from 6, 2026-09-11).
    if (newPwd.length < MIN_PASSWORD_LENGTH) return setErr(`รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`);
    if (newPwd !== confirm) return setErr("รหัสผ่านใหม่ไม่ตรงกัน");
    setErr(""); setLoading(true);
    busyRef.current = true;
    let res;
    try { res = await onSave(oldPwd, newPwd); }
    finally { busyRef.current = false; }
    setLoading(false);
    if (res && res.ok === false) setErr(res.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ");
  };

  return (
    <div className="modal-backdrop" onClick={forced ? undefined : onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 340 }}>
        <div className="modal-head"><h2>เปลี่ยนรหัสผ่าน</h2></div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {forced && (
            <div style={{ fontSize: 13, color: "var(--ink-2)", background: "var(--surface-2, #f4f6f7)", borderRadius: 8, padding: "8px 10px" }}>
              บัญชีนี้ใช้รหัสผ่านชั่วคราว — กรุณากรอกรหัสผ่านชั่วคราวที่ได้รับ แล้วตั้งรหัสผ่านใหม่ก่อนใช้งานระบบ
            </div>
          )}
          <div className="field">
            <label>{forced ? "รหัสผ่านชั่วคราว" : "รหัสผ่านเดิม"}</label>
            <input type="password" className="inp" value={oldPwd} onChange={e => setOldPwd(e.target.value)} placeholder="••••••••" autoFocus />
          </div>
          <div className="field">
            <label>รหัสผ่านใหม่ <span className="unit">(อย่างน้อย {MIN_PASSWORD_LENGTH} ตัว)</span></label>
            <input type="password" className="inp" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="••••••••" />
          </div>
          <div className="field">
            <label>ยืนยันรหัสผ่านใหม่</label>
            <input type="password" className="inp" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="••••••••" onKeyDown={e => e.key === "Enter" && handleSubmit()} />
          </div>
          {err && <div style={{ color: "var(--crit-ink)", fontSize: 13 }}>{err}</div>}
        </div>
        <div className="modal-foot">
          {forced
            ? <button className="btn" onClick={onLogout}>ออกจากระบบ</button>
            : <button className="btn" onClick={onClose}>ยกเลิก</button>}
          <button className="btn primary" onClick={handleSubmit} disabled={loading}>
            {loading ? "กำลังบันทึก…" : "บันทึก"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// HelpRequestModal — staff ask the Valhalla team for help (Pp, 2026-10-05).
// gas-backend.gs sendHelpRequest mails it to the team, so what this sends
// leaves the hospital's systems: the category, the text, and the page, app
// version, browser and time. Never the patient on screen, and the form asks
// for no HN or name in the text. Pinned by
// test/verify-help-request-frontend.cjs.
//
// One cropped picture may go with it (Pp, 2026-10-09). The form asks the
// sender to cut out names, beds and HN first, and shows the picture that will
// go, so they see what the team will see.
// ============================================================
const HELP_CATEGORY_OPTIONS = [
  ["bug", "ใช้งานไม่ได้"], ["numbers", "ตัวเลขดูแปลก"], ["feature", "อยากได้ฟีเจอร์"], ["other", "อื่น ๆ"],
];
const HELP_DETAIL_MAX = 2000; // mirrors gas-backend.gs HELP_DETAIL_MAX
const HELP_IMAGE_MAX_BYTES = 1500000; // mirrors gas-backend.gs HELP_IMAGE_MAX_BYTES
const HELP_IMAGE_MAX_EDGE = 1600;

// Redraws a picked picture as a JPEG whose longer side is at most
// HELP_IMAGE_MAX_EDGE px. Redrawing drops its EXIF (where and on what it was
// taken), and a phone's 4000 px photo goes as a few hundred KB instead of
// several MB. A transparent PNG is laid on white, not black. Resolves to
// { data (bare base64), dataUrl, bytes, width, height }; rejects with a Thai
// sentence.
//
// The picture is read as a data: URL, never URL.createObjectURL's blob: one.
// _headers' img-src allows data: and not blob:, so on the Workers host a blob:
// picture never opened, on an iPhone or an Android phone alike (Pp,
// 2026-10-28). GitHub Pages sends no CSP, which is why it worked there.
function helpImageFromFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || "")) return reject(new Error("แนบได้เฉพาะรูปภาพ"));
    const cannotOpen = () => reject(new Error("เปิดรูปนี้ไม่ได้ — ลองแนบเป็น screenshot หรือรูป JPEG"));
    const img = new Image();
    img.onerror = cannotOpen;
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return cannotOpen();
      // Almost every picture fits on the first pass; a huge, noisy one is
      // drawn smaller until it does.
      let edge = Math.min(HELP_IMAGE_MAX_EDGE, Math.max(w, h));
      for (let pass = 0; pass < 4; pass++) {
        const s = edge / Math.max(w, h);
        const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
        const canvas = document.createElement("canvas");
        canvas.width = cw; canvas.height = ch;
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
  const [image, setImage] = React.useState(null);   // helpImageFromFile's result
  const [imageBusy, setImageBusy] = React.useState(false);
  const fileRef = React.useRef(null);
  // One request per click, as in ChangePasswordModal: a double tap would
  // otherwise mail the team twice.
  const busyRef = React.useRef(false);

  const pickImage = async (e) => {
    const file = e.target.files && e.target.files[0];
    // Cleared, so the same picture can be picked again after ลบรูป.
    e.target.value = "";
    if (!file) return;
    setErr(""); setImageBusy(true);
    try { setImage(await helpImageFromFile(file)); }
    catch (x) { setImage(null); setErr((x && x.message) || "เปิดรูปนี้ไม่ได้"); }
    finally { setImageBusy(false); }
  };

  const handleSend = async () => {
    if (loading || imageBusy || busyRef.current) return;
    if (!detail.trim()) return setErr("เขียนรายละเอียดก่อนส่ง");
    if (detail.length > HELP_DETAIL_MAX) return setErr(`รายละเอียดยาวเกิน ${HELP_DETAIL_MAX} ตัวอักษร`);
    setErr(""); setLoading(true);
    busyRef.current = true;
    let res;
    try { res = await onSend(category, detail, image ? image.data : null); }
    finally { busyRef.current = false; }
    setLoading(false);
    if (!res || res.ok) return;
    // gasPost words its failures for a save; this is not one.
    if (res.refused) setErr(res.serverError || res.error);
    else if (res.offline) setErr(`ส่งไม่ได้ — ${gasErrorText("offline")}`);
    else if (res.unknown) setErr(`ไม่แน่ใจว่าส่งถึงทีมหรือยัง — ${gasErrorText(res.timeout ? "timeout" : res.networkError ? "network" : "badResponse")} ถ้ากดส่งอีกครั้ง ทีมอาจได้เรื่องนี้ 2 ฉบับ`);
    else if (res.error) setErr(res.error);
  };

  return (
    // A tap outside closes only an empty form, so typed text and a picked
    // picture are not lost.
    <div className="modal-backdrop" onClick={() => { if (!detail.trim() && !image) onClose(); }}>
      <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-head"><h2>ขอความช่วยเหลือ</h2></div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 13, color: "var(--ink-2)", background: "var(--surface-2, #f4f6f7)", borderRadius: 8, padding: "8px 10px" }}>
            เรื่องนี้ส่งถึงทีม Valhalla ทางอีเมล ห้ามใส่ HN ชื่อผู้ป่วย หรือข้อมูลที่บอกได้ว่าเป็นเด็กคนไหน บอกแค่ว่าอยู่หน้าไหนและทำอะไรอยู่
          </div>
          <div className="field">
            <label>ประเภท</label>
            <select className="sel" value={category} onChange={e => setCategory(e.target.value)}>
              {HELP_CATEGORY_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="field">
            <label>รายละเอียด</label>
            <textarea className="inp" rows={5} maxLength={HELP_DETAIL_MAX} value={detail} style={{ resize: "vertical" }}
              onChange={e => setDetail(e.target.value)} placeholder="เช่น กด Save แล้วหมุนค้าง ลองสองครั้งแล้ว" autoFocus />
          </div>
          <div className="field">
            <label>รูป (ไม่บังคับ)</label>
            <div className="help-shot-note">ครอปให้เหลือแค่ส่วนที่มีปัญหา ตัดชื่อ เตียง และ HN ออกก่อนแนบ</div>
            {/* Hidden, not display:none, and opened from the button: the
                button carries the label and the 44px target. */}
            <input ref={fileRef} type="file" accept="image/*" className="help-shot-input"
              tabIndex={-1} aria-hidden="true" onChange={pickImage} />
            {image ? (
              <div className="help-shot">
                <img src={image.dataUrl} alt="รูปที่จะส่งไปกับเรื่องนี้" />
                <button type="button" className="btn sm" onClick={() => setImage(null)}>ลบรูป</button>
              </div>
            ) : (
              <button type="button" className="btn help-attach" disabled={imageBusy}
                onClick={() => fileRef.current && fileRef.current.click()}>
                {imageBusy ? "กำลังเตรียมรูป…" : "แนบรูป"}
              </button>
            )}
          </div>
          <div style={{ fontSize: 12, color: "var(--ink-3)" }}>
            แนบให้อัตโนมัติ: หน้าที่เปิดอยู่ version ของแอป browser และเวลา ทีมจะตอบกลับทางอีเมลที่ใช้ login
          </div>
          {err && <div role="alert" style={{ color: "var(--crit-ink)", fontSize: 13 }}>{err}</div>}
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>ยกเลิก</button>
          <button className="btn primary" onClick={handleSend} disabled={loading || imageBusy}>
            {loading ? "กำลังส่ง…" : "ส่ง"}
          </button>
        </div>
      </div>
    </div>
  );
}

// How long the Google Sign-In script gets before the login screen says it did
// not load. The script tag is async/defer; on a working network it is there
// well inside a second.
const GSI_LOAD_TIMEOUT_MS = 10000;

// Milliseconds for timing only (login speed, 2026-09-24). performance.now()
// where the browser has it, because a wall-clock change cannot move it.
const perfNowMs = () => (typeof performance !== "undefined" && typeof performance.now === "function")
  ? performance.now() : Date.now();

// Both login paths end here. Through gasRequest, so a hung login stops at
// GAS_TIMEOUT_MS and an HTML error page reads as a sentence, not as
// "Unexpected token '<'" (UP-S8).
//
// `wantSync` asks the server to send the first registry snapshot with the
// reply (gas-backend.gs _loginReply, login speed 2026-09-24). A sign-in used to
// wait for a second round trip before the ward list could appear. An older
// backend ignores the flag, and the app then syncs the ordinary way. Resolves
// to { user, sync, timing }. `user` is exactly what it always was, and the
// only part written to sessionStorage. `sync` stays in memory.
async function loginRequest(body, clickAt) {
  let data;
  try { data = await gasRequest({ action: "login", wantSync: true, ...body }); }
  catch (e) { throw new Error(`เข้าสู่ระบบไม่สำเร็จ — ${e && e.kind ? e.message : gasErrorText("network")}`); }
  if (data.status !== "ok") throw new Error(data.error || "ไม่พบบัญชีนี้ในระบบ");
  // A pharmacy account works with the TPN-room page only (Pp, 2026-10-30).
  // The server refuses it everything else; here the ward app says so, closes
  // the session it just opened, and never stores it.
  if (data.role === "pharmacy") {
    gasRequest({ action: "logout", token: data.token }).catch(() => {});
    throw new Error("บัญชีนี้เป็นบัญชีเภสัช ใช้กับหน้าห้อง TPN เท่านั้น");
  }
  const user = { name: data.name, role: data.role, email: data.email, token: data.token, authMethod: data.authMethod, mustChangePassword: !!data.mustChangePassword };
  const s = data.sync;
  const sync = s && typeof s === "object" && !Array.isArray(s) && Array.isArray(s.patients) ? s : null;
  const timing = {
    clickAt: typeof clickAt === "number" ? clickAt : perfNowMs(),
    replyAt: perfNowMs(),
    serverMs: typeof data.serverMs === "number" ? data.serverMs : null,
    chars: sync && typeof data.syncChars === "number" ? data.syncChars : null,
  };
  return { user, sync, timing };
}

function LoginScreen({ onLogin, notice = null }) {
  const [mode, setMode]         = React.useState("google"); // "google" | "email"
  const [email, setEmail]       = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading]   = React.useState(false);
  const [error, setError]       = React.useState(null);
  const [showPwd, setShowPwd]   = React.useState(false);
  // The Sign-In script never arrived (blocked, offline, a proxy). The button
  // area used to stay silently empty, which reads as "the app is broken"
  // rather than "the network is" (review UP-S11).
  const [gsiFailed, setGsiFailed] = React.useState(false);
  const btnRef = React.useRef(null);

  // ── Google Sign-In ───────────────────────────────────────
  React.useEffect(() => {
    if (mode !== "google") return;
    const init = () => {
      if (!window.google?.accounts?.id || !btnRef.current) return;
      setGsiFailed(false);
      google.accounts.id.initialize({
        client_id: window.NEOFEED_CLIENT_ID,
        callback: async (resp) => {
          const clickAt = perfNowMs();
          setLoading(true); setError(null);
          try {
            const r = await loginRequest({ googleToken: resp.credential }, clickAt);
            onLogin(r.user, r);
          } catch (err) { setError(err.message); setLoading(false); }
        },
      });
      google.accounts.id.renderButton(btnRef.current, {
        type: "standard", shape: "pill", theme: "outline",
        text: "signin_with", locale: "th", size: "large", width: 300,
      });
    };
    if (window.google?.accounts?.id) { init(); return; }
    const fail = () => { if (!window.google?.accounts?.id) setGsiFailed(true); };
    const s = document.querySelector('script[src*="gsi/client"]');
    if (s) {
      s.addEventListener("load", init, { once: true });
      s.addEventListener("error", fail, { once: true });
    } else {
      window.addEventListener("load", init, { once: true });
    }
    // Belt and braces: a script that neither loads nor errors (a stalled
    // connection) is caught by the clock. A late load still clears it — init
    // runs on the script's load event whenever that comes.
    const timer = setTimeout(fail, GSI_LOAD_TIMEOUT_MS);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", init);
      if (s) { s.removeEventListener("load", init); s.removeEventListener("error", fail); }
    };
  }, [mode]);

  // ── Email + password ─────────────────────────────────────
  const submitEmail = async (e) => {
    e && e.preventDefault();
    if (!email.trim() || !password) { setError("กรุณากรอก email และรหัสผ่าน"); return; }
    const clickAt = perfNowMs();
    setLoading(true); setError(null);
    try {
      const r = await loginRequest({ email: email.trim().toLowerCase(), password }, clickAt);
      onLogin(r.user, r);
    } catch (err) { setError(err.message); setLoading(false); }
  };

  const switchToEmail = () => { setMode("email"); setError(null); };
  const switchBack    = () => { setMode("google"); setError(null); };

  return (
    <div className="login-wrap">
      <NeoFeedWordmark className="login-app-name" lockup />
      <div className="login-tagline">Neonatal nutrition,<br />calculated precisely</div>

      {/* Why this screen is showing, when the user did not ask for it: an
          expired session, the 3-day cap, a sign-in elsewhere (UP-S7 / UP-S13). A
          session that ended silently left the next person at the PC — or the
          same nurse — unsure whether their order had been saved. Warn
          colours, not crit: nothing is broken. Inline styles, so no CSS has to
          land in both hand-synced shells. */}
      {notice && (
        <div role="status" aria-live="polite" className="login-notice" style={{
          width: "100%", maxWidth: 320, boxSizing: "border-box", marginBottom: 18,
          padding: "10px 14px", borderRadius: 10, fontSize: 13, lineHeight: 1.5,
          background: "var(--warn-bg)", border: "1px solid var(--warn-line)", color: "var(--warn-ink)",
        }}>
          <div style={{ fontWeight: 600 }}>{notice.title}{/บัญชีเภสัช/.test(notice.title) && <> <a href="tpn-room.html">เปิดหน้าห้อง TPN</a></>}</div>
          {notice.body && <div style={{ marginTop: 2 }}>{notice.body}</div>}
        </div>
      )}

      {/* ── Google view ── */}
      {mode === "google" && (
        <>
          {gsiFailed && (
            <div role="alert" className="login-gsi-failed" style={{
              width: "100%", maxWidth: 320, boxSizing: "border-box", marginBottom: 8,
              padding: "10px 14px", borderRadius: 10, fontSize: 13, lineHeight: 1.5, textAlign: "center",
              background: "var(--crit-bg)", border: "1px solid var(--crit-line)", color: "var(--crit)",
            }}>
              โหลด Google Sign-In ไม่สำเร็จ — ตรวจสอบเครือข่าย
            </div>
          )}
          <div className="login-btn-area">
            <div ref={btnRef} style={{ display: loading ? "none" : "flex", justifyContent: "center", minHeight: 44 }} />
            {loading && (
              <div style={{ position: "absolute", inset: 0, display: "flex",
                alignItems: "center", justifyContent: "center", gap: 8,
                color: "var(--ink-2)", fontSize: 13 }}>
                <span style={{ width: 16, height: 16, border: "2px solid var(--line)",
                  borderTopColor: "var(--brand)", borderRadius: "50%",
                  animation: "spin .9s linear infinite", display: "inline-block" }} />
                กำลังตรวจสอบ...
              </div>
            )}
          </div>
          <button className="login-alt-link" onClick={switchToEmail}>
            เข้าด้วย email อื่น →
          </button>
        </>
      )}

      {/* ── Email + password view ── */}
      {mode === "email" && (
        <div className="login-form-wrap">
          <button className="login-back-link" onClick={switchBack}>
            ← Sign in ด้วย Google
          </button>

          <form onSubmit={submitEmail} style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
            <input className="inp" type="email" placeholder="Email (@redcross.or.th …)"
              value={email} onChange={e => setEmail(e.target.value)}
              autoComplete="username" autoFocus disabled={loading}
              style={{ width: "100%", fontSize: 14 }} />

            <div style={{ position: "relative", width: "100%" }}>
              <input className="inp" type={showPwd ? "text" : "password"} placeholder="รหัสผ่าน"
                value={password} onChange={e => setPassword(e.target.value)}
                autoComplete="current-password" disabled={loading}
                style={{ width: "100%", fontSize: 14, paddingRight: 54 }} />
              <button type="button" onClick={() => setShowPwd(s => !s)}
                style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer",
                  color: "var(--ink-3)", fontSize: 12, padding: 4 }}>
                {showPwd ? "ซ่อน" : "แสดง"}
              </button>
            </div>

            <button className="btn primary" type="submit" disabled={loading}
              style={{ width: "100%", height: 44, fontSize: 14 }}>
              {loading
                ? <><span style={{ display: "inline-block", width: 14, height: 14,
                    border: "2px solid rgba(255,255,255,.4)", borderTopColor: "#fff",
                    borderRadius: "50%", animation: "spin .9s linear infinite",
                    marginRight: 8, verticalAlign: "middle" }} />กำลังตรวจสอบ...</>
                : "เข้าสู่ระบบ"}
            </button>
          </form>
        </div>
      )}

      {error && <div className="login-error" style={{ maxWidth: 320, width: "100%" }}><span aria-hidden="true" style={{ display: "inline-flex", verticalAlign: "-2px", marginRight: 6 }}><Icon name="warn" size={15} stroke={2.2} /></span>{error}{/บัญชีเภสัช/.test(error) && <> <a href="tpn-room.html">เปิดหน้าห้อง TPN</a></>}</div>}

      {/* The Valhalla line at the foot of the screen (Praew, 2026-09-22): one
          quiet line, "by Valhalla Health · © 2026", and no version. The
          2026-09-23 logo carried "by VALHALLA HEALTH" in its lockup for one
          round; Praew put it back here ("by Valhalla health เอาไว้ด้านล่าง คู่กับ
          2026 เหมือนเดิม"), so the endorsement is shown once, under the form.
          The Guardian V that stood above it was removed at her request on
          2026-09-22. Copyright needs no registration: the © line only says
          whose work this is, and 2026 is the year it was first published. */}
      <div className="login-contact">
        <div className="login-endorse">
          <span>by Valhalla&nbsp;Health · ©&nbsp;2026</span>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ============================================================
// Admin census (UX roadmap #2, 2026-09-24)
// ============================================================
// What an admin opens this page to find out, ward by ward: how full it is,
// whether today's orders are in, who is waiting for a bed, and how many
// infants carry a critical or a caution finding. The cards are aggregates and
// name no baby. A tap on any number lists the infants behind it under the
// census, with the findings for Critical and Caution, and a tap on a row opens
// that infant (Pp, 2026-12-04: "กดเข้าไปแต่ละช่องได้เลย … Critical มีใครบ้างและ
// Critical ว่าอะไร"). The list shows the bed and the short name the ward list
// already shows every role, and is drawn only after the tap; the page is the
// admin's alone.
//
// Every count reads the helpers the ward screens read, so the census and the
// ward gate cannot disagree about who is where:
//   on the unit       D_A.isOnUnit — a blank status counts, as on the registry
//   which ward        D_A.patientWard — a parked infant stays on the ward of
//                     the bed they left, as on the registry list
//   beds              D_A.BED_OPTIONS grouped by D_A.wardGroup (NICU 1–12 and
//                     the iso rooms = 20, SCN 1–30 = 30)
//   logged / draft    D_A.hasLogOnDate / D_A.hasDraftOnDate for today;
//   needs entry       D_A.needsEntryOn, as on the ward tiles: a No TPN infant
//                     is asked every 3 days (Pp, 2026-11-14), so logged +
//                     needs entry can be less than active; draft counts the
//                     needs-entry infants with a draft today
//   critical/caution  computeAlerts, one count per infant at its worst level,
//                     and deliberately NOT net of acknowledgements: those are
//                     per device, and one device's acks say nothing about the
//                     unit an admin is looking at
// One card per ward in the ward table (data.js WARDS), in its order, then อื่นๆ.
const CENSUS_WARDS = [
  ...D_A.WARDS.map(w => ({ ward: w.key, label: w.label, onlyWhenUsed: !!w.group })),
  { ward: "other", label: "อื่นๆ", onlyWhenUsed: true },
];
const CENSUS_WINDOW_DAYS = 7;
function buildCensus(patients, log, today) {
  const all = patients || [];
  const onUnit = all.filter(D_A.isOnUnit);
  // `who` holds the infants behind each count, for the list a tap opens; the
  // counts are its lengths, so a number and its list cannot disagree.
  const blank = () => ({ active: 0, logged: 0, needs: 0, draft: 0, parked: 0, crit: 0, warn: 0, beds: new Set(),
    who: { active: [], logged: [], needs: [], parked: [], crit: [], warn: [] } });
  const by = Object.fromEntries(CENSUS_WARDS.map(({ ward }) => [ward, blank()]));
  const holders = new Map();   // canonical bed → infants on the unit recorded in it
  let unbedded = 0, offList = 0;
  for (const p of onUnit) {
    const w = by[D_A.patientWard(p)] || by.other;
    const entries = (log && log[p.sessionId]) || [];
    // Critical first, then caution, for the list's reasons.
    const alerts = computeAlerts(p, entries).filter(isActionableAlert)
      .sort((a, b) => ALERT_LEVEL_RANK[a.level] - ALERT_LEVEL_RANK[b.level]);
    const draft = D_A.hasDraftOnDate(entries, today);
    const item = { p, alerts, draft };
    w.active++; w.who.active.push(item);
    if (D_A.hasLogOnDate(entries, today)) { w.logged++; w.who.logged.push(item); }
    else if (D_A.entryAskedOf(p, entries, today)) { w.needs++; w.who.needs.push(item); if (draft) w.draft++; }
    if (alerts.some(a => a.level === "crit")) { w.crit++; w.who.crit.push(item); }
    else if (alerts.length) { w.warn++; w.who.warn.push(item); }
    if (D_A.isParked(p)) { w.parked++; w.who.parked.push(item); continue; }
    const bed = D_A.normalizeBed(p.currentBed);
    if (!bed) { unbedded++; continue; }
    if (!D_A.BED_OPTIONS.includes(bed)) { offList++; continue; }
    w.beds.add(bed);
    holders.set(bed, (holders.get(bed) || 0) + 1);
  }
  const wards = CENSUS_WARDS
    // "อื่นๆ" and a ward of สก. only when someone is in it.
    .filter(({ ward, onlyWhenUsed }) => !onlyWhenUsed || by[ward].active > 0)
    .map(({ ward, label }) => {
      const { beds, ...counts } = by[ward];
      const capacity = ward === "other" ? null : D_A.BED_OPTIONS.filter(b => D_A.wardGroup(b) === ward).length;
      return { ward, label, capacity, occupied: beds.size, ...counts };
    });
  const sum = (k) => wards.reduce((s, w) => s + w[k], 0);
  const total = { ward: "total", label: "ทั้ง unit", capacity: wards.reduce((s, w) => s + (w.capacity || 0), 0) };   // the wards shown
  ["occupied", "active", "logged", "needs", "draft", "parked", "crit", "warn"].forEach(k => { total[k] = sum(k); });
  total.who = Object.fromEntries(Object.keys(blank().who).map(k => [k, wards.flatMap(w => w.who[k])]));

  // Admissions and departures inside the window, today included. The window
  // sits well inside the 30 days of departures every device syncs, so the
  // answer does not depend on the admin's archive switch.
  const since = D_A.addDaysToDateStr(today, -(CENSUS_WINDOW_DAYS - 1));
  const inWindow = (d) => { const s = D_A.normalizeDateStr(d); return !!s && s >= since && s <= today; };
  const movement = { admitted: 0, Discharged: 0, Transferred: 0, Expired: 0 };
  all.forEach(p => {
    if (inWindow(p.admissionDate)) movement.admitted++;
    if (!D_A.isOnUnit(p) && movement[p.status] != null && inWindow(p.statusDate)) movement[p.status]++;
  });
  // Two infants on the unit recorded in one bed. Every save path refuses to
  // create this (BedSelect, both modals, App, registerPatient), so one here was
  // typed into the Sheet or predates the guard — and until one of the pair is
  // moved, neither record can be saved.
  const doubleBooked = [...holders].filter(([, n]) => n > 1)
    .map(([bed, n]) => ({ bed, n }))
    .sort((a, b) => D_A.BED_OPTIONS.indexOf(a.bed) - D_A.BED_OPTIONS.indexOf(b.bed));
  return { wards, total, movement, doubleBooked, unbedded, offList, windowDays: CENSUS_WINDOW_DAYS };
}

// One ward's card. Module level, not nested in AdminDashboard: a component
// defined inside another is a new type on every render and remounts.
// Each number is a button that lists the infants behind it (CensusList).
function CensusWard({ w, open = null, onOpen = null }) {
  const pct = w.capacity ? Math.round(w.occupied / w.capacity * 100) : null;
  // Status colours only where a number is a finding — the -ink cut, since
  // each is a word, not a stripe. A count is otherwise plain ink.
  const stat = (label, value, tone, sub, key) => {
    const on = !!open && open.ward === w.ward && open.key === key;
    return (
      <button type="button" className={`census-stat${tone ? " " + tone : ""}${on ? " is-on" : ""}`}
        data-stat={key} aria-pressed={on} aria-label={`${w.label} · ${label} ${value} ราย — ดูรายชื่อ`}
        onClick={() => onOpen && onOpen(on ? null : { ward: w.ward, key })}>
        <div className="v num">{value}</div>
        <div className="l">{label}{sub ? <span className="s"> · {sub}</span> : null}</div>
      </button>
    );
  };
  return (
    <div className={`census-ward${w.ward === "total" ? " total" : ""}`} data-ward={w.ward}>
      <div className="census-ward-h">
        <span className="census-ward-name">{w.label}</span>
        {w.capacity != null
          ? <span className="census-beds">เตียง <span className="num">{w.occupied}/{w.capacity}</span> · ว่าง <span className="num">{w.capacity - w.occupied}</span></span>
          : <span className="census-beds">ไม่มีเตียงในรายการ</span>}
      </div>
      {pct != null &&
        <div className="census-bar" role="img" aria-label={`ครองเตียง ${pct}%`}><span style={{ width: `${pct}%` }} /></div>}
      <div className="census-stats">
        {stat("Active", w.active, "", null, "active")}
        {stat("Logged today", w.logged, w.active > 0 && w.needs === 0 ? "ok" : "", null, "logged")}
        {stat("Needs entry", w.needs, w.needs ? "warn" : "", w.draft ? `draft ${w.draft}` : null, "needs")}
        {stat("รอเตียง", w.parked, w.parked ? "warn" : "", null, "parked")}
        {stat("Critical", w.crit, w.crit ? "crit" : "", null, "crit")}
        {stat("Caution", w.warn, w.warn ? "warn" : "", null, "warn")}
      </div>
    </div>
  );
}

// The infants behind one tapped number (Pp, 2026-12-04). `open` is
// { ward, key }: a census card's ward ("total" for ทั้ง unit) and one of its
// counts, or one of the top tiles' lists ("alerts": Critical and Caution
// together; "all": every record this device holds). Critical and Caution rows
// name their findings, worst first; a tap on a row opens the infant, as a ward
// list row does.
const CENSUS_LIST_LABEL = {
  active: "Active", logged: "Logged today", needs: "Needs entry", parked: "รอเตียง",
  crit: "Critical", warn: "Caution", alerts: "Infants with alerts", all: "Total patients",
};
function censusListRows(census, patients, open) {
  if (!open) return [];
  if (open.key === "all") return (patients || []).map(p => ({ p, alerts: [], draft: false }));
  const w = open.ward === "total" ? census.total : census.wards.find(x => x.ward === open.ward);
  if (!w) return [];
  return open.key === "alerts" ? [...w.who.crit, ...w.who.warn] : (w.who[open.key] || []);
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
  const worst = (r) => r.alerts.some(a => a.level === "crit") ? 0 : r.alerts.length ? 1 : 2;
  const rows = censusListRows(census, patients, open).slice()
    .sort((a, b) => (open.key === "alerts" ? worst(a) - worst(b) : 0) || censusBedOrder(a.p) - censusBedOrder(b.p));
  const wardLabel = open.ward === "total" ? "ทั้ง unit" : (census.wards.find(x => x.ward === open.ward) || {}).label || open.ward;
  const showFindings = open.key === "crit" || open.key === "warn" || open.key === "alerts";
  return (
    <div className="census-list" ref={ref} data-open={`${open.ward}:${open.key}`}>
      <div className="census-list-h">
        <span><b>{wardLabel} · {CENSUS_LIST_LABEL[open.key] || open.key}</b> · <span className="num">{rows.length}</span> ราย</span>
        <button type="button" className="btn sm" onClick={onClose}>ปิด</button>
      </div>
      {rows.length === 0 ? (
        <div className="census-list-empty">ไม่มีผู้ป่วยในช่องนี้</div>
      ) : rows.map(({ p, alerts, draft }) => (
        <button type="button" key={p.sessionId} className="census-row" data-sid={p.sessionId}
          onClick={() => onSelect && onSelect(p.sessionId)} disabled={!onSelect}>
          <div className="census-row-top">
            <span className="chip">{D_A.isParked(p) ? `รอเตียง · จาก ${D_A.bedLabelOf(D_A.lastBed(p)) || "—"}` : (D_A.bedLabelOf(p.currentBed) || "ไม่มีเตียง")}</span>
            <span className="census-row-name">{D_A.patientName(p) || "—"}</span>
            {open.key === "all" && !D_A.isOnUnit(p) && <span className="chip">{p.status}</span>}
            {open.key === "needs" && draft && <span className="chip warn">draft</span>}
          </div>
          {showFindings && alerts.length > 0 && (
            <ul className="census-row-findings">
              {alerts.map(a => (
                <li key={a.id} className={a.level}>
                  <b>{a.level === "crit" ? "Critical" : "Caution"} · {a.title}</b>
                  {a.body ? <span> — {a.body}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </button>
      ))}
    </div>
  );
}

// ============================================================
// Usage per ward per week (NF-02; Pp, 2026-10-28)
// ============================================================
// Completed calculations per week, ward by ward, as gas-backend.gs counts them
// in Usage_Log: a TPN/EN order counts once, when it is first submitted. A ward
// whose bars fall has gone back to paper. The reply (getUsageWeekly, admin
// only) is counts and week labels, nothing about an infant or a staff member.
// One scale for every ward, so the wards can be compared; types are stacked,
// TPN at the bottom. A week with no order is an empty column, never a gap.
const USAGE_WEEKS_SHOWN = 12;   // gas-backend.gs USAGE_ADMIN_WEEKS
const USAGE_TYPE_STYLE = [
  { type: "TPN",   label: "TPN",   color: "var(--brand)" },
  { type: "EN",    label: "EN",    color: "var(--brand-3)" },
  { type: "NPO",   label: "NPO",   color: "var(--ink-4)" },
  { type: "other", label: "อื่นๆ", color: "var(--sand)" },
];
function usageDay(weekStart) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(weekStart || ""));
  return m ? `${Number(m[3])} ${THAI_MONTHS_SHORT[Number(m[2]) - 1]}` : String(weekStart || "");
}
function UsageChart({ weeks }) {
  const cellOf = (w, ward) => (w && w.byWard && w.byWard[ward]) || {};
  const n = (c, k) => Number(c[k]) || 0;
  // อื่นๆ and a ward of สก. only once it has an order, the census's rule; the legend lists the
  // types that occur (TPN always).
  const wards = CENSUS_WARDS.filter(({ ward, onlyWhenUsed }) => !onlyWhenUsed || weeks.some(w => n(cellOf(w, ward), "total") > 0));
  const types = USAGE_TYPE_STYLE.filter(t => t.type === "TPN" ||
    weeks.some(w => wards.some(({ ward }) => n(cellOf(w, ward), t.type) > 0)));
  const max = Math.max(1, ...weeks.flatMap(w => wards.map(({ ward }) => n(cellOf(w, ward), "total"))));
  const last = weeks[weeks.length - 1];
  return (
    <>
      <div className="census-grid">
        {wards.map(({ ward, label }) => {
          const sum = weeks.reduce((s, w) => s + n(cellOf(w, ward), "total"), 0);
          return (
            <div key={ward} className="census-ward usage-ward" data-ward={ward}>
              <div className="census-ward-h">
                <span className="census-ward-name">{label}</span>
                <span className="census-beds">สัปดาห์นี้ <span className="num">{n(cellOf(last, ward), "total")}</span> · รวม <span className="num">{sum}</span></span>
              </div>
              <div className="usage-bars" role="img"
                aria-label={`${label} คำสั่งต่อสัปดาห์: ${weeks.map(w => `${usageDay(w.weekStart)} ${n(cellOf(w, ward), "total")}`).join(", ")}`}
                style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 64, margin: "10px 0 4px", borderBottom: "1px solid var(--line)" }}>
                {weeks.map(w => {
                  const c = cellOf(w, ward);
                  return (
                    <div key={w.week} className="usage-col" data-week={w.week} data-total={n(c, "total")}
                      title={`สัปดาห์ ${usageDay(w.weekStart)}: ${types.map(t => `${t.label} ${n(c, t.type)}`).join(" · ")}`}
                      style={{ flex: "1 1 0", minWidth: 0, height: "100%", display: "flex", flexDirection: "column-reverse" }}>
                      {types.filter(t => n(c, t.type) > 0).map(t =>
                        <span key={t.type} data-type={t.type}
                          style={{ display: "block", height: `${n(c, t.type) / max * 100}%`, background: t.color }} />)}
                    </div>
                  );
                })}
              </div>
              <div className="usage-axis" style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--ink-3)" }}>
                <span>{usageDay(weeks[0].weekStart)}</span><span>{usageDay(last.weekStart)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="census-note usage-legend" style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
        {types.map(t => (
          <span key={t.type}><span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2,
            background: t.color, marginRight: 5, verticalAlign: "-1px" }} />{t.label}</span>
        ))}
      </div>
    </>
  );
}
// Asks once each time the page opens (a sync re-renders it and does not ask
// again). A backend from before this action answers "Unknown action": that,
// and no completed calculation yet, read ยังไม่มีข้อมูล. `load` is quiet, so
// no reply here ever raises a toast.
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
    }, () => { if (alive.current) setState({ status: "error" }); });
  }, []);
  React.useEffect(() => {
    alive.current = true;
    fetchUsage();
    return () => { alive.current = false; };
  }, [fetchUsage]);
  return (
    <div className="card usage-card" style={{ marginBottom: 14 }}>
      <div className="card-h"><Icon name="chart" size={14} color="var(--brand)" /> Usage
        <span className="h-meta">คำสั่งที่ Submit ต่อสัปดาห์ · {USAGE_WEEKS_SHOWN} สัปดาห์ล่าสุด</span></div>
      <div className="card-b">
        {state.status === "loading" && <div className="census-note" style={{ marginTop: 0 }}>กำลังโหลด…</div>}
        {state.status === "none" && <div className="census-note usage-empty" style={{ marginTop: 0 }}>ยังไม่มีข้อมูล</div>}
        {state.status === "error" && (
          <div className="census-note usage-error" style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            โหลดข้อมูลการใช้งานไม่สำเร็จ
            <button className="btn sm" onClick={fetchUsage}>ลองใหม่</button>
          </div>
        )}
        {state.status === "ready" && <>
          <UsageChart weeks={state.weeks} />
          <div className="census-note">
            นับหนึ่งครั้งต่อคำสั่ง TPN/EN ที่ Submit ครั้งแรก ไม่นับร่าง การแก้ไข การพิมพ์ และ quick calc · สัปดาห์เริ่มวันจันทร์
          </div>
        </>}
      </div>
    </div>
  );
}

// Which wards each doctor and nurse account holds (ward-scoped access, Pp
// 2026-11-24). The server keeps the rule, and sends an account only its wards'
// infants; this card is where an admin changes an account's wards, one account
// at a time, through setStaffWards (admin only, audited). An admin holds every
// ward and pharmacy none, by role, so neither has boxes. A backend from before
// answers "Unknown action": the card then says the ward control is not live yet.
function StaffWardsCard({ api }) {
  const [state, setState] = React.useState({ status: "loading" });
  const [draft, setDraft] = React.useState({});     // email -> ward keys, while unsaved
  const [busy, setBusy] = React.useState("");       // the email being saved
  const [note, setNote] = React.useState(null);     // { email, ok, text }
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
    }, () => { if (alive.current) setState({ status: "error" }); });
  }, []);
  React.useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
  }, [load]);
  const table = state.wardTable || [];
  const clinicians = (state.staff || []).filter(s => s.role === "doctor" || s.role === "nurse");
  const admins = (state.staff || []).filter(s => s.role === "admin");
  const held = (s) => draft[s.email] || s.wards || [];
  const changed = (s) => !!draft[s.email] && draft[s.email].join(",") !== (s.wards || []).join(",");
  const toggle = (s, key) => setDraft(d => {
    const now = held(s);
    const next = table.map(w => w.key).filter(k => (k === key ? !now.includes(k) : now.includes(k)));
    return { ...d, [s.email]: next };
  });
  const save = (s) => {
    const wards = held(s);
    setBusy(s.email); setNote(null);
    Promise.resolve().then(() => apiRef.current.save(s.email, wards)).then((res) => {
      if (!alive.current) return;
      setBusy("");
      if (res && res.ok) {
        setState(st => ({ ...st, staff: st.staff.map(x => x.email === s.email ? { ...x, wards: res.wards || wards } : x) }));
        setDraft(d => { const n = { ...d }; delete n[s.email]; return n; });
        setNote({ email: s.email, ok: true, text: "บันทึกแล้ว — มีผลตั้งแต่การซิงก์ครั้งถัดไปของบัญชีนี้" });
      } else {
        setNote({ email: s.email, ok: false, text: (res && (res.serverError || res.error)) || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง" });
      }
    }, () => { if (alive.current) { setBusy(""); setNote({ email: s.email, ok: false, text: "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง" }); } });
  };
  return (
    <div className="card staff-wards-card" style={{ marginBottom: 14 }}>
      <div className="card-h"><Icon name="dashboard" size={14} color="var(--brand)" /> หอของแต่ละบัญชี
        <span className="h-meta">doctor และ nurse เห็นและแก้ได้เฉพาะผู้ป่วยในหอที่ติ๊กไว้</span></div>
      <div className="card-b">
        {state.status === "loading" && <div className="census-note" style={{ marginTop: 0 }}>กำลังโหลด…</div>}
        {state.status === "none" && <div className="census-note" style={{ marginTop: 0 }}>backend รุ่นนี้ยังไม่มีการแบ่งสิทธิ์ตามหอ ทุกบัญชียังเห็นทุกหอ</div>}
        {state.status === "error" && (
          <div className="census-note" style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            โหลดรายชื่อบัญชีไม่สำเร็จ
            <button className="btn sm" onClick={load}>ลองใหม่</button>
          </div>
        )}
        {state.status === "ready" && !state.columnReady && (
          <div className="census-flags" role="note">ชีต Staff ยังไม่มีคอลัมน์ wards — ต้องรัน applyStaffWardsMigration ก่อนจึงจะกำหนดหอได้</div>
        )}
        {state.status === "ready" && (
          <div className="staff-wards-list" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {clinicians.length === 0 && <div className="census-note" style={{ marginTop: 0 }}>ยังไม่มีบัญชี doctor หรือ nurse</div>}
            {clinicians.map(s => (
              <div key={s.email} className="staff-wards-row" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px",
                paddingBottom: 10, borderBottom: "1px solid var(--line-2)" }}>
                <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                  <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{s.name || s.email}
                    <span className="chip" style={{ marginLeft: 6, fontSize: 10.5 }}>{s.role}</span>
                    {!s.active && <span className="chip warn" style={{ marginLeft: 6, fontSize: 10.5 }}>ระงับ</span>}
                    {held(s).length === 0 && <span className="chip warn" style={{ marginLeft: 6, fontSize: 10.5 }}>ไม่มีหอ</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--ink-3)", overflowWrap: "anywhere" }}>{s.email}</div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
                  {table.map(w => (
                    <label key={w.key} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, cursor: "pointer" }}>
                      <input type="checkbox" checked={held(s).includes(w.key)} disabled={!state.columnReady || busy === s.email}
                        onChange={() => toggle(s, w.key)} aria-label={`${w.label} · ${s.name || s.email}`} />
                      {w.label}
                    </label>
                  ))}
                </div>
                <button type="button" className="btn sm primary" disabled={!changed(s) || busy === s.email || !state.columnReady}
                  onClick={() => save(s)}>{busy === s.email ? "กำลังบันทึก…" : "บันทึก"}</button>
                {note && note.email === s.email && (
                  <div role="status" style={{ flexBasis: "100%", fontSize: 12.5, color: note.ok ? "var(--ok)" : "var(--crit-ink)" }}>{note.text}</div>
                )}
              </div>
            ))}
            {admins.length > 0 && (
              <div className="census-note" style={{ marginTop: 0 }}>
                admin ดูแลทุกหอโดยตำแหน่ง ({admins.length} บัญชี) · บัญชีเภสัชไม่เห็นรายชื่อผู้ป่วย ใช้หน้าห้อง TPN อย่างเดียว
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Admin dashboard — read-only oversight, syncs from GAS
// ============================================================
function AdminDashboard({ patients, log, lastSync, signInTiming = null, includeArchived = false, onToggleArchived, loadUsage = null, staffWards = null, onSelect = null }) {
  // Re-renders at midnight, so a workstation left on this page rolls the
  // census over to the new day's "Logged today" on its own.
  const today = D_A.useTodayLocal();
  const census = buildCensus(patients, log, today);
  // Which number's list is open (CensusList), or null.
  const [open, setOpen] = React.useState(null);
  const recentRef = React.useRef(null);
  const totalLogs = Object.values(log).reduce((a, l) => a + l.length, 0);
  // Same "still on the unit" test the registry uses (registry.jsx's
  // isActivePatient): a blank status counts as Active, because the backend
  // defaults it but a patient added locally — or a row typed straight into
  // the sheet — can have none. Requiring the literal string made this tile
  // read lower than the registry's own Active count for the same census.
  const active = patients.filter(D_A.isOnUnit).length;
  // Newest first by calendar date, not by whichever patient happens to come
  // last in the registry. flatMap groups by patient, so `.slice(-20)` on the
  // raw concatenation returned "the last patients' entries" — a table titled
  // Recent log entries that could omit today's entries entirely while showing
  // week-old ones. `dol` likewise comes from the row's date (D_A.entryDol),
  // not the stored snapshot column.
  const allEntries = patients
    .flatMap(p => (log[p.sessionId] || []).map(e =>
      ({ ...e, sid: p.sessionId, bed: p.currentBed, showDol: D_A.entryDol(p, e) })))
    .sort((a, b) => String(a.ts || "").localeCompare(String(b.ts || "")));
  // Infants on the unit with a critical or caution finding, from the census —
  // the same computeAlerts() the nav badge and the Alerts page read, counted
  // per infant and not net of any one device's acknowledgements (see
  // buildCensus). Until 2026-09-24 this tile summed every alert, info lines
  // and discharged sessions included, net of the admin's own acks.
  const withAlerts = census.total.crit + census.total.warn;
  const m = census.movement;
  const flags = [
    ...census.doubleBooked.map(d => `เตียงซ้อน ${D_A.bedLabelOf(d.bed)} (${d.n} ราย)`),
    ...(census.unbedded ? [`ยังไม่ระบุเตียง ${census.unbedded} ราย`] : []),
    ...(census.offList ? [`เตียงนอกรายการ ${census.offList} ราย`] : []),
  ];
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Admin dashboard</h1>
          <div className="sub">Read-only oversight · pulled from GAS Patient_Registry & Daily_Log</div>
        </div>
        <div className="pill"><span className="dot" style={{ background: "var(--brand)" }} />
          {lastSync ? `Synced ${lastSync.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : (GAS_ON ? "Not synced" : "Local only")}</div>
      </div>
      {/* How long this device's last sign-in took, measured here, from the
          click to the ward's data being on screen (login speed, 2026-09-24).
          "Login is slow" becomes a number to quote, and before/after a change
          can be compared. Seconds and a size only, never a name. */}
      {signInTiming && (() => {
        const t = signInTiming, sec = (ms) => D_A.displayNum(ms / 1000, 1);
        return (
          <div className="signin-timing" style={{ fontSize: 12, color: "var(--ink-3)", margin: "-4px 0 12px", lineHeight: 1.5 }}>
            Sign-in on this device: <b className="num" style={{ color: "var(--ink-2)" }}>{sec(t.totalMs)} s</b>
            {t.embedded
              ? <> · data came with the login reply{t.serverMs != null && <> · server {sec(t.serverMs)} s</>}{t.chars != null && <> · ≈{D_A.displayNum(t.chars / 1e6, 1)} MB</>}</>
              : <> · login {sec(t.loginMs)} s + data {sec(t.dataMs)} s (separate request)</>}
          </div>
        );
      })()}
      {/* The archive switch (UP-S14). Off at every login and never stored:
          the discharged archive is pulled only while an admin is looking for
          something in it. Once on, archived sessions appear in Switch patient
          and in these totals; the ward registry list still hides them. */}
      {GAS_ON && onToggleArchived && (
        <div className="card" style={{ padding: "10px 14px", marginBottom: 14, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px", minWidth: 0, fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.5 }}>
            <div style={{ fontWeight: 600, color: "var(--ink)" }}>แสดงผู้ป่วยที่จำหน่ายเกิน 30 วัน</div>
            {includeArchived
              ? "เปิดอยู่ — ดึงข้อมูลผู้ป่วยที่จำหน่ายแล้วทั้งหมดลงเครื่องนี้ ปิดเมื่อใช้งานเสร็จ"
              : "ปิดอยู่ — ซิงก์เฉพาะผู้ป่วยที่ยังอยู่หรือจำหน่ายไม่เกิน 30 วัน"}
          </div>
          {/* className="btn" and no inline height: 40px on a desktop, 44px
              under the shell's touch blocks. */}
          <button className={`btn archive-toggle${includeArchived ? " primary" : ""}`} aria-pressed={includeArchived}
            onClick={onToggleArchived} style={{ justifyContent: "center", minWidth: 96 }}>
            {includeArchived ? "ปิด" : "เปิด"}
          </button>
        </div>
      )}
      {/* Each tile opens its list under the census, as the census numbers do;
          Logged entries goes to Recent log entries below (Pp, 2026-12-04). */}
      <div className="admin-stat-tiles">
        {[
          ["Active sessions", active, "var(--brand)", "active"],
          ["Total patients", patients.length, "var(--ink)", "all"],
          ["Logged entries", totalLogs, "var(--ok)", "log"],
          ["Infants with alerts", withAlerts, census.total.crit ? "var(--crit-ink)" : withAlerts ? "var(--warn-ink)" : "var(--ink)", "alerts"]
        ].map(([l, v, c, key]) => {
          const on = !!open && open.ward === "total" && open.key === key;
          const tap = key === "log"
            ? () => recentRef.current && recentRef.current.scrollIntoView && recentRef.current.scrollIntoView({ behavior: "smooth", block: "start" })
            : () => setOpen(on ? null : { ward: "total", key });
          return (
            <button key={l} type="button" className={`card admin-stat-tile${on ? " is-on" : ""}`} data-tile={key}
              aria-pressed={key === "log" ? undefined : on} onClick={tap} style={{ padding: 14 }}>
              <div style={{ fontSize: 11, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: 0.06 }}>{l}</div>
              <div className="num" style={{ fontSize: 30, fontWeight: 500, color: c }}>{v}</div>
            </button>
          );
        })}
      </div>
      <div className="card census-card" style={{ marginBottom: 14 }}>
        <div className="card-h"><Icon name="dashboard" size={14} color="var(--brand)" /> Census
          <span className="h-meta">{fmtDate(today)} · เฉพาะผู้ป่วยที่ยังอยู่ใน unit</span></div>
        <div className="card-b">
          <div className="census-grid">
            {census.wards.map(w => <CensusWard key={w.ward} w={w} open={open} onOpen={setOpen} />)}
            <CensusWard w={census.total} open={open} onOpen={setOpen} />
          </div>
          <CensusList census={census} patients={patients} open={open} onClose={() => setOpen(null)} onSelect={onSelect} />
          <div className="census-note census-movement">
            ความเคลื่อนไหว {census.windowDays} วัน · รับใหม่ <span className="num">{m.admitted}</span>
            {" · "}Discharged <span className="num">{m.Discharged}</span>
            {" · "}Transferred <span className="num">{m.Transferred}</span>
            {" · "}Expired <span className="num">{m.Expired}</span>
          </div>
          {/* Bed labels, never names: the fix is made on the Patients page,
              whose unit-wide search finds a bed by its label. */}
          {flags.length > 0 && (
            <div className="census-flags" role="note">
              <strong>ต้องตรวจสอบ</strong> · {flags.join(" · ")} — ค้นหาเลขเตียงในหน้า Patients เพื่อแก้
            </div>
          )}
          <div className="census-note">
            Critical / Caution นับเป็นจำนวนทารก ตามระดับที่รุนแรงที่สุดของแต่ละราย และไม่หักการ Acknowledge ของเครื่องใด · กดตัวเลขเพื่อดูรายชื่อ กดชื่อเพื่อเปิดผู้ป่วย
          </div>
        </div>
      </div>
      {loadUsage && <UsageCard load={loadUsage} />}
      {staffWards && <StaffWardsCard api={staffWards} />}
      <div className="card admin-recent-log" ref={recentRef}>
        <div className="card-h"><Icon name="log" size={14} color="var(--brand)" /> Recent log entries<span className="h-meta">{allEntries.length} total</span></div>
        {/* Scrolls inside its card on a phone rather than widening the page
            (reachable there since the Admin tab, 2026-09-24). */}
        <div className="card-b admin-recent" style={{ padding: 0 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead><tr style={{ background: "var(--bg-2)", textAlign: "left" }}>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>Session</th>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>Bed</th>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>DOL</th>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>Wt (g)</th>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>kcal</th>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>Protein</th>
              <th style={{ padding: "8px 12px", fontWeight: 500, color: "var(--ink-3)" }}>Route</th>
            </tr></thead>
            <tbody>
              {allEntries.slice(-20).reverse().map((e, i) =>
                <tr key={i} style={{ borderTop: "1px solid var(--line-2)" }}>
                  <td className="num" style={{ padding: "8px 12px" }}>{e.sid}</td>
                  <td className="num" style={{ padding: "8px 12px" }}>{D_A.bedLabelOf(e.bed)}</td>
                  <td className="num" style={{ padding: "8px 12px" }}>{e.showDol}</td>
                  {/* At most 2 decimals, no trailing zero; the Sheet keeps the
                      full figure (Praew, 2026-09-22 — it printed 60.80000000000001). */}
                  <td className="num" style={{ padding: "8px 12px" }}>{Number(e.weight) > 0 ? D_A.displayNum(e.weight, 2) : "—"}</td>
                  <td className="num" style={{ padding: "8px 12px" }}>{D_A.displayNum(e.kcal, 2)}</td>
                  <td className="num" style={{ padding: "8px 12px" }}>{D_A.displayNum(e.pro, 2)}</td>
                  <td style={{ padding: "8px 12px", color: "var(--ink-2)" }}>{e.route}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// ============================================================
// BottomNav — mobile-only tab bar (≤767px)
// ============================================================
function BottomNav({ view, setView, alertCount, alertLevel, logCount, role }) {
  // A badge's colour is a claim about severity, so only the Alerts badge may
  // make one (alarm fatigue, 2026-09-24): red for an unacknowledged critical,
  // amber for cautions. The Dashboard's number is how many entries the infant
  // has — information, not an alarm — and it was drawn in the same solid red
  // on every phone. It is neutral now, as it always was on the desktop rail.
  const tabs = [
    { id: "registry",   icon: "users",  label: "Patients" },
    { id: "log",        icon: "log",    label: "Dashboard", badge: logCount, tone: "neutral" },
    ...((role === "doctor" || role === "nurse") ? [{ id: "calculator", icon: "calc", label: "Calc" }] : []),
    { id: "fenton",     icon: "chart",  label: "Growth"   },
    { id: "alerts",     icon: "bell",   label: "Alerts", badge: alertCount, tone: alertLevel === "warn" ? "warn" : "" },
    // The admin dashboard had no way in on a phone (2026-09-23 review). Admin
    // has no Calc tab, so this keeps the bar at five.
    ...(role === "admin" ? [{ id: "admin", icon: "dashboard", label: "Admin" }] : []),
  ];
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {tabs.map(t => (
        <button
          key={t.id}
          className={`bnav-item${view === t.id ? " active" : ""}`}
          onClick={() => setView(t.id)}
          aria-label={t.label}
        >
          {t.badge > 0 && <span className={`bnav-badge${t.tone ? " " + t.tone : ""}`}>{t.badge}</span>}
          <Icon name={t.icon} size={23} color={view === t.id ? "var(--brand)" : "var(--ink-4)"} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

// ============================================================
// PnDrugFilterGuide — drugs that precipitate with PN, and where the filter goes
// ============================================================
// Reading only: nothing here is a NeoFeed limit and no order reads it. Each figure
// is the source's own, so it is typed here and data.js holds none of them.
const PN_DRUG_FILTER_GUIDE = [
  { icon: "drop", title: "Glycophos® กับ calcium", badge: "ESPGHAN 2018 R 14.15",
    cols: ["เรื่อง", "สรุป"],
    rows: [
      ["Ca กับ P ยังตกตะกอนไหม", "ที่ความเข้มข้นที่ใช้จริงแทบไม่ตก ESPGHAN แนะนำให้ใช้ organic phosphate กันตะกอน"],
      ["ถุงที่ต้องดูให้ดี", "ถุงที่ amino acid ต่ำ หรือ Ca กับ P สูงมาก งานวิจัยที่มีทดสอบแค่ในห้องแล็บ ยังต้องส่องดูตะกอนและใช้ filter"],
      ["กันยาตกตะกอนได้ไหม", "ไม่ได้ ยาหลายตัวตกตะกอนเพราะ pH ส่วน ceftriaxone จับกับ Ca โดยตรง"],
    ] },
  { icon: "info", title: "ยาที่ต้องระวังเมื่อได้ PN", badge: "CPG 2565 · MHRA · ANMF · review 2024",
    cols: ["ยา", "ทำอย่างไร"],
    rows: [
      ["Ceftriaxone อายุไม่เกิน 28 วัน", "ห้ามให้ถ้าได้หรือกำลังจะได้ Ca ทางหลอดเลือด รวมถึง PN ถึงให้คนละเส้นก็ห้าม ถ้ามีข้อใดข้อหนึ่งคือ ตัวเหลือง, albumin ต่ำ หรือ acidosis ก็ห้ามให้ ส่วน preterm ห้ามให้จนถึง corrected age 41 สัปดาห์ ถึงไม่ได้ Ca ก็ห้าม ให้เลือกยาอื่นแทน", "crit"],
      ["Ceftriaxone อายุเกิน 28 วัน", "ถ้าเป็น preterm ต้องพ้น corrected age 41 สัปดาห์ด้วย ถ้ามียาอื่นให้ใช้ยาอื่นก่อน ห้ามผสมหรือให้ร่วมสายพร้อมกับ PN ที่มี Ca ให้ทีละอย่างต่อกันได้ถ้า flush คั่น ถ้าหยุด PN ไม่ได้และไม่มียาอื่น ให้คนละเส้นคนละตำแหน่งเท่านั้น", "warn"],
      ["Ampicillin, furosemide", "ห้ามให้ร่วมกับ PN (CPG 2565 น. 65) ถึงผลทดสอบในห้องแล็บจะไม่ตรงกัน", "crit"],
      ["Ampicillin แบบ push", "ถ้าใช้สายเดียวกับ PN แม้จะให้แบบ push ก็ต้องหยุด PN และ lipid ก่อน แล้ว flush NSS ทั้งก่อนและหลังให้ยา เพราะ ampicillin เข้ากับ NSS ได้ แต่เข้ากับ glucose, amino acid และ lipid ไม่ได้ ส่วน ANMF ให้ drip 30 นาที", "warn"],
      ["Acyclovir, phenobarbital, amiodarone, rifampicin", "เข้ากับ PN ไม่ได้ ห้ามให้ร่วมสาย", "crit"],
      ["Phenytoin, sodium bicarbonate", "ห้ามให้ร่วมกับ PN (CPG 2565 น. 65)", "crit"],
      ["Fosphenytoin, aminophylline", "แต่ละงานวิจัยได้ผลไม่ตรงกัน ขึ้นกับความเข้มข้นและสูตร PN ให้เลี่ยงไว้ก่อน", "warn"],
      ["Morphine, fentanyl, dopamine, cefotaxime, vancomycin", "เข้ากันได้ในสูตรที่ทดสอบ แต่สูตรอื่นอาจให้ผลต่างกัน ถามห้องยาก่อน", "ok"],
    ] },
  { icon: "info", title: "ถ้าจำเป็นต้องให้ยาตอนได้ PN ให้เลือกตามลำดับนี้", badge: "เรียบเรียงจาก ESPGHAN 2018 · ASPEN",
    cols: ["ลำดับ", "ทำอย่างไร"],
    rows: [
      ["หลัก", "ถ้าไม่มีข้อมูลว่ายาเข้ากันได้ ให้เลี่ยงการผสมยากับ PN ในสาย (ESPGHAN R 14.18)"],
      ["1. แยกเส้น", "ให้ยาคนละเส้นหรือคนละ lumen กับ PN"],
      ["2. เปลี่ยนยา", "เลือกยาที่เข้ากับ PN ได้"],
      ["3. สายเดียว ยาเข้ากันได้", "ต่อยาที่ Y-site ก่อนถึง filter และ flush ทั้งก่อนและหลังให้ยา"],
      ["4. สายเดียว ยาเข้ากันไม่ได้", "หยุด PN และ lipid → flush ด้วยสารที่เข้าได้ทั้งกับ PN และยา → ให้ยา → flush อีกครั้ง → เริ่ม PN ต่อ"],
      ["ระวังในข้อ 4", "ระวังน้ำตาลต่ำตอนหยุด PN ให้ flush ช้า ๆ ไม่งั้น PN ที่ค้างในสายจะเข้าตัวเด็กเป็น bolus นับปริมาตร flush รวมใน intake ด้วย", "warn"],
      ["Ceftriaxone", "Ceftriaxone ไม่ใช้ลำดับนี้ ทารกอายุไม่เกิน 28 วันที่ได้ PN หรือ Ca และ preterm ที่ยังไม่พ้น corrected age 41 สัปดาห์ ห้ามให้ แม้จะแยกเส้นแล้วก็ตาม ให้เปลี่ยนยา ถ้าอายุเกิน 28 วันให้ดูตารางยา แยกแค่ lumen ไม่พอ", "crit"],
    ] },
  { icon: "drop", title: "วิธีต่อ filter และเรียงสายจนถึงตัวเด็ก", badge: "ESPGHAN 2018 R 11.5 · ASPEN 2022",
    cols: ["แบบ", "ลำดับ"],
    rows: [
      ["A: 2 filter", "PN ที่ไม่มี lipid ผ่าน 0.2 µm ส่วน lipid ผ่าน 1.2 µm แล้วมารวมกันที่ Y ใกล้ตัวเด็ก แต่ตะกอนที่เกิดหลัง Y ไม่มี filter ดัก"],
      ["B: filter เดียว", "PN กับ lipid รวมกันที่ Y → 1.2 µm → เด็ก แบบนี้ดักตะกอนที่เกิดหลัง Y ได้ แต่ 1.2 µm กันแบคทีเรียไม่ได้"],
      ["Lipid กับ 0.2 µm", "ห้ามให้ lipid หรือ PN แบบ 3-in-1 ผ่าน 0.2 µm", "crit"],
      ["Lipid ร่วมสายกับ PN", "ต้องมีข้อมูลว่าเข้ากับ PN สูตรนั้นได้ ถ้าไม่มีให้แยกเส้น (R 14.17)", "warn"],
    ] },
  { icon: "info", title: "เปลี่ยน filter และแก้ filter ตัน", badge: "ESPGHAN 2018 · ASPEN 2022 · INS 2021",
    cols: ["เรื่อง", "ทำอย่างไร"],
    rows: [
      ["1.2 µm", "เปลี่ยนอย่างน้อยทุก 24 ชม. ถ้า lipid แยกเส้น INS 2021 ให้เปลี่ยน filter ทุก 12 ชม."],
      ["0.2 µm", "ใช้ได้ถึง 96 ชม. เฉพาะเมื่อใช้รุ่นที่กัก endotoxin ได้ และ PN คงตัว ส่วน ASPEN ให้เปลี่ยนพร้อมถุงและสายใหม่ทุกครั้ง"],
      ["Filter ตัน", "หยุด PN ก่อน แล้วส่องดูถุงและสาย ถ้าเห็นตะกอนหรือ lipid แยกชั้น ห้ามใช้ถุงนั้นต่อและแจ้งห้องยา ถ้าไม่เห็นค่อยเปลี่ยน filter อันใหม่ แต่ยังต้องแจ้งห้องยา ถ้าตันซ้ำให้เลิกใช้ถุงนั้น ระวังน้ำตาลต่ำตอนหยุด ห้ามถอด filter แล้วปล่อยให้ PN ไหลต่อ", "crit"],
      ["เลือกรุ่น", "ดูขนาดรู เลือกรุ่นที่ priming volume น้อย ไล่อากาศได้ และคู่มือบอกว่าใช้กับ lipid ได้ ยังไม่เจองานวิจัยที่เทียบยี่ห้อกันโดยตรง"],
    ] },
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
  ["วิทยานิพนธ์จุฬาฯ 2559 Ca กับ glycerophosphate", "https://digital.car.chula.ac.th/chulaetd/50993"],
];
function PnDrugFilterGuide() {
  const ink = { crit: "var(--crit-ink)", warn: "var(--warn-ink)", ok: "var(--ok)" };
  return (
    <div className="guidelines-grid">
      {PN_DRUG_FILTER_GUIDE.map((t) => (
        <div className="card" key={t.title} style={{ gridColumn: "1 / -1" }}>
          <div className="card-h" style={{ flexWrap: "wrap" }}>
            <Icon name={t.icon} size={14} color="var(--brand)" />
            {t.title}
            <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 999, background: "var(--brand-bg)",
              color: "var(--brand-2)", fontWeight: 600 }}>{t.badge}</span>
          </div>
          <div className="card-b">
            <table className="tbl" style={{ tableLayout: "fixed", fontSize: 13.5, lineHeight: 1.55 }}>
              <colgroup><col style={{ width: "38%" }} /><col /></colgroup>
              <thead><tr>{t.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>
                {t.rows.map(([name, body, level]) => (
                  <tr key={name}>
                    <th scope="row" style={{ fontWeight: 600, fontSize: 13.5, textTransform: "none", letterSpacing: 0,
                      background: "transparent", verticalAlign: "top", whiteSpace: "normal", overflowWrap: "anywhere",
                      color: ink[level] || "var(--ink)" }}>{name}</th>
                    <td style={{ verticalAlign: "top", whiteSpace: "normal", overflowWrap: "anywhere" }}>{body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <div style={{ gridColumn: "1 / -1", fontSize: 12, color: "var(--ink-3)", lineHeight: 1.7 }}>
        สรุปไว้อ่านประกอบ ยังไม่ใช่ protocol ของหน่วย ก่อนให้ยาร่วมกับ PN ให้ห้องยาเช็กกับสูตรที่ใช้จริงทุกครั้ง
        <div>
          แหล่งข้อมูล: CPG 2565 น. 51, 65
          {PN_DRUG_FILTER_SOURCES.map(([label, url]) => (
            <React.Fragment key={url}> · <a href={url} target="_blank" rel="noopener noreferrer">{label}</a></React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// GuidelinesPanel — ESPGHAN 2018 PN + 2022 EN quick reference
// ============================================================
function GuidelinesPanel() {
  const G = D_A.ESPGHAN_TARGETS;
  const [tab, setTab] = React.useState("pn");
  // Every figure below that data.js holds is read from it: ESPGHAN_TARGETS, or
  // the band the Calculator grades with (TPN_TARGETS, KCMH_STOCK) where this page
  // shows that band. Through displayNum, so no trailing zero (Pp, 2026-11-10:
  // "ตัดศูนย์ท้าย"). A figure still typed here is one data.js does not hold as a
  // number (a 2010 value, a source's own figure, a note); each says so.
  const n = (v) => D_A.displayNum(v);
  const rng = (r) => `${n(r[0])}–${n(r[1])}`;
  const span = (r) => ({ min: n(r[0]), max: n(r[1]) });
  const PN = G.pn, AA = PN.aa.preterm, LIP = PN.lipid, EL = PN.electrolytes, EN = G.en, ADV = G.en.advancement;
  const FD = D_A.FIRST_DAYS_LAST_DOL;

  const Seg = ({ tabs, active, onChange }) => (
    <div className="seg" style={{ marginBottom: 18 }}>
      {tabs.map(([id, label]) =>
        <button key={id} className={active === id ? "on" : ""} onClick={() => onChange(id)}>{label}</button>
      )}
    </div>
  );

  const RangeRow = ({ label, min, max, unit, note, highlight }) => (
    <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1fr 1.2fr", gap: 8, alignItems: "center",
      padding: "7px 0", borderBottom: "1px solid var(--line-2)" }}>
      <div>
        <span style={{ fontSize: 13, color: "var(--ink)", fontWeight: 500 }}>{label}</span>
        {note && <div style={{ fontSize: 10.5, color: "var(--ink-3)", marginTop: 1 }}>{note}</div>}
      </div>
      <div className="num" style={{ fontWeight: 600, fontSize: 13,
        color: highlight ? "var(--brand-2)" : "var(--ink)" }}>
        {min}–{max}
      </div>
      <div style={{ fontSize: 11, color: "var(--ink-3)" }}>{unit}</div>
    </div>
  );

  const SectionHead = ({ children }) => (
    <div className="sub-h" style={{ marginTop: 18 }}>{children}</div>
  );

  const Badge = ({ children, color = "var(--brand-bg)", text = "var(--brand-2)" }) => (
    <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 999, background: color,
      color: text, fontWeight: 600, marginLeft: 6 }}>{children}</span>
  );

  // ── Phase table helper (fluid, electrolytes) ───────────────
  const PhaseTable = ({ rows, cols }) => (
    <div style={{ overflowX: "auto", marginTop: 8 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr style={{ background: "var(--bg-2)" }}>
            {cols.map((c, i) => <th key={i} style={{ padding: "6px 10px", textAlign: i === 0 ? "left" : "center",
              fontWeight: 600, color: "var(--ink-3)", fontSize: 11, letterSpacing: "0.04em",
              borderBottom: "1px solid var(--line)" }}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ borderBottom: "1px solid var(--line-2)", background: i % 2 === 0 ? "var(--surface)" : "var(--bg-2)" }}>
              {r.map((cell, j) => (
                <td key={j} style={{ padding: "6px 10px", textAlign: j === 0 ? "left" : "center",
                  fontFamily: j > 0 ? "IBM Plex Mono, monospace" : "inherit",
                  fontWeight: j > 0 ? 500 : 400, fontSize: j === 0 ? 12 : 12.5 }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  // ── Alert rule chip ────────────────────────────────────────
  const Rule = ({ level, title, body }) => (
    <div className={`alert-row ${level}`} style={{ marginBottom: 6 }}>
      <div className="ico">{level === "crit" ? "!" : "i"}</div>
      <div>
        <div className="title">{title}</div>
        <div className="body">{body}</div>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Clinical Guidelines</h1>
          <div className="sub">
            ESPGHAN/ESPEN/ESPR/CSPEN 2018 (PN) · ESPGHAN CoN 2022 (EN) · WHO 2023 · Fenton 2025
          </div>
        </div>
        <div style={{ fontSize: 11, color: "var(--ink-3)", textAlign: "right" }}>
          Quick reference for bedside use<br/>
          <span style={{ color: "var(--brand)" }}>Not a substitute for clinical judgment</span>
        </div>
      </div>

      <Seg
        tabs={[["pn","PN (ESPGHAN 2018)"], ["en","EN (ESPGHAN 2022)"], ["who","WHO 2023"], ["drug","ยา + Filter"]]}
        active={tab}
        onChange={setTab}
      />

      {/* ═══════════ PN TAB ═══════════ */}
      {tab === "pn" && (
        <div className="guidelines-grid">

          {/* Amino Acids */}
          <div className="card">
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Amino Acids
              <Badge>R3.1 LOE 1++ · R3.2 LOE 1+</Badge>
            </div>
            <div className="card-b">
              <RangeRow label="Day 1 (preterm)" {...span(AA.day1.range)} unit="g/kg/day"
                note="Start from birth or ASAP — avoid 'metabolic shock'" highlight />
              {/* The 65 kcal/kg is held only inside AA.day2plus.note's text. */}
              <RangeRow label="Day 2+ (preterm)" {...span(AA.day2plus.range)} unit="g/kg/day"
                note="Needs non-protein energy ≥65 kcal/kg to utilise AA" highlight />
              <RangeRow label={`Above ${n(AA.day2plus.range[1])} g/kg`} min="—" max="—" unit="" note={AA.above35} />
              <RangeRow label="Term stable" {...span(PN.aa.term.range)} unit="g/kg/day"
                note={`Amino acid alone; the Protein tile counts TPN + feed, ${D_A.TPN_TARGETS.protein(2, 3000).join("–")} from DOL 2`} />
              <SectionHead>NeoFeed's DOL 1 bands · early acute, ESPGHAN 2021</SectionHead>
              {[["Preterm", D_A.EARLY_ACUTE.preterm], ["Term", D_A.EARLY_ACUTE.term]].flatMap(([who, b]) => [
                <RangeRow key={who + "p"} label={`${who}, protein`} {...span(b.protein)} unit="g/kg/day" />,
                <RangeRow key={who + "k"} label={`${who}, energy (DOL 1–2)`} {...span(b.kcal)} unit="kcal/kg/day" />,
              ])}
              <SectionHead>Specific AAs</SectionHead>
              {/* Cysteine's 50–75 is held only as AA.cysteine's text. */}
              <RangeRow label="Cysteine" min="50" max="75" unit="mg/kg/day" note="Conditionally essential — add to preterm PN" />
              <RangeRow label="Glutamine" min="—" max="—" unit="" note="Do NOT supplement ≤2 yr (LOE 1++, RG A)" />
              <RangeRow label="Arginine" min="—" max="—" unit="" note="May use for NEC prevention (LOE 1-, RG B)" />
            </div>
          </div>

          {/* GIR */}
          <div className="card">
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Glucose Infusion Rate (GIR)
            </div>
            <div className="card-b">
              <RangeRow label="Start (preterm)" min={G.pn.gir.preterm.start[0]} max={G.pn.gir.preterm.start[1]} unit="mg/kg/min" highlight />
              <RangeRow label="Target (preterm)" min={G.pn.gir.preterm.target[0]} max={G.pn.gir.preterm.target[1]} unit="mg/kg/min"
                note="Optimal anabolism without excess lipogenesis" highlight />
              <RangeRow label="Max (all)" min="—" max={G.pn.gir.preterm.max} unit="mg/kg/min"
                note={`>${G.pn.gir.preterm.max} → ↑lipogenesis, ↑TG, ↑CO₂, ventilator weaning difficulty`} />
              {/* The step's lower +1 and "step down 1–2" are ESPGHAN's words that
                  data.js does not hold as numbers, so they are typed. */}
              <RangeRow label="Advance" min="+1" max={`+${G.pn.gir.preterm.step}`} unit="mg/kg/min per day" />
              <RangeRow label="Term start" min={G.pn.gir.term.start[0]} max={G.pn.gir.term.start[1]} unit="mg/kg/min" />
              <RangeRow label="Term target" min={G.pn.gir.term.target[0]} max={G.pn.gir.term.target[1]} unit="mg/kg/min" />
              <RangeRow label="NeoFeed's DOL 1 target, preterm" {...span(D_A.EARLY_ACUTE.preterm.gir)} unit="mg/kg/min" note="Early acute, ESPGHAN 2021" />
              <RangeRow label="NeoFeed's DOL 1 target, term" {...span(D_A.EARLY_ACUTE.term.gir)} unit="mg/kg/min" note="Early acute, ESPGHAN 2021" />
              <SectionHead>Hyperglycemia management</SectionHead>
              <Rule level="warn" title={`BG >${G.pn.gir.hyperglycemia.threshold1} mg/dL`} body="Reduce GIR first (step down 1–2 mg/kg/min)" />
              <Rule level="crit" title={`BG >${G.pn.gir.hyperglycemia.threshold2} mg/dL persistent`} body={`Insulin ${G.pn.gir.hyperglycemia.insulin.split(" (")[0]} — only after GIR minimised`} />
              <div style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 8 }}>
                Peripheral IV: max dextrose <strong>{G.pn.gir.peripheralMaxDex}%</strong>
              </div>
            </div>
          </div>

          {/* Lipid */}
          <div className="card">
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Lipid Emulsion
            </div>
            <div className="card-b">
              {/* The start's top is the DOL 1 band the lipid tile grades with,
                  TPN_TARGETS.lipid(1). The smallest step, 0.5, is held only in the
                  comment beside ESPGHAN_TARGETS.pn.lipid.step, so it is typed. */}
              <RangeRow label="Start (Day 1–2)" min={n(LIP.start)} max={n(D_A.TPN_TARGETS.lipid(1)[1])} unit="g/kg/day" highlight />
              <RangeRow label="Advance" min="+0.5" max={`+${n(LIP.step)}`} unit="g/kg/day per day" />
              <RangeRow label="Max" min="—" max={n(LIP.max)} unit="g/kg/day" />
              <RangeRow label="TG threshold" min="—" max={n(LIP.tgCutoff)} unit="mg/dL → reduce ILE" />
              <div style={{ marginTop: 10, padding: "8px 10px", background: "var(--brand-bg)",
                borderRadius: 6, fontSize: 11.5, color: "var(--ink-2)" }}>
                <strong>SMOF lipid preferred</strong> — composite ILE (soy+MCT+olive+fish oil)
                reduces PNALD risk vs pure soy-based. Protect all lipid from light.
              </div>
              <div style={{ marginTop: 8, padding: "8px 10px", background: "var(--bg-2)",
                borderRadius: 6, fontSize: 11.5 }}>
                {/* mL per g from the strength the Calculator doses with, KCMH_STOCK.smof20. */}
                20% ILE = <strong className="mono">{n(LIP.kcalPerMl_20pct)} kcal/mL</strong> · 1 g fat = {n(1 / D_A.KCMH_STOCK.smof20.gPerMl)} mL SMOF 20%
              </div>
            </div>
          </div>

          {/* Ca / P / Mg */}
          <div className="card">
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Ca · P · Mg (PN)
              <Badge>Mihatsch 2018</Badge>
            </div>
            <div className="card-b">
              {/* "First days" ends at DOL 7 (TPN team, 2026-10-25); it was DOL 1
                  for Ca and P and DOL 2 for Mg. The heads read the same constant
                  as the tiles. */}
              <SectionHead>First days, preterm (DOL 1–{FD})</SectionHead>
              {/* mmol from ESPGHAN_TARGETS; the mg beside them are the tiles' own
                  bands, TPN_TARGETS, so this page can't drift from the tiles
                  again — it kept the pre-correction 1.5–2.0 mmol P range for two
                  weeks after the calculator moved to 50–108 (2026-09-11 review, F4). */}
              <RangeRow label="Ca" {...span(EL.ca.dol1)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.ca(1))} mg/kg`} highlight />
              <RangeRow label="P" {...span(EL.p.dol1)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.p(1))} mg/kg`} highlight />
              <RangeRow label="Mg" {...span(EL.mg.dol1)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.mg(1))} mg elemental Mg/kg`} />
              <SectionHead>Growing preterm (DOL {FD + 1}+)</SectionHead>
              <RangeRow label="Ca" {...span(EL.ca.growing)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.ca(FD + 1))} mg/kg`} highlight />
              <RangeRow label="P" {...span(EL.p.growing)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.p(FD + 1))} mg/kg`} highlight />
              <RangeRow label="Mg" {...span(EL.mg.growing)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.mg(FD + 1))} mg elemental Mg/kg`} />
              {/* The band of a term infant (data.js _bornTerm); 3,000 g with no GA reads it. */}
              <SectionHead>Term (born ≥37 wk, &gt;1,500 g)</SectionHead>
              <RangeRow label="Ca" {...span(EL.ca.term)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.ca(1, 3000))} mg/kg`} />
              <RangeRow label="P" {...span(EL.p.term)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.p(1, 3000))} mg/kg`} />
              <RangeRow label="Mg" {...span(EL.mg.term)} unit={`mmol/kg/day = ${rng(D_A.TPN_TARGETS.mg(1, 3000))} mg elemental Mg/kg`} />
              <SectionHead>Ca:P ratio</SectionHead>
              {/* By mass, the tiles' own bands (TARGETS.caP, CR-TGT-CAP); molar
                  from Mihatsch R 8.12 and its stable-growth optimum (Q7). */}
              <RangeRow label={`Molar (PN), DOL 1–${FD}`} {...span(EL.caP_molar.firstDays)} unit={`:1 — stable growth: around ${n(EL.caP_molar.growingOptimum)}:1`} highlight />
              <RangeRow label={`Mass, preterm DOL 1–${FD}`} {...span(EL.caP_mass.firstDays)} unit=":1 (Ca g / P g)" highlight />
              <RangeRow label={`Mass, preterm DOL ${FD + 1}+`} {...span(EL.caP_mass.growing)} unit=":1 (Ca g / P g)" />
              <RangeRow label="Mass, term" {...span(EL.caP_mass.term)} unit=":1 (Ca g / P g)" />
              {/* The strength the Calculator doses with, KCMH_STOCK.glycophos:
                  31 mg P a mL is 1 mmol (÷ EN_MG_PER_MMOL.p, 30.97). */}
              <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-3)" }}>
                Use <strong>Glycophos®</strong> (organic P) — avoids CaPO₄ precipitation.
                1 mL = {n(D_A.KCMH_STOCK.glycophos.pMgPerMl / D_A.EN_MG_PER_MMOL.p)} mmol P + {n(D_A.KCMH_STOCK.glycophos.naMeqPerMl)} mmol Na.
              </div>
            </div>
          </div>

          {/* Fluid table */}
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Fluid targets (mL/kg/day) by DOL + birth weight
              <Badge>Fanaroff · Thai CPG 2565</Badge>
            </div>
            <div className="card-b">
              {/* TARGETS.fluid: Fanaroff Table 96.1, by birth weight only (Pp,
                  2026-11-20). Until then Jochum 2018 Tables 1–3, with a term row. */}
              <PhaseTable
                cols={["Birth weight", "DOL 1–2", "DOL 3–7", "DOL 8+"]}
                rows={[
                  ["<750g", PN.fluid.under750], ["750–1000g", PN.fluid.from750to1000],
                  ["1001–1500g", PN.fluid.from1001to1500], [">1500g", PN.fluid.over1500],
                ].map(([label, t]) => [label, ...["d1to2", "d3to7", "d8plus"].map((d) => rng(t[d]))])}
              />
              <div style={{ margin: "6px 0 14px", fontSize: 11, color: "var(--ink-3)" }}>
                Fanaroff: the default plan in Step 1 starts at the lower end.
              </div>
              {/* The band the trend graph draws, read through TARGETS.fluidBand
                  at one weight per row (Pp, 2026-12-25). */}
              <PhaseTable
                cols={["Trend graph band", "DOL 1", "DOL 2", "DOL 3", "DOL 4", "DOL 5", "DOL 6–7", "DOL 8+"]}
                rows={[
                  ["<750g", 700, 26], ["750–999g", 900, 27], ["1000g", 1000, 27], ["1001–1500g", 1200, 29], [">1500g preterm", 2000, 34], ["Term", 3000, 38],
                ].map(([label, g, ga]) => [label, ...[1, 2, 3, 4, 5, 6, 8].map((d) => rng(D_A.TARGETS.fluidBand(d, g, g, ga)))])}
              />
              {/* Typed: IWL 30 and 120 are held only in PN.fluid.note's text, the
                  incubator's 80–90 % humidity and the UO target nowhere. */}
              <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-3)" }}>
                ELBW in humidified incubator (80–90%): IWL ≈30 mL/kg/day.
                Open warmer: IWL up to 120 mL/kg/day. Target UO 1–3 mL/kg/hr.
              </div>
            </div>
          </div>

          {/* Electrolytes table */}
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Electrolytes (mmol/kg/day) by phase
              <Badge>Jochum 2018</Badge>
            </div>
            <div className="card-b">
              {/* The tiles' bands, TPN_TARGETS.na/k: Jochum Table 1 to DOL 5,
                  Table 2 for DOL 6–7, Table 3 from DOL 8 (TPN team, 2026-10-25).
                  The old table's "ELBW" row was Jochum's < 1500 g row and its
                  phase columns were Table 1's day columns (targets audit
                  2026-09-28 § 3.7). Term (PMA 37 weeks or more, above
                  1500 g) has Jochum's term Na rows from D3 and Table 3 from D8;
                  K's term rows equal the preterm ones to D7 (Q5, Q23, Q25).
                  1500 g itself is on the lighter row (Q26). */}
              <PhaseTable
                cols={["Electrolyte","D1–2","D3","D4–5","D6–7","D8+","Notes"]}
                rows={[
                  // Na and K from ESPGHAN_TARGETS (D1–2, D3, D4–5, D6–7, D8+).
                  // Cl and the notes' figures are typed: data.js holds no Cl band.
                  ...[["Na — preterm ≤1500g",       EL.na.under1500, "Up to 7 with high urinary Na loss"],
                      ["Na — preterm >1500g",       EL.na.over1500,  ""],
                      ["Na — term (PMA ≥37 wk)",    EL.na.term,      "At >1500g; no GA: ≥2500g"]]
                    .map(([label, t, note]) => [label, rng(t.d1to2), rng(t.d3), rng(t.d4to5 || t.d4to7), rng(t.d6to7 || t.d4to7), rng(t.stable), note]),
                  ...[["K — preterm ≤1500g",        EL.k.under1500,  "Watch for non-oliguric hyperkalaemia in VLBW"],
                      ["K — preterm >1500g",        EL.k.over1500,   ""],
                      ["K — term (PMA ≥37 wk)",     EL.k.term,       "At >1500g; no GA: ≥2500g"]]
                    .map(([label, t, note]) => [label, rng(t.d1to3), rng(t.d1to3), rng(t.d4to5), rng(t.d6to7), rng(t.stable), note]),
                  ["Cl — preterm",        "0–3","0–3","2–5","2–5","3–5", "Keep Na+K > Cl by 1–2 mmol/kg to avoid acidosis"],
                ]}
              />
              <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                {[
                  // The term row from PMA 37 weeks, as Step 5 (znTargetFor, CR-TGT-ZN)
                  ["Zn", `${rng(PN.micronutrients.zn.preterm)} preterm · ${n(PN.micronutrients.zn.term[0])} from PMA 37 wk µg/kg/day`],
                  ["Fe (preterm)", `${rng(PN.micronutrients.fe.preterm)} µg/kg/day`],
                  ["Cu", `${n(PN.micronutrients.cu.preterm)} preterm · ${n(PN.micronutrients.cu.term)} term µg/kg/day`],
                ].map(([l,v]) => (
                  <div key={l} style={{ background: "var(--bg-2)", borderRadius: 6, padding: "8px 10px" }}>
                    <div style={{ fontSize: 10.5, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{l}</div>
                    <div className="num" style={{ fontWeight: 600, fontSize: 13 }}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-3)" }}>
                {/* Peditrace and Soluvit as KCMH_STOCK doses them (CR-PEDITRACE-CAP,
                    CR-SOLUVIT-CAP). Vitalipid's 4 and 10 are literals in
                    calculator.jsx (CR-VITALIPID-CAP), so they are typed here too. */}
                Peditrace® {n(D_A.KCMH_STOCK.peditrace.mlPerKg)} mL/kg/day (maximum {n(D_A.KCMH_STOCK.peditrace.maxMl)} mL/day) covers Zn, Cu, Se, Mn, I.
                Vitalipid N Infant: BW {'<'}2.5 kg → 4 mL/kg · BW ≥2.5 kg → 10 mL/day (lipid bag).
                Soluvit N: {n(D_A.KCMH_STOCK.soluvit.mlPerKg)} mL/kg/day (aqueous bag).
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ═══════════ EN TAB ═══════════ */}
      {tab === "en" && (
        <div className="guidelines-grid">

          {/* Macronutrients */}
          <div className="card">
            <div className="card-h">
              <Icon name="milk" size={14} color="var(--brand)" />
              Macronutrients
              <Badge>ESPGHAN CoN 2022</Badge>
            </div>
            <div className="card-b">
              <RangeRow label="Energy" {...span(EN.energy.range)} unit={`kcal/kg/day (max ${n(EN.energy.max)} for catch-up)`} highlight />
              <RangeRow label="Protein" {...span(EN.protein.range)} unit={`g/kg/day (max ${n(EN.protein.max)})`} highlight />
              <RangeRow label="P:E ratio" {...span(EN.peRatio.range)} unit="g/100 kcal — ensures lean mass" />
              <RangeRow label="Fat" {...span(EN.fat.range)} unit="g/kg/day (↑ from 2010)" />
              {/* DHA and ARA are held only inside EN.fat.note's text, the 2010
                  figures nowhere. */}
              <RangeRow label="DHA" min="30" max="65" unit="mg/kg/day (↑↑ from 12–30)" highlight />
              <RangeRow label="ARA" min="30" max="100" unit="mg/kg/day (↑ from 18–42)" />
              <RangeRow label="CHO" {...span(EN.cho.range)} unit="g/kg/day" />
              {/* ESPGHAN's top of 180 is held only in EN.fluid.note's text: the
                  range there is 150–200, the attending's. */}
              <RangeRow label="Fluid" min={n(EN.fluid.range[0])} max="180" unit={`mL/kg/day (target ${n(EN.fluid.target)})`} />
            </div>
          </div>

          {/* Minerals */}
          <div className="card">
            <div className="card-h">
              <Icon name="drop" size={14} color="var(--brand)" />
              Minerals + Vitamins
              <Badge>ESPGHAN CoN 2022</Badge>
            </div>
            <div className="card-b">
              <RangeRow label="Na" {...span(EN.na.range)} unit={`mmol/kg/day (up to ${n(EN.na.high)} ELBW)`} highlight />
              {/* Typed, as data.js holds them only as text: the 2010 figures (K 1.7–3.4
                  in a comment, Zn 1.1–2 in EN.zn.note) and iron's "start at 2 wks"
                  (EN.fe.note). */}
              <RangeRow label="K" {...span(EN.k.range)} unit="mmol/kg/day (↑↑ from 1.7–3.4)" highlight />
              <RangeRow label="Ca" {...span(EN.ca.mgPerKg)} unit={`mg/kg/day = ${rng(EN.ca.range)} mmol/kg (↑)`} highlight />
              <RangeRow label="P" {...span(EN.p.mgPerKg)} unit={`mg/kg/day = ${rng(EN.p.range)} mmol/kg (↑)`} highlight />
              <SectionHead>Vitamins + trace (enteral)</SectionHead>
              <RangeRow label="Vitamin D" {...span(EN.vitD.range)} unit={`IU/kg/day (per kg, not per day!) · at most ${D_A.displayNum(D_A.VIT_D_MAX_IU_DAY, 0)} IU/day`} highlight />
              <RangeRow label="Iron" {...span(EN.fe.range)} unit={`mg/kg/day, start at 2 wks (up to ${n(EN.fe.max)})`} />
              <RangeRow label="Zinc" {...span(EN.zn.range)} unit="mg/kg/day (↑↑ from 1.1–2)" highlight />
              <div style={{ marginTop: 8, fontSize: 11, color: "var(--ok)", fontWeight: 500, display: "flex", alignItems: "center", gap: 5 }}>
                <Icon name="check" size={13} stroke={2.2} />
                Key 2022 changes: DHA↑ · K↑ · Ca↑ · P↑ · Zn↑ · Vit D switched to per kg/day
              </div>
            </div>
          </div>

          {/* Feeding advancement */}
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="card-h">
              <Icon name="milk" size={14} color="var(--brand)" />
              Feeding Advancement Protocol
            </div>
            <div className="card-b">
              <div className="feeding-steps-grid">
                {/* "up to 30" is WHO's own figure and the HMF indication and oral
                    feeding's PMA 32 are held as text or not at all, so they are typed. */}
                {[
                  ["1. Start ASAP", `${rng(ADV.mef)} mL/kg/day`, "MEF (trophic)", "Day 1 — even ELBW", "GOR B"],
                  ["2. Advance", `+${rng(ADV.step)} mL/kg/day`, "per day", "WHO 2023: up to 30 safe", "Mod certainty"],
                  ["3. Fortify", `≥${n(ADV.hmfStart)} mL/kg/day`, "Start HMF", "<32 wk or <1.5 kg on MOM/DHM", "WHO 2023"],
                  ["4. Full EN", `≥${n(ADV.fullFeeds)} mL/kg/day`, "Wean PN", `or feeds give ${n(D_A.FULL_EN_NEEDS_FRACTION * 100)}% of enteral energy and protein · switch to EN targets`, "Avery ch 60 · Thai CPG"],
                  ["5. Oral feed", "PMA ≥32 wks", "Non-nutritive", "Support breastfeeding", ""],
                ].map(([step, vol, label, note, ref], i) => (
                  <div key={i} style={{ padding: "12px 10px", textAlign: "center",
                    background: i % 2 === 0 ? "var(--surface)" : "var(--bg-2)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--brand-2)", marginBottom: 4 }}>{step}</div>
                    <div className="num" style={{ fontSize: 14, fontWeight: 600, color: "var(--ink)" }}>{vol}</div>
                    <div style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 2 }}>{label}</div>
                    <div style={{ fontSize: 10, color: "var(--ink-3)", marginTop: 4 }}>{note}</div>
                    {ref && <div style={{ fontSize: 10, color: "var(--brand)", marginTop: 2 }}>{ref}</div>}
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Rule level="info" title="No routine gastric residual monitoring"
                  body="Not recommended in stable preterm infants (ESPGHAN 2022 GOR B). Check only if: abdominal distension, tenderness, bilious vomiting, bloody stools." />
                <Rule level="info" title="Scheduled feeding preferred"
                  body="q2–3h scheduled feeds for <34 wk, rather than demand feeding — until hospital discharge (WHO 2023, conditional)." />
              </div>

              <div style={{ marginTop: 12, padding: "10px 14px", background: "var(--brand-bg)",
                borderRadius: 8, fontSize: 12, color: "var(--ink-2)" }}>
                <strong>Growth targets (ESPGHAN 2022):</strong> Weight ≥{rng(EN.growth.weight)} g/kg/day · Length ≥{n(EN.growth.length)} cm/wk · HC ≥{n(EN.growth.hc)} cm/wk
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ═══════════ DRUGS + FILTER TAB ═══════════ */}
      {tab === "drug" && <PnDrugFilterGuide />}

      {/* ═══════════ WHO 2023 TAB ═══════════ */}
      {tab === "who" && (
        <div className="guidelines-grid">

          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="card-h">
              <Icon name="info" size={14} color="var(--brand)" />
              WHO 2023 Preterm Feeding — New & Changed Recommendations
            </div>
            <div className="card-b">
              {/* WHO's own figures, typed on purpose: they are the guideline's words,
                  not NeoFeed's values (ESPGHAN_TARGETS.who2023 holds some of them as
                  text; the trial figures, the schedule and probiotics it does not).
                  Only the HMF start is NeoFeed's, and it reads en.advancement.hmfStart. */}
              {[
                { level:"crit", title:"Ca/P supplementation: NOT recommended",
                  body:"Changed from 2015 — routine Ca/P supplement for formula-fed preterm/LBW no longer recommended (insufficient evidence)." },
                { level:"info", title:"Early enteral feeding from Day 1 (Strong, Moderate certainty)",
                  body:"All preterm/LBW including <32 wk and <1.5 kg. Clinically stable or not. Base on clinical judgment for unstable infants." },
                { level:"info", title:"Feed advancement: up to 30 mL/kg/day (Conditional, Moderate certainty)",
                  body:"All trials compared fast (30–40 mL/kg/day) vs slow (10–25). Fast advancement: ↓ time to regain BW, ↓ LOS. No ↑ NEC." },
                // The start threshold used to read "EN ≥100 mL/kg/day" here while
                // the EN tab and EN_DB both said ≥40, each citing WHO 2023
                // (review F5). NeoFeed's own value is the one shown below —
                // ESPGHAN_TARGETS.en.advancement.hmfStart.
                { level:"info", title:"HMF: conditionally recommended for <32 wk or <1.5 kg on MOM/DHM",
                  body:`Use commercially available multicomponent HMF formulated for preterm infants. Start threshold: NeoFeed uses ≥${D_A.ESPGHAN_TARGETS.en.advancement.hmfStart} mL/kg/day (unit protocol — confirm locally).` },
                { level:"info", title:"Iron: 2–4 mg/kg/day (Strong, Moderate certainty)",
                  body:"For human milk-fed preterm/LBW not receiving iron from another source. Start when EN established." },
                { level:"info", title:"Zinc: 1–3 mg/kg/day (Conditional, Low certainty)",
                  body:"For human milk-fed preterm/LBW. Initiate when EN established." },
                { level:"info", title:"Vitamin D: 400–800 IU/day (Conditional, Low certainty)",
                  body:"For human milk-fed preterm/LBW. Note: WHO says per day (not per kg as ESPGHAN 2022). Use clinical judgment." },
                { level:"warn", title:"Scheduled feeds q2–3h preferred over demand (Conditional, Low certainty)",
                  body:"For <34 wk in health facilities until discharge. Balance with nurturing/responsive caregiving." },
                { level:"info", title:"Probiotics: conditionally recommended for <32 wk on human milk",
                  body:"Moderate certainty for ↓ mortality, NEC, invasive infection. Use only regulatory-approved formulations." },
              ].map((a, i) => (
                <div key={i} className={`alert-row ${a.level}`} style={{ marginBottom: 8 }}>
                  <div className="ico">{a.level === "crit" ? "!" : a.level === "warn" ? "!" : "i"}</div>
                  <div>
                    <div className="title">{a.title}</div>
                    <div className="body">{a.body}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick compare 2022 vs 2010 */}
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="card-h">
              <Icon name="info" size={14} color="var(--brand)" />
              ESPGHAN 2022 vs 2010 — Key numeric changes
            </div>
            <div className="card-b">
              <PhaseTable
                cols={["Nutrient","ESPGHAN 2010","ESPGHAN 2022","Change","Unit"]}
                rows={[
                  // The 2022 column reads ESPGHAN_TARGETS.en (DHA and ARA are
                  // only in EN.fat.note's text). The 2010 column is typed: data.js
                  // holds no 2010 figure as a number (a few sit in a note's text).
                  ["Energy",    "110–135", `${rng(EN.energy.range)} (max ${n(EN.energy.max)})`, "↑ upper", "kcal/kg/day"],
                  ["Protein",   "3.5–4.5", `${rng(EN.protein.range)} (max ${n(EN.protein.max)})`, "Quality focus", "g/kg/day"],
                  ["Fat",       "4.8–6.6", rng(EN.fat.range),     "↑↑ upper",      "g/kg/day"],
                  ["DHA",       "12–30",   "30–65",              "↑↑",            "mg/kg/day"],
                  ["ARA",       "18–42",   "30–100",             "↑",             "mg/kg/day"],
                  ["Na",        "3–5",     `${rng(EN.na.range)} (–${n(EN.na.high)})`, "↑ upper range", "mmol/kg/day"],
                  ["K",         "1.7–3.4", rng(EN.k.range),       "↑↑ both ends",  "mmol/kg/day"],
                  ["Ca",        "3–3.5 mmol", `${rng(EN.ca.range)} mmol`, "↑ upper",  "mmol/kg/day"],
                  ["P",         "1.9–2.9 mmol", `${rng(EN.p.range)} mmol`, "↑",       "mmol/kg/day"],
                  ["Vitamin D", "800–1000 IU/day", `${rng(EN.vitD.range)} IU/kg/day`, "Per kg now!", "IU"],
                  ["Iron",      "2–3 mg/kg", `${rng(EN.fe.range)} (up to ${n(EN.fe.max)})`, "≈same", "mg/kg/day"],
                  ["Zinc",      "1.1–2",   rng(EN.zn.range),      "↑↑",            "mg/kg/day"],
                ]}
              />
            </div>
          </div>

        </div>
      )}
    </>
  );
}

// ============================================================
// FormulasPanel — KCMH formula composition reference
// ============================================================
function FormulasPanel() {
  const DB = D_A.EN_DB;
  const groups = [
    { label: "Breast Milk", keys: ["BM_20","DONOR_BM","BM_HMF_24","BM_PFP_22","BM_PFP_24","BM_PFP_27"] },
    { label: "HiQ LF (Dumex)", keys: ["HIQLF_20","HIQLF_22","HIQLF_24","HIQLF_26","HIQLF_27","HIQLF_30","HIQLF_35","HIQLF_40"] },
    { label: "Enfalac LF (MJN)", keys: ["ENFALAC_20","ENFALAC_22","ENFALAC_24","ENFALAC_26","ENFALAC_27","ENFALAC_30","ENFALAC_35","ENFALAC_40"] },
    // Extensively hydrolysed (Pp, 2026-11-24): Chula Tables 13 and 14.
    { label: "Hydrolysed formula", keys: ["NUTRAMIGEN_20","HIQPEPTI_GASTRO_20","HIQPEPTI_GASTRO_22","HIQPEPTI_GASTRO_24","HIQPEPTI_GASTRO_27"] },
    // Grouped as the calculator's feed list. Pre Nan is a preterm formula
    // (nutrition unit, 2026-10-25); it had a post-discharge group of its own
    // from 2026-09-28 until then.
    { label: "Preterm formula", keys: ["BM_PF_20","BM_PF_22","BM_PF_24","BM_PF_26","BM_PF_27","ENFALAC_PREM_20","FBM_PF_22","ENFALAC_PREM_24","ENFALAC_PREM_26","ENFALAC_PREM_27","PRENAN_20","PRENAN_22","PRENAN_24","PRENAN_26","PRENAN_27","HIQLBW_20","HIQLBW_22","FBM_PF_24","HIQLBW_26","HIQLBW_27"] },
    { label: "High-energy / Mixed", keys: ["FBM_INF_MIX","INFATRINI_30"] },
  ];

  const cols = ["Formula","kcal","Protein","Fat","Na","K","Ca","P","Osm","LF?","Note"];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Formula + Feed Reference</h1>
          <div className="sub">KCMH NICU formulary · per 100 mL prepared formula</div>
        </div>
        <div style={{ fontSize: 11, color: "var(--ink-3)" }}>
          Units: kcal · g · mmol (Na/K) · mg (Ca/P)
        </div>
      </div>

      {groups.map(({ label, keys }) => (
        <div key={label} className="card" style={{ marginBottom: 14 }}>
          <div className="card-h">
            <Icon name="milk" size={14} color="var(--brand)" />
            {label}
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "var(--bg-2)" }}>
                  {["Formula","kcal/100mL","Protein g","Fat g","Na mmol","K mmol","Ca mg","P mg","Osm","LF","Note"].map((h,i) => (
                    <th key={i} style={{ padding: "7px 10px", textAlign: i === 0 ? "left" : "center",
                      fontWeight: 600, color: "var(--ink-3)", fontSize: 11,
                      borderBottom: "1px solid var(--line)", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keys.filter(k => DB[k]).map((k, i) => {
                  const f = DB[k];
                  return (
                    <tr key={k} style={{ borderBottom: "1px solid var(--line-2)",
                      background: i % 2 === 0 ? "var(--surface)" : "var(--bg-2)" }}>
                      <td style={{ padding: "7px 10px", color: "var(--ink)", maxWidth: 180, minWidth: 130 }}>
                        {(() => {
                          const m = f.label.match(/^(.*?)\s*\((.+)\)$/);
                          if (!m) return <span style={{ fontWeight: 500 }}>{f.label}</span>;
                          return (
                            <>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{m[1]}</div>
                              <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 1 }}>({m[2]})</div>
                            </>
                          );
                        })()}
                      </td>
                      {/* EN_DB rows are computed from the handbook's per-100-kcal
                          tables (2026-10-17), so every figure is rounded here. */}
                      {[[f.kcal, 1], [f.pro, 2], [f.fat, 2], [f.na, 2], [f.k, 2], [f.ca, 1], [f.p, 1]].map(([v, d], j) => (
                        <td key={j} className="num" style={{ padding: "7px 10px", textAlign: "center",
                          fontWeight: 500, fontSize: 12.5 }}>{D_A.displayNum(v, d)}</td>
                      ))}
                      <td className="num" style={{ padding: "7px 10px", textAlign: "center", fontSize: 12 }}>{D_A.displayNum(f.osm, 0)}</td>
                      <td style={{ padding: "7px 10px", textAlign: "center", fontSize: 12 }}>
                        <span style={{ color: f.lf ? "var(--ok)" : "var(--ink-3)", display: "inline-flex" }}>
                          {f.lf ? <Icon name="check" size={15} stroke={2.2} /> : "—"}
                        </span>
                      </td>
                      <td style={{ padding: "7px 10px", fontSize: 11, color: "var(--ink-3)",
                        maxWidth: 200, wordBreak: "break-word" }}>
                        {f.note || ""}
                        <div style={{ marginTop: f.note ? 3 : 0 }}>{f.unsourced ? "No source" : `Source: ${f.source}`}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

    </>
  );
}

// ============================================================
// Toast
// ============================================================
// The toast host lives on document.body, created on first use (review UP-S7).
// It used to be a <div> inside App's workspace, so every toast raised while
// the workspace was NOT on screen — "เซสชันหมดอายุ" as the app dropped to the
// login screen, anything over SyncGate or the forced password change — found
// no host and was silently thrown away. The shells' `#toast-host { display:
// contents }` and its print rule still apply to it.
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
  const bg     = type === "error" ? "oklch(38% 0.15 20)" : "oklch(26% 0.035 203)";
  // "info": a plain notice, no tick — "✓" read as "done" on the gate's
  // exit prompt, and it stays only as long as that prompt's window.
  const prefix = type === "error" ? "⚠ " : type === "info" ? "" : "✓ ";
  const dur    = type === "error" ? 4200 : type === "info" ? 2000 : 2400;
  const toastBottom = getComputedStyle(document.documentElement).getPropertyValue('--toast-bottom').trim() || '24px';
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
  setTimeout(() => { if (host.contains(t)) host.removeChild(t); }, dur + 250);
}

// CMD+K to open picker
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "k") {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent("__open_picker"));
  }
});

ReactDOM.createRoot(document.getElementById("root")).render(<ViewErrorBoundary variant="root"><AppRoot /></ViewErrorBoundary>);
