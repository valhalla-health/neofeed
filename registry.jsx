// ============================================================
// Patient registry view + picker
// ============================================================
const D_R = window.NEOFEED_DATA;

// Spread onto a clickable row/card div so keyboard users can open a patient
// without tabbing through every nested action button first (Enter/Space
// activates it like a native control; nested buttons still stopPropagation
// their own clicks so they don't double-fire this).
const rowA11y = (onActivate) => ({
  role: "button",
  tabIndex: 0,
  onKeyDown: (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onActivate(); }
  },
});

// The shape in front of a stat's number: a triangle for warn, an octagon for
// crit (window.STATUS_ICON, icons.jsx). Nothing for ok or for a stat with no
// severity, the same quiet-when-normal rule as the calculator's tiles.
// Decorative: the number and its label are what is read out.
function RegStatMark({ tone }) {
  const name = tone && window.STATUS_ICON && window.STATUS_ICON[tone];
  if (!name) return null;
  return <span className="reg-stat-mark" aria-hidden="true"><Icon name={name} size={16} stroke={2.2} /></span>;
}

// Ward display order: the ward table's runs of beds in table order (NICU,
// then iso, then SCN), then anything else/unbedded last — a plain string sort
// would alphabetize to iso < NICU < SCN instead. Numeric ordering within a
// run (NICU 2 before NICU 10, iso 1-2 before iso 2-1) still comes from the
// numeric localeCompare below.
const WARD_RANK = Object.fromEntries(D_R.WARD_BED_RUNS.map((r, i) => [r.prefix, i]));
const bedSort = (a, b) => {
  const bedA = a.currentBed || "zzz";
  const bedB = b.currentBed || "zzz";
  const rank = (bed) => WARD_RANK[D_R.bedWard(bed)] ?? D_R.WARD_BED_RUNS.length;
  return rank(bedA) - rank(bedB) ||
    bedA.localeCompare(bedB, undefined, { numeric: true, sensitivity: "base" });
};

// The bed chip on every list. A parked patient (D_R.isParked — moved out of
// their bed, new bed not chosen yet) reads "รอเตียง · from <old bed>" in the
// warn colour, so the list says plainly who still needs a bed.
//
// `stacked` is for the two fixed-width bed columns: the ward table's 90 px and
// Switch patient's 84 px. The one-line chip is 122 px, and it printed over the
// infant's name there ("รอเตียง · จาก NIธน อร", Pp, 2026-09-27). Stacked, the
// warn chip says "รอเตียง" and the bed left sits on a small line under it —
// the way the table already puts "Twin A" under a name — so neither column
// widens (Pp chose this from rendered sheets over a two-line chip in a 110 px
// column and a one-line chip in a 156 px one). The phone card has the room
// and keeps one line.
//
// An infant who has left the unit is never waiting for a bed: a discharged
// record with no bed shows the bed they last had, in the plain chip.
// `bed-chip` keeps any chip inside its column (the shells' .bed-chip rule).
function BedChip({ p, style, stacked }) {
  if (D_R.isParked(p)) {
    const title = `ย้ายออกจาก ${D_R.bedLabelOf(D_R.lastBed(p))} แล้ว — ยังไม่ได้เลือกเตียงใหม่`;
    if (stacked) {
      return (
        <span className="bed-chip bed-wait" style={style} title={title}>
          <span className="chip warn"><span className="d" />รอเตียง</span>{" "}
          <span className="bed-wait-from">จาก {D_R.bedLabelOf(D_R.lastBed(p))}</span>
        </span>
      );
    }
    return (
      <span className="bed-chip chip warn" style={style} title={title}>
        <span className="d" />รอเตียง · จาก {D_R.bedLabelOf(D_R.lastBed(p))}
      </span>
    );
  }
  return <span className="bed-chip chip" style={style}><span className="d" />{D_R.bedLabelOf(p.currentBed || D_R.lastBed(p))}</span>;
}

// The two chips on the ward list that are also controls (Pp, 2026-10-28). A
// tap on the bed is the ⇄ ย้ายเตียง button: the same handler, so the same
// TransferBedModal. A tap on the status opens StatusModal. Each stops the
// tap there, so the card or row under it does not also open the patient. The
// bed chip is the plain BedChip inside a bare button; the status chip is the
// chip itself, with ▾ to say it opens a choice.
function BedChipButton({ p, stacked, onOpen }) {
  const action = D_R.isParked(p) ? "เลือกเตียง" : "ย้ายเตียง";
  return (
    <button type="button" className="chip-tap chip-tap-bed" aria-haspopup="dialog"
      aria-label={`${action} ${D_R.patientName(p)}`.trim()}
      onClick={e => { e.stopPropagation(); onOpen(p); }}>
      <BedChip p={p} stacked={stacked} />
    </button>
  );
}
function StatusChipButton({ p, onOpen }) {
  const status = D_R.patientStatus(p);
  return (
    <button type="button" className={"chip chip-tap chip-unit" + (D_R.isOnUnit(p) ? " ok" : "")} aria-haspopup="dialog"
      aria-label={`Status ${status} — เปลี่ยนสถานะ ${D_R.patientName(p)}`.trim()}
      onClick={e => { e.stopPropagation(); onOpen(p); }}>
      <span className="d" />{status}<span className="chip-caret" aria-hidden="true">▾</span>
    </button>
  );
}

// Expired asks once before it is saved (Pp, 2026-10-28: yes to "should Expired
// ask 'are you sure?'"). It takes the infant off the ward list, and a slip of
// the finger on a phone would record a death against the wrong baby, so the
// question names the infant and their bed. Only on the change to Expired, not
// when a record already Expired is saved again. The Status dialog and Edit
// session both ask through this. `go` runs on yes, or at once when nothing is asked.
function confirmStatusChange(patient, status, go) {
  if (status !== "Expired" || D_R.patientStatus(patient) === "Expired") { go(); return; }
  const who = D_R.patientName(patient) || patient.sessionId;
  const bed = D_R.normalizeBed(patient.currentBed);
  window.NEOFEED_ASK.askThen(`ยืนยันบันทึก ${who}${bed ? ` (เตียง ${D_R.bedLabelOf(bed)})` : ""} เป็น Expired (เสียชีวิต) ใช่หรือไม่?\nจะย้ายออกจากรายชื่อ ward`, go);
}

// Switch patient's bed cell for an infant who has left the unit (Discharged,
// Transferred, Expired): the status where the bed would be, and the bed they
// left from under it. Their record keeps that bed's label, and the plain chip
// made the row read as the infant in that bed — found first by its number,
// above the infant who is in it now (2026-09-27).
function LeftUnitBed({ p, style }) {
  const from = p.currentBed || D_R.lastBed(p);
  return (
    <span className="bed-chip bed-wait bed-left" style={style} title={`${D_R.patientStatus(p)} — ออกจาก unit แล้ว`}>
      <span className="chip"><span className="d" />{D_R.patientStatus(p)}</span>{" "}
      {from && <span className="bed-wait-from">จาก {D_R.bedLabelOf(from)}</span>}
    </span>
  );
}

// One definition of "still on the unit" for the whole registry — the list, the
// Active tile, and the Logged today / Needs entry split all have to agree, and
// they didn't: the list counted a blank status as Active (the backend defaults
// it, but locally-added patients can be blank) while the Active tile required
// the literal string, so the tile could read lower than the list it sits above.
// …and since 2026-09-27 it is data.js's isOnUnit itself, not a copy of it: the
// one-infant-per-bed rule, the admin census and this list read one rule.
const isActivePatient = D_R.isOnUnit;

// AddPatientModal's "Multiples" letter (A–D) only records this session's
// position in the set, not how many siblings there are — "A" means the same
// thing whether it's one of twins or one of triplets. `multiplesCount`
// (added alongside it) is what actually disambiguates the label. Patients
// registered before that field existed have no `multiplesCount`, so fall
// back to the old (imperfect — A/B could really be a triplet) letter guess
// rather than showing nothing.
const MULTIPLES_COUNT_TERM = { 2: "Twin", 3: "Triplet", 4: "Quadruplet" };
const MULTIPLES_LETTER_FALLBACK = { A: "Twin", B: "Twin", C: "Triplet", D: "Quadruplet" };
function multiplesLabel(p) {
  if (!p.twinSuffix) return null;
  const term = MULTIPLES_COUNT_TERM[p.multiplesCount] || MULTIPLES_LETTER_FALLBACK[p.twinSuffix] || "Multiple";
  return `${term} ${p.twinSuffix}`;
}

// What a ward is called on screen: its label in the ward table (data.js
// WARDS), and "other" (no bed, or a bed in no ward) is the test area while it
// is open, else the records that still need a bed (data.js TEST_AREA_OPEN).
const otherWardName = () => (D_R.TEST_AREA_OPEN ? "ทดสอบระบบ" : "ยังไม่ได้เลือกเตียง");
function wardTitle(ward) {
  if (ward === "other") return otherWardName();
  const w = D_R.wardByKey(ward);
  return w ? w.label : ward;
}

// ── Ward gate ────────────────────────────────────────────────
// The first screen of the shift: pick NICU or SCN, then work that ward's
// list. The unit runs two wards with two different censuses and two rounding
// teams, and the combined list made every nurse scroll past the other ward's
// patients to reach their own — so the ward is chosen once on entry and the
// list stays scoped to it until it is changed.
//
// The two tiles are always shown even when a ward is empty (an empty NICU is
// information, and the tile is where you register the first admission into
// it). An "other" tile appears only when patients exist with no bed or
// an unrecognized one — those patients would otherwise be reachable from no
// tile at all, which is the one failure mode a gate like this can introduce.
// Module level, not nested inside WardGate — a component defined inside
// another is a new type on every render, so React unmounts and remounts it
// (the reason calculator.jsx keeps TwoCol out of Calculator).
// Its surface, frame and hover live in the shells' .ward-tile rule. The
// inline style used to paint it `var(--bg-1)`, a token that never existed, so
// the tile had no fill at all and sat invisible on the page ground until
// Praew asked for "พื้นขาว เพื่อให้แยกจากกันได้ชัด" (2026-09-22).
// "TEST" beside a test patient's name (2026-11-14): nothing about this
// infant reaches the backend, and every screen that names them says so.
function TestTag({ p }) {
  if (!p || !D_R.isTestSession(p.sessionId)) return null;
  return <span className="chip warn" title="คนไข้ทดสอบ เก็บในเครื่องนี้ ไม่บันทึกเข้าระบบ"
    style={{ marginLeft: 6, fontSize: 10.5, verticalAlign: "middle" }}>TEST</span>;
}

function WardTile({ label, sub, list, log, today, onPick, trial = false }) {
  // D.needsEntryOn, as the ward's own Needs entry tile: a No TPN infant is
  // asked every 3 days (Pp, 2026-11-14), so this is not active − logged.
  const needs  = list.filter(p => D_R.entryAskedOf(p, log[p.sessionId], today)).length;
  return (
    <button className="ward-tile" onClick={onPick}
      style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6,
        padding: "22px 24px", borderRadius: 12, cursor: "pointer", textAlign: "left", width: "100%" }}>
      <div style={{ fontSize: 22, fontWeight: 600, color: "var(--brand-2)", letterSpacing: "-0.02em" }}>{label}</div>
      <div style={{ fontSize: 12, color: "var(--ink-3)" }}>{sub}</div>
      {trial && <span className="chip warn ward-trial">ลองคำนวณ ไม่ส่งห้อง TPN</span>}
      <div style={{ display: "flex", gap: 14, marginTop: 8, fontSize: 12.5 }}>
        <span><span className="num" style={{ fontSize: 18, fontWeight: 600 }}>{list.length}</span>
          <span style={{ color: "var(--ink-3)" }}> active</span></span>
        <span style={{ color: needs === 0 ? "var(--ok)" : "var(--crit)" }}>
          <span className="num" style={{ fontSize: 18, fontWeight: 600 }}>{needs}</span>
          <span> needs entry</span></span>
      </div>
    </button>
  );
}

// A plump push pin with a smile (Pp, 2026-12-25: "รูปน่ารักๆ"). Its colours are the .ward-pin rule's: pale until
// pinned. Coral, not --crit: red on this page means an infant still needs an entry.
function PinArt() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <g transform="rotate(28 16 16)" strokeLinecap="round" strokeLinejoin="round">
        <path className="needle" d="M16 21v8" fill="none" strokeWidth="2" />
        <path className="skirt" d="M8.5 21c0-3.6 3.2-5.6 7.5-5.6s7.5 2 7.5 5.6c0 .8-.6 1.2-1.4 1.2H9.9c-.8 0-1.4-.4-1.4-1.2z" strokeWidth="1.4" />
        <circle className="head" cx="16" cy="10" r="7.6" strokeWidth="1.4" />
        <path className="shine" d="M11.6 8.2c.5-1.5 1.7-2.5 3.1-2.7" fill="none" strokeWidth="1.5" />
        <path className="face" d="M13.4 10.2h.01M18.6 10.2h.01M14.2 12.4c.9 1 2.7 1 3.6 0" fill="none" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

// One ward's tile with its Print order button under it (Pp, 2026-10-12: a
// print button on the first page, for each ward, in the same words as the
// calculator's). A sibling of the tile, not inside it: the tile is itself a
// <button>, and a button inside a button is invalid HTML that browsers pull
// apart. The count is the ward's Logged today — the orders it would list.
function WardGateCell({ ward, label, sub, list, log, today, onPick, onPrintList, pinned = false, onPin }) {
  const logged = list.filter(p => D_R.hasLogOnDate(log[p.sessionId], today)).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      {/* The pin sits on the tile's top right corner (Pp, 2026-12-25), beside the tile's <button>, not inside it. */}
      <div style={{ position: "relative" }}>
        <WardTile label={label} sub={sub} list={list} log={log} today={today} onPick={onPick} trial={!!(D_R.wardByKey(ward) || {}).trialOnly} />
        {onPin && (
          <button type="button" className={`ward-pin${pinned ? " is-on" : ""}`} aria-pressed={pinned} onClick={() => onPin(ward)}
            aria-label={`Pin ${label} ไว้บนสุด`} title={pinned ? "กดอีกครั้งเพื่อเลิก pin" : "Pin ไว้บนสุด"}>
            <PinArt />
          </button>
        )}
      </div>
      {onPrintList && (
        <button type="button" className="btn ward-print" onClick={() => onPrintList(ward)}
          aria-label={`Print order ${label} — submit แล้ว ${logged} ราย`}>
          <Icon name="pdf" size={14} /> Print order
          <span className="ward-print-n"><span className="num">{logged}</span> ราย</span>
        </button>
      )}
    </div>
  );
}

// The wards of the table this account holds, in table order (ward-scoped access,
// 2026-11-24). `wards` is the list the server's last sync named; null (a backend
// from before ward scope) is every ward, as before. The server sends only these
// wards' infants, so this is the view of a rule the server keeps, not the rule.
function heldWards(wards) {
  // Such a backend does not know สก.'s beds either, so they are not offered.
  return D_R.WARDS.filter(w => Array.isArray(wards) ? wards.includes(w.key) : !w.group);
}

// The wards one account pinned to the top of the ward page, in the order pinned, any number of them (Pp, 2026-12-25).
// Kept in this browser under the account's e-mail, so each person on a shared PC has their own; ward keys only, no
// infant. Signing out leaves them (app.jsx signOut clears by prefix, and this is not one of its prefixes).
const wardPinsKey = (email) => `neofeed_wardpins_${String(email || "").trim().toLowerCase()}`;
function readWardPins(email) {
  try {
    const v = JSON.parse(localStorage.getItem(wardPinsKey(email)) || "[]");
    return Array.isArray(v) ? [...new Set(v.filter(k => D_R.wardByKey(k)))] : [];
  } catch { return []; }
}

// The one tile of สก.: a tap opens its wards (Pp, 2026-12-25), the ones this account holds, as ordinary tiles.
// It starts open for an account with no other ward, and its second line counts the infants inside, so a closed
// tile hides none who still needs an entry. Every ward of สก. is in WARDS since 2026-12-26, so the admin's list
// of wards to come is gone, and an account that holds none of them sees no tile.
function SkWards({ cells, active, needs, startOpen }) {
  const [open, setOpen] = React.useState(startOpen);
  return (
    <>
      <button type="button" className="ward-sk" aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, alignSelf: "start",
          padding: "22px 24px", borderRadius: 12, border: "1px solid var(--line)", background: "none", color: "var(--ink-3)", font: "inherit", cursor: "pointer", textAlign: "left", width: "100%" }}>
        <span>
          <span style={{ display: "block", fontSize: 22, fontWeight: 600, color: "var(--brand-2)" }}>สก.</span>
          <span style={{ display: "block", fontSize: 12, marginTop: 6 }}>
            {`${cells.length} วอร์ด · ${active} active · `}
            <span style={{ color: needs ? "var(--crit)" : "var(--ok)" }}>{needs} needs entry</span>
          </span>
        </span>
        <Icon name={open ? "chevronUp" : "chevronDown"} size={18} />
      </button>
      {open && cells}
    </>
  );
}

function WardGate({ patients, log, today, onPick, onPrintList, wards = null, userEmail = "" }) {
  const [pins, setPins] = React.useState(() => readWardPins(userEmail));
  React.useEffect(() => { setPins(readWardPins(userEmail)); }, [userEmail]);
  // Read again at the tap: another tab of this account may have pinned since.
  const togglePin = (ward) => {
    const now = readWardPins(userEmail);
    const next = pins.includes(ward) ? now.filter(k => k !== ward) : [...now.filter(k => k !== ward), ward];
    try { localStorage.setItem(wardPinsKey(userEmail), JSON.stringify(next)); } catch {}
    setPins(next);
  };
  // One list per ward in the table, then "other" (the test area).
  const groups = Object.fromEntries([...D_R.WARDS.map(w => [w.key, []]), ["other", []]]);
  const active = patients.filter(isActivePatient);
  active.forEach(p => groups[D_R.patientWard(p)].push(p));
  const tile = (ward) => ({ ward, list: groups[ward], log, today, onPick: () => onPick(ward), onPrintList });
  const mine = heldWards(wards);
  // Pinned wards come first, a ward of สก. too; a pinned ward the account no longer holds shows nowhere.
  const pinned = pins.map(k => mine.find(w => w.key === k)).filter(Boolean);
  const rest = mine.filter(w => !pinned.includes(w));
  const plain = rest.filter(w => !w.group), sk = rest.filter(w => w.group);
  const skList = sk.flatMap(w => groups[w.key]);
  const cell = (w) => <WardGateCell key={w.key} label={w.label} sub={w.sub} {...tile(w.key)}
    pinned={pinned.includes(w)} onPin={userEmail ? togglePin : undefined} />;

  return (
    <>
      <div className="page-head" style={{ marginBottom: 16 }}>
        <div>
          {/* "Ward" (was "เลือก ward"), in the ordinary heading ink. It spent
              one round in --brand-ink and came straight back: "กลับไปใช้อันเดิม
              อันเข้มขึ้นไม่สวย" (Praew, 2026-09-22). A brand-toned heading sat
              directly above the brand-toned NICU/SCN tiles and read as one
              muddy column; the page wants exactly one accent, and the tiles
              already have it. Don't re-tint this without moving those too. */}
          <h1>Ward</h1>
          <div className="sub">{active.length} active sessions · {today}</div>
        </div>
      </div>
      {/* An account that holds no ward signs in and sees no infant (ward-scoped
          access): the page says why, and who can change it. */}
      {mine.length === 0 && (
        <div className="card ward-none" role="status" style={{ padding: "14px 16px", marginBottom: 14, maxWidth: 760, lineHeight: 1.55 }}>
          <div style={{ fontWeight: 600 }}>บัญชีนี้ยังไม่มีหอ</div>
          <div style={{ color: "var(--ink-2)", fontSize: 13 }}>แจ้ง admin ให้กำหนดหอในหน้า Admin แล้วจะเห็นผู้ป่วยของหอนั้น</div>
        </div>
      )}
      <div className="ward-gate" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, maxWidth: 760 }}>
        {/* One tile per ward the account holds (data.js WARDS order). */}
        {pinned.map(cell)}
        {plain.map(cell)}
        {/* สก.'s wards sit behind one tile: an account sees the ones it holds and has not pinned. */}
        {sk.length > 0 && (
          <SkWards cells={sk.map(cell)} active={skList.length} startOpen={plain.length + pinned.length === 0}
            needs={skList.filter(p => D_R.entryAskedOf(p, log[p.sessionId], today)).length} />
        )}
        {/* The test area (Pp, 2026-11-14; closed 2026-12-23), or the records the server holds with no
            bed, which no other tile reaches. No Print order: neither kind prints for the pharmacy. */}
        {(D_R.TEST_AREA_OPEN || patients.some(p => D_R.patientWard(p) === "other")) && (
          <WardGateCell label={otherWardName()} sub={D_R.TEST_AREA_OPEN ? "ไม่มีเตียง · ไม่บันทึกเข้าระบบ" : "เลือกเตียงก่อนถึงจะสั่งได้"} {...tile("other")} onPrintList={null} />
        )}
      </div>
    </>
  );
}

// "No TPN" beside the today badge, on an infant still on the unit whose latest
// Submitted order has no bag (nutrition team, 2026-10-28). The ward then sees
// who is off PN without opening each infant. Its title names the day the feeds
// are asked for again (D.noTpnEntryDueOn, every 3 days; Pp, 2026-11-14).
function NoTpnTag({ p, entries }) {
  if (!isActivePatient(p) || !D_R.latestOrderIsNoTpn(entries)) return null;
  const due = D_R.noTpnEntryDueOn(entries);
  const dueText = due ? ` · ครบกำหนดชั่งน้ำหนักและเช็กนม ${due.slice(8, 10)}/${due.slice(5, 7)}` : "";
  // The day it is due, the row says what to do (Pp, 2026-12-24).
  const dueNow = !!due && D_R.todayLocal() >= due && D_R.needsEntryOn(entries);
  return <span className="log-badge is-no-tpn" title={`ใบสั่งล่าสุดไม่มี TPN${dueText}`}>No TPN{dueNow ? " · ชั่งน้ำหนัก + เช็กนม" : ""}</span>;
}

// ── "TPN ทั้งหอ": one ward's infants on TPN on one page (Pp, 2026-11-14) ──
// "ไม่มีใครมาเปิดดูเองทีละคน": each infant's own trend is on their Dashboard,
// and nobody opens infants one by one. Who is listed and every flag are
// D.wardTpnRow; this draws them, flagged rows first, then by bed. A tap opens
// the infant's Dashboard, as a ward-list row does. No QI figure (Pp,
// 2026-11-14: QI stays in the back end, admin only, until the indicators are
// chosen), so no rate over days and no run chart.
// One tab per ward in the table, then the test area.
const wardTpnWards = () => [...D_R.WARDS.map(w => [w.key, w.label]), ["other", otherWardName()]];
const WARD_TPN_RANK = { crit: 0, warn: 1 };
const wtpnNum = (v, dp) => (v == null ? "—" : D_R.displayNum(v, dp));
const wtpnDayMonth = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "—");
function wardTpnFlagText(f, r) {
  const A = D_R.WARD_AA_FLAG, S = D_R.PN_STOP_EN_ML_KG;
  switch (f.key) {
    // A No TPN order is AA 0 (Pp, 2026-11-17): its chip says PN stopped early.
    case "aa": return f.noTpn ? {
      text: `หยุด PN ตอน EN < ${A.enBelowMlKg}`,
      title: `preterm DOL ${A.fromDol}–${A.toDol}: คำสั่งล่าสุดเป็น No TPN แต่ EN ที่นับ ${wtpnNum(r.enCounted, 1)} mL/kg/d${r.men ? " (MEN ไม่นับ)" : ""} ยังต่ำกว่า ${A.enBelowMlKg} จึงไม่ได้ AA` } : {
      text: `AA < ${wtpnNum(A.belowGPerKg)}`,
      title: `preterm DOL ${A.fromDol}–${A.toDol} ที่ EN < ${A.enBelowMlKg} mL/kg/d: AA ในคำสั่งล่าสุด ${wtpnNum(r.aa)} g/kg/d` };
    case "lipid": return {
      text: `DOL ${D_R.WARD_LIPID_FLAG_DOL} ยังไม่มี lipid`,
      title: `preterm DOL ${D_R.WARD_LIPID_FLAG_DOL}: คำสั่งล่าสุด${f.noTpn ? "เป็น No TPN จึง" : ""}ไม่มี lipid` };
    case "gir": {
      const [lo] = D_R.TARGETS.gir();
      return f.low
        ? { text: `GIR ${wtpnNum(r.gir)} < ${lo}`, title: `GIR ในคำสั่งล่าสุดต่ำกว่า ${lo} mg/kg/min (แถบ GIR ของแอป)` }
        : { text: `GIR ${wtpnNum(r.gir)} > ${D_R.GIR_HARD_HI}`, title: `GIR ในคำสั่งล่าสุดเกิน ${D_R.GIR_HARD_HI} mg/kg/min (แถบ GIR ของแอป)` };
    }
    case "pnAfterEn": return {
      text: `EN ≥ ${f.stopAt} ยังมี PN`,
      title: `EN ${wtpnNum(r.en, 1)} mL/kg/d ถึงเกณฑ์หยุด PN ของ NICE แล้ว (${S.below} ใน GA < ${S.belowGaWk} wk, ${S.atOrAbove} ตั้งแต่ ${S.belowGaWk} wk) แต่คำสั่งล่าสุดยังมี PN หรือ lipid` };
    case "noTpn": return {
      text: "No TPN",
      title: `คำสั่งล่าสุดไม่มี TPN · คำสั่งล่าสุดที่มี TPN ${wtpnDayMonth(r.lastTpnDate)} · อยู่ในหน้านี้ถึง ${wtpnDayMonth(r.listedUntil)}` };
    case "ruleSet": if (r && D_R.isOlderChild(r.p)) return { text: "เด็กโต สั่ง TPN บนกระดาษ", title: D_R.OLDER_CHILD_NOTICE.title };
      return { text: "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของรายนี้", title: "แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้ เลยไม่ได้ตรวจค่าให้" };
    default: return { text: f.key, title: "" };
  }
}
function WardTpnFlags({ r }) {
  if (!r.flags.length) return <span className="chip">ไม่มี flag</span>;
  return r.flags.map(f => {
    const { text, title } = wardTpnFlagText(f, r);
    return <span key={f.key} className={`chip${f.level === "crit" ? " crit" : f.level === "warn" ? " warn" : ""}`}
      data-flag={f.key} title={title}>{text}</span>;
  });
}
// A figure is coloured only when its own flag is raised.
function wtpnCellCls(r, key) {
  const f = r.flags.find(x => x.key === key);
  return !f ? "" : f.level === "crit" ? "wtpn-cell-crit" : "wtpn-cell-warn";
}
// When the latest order was submitted: "วันนี้ 09:10", "เมื่อวาน 08:45" or
// "12/11 08:45", in this device's time. The stamp is D.orderSubmittedAt, so a
// nurse's I/O save after the Submit does not move it; a row without one shows
// its order's date.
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
// An older child's line on the lists (data.js isOlderChild): the age today and the weight at the start, in kg.
function olderWho(p) {
  return { age: D_R.ageLabel(p.dob, D_R.todayLocal()) || "—", kg: D_R.kgLabel(p.bw) };
}
function WhoMeta({ p }) {
  if (D_R.isOlderChild(p)) {
    const o = olderWho(p);
    return <span className="pmc-meta"><span className="num">{o.age}</span> · <span className="num">{o.kg}</span> kg</span>;
  }
  return <span className="pmc-meta"><span className="num">{D_R.fmtGA(p.ga)}</span> wk · <span className="num">{p.bw.toLocaleString()}</span> g</span>;
}
function wtpnWho(p) {
  if (D_R.isOlderChild(p)) { const o = olderWho(p); return `อายุ ${o.age} · ${o.kg} kg`; }
  const admit = D_R.admissionDol(p);
  return `GA ${D_R.fmtGA(p.ga)} · BW ${Number(p.bw || 0).toLocaleString("en-US")} g${admit > 1 ? ` · admit DOL ${admit}` : ""}`;
}

function WardTpnPage({ patients = [], log = {}, ward: openWard, onSelect, wards = null }) {
  const today = D_R.useTodayLocal();
  // Tabs for the wards this account holds, then "other" as the ward page shows it (ward-scoped access).
  const otherShown = D_R.TEST_AREA_OPEN || patients.some(p => D_R.patientWard(p) === "other");
  const held = heldWards(wards).map(w => w.key);
  const tabs = wardTpnWards().filter(([w]) => w === "other" ? otherShown : held.includes(w));
  const [ward, setWard] = React.useState(tabs.some(([w]) => w === openWard) ? openWard : tabs.length ? tabs[0][0] : "");
  const wardName = wardTitle(ward);
  // The strip of tabs scrolls sideways on a phone (thirteen wards since 2026-12-26): keep the open ward's tab in view.
  // Its own scrollLeft, never scrollIntoView, so the page does not move.
  const segRef = React.useRef(null);
  React.useEffect(() => {
    const seg = segRef.current, on = seg && seg.querySelector("button.on");
    if (!on || seg.scrollWidth <= seg.clientWidth) return;
    const a = on.getBoundingClientRect(), b = seg.getBoundingClientRect();
    seg.scrollLeft += a.left - b.left - (seg.clientWidth - a.width) / 2;
  }, [ward]);
  const rank = (r) => WARD_TPN_RANK[r.level] ?? (r.onTpn ? 2 : 3);
  const rows = D_R.wardTpnRows(patients, log, ward, today)
    .sort((a, b) => rank(a) - rank(b) || bedSort(a.p, b.p));
  const onTpn = rows.filter(r => r.onTpn).length;
  const toLook = rows.filter(r => r.level === "crit" || r.level === "warn").length;
  const A = D_R.WARD_AA_FLAG, S = D_R.PN_STOP_EN_ML_KG;
  const open = (r) => onSelect && onSelect(r.sessionId);

  return (
    <div className="wtpn">
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <h1>TPN ทั้งหอ{ward ? ` · ${wardName}` : ""}</h1>
          <div className="sub">
            ทารก Active ที่คำสั่งล่าสุดมี TPN หรือหยุด TPN มาไม่เกิน {D_R.WARD_TPN_RECENT_DAYS} วัน · ค่าจากคำสั่ง Submit ล่าสุดของแต่ละคน
          </div>
        </div>
        <div className="seg" ref={segRef} role="group" aria-label="เลือก ward">
          {tabs.map(([w, label]) => (
            <button key={w} type="button" className={ward === w ? "on" : ""} aria-pressed={ward === w}
              onClick={() => setWard(w)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="wtpn-tiles">
        <div className="wtpn-tile">
          <div className="v num">{rows.length}</div>
          <div className="l">ทารกในหน้านี้<br />ได้ TPN {onTpn} · หยุดแล้ว {rows.length - onTpn}</div>
        </div>
        <div className={"wtpn-tile" + (toLook > 0 ? " is-warn" : "")}>
          <div className="v num">{toLook}</div>
          <div className="l">ต้องดูวันนี้<br />มี flag อย่างน้อย 1 ข้อ</div>
        </div>
      </div>

      <div className="card">
        <div className="card-b">
          {rows.length === 0 ? (
            <div className="wtpn-empty">{ward ? `ยังไม่มีทารกที่ได้ TPN ใน ${wardName}` : "บัญชีนี้ยังไม่มีหอ"}</div>
          ) : (<>
            <div className="patient-table wtpn-table">
              <table className="tbl">
                <thead><tr>
                  <th>เตียง</th><th>ทารก</th><th className="r">DOL</th><th className="r">วัน PN</th>
                  <th className="r">AA<span className="th-unit">g/kg/d</span></th>
                  <th className="r">Lipid<span className="th-unit">g/kg/d</span></th>
                  <th className="r">GIR<span className="th-unit">mg/kg/min</span></th>
                  <th className="r">EN<span className="th-unit">mL/kg/d</span></th>
                  <th>Flag</th><th>Submit ล่าสุด</th>
                </tr></thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.sessionId} className={r.level === "crit" ? "is-crit" : r.level === "warn" ? "is-warn" : ""}
                      data-sid={r.sessionId} onClick={() => open(r)} {...rowA11y(() => open(r))}>
                      <td><BedChip p={r.p} stacked /></td>
                      <td><div className="wtpn-name">{D_R.patientName(r.p) || "—"}<TestTag p={r.p} />
                        {r.p.twinSuffix && <span className="chip" style={{ marginLeft: 6, fontSize: 11 }}>{multiplesLabel(r.p)}</span>}</div>
                        <div className="wtpn-sub">{wtpnWho(r.p)}</div></td>
                      <td className="r num">{r.dol}</td>
                      <td className="r num">{wtpnNum(r.pnDay)}</td>
                      <td className={`r num ${wtpnCellCls(r, "aa")}`}>{wtpnNum(r.aa)}</td>
                      <td className={`r num ${wtpnCellCls(r, "lipid")}`}>{wtpnNum(r.lipid)}</td>
                      <td className={`r num ${wtpnCellCls(r, "gir")}`}>{wtpnNum(r.gir)}</td>
                      <td className={`r num ${wtpnCellCls(r, "pnAfterEn")}`}>{wtpnNum(r.en, 1)}{r.men ? " MEN" : ""}</td>
                      <td><div className="wtpn-flags"><WardTpnFlags r={r} /></div></td>
                      <td className="wtpn-sub">{wtpnSubmitted(r, today)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="wtpn-cards">
              {rows.map(r => (
                <div key={r.sessionId} className={"wtpn-card" + (r.level === "crit" ? " is-crit" : r.level === "warn" ? " is-warn" : "")}
                  data-sid={r.sessionId} onClick={() => open(r)} {...rowA11y(() => open(r))}>
                  <div className="wtpn-card-top">
                    <div><BedChip p={r.p} /> <span className="wtpn-name">{D_R.patientName(r.p) || "—"}</span><TestTag p={r.p} /></div>
                    <span className="wtpn-sub">{wtpnSubmitted(r, today)}</span>
                  </div>
                  <div className="wtpn-sub">{wtpnWho(r.p)} · DOL {r.dol}{r.pnDay ? ` · วัน PN ${r.pnDay}` : ""}</div>
                  <div className="wtpn-grid">
                    <div><span className="wtpn-sub">AA<br />g/kg/d</span><b className={wtpnCellCls(r, "aa")}>{wtpnNum(r.aa)}</b></div>
                    <div><span className="wtpn-sub">Lipid<br />g/kg/d</span><b className={wtpnCellCls(r, "lipid")}>{wtpnNum(r.lipid)}</b></div>
                    <div><span className="wtpn-sub">GIR<br />mg/kg/min</span><b className={wtpnCellCls(r, "gir")}>{wtpnNum(r.gir)}</b></div>
                    <div><span className="wtpn-sub">EN<br />mL/kg/d</span><b className={wtpnCellCls(r, "pnAfterEn")}>{wtpnNum(r.en, 1)}{r.men ? " MEN" : ""}</b></div>
                  </div>
                  <div className="wtpn-flags"><WardTpnFlags r={r} /></div>
                </div>
              ))}
            </div>
          </>)}
          <div className="wtpn-legend">
            <b>Flag</b> บอกเรื่องที่คำสั่งวันนี้ยังแก้ได้ ·
            AA &lt; {wtpnNum(A.belowGPerKg)}: preterm (GA &lt; {D_R.PRETERM_GA_WK} wk) DOL {A.fromDol}–{A.toDol} ที่ EN &lt; {A.enBelowMlKg} mL/kg/d
            นับตาม DOL ของวันนี้ แม้ทารก admit ทีหลัง และนับคำสั่ง No TPN เป็น AA 0 (ESPGHAN 2018 PN, R 3.2) ·
            DOL {D_R.WARD_LIPID_FLAG_DOL} ยังไม่มี lipid: preterm รวมคำสั่ง No TPN (ESPGHAN 2018 PN, R 4.2) ·
            GIR เกิน {D_R.GIR_HARD_HI} แดง ต่ำกว่า {D_R.TARGETS.gir()[0]} เหลือง ตามแถบ GIR ของแอป ไม่ขึ้น flag GIR ต่ำเมื่อนมที่นับได้เกินครึ่งของ fluid ทั้งวัน ·
            EN ≥ เกณฑ์หยุด PN แต่ยังมี PN: {S.below} mL/kg/d ใน GA &lt; {S.belowGaWk} wk และ {S.atOrAbove} ตั้งแต่ {S.belowGaWk} wk (NICE NG154 rec 1.8.2–1.8.3) ·
            No TPN: คำสั่งล่าสุดไม่มี TPN อยู่ในหน้านี้ {D_R.WARD_TPN_RECENT_DAYS} วันนับจากคำสั่งล่าสุดที่มี TPN
          </div>
          <div className="wtpn-legend">AA, lipid, GIR และ EN เป็นค่าที่สั่ง ไม่ใช่ค่าที่ทารกได้รับจริง · GIR นับเฉพาะ dextrose ทาง IV</div>
        </div>
      </div>
    </div>
  );
}

// "ต้อง Submit ใหม่" beside the today badge (Pp, 2026-11-17, from a render:
// "ใช้แบบนี้"). Today's or tomorrow's Submitted order is held by the Calculator's
// Print gate because NeoFeed's calculation moved after it was saved
// (D.resubmitDue). Until then the row read ✓ LOGGED like any other, and the ward
// learned of the hold only when Print refused. The title names the day and what
// to do: a revision of an order with TPN, or one that stops it, is phoned to the
// TPN room (Pp, 2026-11-03: "โทรด้วย").
const TRIAL_RESUBMIT = "order นี้แค่ลองคำนวณไว้ ยังไม่ถึงห้อง TPN เปิดตรวจแล้วกด Submit ใหม่";
const RESUBMIT_HOW = "หมอเปิด order ดูตัวเลขที่เปลี่ยน กด Submit ใหม่";
const resubmitHowFor = (entry) =>
  RESUBMIT_HOW + (D_R.isTrialOrder(entry) ? "" : D_R.orderHadTpn(entry) || D_R.orderCancelsTpn(entry) ? " แล้วโทรบอกห้อง TPN" : "");
function ResubmitTag({ p, entries, today }) {
  if (!isActivePatient(p)) return null;
  // A trial from a ward of สก., now on NICU or SCN: the TPN room has not got it (D.isTrialOrder).
  const trial = !D_R.trialWard(p) && [today, D_R.addDaysToDateStr(today, 1)].some(d => todaysOrders(entries, d).some(D_R.isTrialOrder));
  if (trial) return <span className="log-badge is-resubmit" title={TRIAL_RESUBMIT}>ต้อง Submit ใหม่</span>;
  const due = D_R.resubmitDue(entries, today);
  if (!due || D_R.isTrialOrder(due.entry)) return null;
  return <span className="log-badge is-resubmit"
    title={`order ${due.tomorrow ? "พรุ่งนี้" : "วันนี้"}บันทึกไว้ก่อน NeoFeed ปรับการคำนวณ ยังพิมพ์ไม่ได้ · ${resubmitHowFor(due.entry)}`}>ต้อง Submit ใหม่</span>;
}

// Today's submitted orders for one ward, for printing only (Pp, 2026-10-12:
// "มีแค่แดชบอร์ดรายชื่อผู้ป่วย … ของแต่ละวอร์ดในวันนั้น เพื่อปริ้นอย่างเดียว").
// Reached from the ward gate's Print order button. A tap opens that order in
// the calculator and goes straight to its print preview — the same path, the
// same Print gate (calculator.jsx `printable`) and the same preview as
// pressing Print order inside — so the Calculator decides what may print. The
// list decides one thing itself: a No TPN order with nothing to print (not the
// day its TPN stopped, not cancelling a TPN order of the same day, oral orders
// or not; D.orderPrints) is listed but not opened.
//
// Listed: active infants of the ward whose order for `today` is Submitted
// (the Logged today set). A draft never prints, so it is not listed. Those
// not listed are counted under the list, one tap from the ward's own Needs
// entry view, so a short list never reads as the whole ward.
//
// An order whose row still carries its optimistic tmp_ id is shown but not
// opened (UP-C9, as log.jsx does). Two submitted orders on one day should not
// exist (the duplicate-date guard); if they do, the row opens the patient's
// Dashboard to choose, rather than this list guessing which one is the order.
const isPendingRow = (e) => /^(local_)?tmp_/.test(String(e?.entryId || ""));
function todaysOrders(entries, today) {
  return D_R.finalEntries(entries).filter(e => D_R.normalizeDateStr(e.ts) === today);
}
// The one order a tap on this infant's row opens straight to print, or null:
// an active infant of `ward` whose only Submitted order for `today` is saved
// (no tmp_ id). Print ทั้งหมด builds its queue with it, and app.jsx asks it
// again before opening each queued order: a run takes minutes, and a sync in
// it can discharge or move the infant, or add a second order (Vera, 2026-10-28).
function wardPrintableOrder(p, entries, ward, today) {
  if (!p || !isActivePatient(p) || D_R.patientWard(p) !== ward) return null;
  const orders = todaysOrders(entries, today);
  // A No TPN order prints only the day its TPN stopped, or when it cancels a TPN
  // order of the same day (Pp, 2026-11-01, 2026-12-19; D.orderPrints).
  // An order held for a new Submit is left out (Pp, 2026-11-17): the Print gate
  // would only hold it back mid-run, and its row says what to do instead.
  return orders.length === 1 && !isPendingRow(orders[0]) && !D_R.isTrialOrder(orders[0])
    && D_R.orderPrints(orders[0], D_R.previousFinalEntry(entries, today))
    && !D_R.orderHeldForResubmit(orders[0]) ? orders[0] : null;
}

// What one order's printed sheet is drawn from: the infant's record and every
// row of its log, as the calculator that rendered it was given them (app.jsx
// CalculatorView). A copy waiting in Print ทั้งหมด's job prints only while
// this is unchanged (Vera, 2026-11-06, BLOCK): a correction to the record keeps
// the entry id yet can move the dosing weight (a birth weight above the current
// weight, UP-C2), the name or the bed on the sheet, and a revised earlier order
// moves the sheet's "changes since" — any of them leaves the job, and the
// order is opened again from the list.
function printSheetBasis(p, entries) {
  try { return p ? JSON.stringify([p, entries || []]) : ""; } catch { return ""; }
}

// Print ทั้งหมด's one print job (Pp, 2026-11-06: "ถ้ากดปริ้นท์ทั้งหมดแล้วไม่ต้อง
// เข้ามากดทีละคนอีกได้ไหม ให้ปริ้นออกมาเลย"). `batch` is the finished run
// (app.jsx printBatch): a copy of each order's sheet, taken from its own
// calculator through the Print gate and the edit lock (app.jsx CalculatorView
// captureSheet), and every order held back, with why. The copies print one
// after another, one A4 page each, in the list's bed order.
// Every order made it: the print dialog opens by itself, once per run. Any held
// back: the page names them first, and the nurse prints the rest with one tap,
// so no one takes the stack to pharmacy thinking it is the whole ward.
//
// A job can wait on screen for its tap, so a copy is printed only while it is
// still the infant's order now (Vera, 2026-11-06, BLOCK): each is asked the
// list's rule again (wardPrintableOrder) against the log as it is at every
// render and again at the tap. One revised, deleted, moved or discharged since
// it was copied leaves the job, named as changed, and so does one whose
// infant's record or log changed in any way since (printSheetBasis). Past the
// day the job was made, nothing in it prints: back to the list to start again.
function WardPrintBatch({ batch, patients = [], log = {}, onBack }) {
  const wardName = wardTitle(batch.ward);
  const sheetsRef = React.useRef(null);
  const today = D_R.useTodayLocal();
  const stillOrder = ({ item, basis }, day) => {
    const p = patients.find(x => x.sessionId === item.sessionId);
    const order = wardPrintableOrder(p, log[item.sessionId], batch.ward, day);
    return !!order && order.entryId === item.entryId && !!basis && basis === printSheetBasis(p, log[item.sessionId] || []);
  };
  const dayOver = today !== batch.day;
  const fresh = dayOver ? [] : batch.sheets.filter(s => stillOrder(s, today));
  const changed = dayOver ? [] : batch.sheets.filter(s => !fresh.includes(s));
  const freshKey = fresh.map(({ item }) => item.entryId).join("|");
  // Why the last tap printed nothing, when it did not.
  const [refused, setRefused] = React.useState("");
  // The copies are DOM nodes, not React elements: each is exactly what its
  // calculator rendered. They go into the host as they are, never re-parsed,
  // and only those still the order now.
  React.useEffect(() => {
    const host = sheetsRef.current;
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    fresh.forEach(({ sheet }) => host.appendChild(sheet));
    return () => { while (host.firstChild) host.removeChild(host.firstChild); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch, freshKey]);
  const n = fresh.length;
  // Asked again at the tap, with the clock as it is then: the day can turn
  // between the last render and the tap.
  const print = () => {
    const now = D_R.todayLocal();
    if (now !== batch.day) { setRefused("day"); return; }
    const host = sheetsRef.current;
    const inHost = host ? [...host.children].map(el => el.getAttribute("data-entry-id")).join("|") : "";
    const nowKey = batch.sheets.filter(s => stillOrder(s, now)).map(({ item }) => item.entryId).join("|");
    if (!host || inHost !== nowKey || !nowKey) { setRefused("changed"); return; }
    setRefused("");
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };
  const autoPrinted = React.useRef(null);
  React.useEffect(() => {
    if (n === 0 || dayOver || changed.length > 0 || batch.skipped.length > 0 || autoPrinted.current === batch.token) return;
    autoPrinted.current = batch.token;
    print();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch]);
  const held = [...batch.skipped, ...changed.map(({ item }) => ({ item, reason: "เปลี่ยนไปหลังเตรียมชุดพิมพ์ (ใบสั่งหรือข้อมูลผู้ป่วยถูกแก้ไข ลบ ย้าย หรือจำหน่าย)" }))];
  const dayOverNow = dayOver || refused === "day";

  return (
    <>
      <div className="page-head print-head" style={{ marginBottom: 12 }}>
        <div style={{ minWidth: 0 }}>
          <h1>Print ทั้งหมด · {wardName}</h1>
          <div className="sub">
            พร้อมพิมพ์ <span className="num">{dayOverNow ? 0 : n}</span> จาก <span className="num">{batch.total}</span> ใบ
            {!dayOverNow && held.length > 0 && <> · ข้าม <span className="num">{held.length}</span> ใบ</>}
          </div>
          <button className="btn" onClick={onBack} style={{ fontSize: 12.5, marginTop: 10 }}>← กลับไปรายการ</button>
        </div>
        {n > 0 && !dayOverNow && (
          <button type="button" className="btn primary print-all print-batch-go" onClick={print}
            aria-label={`พิมพ์ ${n} ใบในครั้งเดียว`}>
            <Icon name="pdf" size={14} color="#fff" /> พิมพ์ <span className="num">{n}</span> ใบ
          </button>
        )}
      </div>

      <PrinterHelp />

      <div className="card print-batch-summary" style={{ padding: "12px 14px", maxWidth: 760 }}>
        {dayOverNow ? (
          <div className="print-batch-skipped" role="alert">
            วันเปลี่ยนแล้ว — ชุดพิมพ์นี้เป็นใบสั่งของ {window.NEOFEED_FMT_DATE?.(batch.day) || batch.day} จึงไม่พิมพ์
            กลับไปรายการแล้วกด Print ทั้งหมดใหม่
          </div>
        ) : <>
        {refused === "changed" && (
          <div className="print-batch-skipped" role="alert">รายการเปลี่ยนขณะกดพิมพ์ — ตรวจสอบรายการด้านล่างแล้วกดพิมพ์อีกครั้ง</div>
        )}
        {held.length > 0 && (
          <div className="print-batch-skipped" role="alert">
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              ไม่ได้อยู่ในชุดพิมพ์นี้ <span className="num">{held.length}</span> ใบ — เปิดจากรายการเพื่อตรวจสอบและพิมพ์ทีละใบ
            </div>
            <ul>
              {held.map(({ item, reason }) => (
                <li key={item.entryId}><strong>{item.label || "ใบสั่ง"}</strong> — {reason}</li>
              ))}
            </ul>
          </div>
        )}
        {n > 0 ? (
          <ul className="print-batch-list">
            {fresh.map(({ item }) => <li key={item.entryId}>✓ {item.label || "ใบสั่ง"}</li>)}
          </ul>
        ) : (
          <div style={{ fontSize: 13, color: "var(--ink-3)" }}>ไม่มีใบที่พิมพ์ได้ในชุดนี้</div>
        )}
        {n > 0 && (
          <div style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 8 }}>
            แพทย์ตรวจและลงนามในแต่ละใบก่อนส่งห้องยา
          </div>
        )}
        </>}
      </div>

      {/* The sheets themselves: never on screen, the only thing printed. */}
      <div className="print-batch" ref={sheetsRef} />
    </>
  );
}

// The ward printer, and how a phone reaches it (Pp, 2026-12-18: "เริ่มทำด้วยวิธีที่ 1
// Wi-Fi Direct ให้มีตัวเลือกอยู่ในแอปได้เลย"). A web page cannot join a Wi-Fi network or talk
// to a printer, so this only tells the user the steps; the print itself is the existing
// window.print() and the phone's own print sheet (AirPrint / Mopria). The Wi-Fi Direct
// password is NOT here: this repo is public, so the card sends people to the sticker on the
// printer. Printed on paper: never (it sits outside #print-form, so print.css hides it).
const WARD_PRINTER = {
  model: "HP Color LaserJet Pro MFP M479fnw",
  ssidHint: "HP216726",
};
// How the card walks a phone user to the ward printer (Pp, 2026-12-18: "ทำให้กด Next ต่อไปเลย").
// Three taps, one instruction on screen at a time. What a page cannot do for them: join a
// Wi-Fi network, choose the printer or pick the paper (the phone's own print sheet does that).
// `onPrint`, when the page has one print button (the Calculator), is the last step's button.
function PrinterHelp({ onPrint = null }) {
  const [open, setOpen] = React.useState(false);
  const [n, setN] = React.useState(0);
  const body = { margin: "8px 0 10px", fontSize: 14, lineHeight: 1.65 };
  const steps = [
    {
      title: "1 เปิดใบสั่งไว้ก่อน",
      body: <>เปิดใบสั่งที่จะพิมพ์ไว้ก่อน (บันทึกแล้ว ตรวจแล้ว) แล้วกด <strong>Next</strong> เพราะพอต่อ Wi-Fi เครื่องพิมพ์ มือถืออาจใช้ Wi-Fi ของ ward ไม่ได้</>,
    },
    {
      title: "2 ต่อ Wi-Fi เครื่องพิมพ์",
      body: <>
        เปิด<strong>กล้องมือถือ</strong> (ไม่ต้องสแกนในแอปนี้) สแกน <strong>QR ที่ติดบนเครื่องพิมพ์</strong> แล้วกดเชื่อมต่อ
        <div style={{ color: "var(--ink-3)", marginTop: 6, fontSize: 13 }}>
          ถ้าไม่มี QR ให้เข้าเมนู Wi-Fi แล้วเลือกเครือข่ายที่ขึ้นต้นด้วย <strong className="num">DIRECT</strong> และมี{" "}
          <strong className="num">{WARD_PRINTER.ssidHint}</strong> รหัสอยู่ที่สติกเกอร์บนเครื่อง ถ้ามือถือเตือนว่าไม่มีอินเทอร์เน็ต ให้กดอยู่ต่อ
        </div>
      </>,
    },
    {
      title: "3 เปิดหน้าพิมพ์",
      body: <>
        กดปุ่มด้านล่าง พอหน้าพิมพ์ของมือถือขึ้นมา ให้
        <ol style={{ margin: "6px 0 0", paddingLeft: 20 }}>
          <li>เลือกเครื่อง <strong>HP Color LaserJet…</strong></li>
          <li>เปลี่ยน Paper size เป็น <strong>A4</strong> (Android มักขึ้น Letter)</li>
          <li>เช็กในตัวอย่างว่าได้ 1 หน้า แล้วกดพิมพ์</li>
        </ol>
        <div style={{ color: "var(--ink-3)", marginTop: 6, fontSize: 13 }}>
          ใช้ Safari หรือ Chrome ไม่ใช่เบราว์เซอร์ในแอป LINE พิมพ์เสร็จแล้วต่อ Wi-Fi เดิมกลับ
        </div>
      </>,
    },
  ];
  const last = n === steps.length - 1;
  const close = () => { setOpen(false); setN(0); };
  if (!open) {
    return (
      <div className="printer-help" style={{ margin: "0 0 12px", maxWidth: 760, display: "flex", gap: 8, flexWrap: "wrap" }}>
        {onPrint && <button type="button" className="btn primary" style={{ minHeight: 44 }} onClick={onPrint}>
          <Icon name="pdf" size={14} color="#fff" /> เปิดหน้าพิมพ์
        </button>}
        <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => setOpen(true)}>
          <Icon name="pdf" size={14} /> พิมพ์จากมือถือ สแกน QR ต่อเครื่องพิมพ์ ward
        </button>
      </div>
    );
  }
  return (
    <div className="printer-help card" role="group" aria-label="ต่อเครื่องพิมพ์ ward"
      style={{ padding: "12px 14px", margin: "0 0 12px", maxWidth: 760 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <strong>{steps[n].title}</strong>
        <span className="num" style={{ color: "var(--ink-3)", fontSize: 12.5 }}>{n + 1} / {steps.length}</span>
      </div>
      <div style={body}>{steps[n].body}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {n > 0 && <button type="button" className="btn" style={{ minHeight: 44 }} onClick={() => setN(n - 1)}>← กลับ</button>}
        {!last && <button type="button" className="btn primary" style={{ minHeight: 44 }} onClick={() => setN(n + 1)}>Next →</button>}
        {last && onPrint && <button type="button" className="btn primary" style={{ minHeight: 44 }} onClick={onPrint}>
          <Icon name="pdf" size={14} color="#fff" /> เปิดหน้าพิมพ์
        </button>}
        {last && !onPrint && <span style={{ alignSelf: "center", fontSize: 13, color: "var(--ink-3)" }}>
          กดปุ่ม Print ในหน้านี้ได้เลย
        </span>}
        <button type="button" className="btn" style={{ minHeight: 44, marginLeft: "auto" }} onClick={close}>ปิด</button>
      </div>
    </div>
  );
}

function WardPrintList({ patients, log, today, ward, onBack, onPrint, onPrintAll, onOpenPatient, onShowNeeds }) {
  const wardName = wardTitle(ward);
  const active = patients.filter(p => isActivePatient(p) && D_R.patientWard(p) === ward).sort(bedSort);
  const rows = active
    .map(p => ({ p, orders: todaysOrders(log[p.sessionId], today) }))
    .filter(r => r.orders.length > 0);
  // Those the ward's Needs entry list shows (D.needsEntryOn). A No TPN infant
  // inside its 3 days, with no draft started today, is not listed and not
  // waiting: nothing is due today.
  const waiting = active.filter(p => D_R.entryAskedOf(p, log[p.sessionId], today)).length;
  // The rest of those not listed: No TPN, nothing due until their 3 days are
  // up. Named under the list so Submitted + waiting + these = the header's
  // "จาก N ราย" (Vera, 2026-11-14).
  // An older child has no order here and is asked for none (D.entryAskedOf). Counted by name: left in the
  // remainder it read as a No TPN infant, which nobody recorded (Vera, 2026-12-29).
  const olderNoOrder = active.filter(p => D_R.isOlderChild(p) && !rows.some(r => r.p === p)).length;
  const notDue = active.length - rows.length - waiting - olderNoOrder;
  // Print ทั้งหมด (Pp, 2026-10-28: "ให้หน้านี้ ทางขวาบนมีปุ่ม ปรินท์ทั้งหมด"):
  // every row a tap would open straight to print, in the list's bed order.
  // App opens them one at a time, each as a tap on its row would (app.jsx
  // printQueue), so each still passes the calculator's Print gate and the edit
  // lock, and prints them all as one job at the end (WardPrintBatch). A row
  // still saving, or a day with two orders, is left out: a tap on it does not
  // print either (wardPrintableOrder). The label names the infant on the run's
  // bar and its summary as the row does: bed (รอเตียง when parked, as BedChip
  // says), name and twin label.
  const printable = rows.flatMap(({ p }) => {
    const order = wardPrintableOrder(p, log[p.sessionId], ward, today);
    return order ? [{ sessionId: p.sessionId, entryId: order.entryId,
      label: [D_R.isParked(p) ? "รอเตียง" : D_R.bedLabelOf(p.currentBed || D_R.lastBed(p)), D_R.patientName(p),
        p.twinSuffix && multiplesLabel(p)].filter(Boolean).join(" ") }] : [];
  });
  // Which of them Print sends (Pp, 2026-10-28, second ask: "ให้สามารถมีปุ่ม
  // ซีเล็กเป็น คน ๆ ไปได้หรือซีเล็กออลก็ได้"): a tick per row, and เลือกทั้งหมด.
  // null is every one, the state the list opens in and the one เลือกทั้งหมด
  // returns to, so an order submitted while the list is open joins it. Once a
  // row is ticked or unticked it is the set of entry ids chosen, and an order
  // no longer printable drops out of it on its own. Kept here, not in App: the
  // list unmounts while an order is open, and comes back with every one ticked.
  const [picked, setPicked] = React.useState(null);
  const isPicked = (item) => picked === null || picked.has(item.entryId);
  const queue = printable.filter(isPicked);
  const allPicked = queue.length === printable.length;
  const togglePick = (item) => {
    const next = new Set(picked === null ? printable.map(i => i.entryId) : picked);
    if (next.has(item.entryId)) next.delete(item.entryId); else next.add(item.entryId);
    setPicked(next);
  };
  const pickable = !!onPrintAll && printable.length > 0;
  const itemFor = new Map(printable.map(i => [i.sessionId, i]));
  const printWhat = allPicked ? "Print ทั้งหมด" : "Print ที่เลือก";

  return (
    <>
      <div className="page-head print-head" style={{ marginBottom: 12 }}>
        <div style={{ minWidth: 0 }}>
          <h1>Print order · {wardName}</h1>
          <div className="sub">
            {window.NEOFEED_FMT_DATE?.(today) || today} · Submit แล้ว{" "}
            <span className="num">{rows.length}</span> จาก <span className="num">{active.length}</span> ราย
          </div>
          <button className="btn" onClick={onBack} style={{ fontSize: 12.5, marginTop: 10 }}>← กลับ</button>
        </div>
        {onPrintAll && rows.length > 0 && (
          <button type="button" className="btn primary print-all" disabled={queue.length === 0}
            onClick={() => onPrintAll(queue)}
            aria-label={`${printWhat} ${queue.length} ใบ — พิมพ์ครั้งเดียวตามลำดับเตียง`}>
            <Icon name="pdf" size={14} color="#fff" /> {printWhat} <span className="num">({queue.length})</span>
          </button>
        )}
      </div>

      <PrinterHelp />

      <div className="print-list">
        {pickable && (
          <label className="print-pick-all">
            <input type="checkbox" checked={allPicked}
              ref={el => { if (el) el.indeterminate = queue.length > 0 && !allPicked; }}
              onChange={() => setPicked(allPicked ? new Set() : null)} />
            เลือกทั้งหมด
            <span className="print-pick-n">เลือกแล้ว <span className="num">{queue.length}</span> จาก <span className="num">{printable.length}</span> ใบ</span>
          </label>
        )}
        {rows.map(({ p, orders }) => {
          const one = orders.length === 1 ? orders[0] : null;
          const pending = !!one && isPendingRow(one);
          // Submitted with "No TPN" and nothing to print: not the day its TPN
          // stopped, and no TPN order of the day to cancel, oral orders or not
          // (Pp, 2026-11-01, 2026-12-19; D.orderPrints).
          const noTpn = !!one && !pending && !D_R.orderPrints(one, D_R.previousFinalEntry(log[p.sessionId], today));
          // Held until a doctor Submits it again (D.orderHeldForResubmit; Pp,
          // 2026-11-17): the row says so and why, its button opens the order, where
          // the Calculator lists the figures that moved, and Print ทั้งหมด leaves it
          // out (wardPrintableOrder).
          // A trial never prints (D.isTrialOrder); on NICU or SCN it waits for a Submit there.
          const trial = !!one && !pending && D_R.isTrialOrder(one) && D_R.trialWard(p);
          const trialMoved = !!one && !pending && D_R.isTrialOrder(one) && !trial;
          const resub = trialMoved || !!one && !pending && !noTpn && !trial && D_R.orderHeldForResubmit(one);
          const open = pending || trial || (noTpn && !trialMoved) ? null : one ? () => onPrint(p.sessionId, one.entryId) : () => onOpenPatient(p.sessionId);
          const action = pending ? "กำลังบันทึก…" : trial ? "ลองคำนวณ พิมพ์ไม่ได้" : noTpn && !trialMoved ? "No TPN — ไม่ต้องพิมพ์" : resub ? "เปิด order เพื่อ Submit ใหม่" : one ? "Print order" : `${orders.length} ใบสั่งวันนี้ — เลือกใน Dashboard`;
          const item = itemFor.get(p.sessionId);
          // The tick sits beside the card, not in it: the card is itself a
          // button (rowA11y), and a control inside a control is not reachable
          // as one. A row that cannot print keeps the column, empty.
          return (
            <div key={p.sessionId} className="print-item">
            {pickable && (item ? (
              <label className="print-pick">
                <input type="checkbox" checked={isPicked(item)} onChange={() => togglePick(item)}
                  aria-label={`เลือก ${item.label}`} />
              </label>
            ) : <span className="print-pick" aria-hidden="true" />)}
            <div className={"print-row" + (pending ? " is-pending" : "")}
                 onClick={open || undefined}
                 {...(open ? rowA11y(open) : {})}
                 aria-label={`${action} ${D_R.patientName(p) || ""}`.trim()}>
              <div className="pr-who">
                <BedChip p={p} />
                <span className="pr-name">{D_R.patientName(p) || "—"}<TestTag p={p} /></span>
                {p.twinSuffix && <span className="chip" style={{ fontSize: 11, fontWeight: 700 }}>{multiplesLabel(p)}</span>}
                <span className="pr-dol">DOL {D_R.liveDol(p)}</span>
                {resub
                  ? <span className="log-badge is-resubmit">ต้อง Submit ใหม่</span>
                  : <span className="log-badge is-logged">✓ SUBMITTED</span>}
                {trialMoved && <span className="pr-resub-note">{TRIAL_RESUBMIT}</span>}
                {resub && !trialMoved && <span className="pr-resub-note">NeoFeed ปรับการคำนวณหลังบันทึก order นี้ ยังพิมพ์ไม่ได้ · {resubmitHowFor(one)}</span>}
              </div>
              <button type="button" className={"btn sm" + (one && !pending && !noTpn && !resub && !trial ? " primary" : "")} disabled={!open}
                tabIndex={-1} onClick={e => { e.stopPropagation(); open?.(); }}>
                {one && !pending && !noTpn && !resub && !trial && <Icon name="pdf" size={12} color="#fff" />} {action}
                {open && <Icon name="arrow" size={11} color={one && !resub ? "#fff" : undefined} />}
              </button>
            </div>
            </div>
          );
        })}

        {rows.length === 0 && (
          <div style={{ padding: "40px 16px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>
            {active.length === 0 ? `ยังไม่มีผู้ป่วยใน ${wardName}` : `ยังไม่มีใบสั่งที่ Submit วันนี้ใน ${wardName}`}
          </div>
        )}

        {(waiting > 0 || notDue > 0 || olderNoOrder > 0) && (
          <div className="print-waiting">
            <span>
              {waiting > 0 && <>ยังไม่ Submit <span className="num">{waiting}</span> ราย — ไม่อยู่ในรายการพิมพ์</>}
              {waiting > 0 && notDue > 0 && " · "}
              {notDue > 0 && <>No TPN ยังไม่ถึงวันลงนม <span className="num">{notDue}</span> ราย</>}
              {(waiting > 0 || notDue > 0) && olderNoOrder > 0 && " · "}
              {olderNoOrder > 0 && <>เด็กโต <span className="num">{olderNoOrder}</span> ราย สั่ง TPN ในแอปยังไม่ได้</>}
            </span>
            {waiting > 0 && <button type="button" className="btn sm" onClick={onShowNeeds}>ดูรายชื่อ Needs entry →</button>}
          </div>
        )}
      </div>
    </>
  );
}

// A search that found no active infant in the open ward. It says what was
// searched and where, and when another ward has a match it offers that ward in
// one tap, query kept — an infant moved to SCN overnight is not lost behind a
// bare "ไม่พบ" (the case the 2026-09-15 unit-wide search existed for).
function SearchMiss({ query, wardName, elsewhere, onWardChange }) {
  return (
    <div className="search-miss">
      <div>ไม่พบ “{query}” ใน {wardName}</div>
      {elsewhere.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 12 }}>
          {elsewhere.map(x => (
            <button key={x.ward} type="button" className="btn sm" onClick={() => onWardChange?.(x.ward)}>
              พบใน {wardTitle(x.ward)} {x.n} ราย · ไปดู →
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Yesterday's Need Entry is not complete (D.entryLockGaps; Pp, 2026-12-25): who is
// missing, a tap to each one's order for yesterday, and a reason box for an urgent
// case. `what` is the thing being held. In the page, not window.prompt, which
// iPhone Safari on the ward does not open. A nurse who writes no orders gets the
// names without the taps (no onOpen).
function EntryLockNotice({ gaps, log = {}, ward, what, onOpen, onSkip, onSync, syncing = false }) {
  const [reason, setReason] = React.useState("");
  const yesterday = D_R.addDaysToDateStr(D_R.todayLocal(), -1);
  const given = reason.trim();
  return (
    <div className="entry-lock" role="alert" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12, fontSize: 14, lineHeight: 1.55 }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: 16, color: "var(--crit)" }}>ลง Need Entry ของเมื่อวานให้ครบก่อน</div>
        <div>{ward} ยังมี {gaps.length} ราย ที่ยังไม่ได้ลงของวันที่ {window.NEOFEED_FMT_DATE?.(yesterday) || yesterday} ต้องลงครบก่อนถึงจะ{what}ได้</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[...gaps].sort(bedSort).map(p => {
          const label = `${D_R.bedLabelOf(p.currentBed) || "รอเตียง"} · ${D_R.patientName(p) || p.sessionId}`;
          const draft = D_R.hasDraftOnDate(log[p.sessionId], yesterday);
          const text = <><span>{label}</span>{draft && <span className="chip warn">มีร่าง ยังไม่ Submit</span>}</>;
          return onOpen ? (
            <button key={p.sessionId} type="button" className="btn" onClick={() => onOpen(p.sessionId, yesterday)}
              style={{ minHeight: 44, justifyContent: "space-between", width: "100%", gap: 8 }}>
              <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>{text}</span>
              <span style={{ color: "var(--brand)", whiteSpace: "nowrap" }}>ลงของเมื่อวาน</span>
            </button>
          ) : <div key={p.sessionId} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>{text}</div>;
        })}
      </div>
      {!onOpen && <div>แจ้งแพทย์ให้ลงของเมื่อวาน</div>}
      {onSync && (
        <button type="button" className="btn" style={{ minHeight: 44, alignSelf: "flex-start" }} disabled={syncing} onClick={onSync}>
          {syncing ? "กำลัง Sync…" : "เพิ่งลงจากเครื่องอื่น กด Sync"}
        </button>
      )}
      <div style={{ borderTop: "1px solid var(--line-2)", paddingTop: 12 }}>
        <label htmlFor="entry-lock-reason" style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>
          ถ้าเป็นเคสด่วน ใส่เหตุผลแล้วทำต่อได้เลย
          <span style={{ display: "block", fontWeight: 400, fontSize: 12.5, color: "var(--ink-3)" }}>เก็บไว้กับคำสั่ง ไม่พิมพ์ลงใบสั่ง ห้ามใส่ชื่อหรือ HN</span>
        </label>
        <textarea id="entry-lock-reason" rows={2} maxLength={200} value={reason} onChange={e => setReason(e.target.value)}
          placeholder="เช่น เพิ่ง admit ต้องสั่ง TPN ให้ทันวันนี้"
          style={{ width: "100%", boxSizing: "border-box", fontSize: 16 }} />
        <button type="button" className="btn" style={{ minHeight: 44, marginTop: 8 }} disabled={!given}
          onClick={() => onSkip({ reason: given, day: D_R.todayLocal(), at: new Date().toISOString() })}>ทำต่อ</button>
      </div>
    </div>
  );
}

function PatientRegistry({ patients, activeId, role, log = {}, ward, onWardChange, onSelect, onAdd, onEdit, onDelete, mergeBaseFor,
  printWard, onPrintWard, onPrintOrder, onPrintAll, onOpenWardTpn, wards = null,
  onOpenEntryDay, onSync, syncing = false, userEmail = "" }) {
  const [filter, setFilter]         = React.useState("");
  // Which stats tile the list is narrowed to: null (every active infant),
  // "logged" or "needs" (Pp, 2026-10-12: tap Active / Logged today / Needs
  // entry to see who is in it — who still needs an entry, who is done and
  // can be printed). Active is the "show all" tile.
  const [statFilter, setStatFilter] = React.useState(null);
  const [showAdd, setShowAdd]       = React.useState(false);
  // New session while yesterday's Need Entry is open (EntryLockNotice): the notice,
  // then the reason given in it, which goes with the registration.
  const [showLock, setShowLock]     = React.useState(false);
  const [entrySkip, setEntrySkip]   = React.useState(null);
  const [editPatient, setEditPatient]       = React.useState(null);
  const [transferPatient, setTransferPatient] = React.useState(null);
  const [statusPatient, setStatusPatient]     = React.useState(null);
  const [showArchived, setShowArchived]     = React.useState(false);
  // On a phone the archive opens at the foot of the screen, where the
  // Calculator button floats, and the first archived card's status chip came
  // up under it (its Edit under the bottom nav): a tap there opened the quick
  // calc instead of the Status dialog (Pp, 2026-10-28: "แก้ในคอมได้ แต่กดใน
  // mobile ไม่ได้"). Opening it scrolls its toggle to the top of the list, so
  // the cards are in the open. The ref is on the phone list's archive, which
  // is display:none from tablet width up, where scrollIntoView does nothing;
  // the table needs no help. jsdom, which most harnesses mount, has none.
  const phoneArchiveRef = React.useRef(null);
  React.useEffect(() => {
    const el = phoneArchiveRef.current;
    if (showArchived && el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
  }, [showArchived]);
  // The one way into each dialog from the list. The bed chip and the ⇄
  // button both call openTransfer, so the two can never open different
  // things (Pp, 2026-10-28: "ให้เช็คว่าทุกอย่างดึงมาจากจุดเดียวกัน").
  const openTransfer = (p) => setTransferPatient(p);
  const openStatus   = (p) => setStatusPatient(p);

  // Live local date: re-renders this view when the day rolls over, so the
  // stats strip, the per-patient LOGGED / NEEDS ENTRY badges and the 7-day
  // discharged auto-hide all re-evaluate on their own at midnight instead of
  // holding yesterday's answer until someone reloads the tab.
  const today = D_R.useTodayLocal();
  // Back to the gate by any route (← เปลี่ยน ward, or the phone's Back,
  // app.jsx goBack): the search and the tile belong to the ward they were
  // set in, and carried to the next ward they would narrow its list unseen.
  React.useEffect(() => { if (!ward) { setFilter(""); setStatFilter(null); } }, [ward]);

  // The ward print list, or (no ward chosen yet) the gate, IS this view.
  // Every hook this component calls is above these lines (the useStates,
  // useTodayLocal and the ward-reset effect), so the early returns can't
  // change the hook call order between renders. The print list is offered only when App can open an
  // order to print (onPrintOrder).
  if (printWard && onPrintOrder) return (
    <WardPrintList patients={patients} log={log} today={today} ward={printWard}
      onBack={() => onPrintWard?.(null)}
      onPrint={onPrintOrder}
      onPrintAll={onPrintAll}
      onOpenPatient={onSelect}
      onShowNeeds={() => { setFilter(""); setStatFilter("needs"); onPrintWard?.(null); onWardChange?.(printWard); }} />
  );
  if (!ward) return <WardGate patients={patients} log={log} today={today} wards={wards} userEmail={userEmail}
    onPick={(w) => { setStatFilter(null); onWardChange?.(w); }}
    onPrintList={onPrintOrder ? onPrintWard : undefined} />;

  const q = filter.trim();
  const wardName = wardTitle(ward);
  const lockGaps = D_R.entryLockGaps(patients, log, ward, today);
  const openAdd = (skip) => { setShowLock(false); setEntrySkip(skip); setShowAdd(true); };
  // The ward this screen is about. Every count, badge and stat below is
  // scoped to it — except the bed-occupancy maps the modals build, which take
  // the full census (a bed is occupied by whoever is in it, ward gate or
  // not).
  const wardPatients = patients.filter(p => D_R.patientWard(p) === ward);
  // **A search looks in the open ward only** (Pp, 2026-09-25: "ช่องค้นหา
  // เอาวอร์ดออก เพราะแยกตั้งแต่ต้นแล้ว"). From 2026-09-15 it searched the whole
  // unit and mixed the other ward's infants into this ward's list; the ward is
  // picked once, at the gate, and the list answers for that ward. The
  // 2026-09-15 reason still holds for the one case it was about: a search
  // that finds NOBODY here says which other ward has a match, one tap away
  // (SearchMiss), rather than a bare "ไม่พบ" for an infant the app can see.
  //
  // D_R.searchPatients is the one search (the topbar switcher uses it too):
  // first name or surname, whole or begun, tone marks forgiven, an honorific
  // ignored, the keyboard left in English read as Thai; then bed, NeoFeed ID,
  // diagnosis. Best match first; browsing (empty box) keeps bed order.
  const byBed = [...wardPatients].sort(bedSort);
  const search = q ? D_R.searchPatients(byBed, q) : null;
  const sorted = search ? search.hits : byBed;
  const activeSorted   = sorted.filter(isActivePatient);
  // Today's Submitted orders in this ward — the Logged today tile, the badges
  // and the stats filter all read this one set.
  const loggedSet = new Set(
    wardPatients.filter(p => isActivePatient(p) && D_R.hasLogOnDate(log[p.sessionId], today)).map(p => p.sessionId)
  );
  // Who the ward is asked for an entry today: nothing Submitted today, and not
  // a No TPN infant inside its 3 days unless a draft was started today or its
  // order carries the feeds-below critical (D.needsEntryOn; Pp, 2026-11-14).
  // The Needs entry tile, its list and the NEEDS ENTRY badge read this one set.
  const needsSet = new Set(
    wardPatients.filter(p => isActivePatient(p) && D_R.entryAskedOf(p, log[p.sessionId], today)).map(p => p.sessionId)
  );
  // A draft today and no Submitted order today: the Draft tile, its list and
  // the DRAFT badge (Pp, 2026-11-14: the tile replaces Total sessions).
  const draftSet = new Set(
    wardPatients.filter(p => isActivePatient(p) && !loggedSet.has(p.sessionId)
      && D_R.hasDraftOnDate(log[p.sessionId], today)).map(p => p.sessionId)
  );
  // The list as the tiles narrow it. The search applies first, then the tile:
  // "Needs entry" with "สม" typed is the infants matching สม who need an entry.
  const shownActive = statFilter === "logged" ? activeSorted.filter(p => loggedSet.has(p.sessionId))
    : statFilter === "needs" ? activeSorted.filter(p => needsSet.has(p.sessionId))
    : statFilter === "draft" ? activeSorted.filter(p => draftSet.has(p.sessionId))
    : activeSorted;
  const STAT_FILTER_LABEL = { logged: "Logged today", needs: "Needs entry", draft: "Draft" };
  // Discharged/Transferred/Expired patients drop off the registry 7 days
  // after their statusDate — the name shouldn't linger on the dashboard
  // once the case is old news.
  //
  // A non-Active record with NO usable statusDate (archived before the field
  // existed, 2026-07-20, or a cell typed by hand) used to stay on the ward
  // list forever, "since we can't tell its age". Decided 2026-09-17: it counts
  // as older than the window and is hidden. The server no longer syncs those
  // records to ward devices at all, so showing one here only ever happened on
  // an admin device that has asked for the archive — and admins still reach
  // them there (the admin dashboard's archive switch, then Switch patient).
  // Active and blank-status patients are unaffected: they never reach this
  // filter.
  const ARCHIVE_VISIBLE_DAYS = 7;
  const daysSinceStatus = (p) => {
    if (!p.statusDate) return Infinity;
    const changed = new Date(p.statusDate + "T00:00:00");
    if (isNaN(changed)) return Infinity;
    return Math.floor((new Date(today + "T00:00:00") - changed) / 86400000);
  };
  const archivedSorted = sorted.filter(p =>
    !isActivePatient(p) && daysSinceStatus(p) <= ARCHIVE_VISIBLE_DAYS
  );

  // Summary stats — every count is over the *same* set (active patients).
  // Until 2026-11-14 logged + needs entry === active; since then a No TPN
  // infant inside its 3 days is in neither, so logged + needs entry can be
  // less than active, never more. Drafts are counted inside Needs entry too.
  // `hasLogOnDate` scans every entry rather than only the last one (a
  // back-filled past date is appended after today's, which used to make an
  // already-logged patient read as "needs entry") and normalizes `ts` first
  // (the sheet can return it as a Date object, never equal to a date string).
  const activePatients = wardPatients.filter(isActivePatient);
  const totalActive  = activePatients.length;
  const loggedToday  = loggedSet.size;
  const needsLog     = needsSet.size;
  const draftCount   = draftSet.size;

  // Asked only when this ward has no active match: which other ward does.
  // Active infants only — this is "they moved", not the archive.
  const elsewhere = q && activeSorted.length === 0
    ? [...D_R.WARDS.map(x => x.key), "other"].filter(w => w !== ward).map(w => ({
        ward: w,
        n: D_R.searchPatients(patients.filter(p => D_R.patientWard(p) === w && isActivePatient(p)), q).hits.length,
      })).filter(x => x.n > 0)
    : [];
  const miss = <SearchMiss query={q} wardName={wardName} elsewhere={elsewhere} onWardChange={onWardChange} />;

  return (
    <>
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <h1>{wardName}</h1>
          <div className="sub">{wardPatients.length} sessions · {totalActive} active</div>
        </div>
        {/* Clears the search too: it belongs to the ward it was typed in, and
            carried to the next ward it would hide that ward's list behind a
            query nobody can see being applied. */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {/* The ward's TPN page (Pp, 2026-11-14). The rail has it too; this
              is the way in on a phone, which has no rail. */}
          {onOpenWardTpn && (
            <button className="btn" onClick={onOpenWardTpn} style={{ fontSize: 12.5 }}>
              <Icon name="drop" size={14} /> TPN ทั้งหอ
            </button>
          )}
          <button className="btn" onClick={() => { setFilter(""); setStatFilter(null); onWardChange?.(null); }} style={{ fontSize: 12.5 }}>
            ← เปลี่ยน ward
          </button>
        </div>
      </div>

      {/* ── Stats strip ── Active, Needs entry, Draft and Logged today are
          buttons that narrow the list below to their infants (Pp, 2026-10-12);
          a second tap on the lit one, or a tap on Active, shows everyone again.
          Active sits next to Needs entry, on a phone too, where the strip
          wraps two by two (Pp, 2026-11-14: "เอา active กับ needs entry อยู่
          ติดกัน ... เพื่อให้กดเข้ามาดูง่าย"). Draft took the place of Total
          sessions the same day ("total session คิดว่าไม่จำเป็น ให้เปลี่ยนเป็น
          show draft แทน"); the line under the ward's name still counts the
          sessions. */}
      <div className="reg-stats" role="group" aria-label="กรองรายชื่อ">
        <button type="button" className="reg-stat s-brand"
          aria-pressed={statFilter === null} onClick={() => setStatFilter(null)}>
          <span className="reg-stat-val">{totalActive}</span>
          <span className="reg-stat-lbl">Active</span>
        </button>
        {/* A stat that is off normal has a shape ahead of the number, as well as
            the colour the number is drawn in: the 3px side stripe that was the
            only thing separating these four is gone (Hallmark audit
            2026-10-11, C1). A stat that is fine has none (Pp, 2026-10-11). The
            label under each already names the count. */}
        <button type="button"
          className={`reg-stat ${needsLog === 0 ? "" : needsLog <= 1 ? "s-warn" : "s-crit"}${statFilter === "needs" ? " is-on" : ""}`}
          aria-pressed={statFilter === "needs"} onClick={() => setStatFilter(f => f === "needs" ? null : "needs")}>
          <RegStatMark tone={needsLog === 0 ? null : needsLog <= 1 ? "warn" : "crit"} />
          <span className="reg-stat-val">{needsLog}</span>
          <span className="reg-stat-lbl">Needs entry</span>
        </button>
        {/* An unsubmitted draft is an order not yet in: amber, as its DRAFT
            badge. None is normal, so no shape. */}
        <button type="button"
          className={`reg-stat ${draftCount > 0 ? "s-warn" : ""}${statFilter === "draft" ? " is-on" : ""}`}
          aria-pressed={statFilter === "draft"} onClick={() => setStatFilter(f => f === "draft" ? null : "draft")}>
          <RegStatMark tone={draftCount > 0 ? "warn" : null} />
          <span className="reg-stat-val">{draftCount}</span>
          <span className="reg-stat-lbl">Draft</span>
        </button>
        {/* Every order due today is in when nothing needs an entry: a No TPN
            infant inside its 3 days has none due (D.needsEntryOn), so it is
            not "all logged" that turns this green. */}
        <button type="button"
          className={`reg-stat ${needsLog === 0 && totalActive > 0 ? "s-ok" : loggedToday > 0 ? "s-warn" : "s-crit"}${statFilter === "logged" ? " is-on" : ""}`}
          aria-pressed={statFilter === "logged"} onClick={() => setStatFilter(f => f === "logged" ? null : "logged")}>
          <RegStatMark tone={needsLog === 0 && totalActive > 0 ? "ok" : loggedToday > 0 ? "warn" : "crit"} />
          <span className="reg-stat-val">{loggedToday}</span>
          <span className="reg-stat-lbl">Logged today</span>
        </button>
      </div>

      {/* ── Filter bar ── */}
      <div className="reg-filter">
        <div className="reg-search">
          <div className="s-ico"><Icon name="search" size={14} /></div>
          {/* No autocomplete, autocorrect or spellcheck: a name is two
              letters, and a phone's keyboard "correcting" สม into a word, or
              a browser remembering what was searched on a shared ward
              workstation, is the opposite of what this box is for.
              The placeholder is Pp's wording (2026-10-01), bed first and
              short enough not to be cut off on a phone; the magnifier and
              aria-label already say it is a search. */}
          <input
            className="inp"
            lang="th"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label={`ค้นหาผู้ป่วยใน ${wardName}`}
            placeholder="เตียง / ชื่อ / นามสกุล"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            onKeyDown={e => { if (e.key === "Escape" && filter) { e.preventDefault(); setFilter(""); } }}
          />
          {filter && (
            <button type="button" className="s-clear" aria-label="ล้างคำค้นหา" onClick={() => setFilter("")}>
              <Icon name="x" size={14} />
            </button>
          )}
        </div>
        <button className="btn primary" style={{ whiteSpace: "nowrap" }} onClick={() => lockGaps.length ? setShowLock(true) : openAdd(null)}>
          <Icon name="plus" size={14} color="#fff" /> New session
        </button>
      </div>

      {/* What the search found, said once under the box — on a phone the first
          card can be below the fold. When the keyboard was left in English
          and the query was read as Thai, it says what it searched for. */}
      {q && activeSorted.length > 0 && (
        <div className="reg-search-note">
          พบ {activeSorted.length} รายใน {wardName}
          {search.thai && <> · ค้นเป็น “{search.thai}” (แป้นพิมพ์ภาษาไทย)</>}
        </div>
      )}

      {/* A narrowed list says so, with its way back, above the first card —
          a list missing infants with nothing saying why reads as the ward. */}
      {statFilter && (
        <div className="reg-filter-note" role="status">
          <span className="reg-filter-text">แสดงเฉพาะ <strong>{STAT_FILTER_LABEL[statFilter]}</strong> · <span className="num">{shownActive.length}</span> จาก <span className="num">{activeSorted.length}</span> ราย</span>
          <button type="button" className="btn sm reg-filter-all" onClick={() => setStatFilter(null)}>แสดงทั้งหมด</button>
        </div>
      )}

      {/* ─── Mobile: card list ─── */}
      <div className="patient-card-list">
        {shownActive.map(p => {
          // No fallback to the raw last array element: that element can be a
          // length/HC-only row (`w: null`), which turns Δ into `null - bw`
          // — a bogus −100% — instead of the honest "—" a null `last` gives.
          const last    = D_R.currentWeight(p, log[p.sessionId]) || null;
          const dol     = D_R.liveDol(p);
          const delta   = last ? last.w - p.bw : 0;
          const deltaPct = (delta / p.bw) * 100;
          const deltaColor = deltaPct < -10 ? "var(--crit)" : deltaPct < 0 ? "var(--warn-ink)" : "var(--ok)";
          const isActive  = p.sessionId === activeId;
          const entries   = D_R.finalEntries(log[p.sessionId]);
          const lastEntry = entries[entries.length - 1];
          const hasToday  = loggedSet.has(p.sessionId);
          const draftToday = draftSet.has(p.sessionId);
          const needsToday = needsSet.has(p.sessionId);
          const older = D_R.isOlderChild(p);

          return (
            <div key={p.sessionId}
                 className={"patient-mc" + (isActive ? " active" : "")}
                 onClick={() => onSelect(p.sessionId)}
                 {...rowA11y(() => onSelect(p.sessionId))}>

              {/* Row 1: name + DOL + status */}
              <div className="pmc-row pmc-head">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="pmc-name">{D_R.patientName(p) || "—"}<TestTag p={p} /></span>
                  {/* Twins share initials — without this, Twin A and Twin B
                      were two identical cards on the phones nurses use
                      (2026-09-11 review, F9; desktop table + picker had it). */}
                  {p.twinSuffix && <span className="pmc-twin chip" style={{ fontSize: 11, fontWeight: 700 }}>{multiplesLabel(p)}</span>}
                  {/* An older child has no DOL: its age is in the row below. */}
                  {!older && <span className="pmc-dol">DOL {dol}</span>}
                </div>
                <StatusChipButton p={p} onOpen={openStatus} />
              </div>

              {/* Row 2: bed + GA · BW. The bed is the ⇄ button too. */}
              <div className="pmc-row">
                <BedChipButton p={p} onOpen={openTransfer} />
                <WhoMeta p={p} />
              </div>

              {/* Diagnosis */}
              {p.diagnosis && <div className="pmc-diagnosis">{p.diagnosis}</div>}

              {/* Row 3: weight stats + log badge */}
              <div className="pmc-row pmc-stats">
                {/* Grams and Δ from birth weight are the newborn's reading.
                    An older child's kilograms are in the row above. */}
                {!older && <>
                <span>
                  <span className="pmc-lbl">Wt</span>
                  <span className="num">{last?.w?.toLocaleString() || "—"}</span> g
                </span>
                <span style={{ color: last ? deltaColor : "var(--ink-3)" }}>
                  <span className="pmc-lbl">Δ</span>
                  {last
                    ? <><span className="num">{delta >= 0 ? "+" : ""}{delta}</span> g ({D_R.displayNum(deltaPct, 1)}%)</>
                    : <span className="num">—</span>}
                </span>
                </>}
                {/* Today's entry, stated outright rather than as a quiet grey
                    hint — this is the one thing the round asks of the list. */}
                {/* None for a No TPN infant inside its 3 days: nothing is due
                    today, and its No TPN tag says when (Pp, 2026-11-14). */}
                {(hasToday || draftToday || needsToday) && (
                <span className={"log-badge" + (hasToday ? " is-logged" : draftToday ? " is-draft" : "")}
                      title={hasToday ? "บันทึกวันนี้แล้ว"
                        : draftToday ? "บันทึกร่างไว้ — กรอกให้ครบแล้ว Submit"
                        : lastEntry ? `บันทึกล่าสุด DOL ${D_R.entryDol(p, lastEntry)}` : "ยังไม่มีบันทึก"}>
                  {hasToday ? "✓ LOGGED" : draftToday ? (D_R.draftNeedsWeight(p, log[p.sessionId], today) ? "DRAFT · ยังไม่ใส่น้ำหนัก" : "DRAFT") : "NEEDS ENTRY"}
                </span>
                )}
                <NoTpnTag p={p} entries={log[p.sessionId]} />
                <ResubmitTag p={p} entries={log[p.sessionId]} today={today} />
              </div>

              {/* Actions. ⇄ opens the same TransferBedModal as the desktop
                  table's ⇄ (UX roadmap #3, 2026-09-24). A phone had no way in
                  to it: a bed changed through Edit records no "Previous beds"
                  hop, and พักไว้ก่อน — the only way to swap two occupied beds —
                  lives nowhere else. The modal's own swap hint says "เปิด ⇄
                  ของ …", which was an instruction no phone could follow. */}
              <div className="pmc-actions">
                <button className="btn sm pmc-bed" onClick={e => { e.stopPropagation(); openTransfer(p); }}
                  aria-label={`${D_R.isParked(p) ? "เลือกเตียง" : "ย้ายเตียง"} ${D_R.patientName(p)}`.trim()}>
                  ⇄ {D_R.isParked(p) ? "เลือกเตียง" : "ย้ายเตียง"}
                </button>
                <button className="btn sm" onClick={e => { e.stopPropagation(); setEditPatient(p); }}>
                  Edit
                </button>
                <button className="btn sm primary" onClick={e => { e.stopPropagation(); onSelect(p.sessionId); }}>
                  Open <Icon name="arrow" size={11} color="#fff" />
                </button>
              </div>
            </div>
          );
        })}

        {activeSorted.length === 0 && (
          <div style={{ padding: "48px 16px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>
            {q ? miss : `ยังไม่มีผู้ป่วยใน ${ward === "other" ? "กลุ่มนี้" : wardTitle(ward)}`}
          </div>
        )}
        {activeSorted.length > 0 && shownActive.length === 0 && (
          <div style={{ padding: "32px 16px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>
            ไม่มีผู้ป่วย {STAT_FILTER_LABEL[statFilter]}{q ? ` ที่ตรงกับ “${q}”` : ""} ใน {wardName}
          </div>
        )}

        {/* Archived toggle — not while a tile narrows the list: a discharged
            infant is in none of the three. */}
        {!statFilter && archivedSorted.length > 0 && (
          <div ref={phoneArchiveRef} style={{ marginTop: 8 }}>
            <button className="btn" style={{ width: "100%", justifyContent: "center", color: "var(--ink-3)", fontSize: 12 }}
              onClick={() => setShowArchived(s => !s)}>
              {showArchived ? "▲" : "▼"} Discharged / Transferred / Expired ({archivedSorted.length})
            </button>
            {showArchived && archivedSorted.map(p => (
              <div key={p.sessionId} className="patient-mc" style={{ opacity: 0.55 }}
                   onClick={() => onSelect(p.sessionId)}>
                <div className="pmc-row pmc-head">
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="pmc-name">{D_R.patientName(p) || "—"}<TestTag p={p} /></span>
                    {p.twinSuffix && <span className="pmc-twin chip" style={{ fontSize: 11, fontWeight: 700 }}>{multiplesLabel(p)}</span>}
                    <BedChip p={p} />
                  </div>
                  <StatusChipButton p={p} onOpen={openStatus} />
                </div>
                <div className="pmc-row">
                  <WhoMeta p={p} />
                </div>
                {p.diagnosis && <div className="pmc-diagnosis">{p.diagnosis}</div>}
                {/* Edit, as the desktop archive row has: it is how an infant
                    who has left comes back (Status → Active, a bed). A phone
                    card had no Edit at all, and the ward could not find the
                    way back (Pp, 2026-10-22). The status chip above does the
                    status alone (2026-10-28). No ⇄, and the bed chip is not a
                    button: a bed is not moved for an infant who has left.
                    Under the active cards' Edit. */}
                <div className="pmc-actions">
                  <button className="btn sm" style={{ gridColumn: 2 }}
                    onClick={e => { e.stopPropagation(); setEditPatient(p); }}>
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Desktop: table ─── */}
      <div className="card patient-table">
        <table className="tbl" style={{ tableLayout: "fixed", width: "100%" }}>
          <colgroup>
            {/* Bed */}
            <col style={{ width: 90 }} />
            {/* Name */}
            <col style={{ width: 68 }} />
            {/* GA */}
            <col style={{ width: 62 }} />
            {/* PCA */}
            <col style={{ width: 62 }} />
            {/* BW */}
            <col style={{ width: 68 }} />
            {/* Diagnosis — flex */}
            <col />
            {/* DOL */}
            <col style={{ width: 48 }} />
            {/* Current wt */}
            <col style={{ width: 78 }} />
            {/* Δ */}
            <col style={{ width: 108 }} />
            {/* Status — wide enough for the "NEEDS ENTRY" badge below the
                Active line; the table is `tableLayout: fixed`, so a narrower
                column clips the badge under the action buttons instead of
                wrapping it. Diagnosis is the flex column that gives up the
                space. */}
            <col style={{ width: 118 }} />
            {/* Actions */}
            <col style={{ width: 150 }} />
          </colgroup>
          <thead>
            <tr>
              <th>Bed</th>
              <th>Name</th>
              <th>GA</th>
              <th>PCA</th>
              <th>BW (g)</th>
              <th>Diagnosis</th>
              <th>DOL</th>
              <th>Wt now</th>
              <th>Δ birth</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shownActive.map(p => {
              // D_R.currentWeight with the log, not the raw last array element —
              // same as the mobile card above and every other screen. A length/HC-only measurement is stored with
              // `w: null` (see MeasurementLogger), so the newest entry is not
              // necessarily a weighed one: taking it blind showed "— g" for the
              // weight and a Δ of `null - bw`, i.e. every such patient reading
              // as −100% of birth weight, in critical red, on the ward list.
              const last     = D_R.currentWeight(p, log[p.sessionId]) || null;
              const dol      = D_R.liveDol(p);
              const delta    = last ? last.w - p.bw : 0;
              const deltaPct = (delta / p.bw) * 100;
              const entries  = D_R.finalEntries(log[p.sessionId]);
              const lastEntry = entries[entries.length - 1];
              const hasToday  = loggedSet.has(p.sessionId);
              const draftToday = draftSet.has(p.sessionId);
              // An older child (สก., 2026-12-29) has no GA, PMA or DOL to show, and no order to weigh against.
              const olderRow = D_R.isOlderChild(p);
              const needsToday = needsSet.has(p.sessionId);
              const isSelected = p.sessionId === activeId;

              return (
                <tr key={p.sessionId}
                    className={isSelected ? "p-active" : ""}
                    style={{ cursor: "pointer" }}
                    onClick={() => onSelect(p.sessionId)}
                    tabIndex={0}
                    onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.sessionId); } }}>
                  <td><BedChipButton p={p} stacked onOpen={openTransfer} /></td>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{D_R.patientName(p) || "—"}<TestTag p={p} /></div>
                    {p.twinSuffix && <div style={{ fontSize: 10.5, color: "var(--ink-3)" }}>{multiplesLabel(p)}</div>}
                  </td>
                  {olderRow ? (
                    <td className="num older-age" colSpan={2} style={{ fontWeight: 600, color: "var(--brand-2)" }}>{olderWho(p).age}</td>
                  ) : (<>
                  <td className="num" style={{ fontWeight: 600, color: "var(--brand-2)" }}>
                    {D_R.fmtGA(p.ga)}
                  </td>
                  <td className="num" style={{ fontWeight: 600, color: "var(--ok)" }}>
                    {D_R.fmtGA(D_R.pmaShort(p.ga, dol))}
                  </td>
                  </>)}
                  <td className="num">{olderRow ? `${olderWho(p).kg} kg` : p.bw.toLocaleString()}</td>
                  <td style={{ color: "var(--ink-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.diagnosis}</td>
                  <td className="num" style={{ fontWeight: 700, color: "var(--brand-2)", fontSize: 15 }}>{olderRow ? "—" : dol}</td>
                  <td className="num">{olderRow ? "—" : last ? `${last.w.toLocaleString()} g` : "—"}</td>
                  <td className="num" style={{ color: olderRow || !last ? "var(--ink-3)" : deltaPct < -10 ? "var(--crit)" : deltaPct < 0 ? "var(--warn-ink)" : "var(--ok)", fontWeight: 600 }}>
                    {last && !olderRow ? <>
                      {delta >= 0 ? "+" : ""}{delta} g
                      <span style={{ fontWeight: 400, color: "var(--ink-3)", fontSize: 11, marginLeft: 3 }}>({D_R.displayNum(deltaPct, 1)}%)</span>
                    </> : "—"}
                  </td>
                  <td>
                    {/* The phone card's status chip, and the same dialog. */}
                    <StatusChipButton p={p} onOpen={openStatus} />
                    {/* Same today's-entry state as the mobile card — the table
                        computed it already but never showed it. */}
                    <div style={{ marginTop: 3 }}>
                      {(hasToday || draftToday || needsToday) && (
                      <span className={"log-badge" + (hasToday ? " is-logged" : draftToday ? " is-draft" : "")}
                            title={hasToday ? "บันทึกวันนี้แล้ว"
                              : draftToday ? "บันทึกร่างไว้ — กรอกให้ครบแล้ว Submit"
                              : lastEntry ? `บันทึกล่าสุด DOL ${D_R.entryDol(p, lastEntry)}` : "ยังไม่มีบันทึก"}>
                        {hasToday ? "✓ LOGGED" : draftToday ? (D_R.draftNeedsWeight(p, log[p.sessionId], today) ? "DRAFT · ยังไม่ใส่น้ำหนัก" : "DRAFT") : "NEEDS ENTRY"}
                      </span>
                      )}
                      <NoTpnTag p={p} entries={log[p.sessionId]} />
                      <ResubmitTag p={p} entries={log[p.sessionId]} today={today} />
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                      <button className="btn sm" title="ย้ายเตียง"
                        onClick={e => { e.stopPropagation(); openTransfer(p); }}
                        style={{ padding: "0 8px", fontSize: 13 }}>⇄</button>
                      <button className="btn sm" style={{ padding: "0 8px" }}
                        onClick={e => { e.stopPropagation(); setEditPatient(p); }}>Edit</button>
                      <button className="btn sm" style={{ padding: "0 8px",
                        background: "var(--brand)", color: "#fff", borderColor: "var(--brand-2)" }}
                        onClick={e => { e.stopPropagation(); onSelect(p.sessionId); }}>
                        Open <Icon name="arrow" size={11} color="#fff" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {/* Archived section */}
            {!statFilter && archivedSorted.length > 0 && (
              <tr>
                <td colSpan={11} style={{ padding: "6px 12px", background: "var(--bg-2)", borderTop: "2px solid var(--line)" }}>
                  <button className="btn sm" style={{ color: "var(--ink-3)", fontSize: 11 }}
                    onClick={e => { e.stopPropagation(); setShowArchived(s => !s); }}>
                    {showArchived ? "▲" : "▼"} Discharged / Transferred / Expired ({archivedSorted.length})
                  </button>
                </td>
              </tr>
            )}
            {!statFilter && showArchived && archivedSorted.map(p => (
              <tr key={p.sessionId} style={{ opacity: 0.5, cursor: "pointer" }}
                  onClick={() => onSelect(p.sessionId)}>
                <td><BedChip p={p} stacked /></td>
                <td style={{ fontWeight: 600, fontSize: 13 }}>{D_R.patientName(p) || "—"}<TestTag p={p} /></td>
                {D_R.isOlderChild(p) ? <td className="num older-age" colSpan={2}>{olderWho(p).age}</td> : (<>
                <td className="num">{D_R.fmtGA(p.ga)}</td>
                <td className="num">{D_R.fmtGA(D_R.pmaShort(p.ga, D_R.liveDol(p)))}</td>
                </>)}
                <td className="num">{D_R.isOlderChild(p) ? `${olderWho(p).kg} kg` : p.bw.toLocaleString()}</td>
                <td style={{ color: "var(--ink-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.diagnosis}</td>
                {/* DOL · Wt now · Δ birth — three columns, matching the 11 in
                    <thead>. colSpan 4 pushed Status and the actions cell one
                    column past the header, so every archived row's status chip
                    sat under the wrong heading. */}
                <td colSpan={3} />
                <td><StatusChipButton p={p} onOpen={openStatus} /></td>
                <td style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                  <button className="btn sm" onClick={e => { e.stopPropagation(); setEditPatient(p); }}>Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* A search that finds no active infant says so here even when an
            archived one matched (it is in the collapsed row above), because
            this is where the other ward's match is offered. */}
        {(q ? activeSorted.length === 0 : sorted.length === 0) && (
          <div style={{ padding: "48px 24px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>
            {q ? miss : ward === "other" && !D_R.TEST_AREA_OPEN ? "ยังไม่มีผู้ป่วยในกลุ่มนี้"
              : `ยังไม่มีผู้ป่วยใน ${ward === "other" ? "กลุ่มนี้" : wardTitle(ward)} — กด New session เพื่อเริ่มต้น`}
          </div>
        )}
        {activeSorted.length > 0 && shownActive.length === 0 && (
          <div style={{ padding: "32px 24px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>
            ไม่มีผู้ป่วย {STAT_FILTER_LABEL[statFilter]}{q ? ` ที่ตรงกับ “${q}”` : ""} ใน {wardName}
          </div>
        )}
      </div>

      {/* All three get the FULL census, not the ward-filtered list — a bed is
          occupied by whoever is in it, including a patient the ward gate is
          currently hiding from view. */}
      {/* Each modal closes itself once its request succeeds (useModalSubmit). */}
      {showAdd          && <NewPatientModal patients={patients} ward={ward} wards={heldWards(wards).map(w => w.key)} onClose={() => setShowAdd(false)}
        onSubmit={(p, extra) => onAdd(p, { ...extra, entryLockWard: ward, entryLockSkip: entrySkip })} />}
      {/* The last gap filled while it is open (a Sync): it asks for nothing more. */}
      {showLock && lockGaps.length > 0 && (
        <div className="picker-backdrop" onClick={() => setShowLock(false)}>
          <div className="picker" style={{ width: 440 }} onClick={e => e.stopPropagation()}>
            <div className="picker-h" style={{ justifyContent: "space-between" }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>ยังเปิด New session ไม่ได้</div>
              <button className="icon-btn" aria-label="ปิด" onClick={() => setShowLock(false)}><Icon name="x" size={14} /></button>
            </div>
            <EntryLockNotice gaps={lockGaps} log={log} ward={wardName} what="เปิด New session "
              onOpen={onOpenEntryDay} onSkip={openAdd} onSync={onSync} syncing={syncing} />
          </div>
        </div>
      )}
      {editPatient      && <EditPatientModal patient={editPatient} patients={patients} onClose={() => setEditPatient(null)}
        onSubmit={(p, base) => onEdit?.(p, base)} mergeBaseFor={mergeBaseFor} onDelete={onDelete}
        canDeleteHop={role === "doctor" || role === "admin"} />}
      {transferPatient  && <TransferBedModal patient={transferPatient} patients={patients} onClose={() => setTransferPatient(null)}
        onSubmit={(p, base) => onEdit?.(p, base)} mergeBaseFor={mergeBaseFor} />}
      {statusPatient    && <StatusModal patient={statusPatient} patients={patients} onClose={() => setStatusPatient(null)}
        onSubmit={(p, base) => onEdit?.(p, base)} mergeBaseFor={mergeBaseFor} />}
    </>
  );
}

// The gestational ages a session may carry: 22–43 wk. Both modals offer
// exactly this list and nothing else, so a GA outside it cannot be registered
// *or* saved onto an existing session — an out-of-range record (imported, or
// typed straight into the sheet) has to be given a real GA before it can be
// saved again, rather than being carried along as a pickable option. GA drives
// the Fenton percentile and the `ga < 32` HMF threshold; neither means
// anything at 20 wk or 50 wk.
const GA_WEEK_OPTIONS = Array.from({ length: 22 }, (_, i) => 22 + i);

// The canonical bed list now lives in data.js (D_R.BED_OPTIONS), next to
// normalizeBed and the occupancy helpers — the ward gate and the "one patient
// per bed" guard need it too, and only one of the three is a dropdown.
// Referenced through D_R rather than aliased to a local `const BED_OPTIONS`:
// data.js and this file are two plain <script> tags sharing one global
// lexical scope, so a second top-level `const` of that name is a redeclaration
// that kills the whole page at parse time.

// The ONLY bed picker in the app — every place a bed can be set (register,
// edit, transfer) renders this, so "a bed is one of BED_OPTIONS" holds
// everywhere by construction rather than by three modals happening to agree.
//
// Two rules a bare <select> over BED_OPTIONS got wrong, both of which are how
// the "NICU 1-1" report happened in the first place:
//
//  1. **A value with no matching <option> renders BLANK.** The old default
//     was the literal "NICU 1-1", which is not a real bed, so the control
//     showed nothing while still submitting that string. Any value outside
//     BED_OPTIONS — a legacy record, a bed typed straight into the sheet —
//     has the same problem. So an unrecognized current value is carried as an
//     extra, clearly-labelled option: it stays visible and re-selectable, but
//     it is never something a user can newly *pick*.
//  2. **Blank must stay blank.** A patient with no bed recorded used to fall
//     back to a hardcoded default, so merely editing their diagnosis silently
//     admitted them to that bed. `allowUnassigned` renders an explicit
//     "ยังไม่ระบุเตียง" choice instead; the caller decides whether an empty
//     value is submittable.
//
// `occupancy` (a bed → patient Map from D.bedOccupancy, already excluding the
// patient being edited) makes the one-patient-per-bed rule visible where the
// bed is picked: a bed someone else is in is listed with their name and is
// not selectable. It is shown rather than hidden on purpose — "SCN 4 · ไม่ว่าง
// (สมชาย)" tells you to move that patient first, while a silently missing
// SCN 4 reads as a bug in the dropdown. The guard is re-checked on save in
// every modal, and again in the backend, because a stale `patients` snapshot
// (another nurse admitting on another device) can make this list wrong.
//
// `occupiedSelectable` (the transfer dialog only) lets a taken bed be CHOSEN,
// still labelled "ไม่ว่าง (name)". Choosing it is how a nurse asks for a swap,
// and the dialog answers with who is in it and how to swap (park them first),
// with Confirm disabled. A disabled option cannot be chosen at all, so from
// 2026-09-23 to 2026-09-27 that answer was written but never seen: only a
// harness that set the value by script ever reached it.
// `wards`: list only these wards' beds (New session). Moves leave it out: a transfer may go to any ward.
function BedSelect({ value, onChange, allowUnassigned = false, style, occupancy, occupiedSelectable = false, wards = null }) {
  const current = D_R.normalizeBed(value);
  const isKnown = current === "" || D_R.BED_OPTIONS.includes(current);
  const takenBy = (b) => occupancy?.get(b);
  return (
    <select className="sel" style={style} value={current}
      onChange={e => onChange(e.target.value)}>
      {(allowUnassigned || current === "") &&
        <option value="">— ยังไม่ระบุเตียง —</option>}
      {D_R.BED_OPTIONS.filter(b => !Array.isArray(wards) || wards.includes(D_R.wardGroup(b))).map(b => {
        const holder = takenBy(b);
        // The patient's own current bed is never disabled: `occupancy` is
        // built with their sessionId excluded, so this can only fire for
        // someone else's bed.
        return <option key={b} value={b} disabled={!!holder && !occupiedSelectable}>
          {holder ? `${D_R.bedLabelOf(b)} · ไม่ว่าง (${D_R.patientName(holder) || holder.sessionId})` : D_R.bedLabelOf(b)}
        </option>;
      })}
      {!isKnown && <option value={current}>{current} (ไม่อยู่ในรายการเตียง)</option>}
    </select>
  );
}

// The one message for a bed that is already taken lives in data.js
// (D_R.bedTakenMsg): the three modals and App's last check word it the same.
// Called through D_R, never re-declared here: data.js and this file share one
// global scope, so a `const bedTakenMsg` here would stop the page loading.

// Submit for the three patient modals (review UP-S9). They used to close the
// instant Register / Save / Confirm was pressed, before the server had said
// anything — so a refusal (a bed taken on another device, a sessionId that
// already exists) arrived as a toast over an empty registry, and everything
// typed into the form was gone. Now the modal stays open while the request is
// out ("กำลังบันทึก…"), closes itself only on success, and shows the reason in
// place otherwise, with every field as the user left it.
//
// `onSubmit` may return the request's promise (app.jsx does) or nothing at all
// (local mode, and the harnesses that mount a modal on its own). Nothing, or
// anything without `ok: false`, is success — which keeps a synchronous caller
// exactly as it was: submit, then close.
function useModalSubmit(onSubmit, onClose) {
  const [busy, setBusy]   = React.useState(false);
  const [error, setError] = React.useState("");
  const busyRef    = React.useRef(false);
  const mountedRef = React.useRef(true);
  React.useEffect(() => () => { mountedRef.current = false; }, []);
  const fallback = "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง";
  // The server's "is this the infant already on file?" when the pop-up never showed
  // (app.jsx handleAddPatient, duplicateQuestion): the form asks it in the page instead.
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
  // `extra` is the merge base a patient editor captured when it opened — it
  // travels with the submission so a background sync cannot swap it for a
  // newer record mid-edit (app.jsx handleEditPatient). Modals with no base to
  // send simply do not pass one.
  const submit = (payload, extra) => {
    if (busyRef.current) return;
    setError("");
    setDuplicateAsk("");
    lastPayload.current = payload;
    let out;
    try { out = onSubmit(payload, extra); }
    catch (e) { setError((e && e.message) || fallback); return; }
    if (!out || typeof out.then !== "function") { finish(out); return; }
    busyRef.current = true;
    setBusy(true);
    out.then(finish, (e) => finish({ ok: false, error: (e && e.message) || fallback }));
  };
  // The look-alike answer is for the form as it was asked. `asked(now)` is
  // false once any field differs, so an edit made after the question cannot
  // ride on a yes given to the old values: Register asks the server again.
  const asked = (payloadNow) => !!duplicateAsk && JSON.stringify(payloadNow) === JSON.stringify(lastPayload.current);
  const confirmNewInfant = () => submit(lastPayload.current, { confirmDuplicate: true });
  return { busy, error, submit, duplicateAsk, asked, confirmNewInfant };
}

// What admissionDateIssue found, said under the field it belongs to. The
// Buddhist-era case offers the conversion as a button: it is the one wrong
// value that is unambiguous about what was meant, and typing 2026 over 2569
// by hand in a native date picker is worse than it sounds.
function AdmitDateIssue({ issue, correction, onFix }) {
  if (!issue) return null;
  const canFix = issue.code === "buddhistEra" && correction && onFix;
  return (
    <div style={{ marginTop: 4, fontSize: 11, color: "var(--crit)", lineHeight: 1.45 }}>
      {issue.message}
      {canFix && (
        <button type="button" className="btn sm" style={{ marginLeft: 8, fontSize: 11 }}
          onClick={() => onFix(correction)}>ใช้ {correction}</button>
      )}
    </div>
  );
}

// ── The merge base a patient editor was opened on ────────────────────────
// Captured on the editor's FIRST render and never re-read. `base` in the
// three-way merge means "the common ancestor of both edits"; reading it at
// save time meant a background sync landing mid-edit replaced it with a
// record NEWER than the one on screen, and the server then attributed the
// other device's changes to this one — re-activating a discharged infant and
// deleting a weight another device had just saved (app.jsx handleEditPatient,
// 2026-09-23). A ref, not state: it must not change for the modal's lifetime.
function useMergeBase(mergeBaseFor, sessionId) {
  const ref = React.useRef(undefined);
  if (ref.current === undefined) ref.current = mergeBaseFor ? (mergeBaseFor(sessionId) ?? null) : undefined;
  return ref.current;
}

// The error line all three modals show above their buttons.
function SubmitError({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="modal-submit-error" style={{ padding: "8px 12px", background: "var(--crit-bg)",
      border: "1px solid var(--crit-line)", borderRadius: 8, fontSize: 12, color: "var(--crit)", lineHeight: 1.5 }}>
      {error}
    </div>
  );
}

// ชื่อ + นามสกุล: the two boxes both patient modals render (Pp, 2026-09-25:
// "ใส่ชื่อ เป็นชื่อ + นามสกุล เอาตัวอักษรไทย สองตัวแรก", "ให้ใส่เป็นชื่อภาษาไทย
// (ยกเว้นต่างชาติ)", then "ให้ใช้เป็นตัวอักษรเท่านั้น ไม่นับสระหรือวรรณยุกต์ เช่น
// ทองดี ใช้ ทอ, เรยา ใช้ รย"). What is typed goes through D_R.namePart, so a
// box holds its two letters — vowels and tone marks never counted or kept —
// and shows exactly what will be saved. Thai, unless ชาวต่างชาติ is ticked,
// which takes English letters. A letter of the other script is not saved,
// and not dropped silently either: the note under the box says why (usually
// a keyboard left in English) and points a foreign infant at the tick box. A
// Thai part that reads as an honorific (ด.ช. typed first gives "ดช") is
// questioned, because the name is the person's, not the title in front of it.
//
// A word being composed is left alone until the keyboard finishes it. Android
// keyboards that compose (Gboard, Samsung, with suggestions on) hold the word
// being typed; rewriting the box under them — and dropping vowels rewrites it
// on nearly every keystroke — makes them repeat or scramble letters. So while
// a composition is open the box shows the raw text (`draft`), and it is cut to
// its two letters on compositionend. With no composition (a hardware keyboard,
// suggestions off) every keystroke is cut at once.
//
// `value` is { first, last, foreign }; `onChange` receives the next one.
const NAME_TITLE_PARTS = ["ดช", "ดญ", "นส"];
function NameFields({ value, onChange }) {
  const { foreign } = value;
  const [wrongScript, setWrongScript] = React.useState({ first: false, last: false });
  const [draft, setDraft] = React.useState({ first: null, last: null });
  const composing = React.useRef({ first: false, last: false });
  const commit = (key, raw) => {
    setDraft(d => ({ ...d, [key]: null }));
    setWrongScript(s => ({ ...s, [key]: (foreign ? /[\u0E00-\u0E7F]/ : /[A-Za-z]/).test(raw) }));
    onChange({ ...value, [key]: D_R.namePart(raw, foreign) });
  };
  const note = (key, part) =>
    wrongScript[key] ? (foreign ? "ติ๊ก “ชาวต่างชาติ” ไว้ — พิมพ์เป็นภาษาอังกฤษ"
                                : "พิมพ์เป็นภาษาไทย (ชาวต่างชาติ: ติ๊กช่องด้านล่าง)")
    : !foreign && NAME_TITLE_PARTS.includes(part) ? "ไม่ต้องใส่คำนำหน้า (ด.ช. / ด.ญ. / น.ส.)"
    : "";
  const box = (key, label, example) => {
    const part = value[key];
    const says = note(key, part);
    return (
      <div className="field">
        <label>{label} <span className="unit">(2 ตัวอักษร)</span></label>
        <input className="inp" lang={foreign ? "en" : "th"} value={draft[key] ?? part} placeholder={example}
          autoComplete="off" autoCorrect="off" autoCapitalize={foreign ? "words" : "off"} spellCheck={false}
          onCompositionStart={() => { composing.current[key] = true; }}
          onCompositionEnd={e => { composing.current[key] = false; commit(key, e.currentTarget.value); }}
          onChange={e => {
            const raw = e.target.value;
            if (composing.current[key]) setDraft(d => ({ ...d, [key]: raw }));
            else commit(key, raw);
          }} />
        {says && <div className="name-note">{says}</div>}
      </div>
    );
  };
  return (
    <div className="name-fields">
      <div className="row-2 pair-row">
        {box("first", "ชื่อ",    foreign ? "เช่น John → Jo"  : "เช่น เรยา → รย")}
        {box("last",  "นามสกุล", foreign ? "เช่น Smith → Sm" : "เช่น ทองดี → ทอ")}
      </div>
      <div className="name-rule">
        {foreign ? "2 ตัวอักษรแรกของชื่อและนามสกุล ภาษาอังกฤษ"
                 : "2 ตัวอักษรแรกของชื่อและนามสกุล ไม่นับสระและวรรณยุกต์ · ไม่ต้องใส่คำนำหน้า"}
      </div>
      <label className="name-foreign">
        {/* Switching script empties both boxes: nothing typed in one script
            survives the other's filter, and keeping it on screen unsaved
            would show a name that is not the one being registered. */}
        <input type="checkbox" checked={foreign} onChange={e => {
          setWrongScript({ first: false, last: false });
          setDraft({ first: null, last: null });
          onChange({ first: "", last: "", foreign: e.target.checked });
        }} />
        ชาวต่างชาติ — ใช้ชื่อภาษาอังกฤษ
      </label>
    </div>
  );
}

// "Indication for PN" + Liver/Renal Dysfunction, next to Diagnosis in both
// New session and Edit session (Pp, 2026-10-28 meeting; BACKLOG.md § Now).
// One component, so the two forms can never drift apart. Frontend only as of
// 2026-11-05 — the caller's `submit` carries these three fields the same way
// it carries `diagnosis`, but no Patient_Registry column reads them back yet.
function PnIndicationFields({ indication, onIndication, liverDx, onLiverDx, renalDx, onRenalDx }) {
  return (
    <div className="row-2">
      <div className="field">
        <label>Indication for PN</label>
        <select className="sel" value={indication} onChange={e => onIndication(e.target.value)}>
          <option value="">— เลือก —</option>
          {D_R.PN_INDICATIONS.map(x => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>
      <div className="field">
        <label>&nbsp;</label>
        <div style={{ display: "flex", alignItems: "center", gap: 14, height: 34 }}>
          <label className="liver-dx-chk" style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
            <input type="checkbox" checked={liverDx} onChange={e => onLiverDx(e.target.checked)} />
            Liver Dysfunction
          </label>
          <label className="renal-dx-chk" style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
            <input type="checkbox" checked={renalDx} onChange={e => onRenalDx(e.target.checked)} />
            Renal Dysfunction
          </label>
        </div>
      </div>
    </div>
  );
}

// ── สก.'s Ward and Bed (2026-12-29) ──────────────────────────────
// สก. asked for a Ward list and a Bed number 1–40, read together as "สก 15B-1", in place of one list of every
// bed: thirteen runs of forty would be 520 lines. The record still holds "<prefix> <n>" (data.js normalizeBed).
// `value` is the bed the form opened on; `onChange` gets the bed, or "" while the number is no bed of the ward.
// `startAt`: with no bed to start from, the ward the list opens on, as a run's prefix or a ward's key: the ward
// tapped, or the ward a waiting child left. It used to fall to the first ward held, สก 6, and a bed number typed
// next filed the child there (Vera and the cold reader, 2026-12-29). `onWard` hears each ward picked.
function SkBedFields({ value, onChange, wards, occupancy, quietTaken = false, startAt = "", onWard = null }) {
  const runs = React.useMemo(() => D_R.groupBedRuns(wards), [wards]);
  const start = D_R.normalizeBed(value).match(/^(\S+) (\d+)$/);
  const home = runs.find(r => r.prefix === startAt) || runs.find(r => r.ward === startAt) || runs[0] || {};
  const [run, setRun] = React.useState(start && runs.some(r => r.prefix === start[1]) ? start[1] : home.prefix || "");
  const [no, setNo] = React.useState(start ? start[2] : "");
  const topOf = (prefix) => (runs.find(r => r.prefix === prefix) || {}).count || 0;
  const bedOf = (prefix, v) => (/^\d+$/.test(String(v)) && Number(v) >= 1 && Number(v) <= topOf(prefix) ? `${prefix} ${Number(v)}` : "");
  const bed = bedOf(run, no);
  const holder = bed && occupancy ? occupancy.get(bed) : null;
  const pick = (prefix, v) => { setRun(prefix); setNo(v); if (onWard) onWard(prefix); onChange(bedOf(prefix, v)); };
  // A ward picked from the list starts on its first free bed, as New session does.
  const firstFree = (prefix) => {
    const b = D_R.BED_OPTIONS.find(x => D_R.bedWard(x) === prefix && !(occupancy && occupancy.get(x)));
    return b ? b.slice(prefix.length + 1) : "";
  };
  const max = topOf(run);
  return (
    <div className="row-2">
      <div className="field">
        <label>Ward</label>
        <select className="sel" value={run} onChange={e => pick(e.target.value, firstFree(e.target.value))}>
          {runs.map(r => <option key={r.prefix} value={r.prefix}>{r.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label>Bed <span className="bed-range" style={{ fontWeight: 400, color: "var(--ink-3)" }}>1–{max}</span></label>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="number" inputMode="numeric" className="inp" min={1} max={max} step={1} style={{ flex: 1 }}
            value={no} onChange={e => pick(run, e.target.value.trim())} placeholder="เลขเตียง" />
          <span className="bed-reads num" style={{ fontSize: 13, fontWeight: 600, color: "var(--brand-2)", whiteSpace: "nowrap" }}>{bed ? D_R.bedLabelOf(bed) : ""}</span>
        </div>
        {no !== "" && !bed && (
          <div style={{ fontSize: 11, color: "var(--crit)", marginTop: 4 }}>วอร์ดนี้มีเตียง 1–{max}</div>
        )}
        {holder && !quietTaken && (
          <div style={{ fontSize: 11, color: "var(--crit)", marginTop: 4 }}>{D_R.bedTakenMsg(bed, holder)}</div>
        )}
      </div>
    </div>
  );
}

// ── An older child's own fields (สก., 2026-12-29) ─────────────────
// What สก. asked for in place of Birth weight, GA, Multiples and DOL at admit: the weight, height and HC at the
// start of the stay, and a date of birth whose age is worked out in years and months. `f` holds what is typed
// (weightKg, sex, admitDate, dob, heightCm, hcCm); `on` takes the part that changed. New session and Edit share it.
function OlderChildFields({ f, on, today, admitIssue, admitCE, datesLocked = false }) {
  const age = D_R.ageLabel(f.dob, today);
  return (
    <>
      <div className="row-2">
        <div className="field">
          <label>Weight at start <span className="unit">(kg)</span></label>
          <input type="number" min="0" step="0.01" inputMode="decimal" className="inp" value={f.weightKg}
            onChange={e => on({ weightKg: e.target.value })} placeholder="0" />
        </div>
        <div className="field">
          <label>Sex</label>
          <select className="sel" value={f.sex} onChange={e => on({ sex: e.target.value })}>
            {f.sex === "" && <option value="">— เลือก —</option>}
            <option value="boys">Male</option><option value="girls">Female</option>
          </select>
        </div>
      </div>
      <div style={{ height: 10 }} />
      <div className="row-2">
        <div className="field">
          <label>Admit date</label>
          <input type="date" className="inp" max={today} min={D_R.ADMIT_DATE_MIN} disabled={datesLocked}
            value={f.admitDate} onChange={e => on({ admitDate: e.target.value })} />
          <AdmitDateIssue issue={admitIssue} correction={admitCE} onFix={(d) => on({ admitDate: d })} />
        </div>
        <div className="field">
          <label>Date of birth</label>
          <input type="date" className="inp" max={f.admitDate || today} min={D_R.ADMIT_DATE_MIN} disabled={datesLocked}
            value={f.dob} onChange={e => on({ dob: e.target.value })} />
          {age && <div className="age-reads" style={{ fontSize: 12, color: "var(--ink-2)", marginTop: 4 }}>อายุ {age}</div>}
        </div>
      </div>
      <div style={{ height: 10 }} />
      <div className="row-2">
        <div className="field">
          <label>Height at start <span className="unit">(cm)</span></label>
          <input type="number" min="0" step={0.1} inputMode="decimal" className="inp" value={f.heightCm}
            onChange={e => on({ heightCm: e.target.value })} placeholder="0" />
        </div>
        <div className="field">
          <label>HC at start <span className="unit">(cm)</span></label>
          <input type="number" min="0" step={0.1} inputMode="decimal" className="inp" value={f.hcCm}
            onChange={e => on({ hcCm: e.target.value })} placeholder="0" />
        </div>
      </div>
    </>
  );
}
// The start of an older child's stay as the record keeps it: grams, and the admission date beside the row.
function olderChildStartRow(f) {
  return { dol: 1, w: D_R.kgToGrams(f.weightKg), l: Number(f.heightCm) || null, hc: Number(f.hcCm) || null, date: f.admitDate };
}
// A red line under the form for what is wrong; what is only missing is said beside the button.
function olderChildIssueShown(issue) {
  return issue && !/^กรอก/.test(issue) ? issue : "";
}

function NewPatientModal({ patients, ward, wards = null, onClose, onSubmit }) {
  const today = D_R.todayLocal();   // local date, not UTC
  // ชื่อ + นามสกุล, two characters each (NameFields). Registration needs both.
  const [nameIn, setNameIn]     = React.useState({ first: "", last: "", foreign: false });
  const nameOk = D_R.nameComplete(nameIn.first, nameIn.last, nameIn.foreign);
  const name   = nameOk ? D_R.composePatientName(nameIn.first, nameIn.last, nameIn.foreign) : "";
  const [bw, setBw]             = React.useState(0);
  const [gaW, setGaW]           = React.useState("");
  const [gaD, setGaD]           = React.useState("");
  const [hc, setHc]             = React.useState(0);
  const [len, setLen]           = React.useState(0);
  const [twin, setTwin]         = React.useState("");
  const [multiplesCount, setMultiplesCount] = React.useState("");
  // No default sex: seeding "boys" filed a quickly-registered girl under the
  // boys' Fenton curves silently. Blank, required below, matching EditPatientModal.
  const [sex, setSex]           = React.useState("");
  // Default must be a real BED_OPTIONS value. It used to be the literal
  // "NICU 1-1", which no <option> matched — so the dropdown rendered blank
  // while the state still submitted that string, filing every patient
  // registered without touching the field under a bed that does not exist.
  // Now it is the lowest free NICU bed, computed once on open: seeding a
  // fixed "NICU 1" put every admission on an occupied bed by default, which
  // the save guard below would then refuse. Falls back to unassigned when
  // NICU is full — the user picks, rather than being defaulted onto a bed
  // that is someone else's.
  // Opened from the test tile, no bed: that is what makes a test patient
  // (2026-11-14), so the form must not pre-pick a real one there.
  // The first run of beds (data.js WARD_BED_RUNS) of a ward the account holds, from any tile: an SCN
  // account does not receive NICU's infants, so NICU's beds would all read as free to it (2026-12-23).
  const [bed, setBed]           = React.useState(() => (ward === "other" && D_R.TEST_AREA_OPEN ? "" : D_R.nextFreeBed(patients,
    (D_R.WARD_BED_RUNS.find(r => (D_R.wardByKey(ward) || {}).group && r.ward === ward)
      || D_R.WARD_BED_RUNS.find(r => !Array.isArray(wards) || wards.includes(r.ward)) || {}).prefix)));
  // Who is in which bed right now. No exclusion: a session being registered
  // holds no bed yet, so every occupied bed belongs to somebody else.
  const occupancy = React.useMemo(() => D_R.bedOccupancy(patients), [patients]);
  const bedTaken  = occupancy.get(D_R.normalizeBed(bed)) || null;
  const [dx, setDx]             = React.useState("");
  // Frontend only (Pp, 2026-11-05): no Patient_Registry column yet, so these
  // two ride on `submit` alongside diagnosis but are lost on reload until the
  // backend ships.
  const [pnIndication, setPnIndication] = React.useState("");
  const [liverDx, setLiverDx]   = React.useState(false);
  const [renalDx, setRenalDx]   = React.useState(false);
  const [admitDate, setAdmitDate] = React.useState(today);
  const [admitDol, setAdmitDol]   = React.useState(1);
  // A ward of สก. has two forms (2026-12-29): เด็กโต, the one สก. asked for and the one it opens on, and Newborn,
  // for a child under the newborn line, who still needs a GA and a birth weight. NICU and SCN have the one form.
  const skWard = !!(D_R.wardByKey(ward) || {}).group;
  const [mode, setMode] = React.useState(skWard ? "older" : "newborn");
  const older = skWard && mode === "older";
  const [oc, setOc] = React.useState({ weightKg: "", dob: "", heightCm: "", hcCm: "" });
  const olderForm = { ...oc, sex, admitDate };
  const onOlder = (part) => {
    if ("sex" in part) setSex(part.sex);
    if ("admitDate" in part) setAdmitDate(part.admitDate);
    setOc(o => ({ ...o, ...Object.fromEntries(Object.entries(part).filter(([k]) => k in o)) }));
  };
  // Nothing checked this date until 2026-09-23, and it is the anchor for every
  // DOL, PMA and DOL-indexed target the app computes. A blank, future or
  // Buddhist-era year (2569 for 2026 — the single likeliest typo on a ward
  // whose paper forms are all dated in BE) all pinned DOL at 1, which silently
  // prescribes the day-1 fluid, energy, Na, K, Ca and P bands to an infant of
  // any age. Registration is now blocked on it, and the BE case offers the
  // correction rather than just refusing.
  const admitIssue = D_R.admissionDateIssue(admitDate, today);
  const admitCE    = D_R.toChristianEraDateStr(admitDate, today);

  // GA stored as WW.D shorthand (e.g. 26+4 → 26.4), not decimal weeks
  const ga = gaW !== "" ? parseInt(gaW) + parseInt(gaD || 0) / 10 : 0;
  // The `initials` column still follows the name. The id no longer does: it
  // is drawn once per registration, "NF-" and six random digits, and carries
  // nothing about the infant (D_R.newSessionId, Pp 2026-09-27). It used to be
  // initials + BW + twin letter, which is how two unrelated infants ended up
  // with one id. If the drawn id is already taken, handleAddPatient (app.jsx)
  // draws another before anything is written.
  const initials  = nameOk ? D_R.nameInitials(nameIn.first, nameIn.last) : "";
  const [sessionId] = React.useState(() => D_R.newSessionId());

  // Birth weight and GA feed every downstream nutrition calculation (targets,
  // Fenton percentile, HMF threshold) — a 0/blank value here would silently
  // corrupt every subsequent dose for this patient, so block submission on it.
  // …and one infant per bed: registering onto an occupied bed would leave two
  // patients reading as the same bed on every board and handover sheet.
  const { busy, error: submitError, submit, asked: duplicateAskedFor, duplicateAsk, confirmNewInfant } = useModalSubmit(onSubmit, onClose);

  // DOB = admitDate − (admitDol − 1) days
  // Via addDaysToDateStr, which is UTC-anchored end to end. The previous
  // version built a LOCAL-midnight Date and rendered it with toISOString(),
  // which crosses back over the +07:00 offset — so it returned a DOB one day
  // early for EVERY patient at EVERY hour, not just on night shift. With
  // admitDol = 1 (no shift at all) a baby admitted on its birth date still got
  // the day before. Fixed 2026-08-08.
  const dob = React.useMemo(() => {
    if (!admitDate) return today;
    return D_R.dobFromAdmitDol(admitDate, admitDol);
  }, [admitDate, admitDol]);
  // สก. takes no child past the newborn line (data.js olderChildStop). Asked once the GA is in: a preterm infant
  // over 28 days may still be under 44 weeks. The server refuses it too.
  const olderStop = !older && gaW !== "" && !admitIssue ? D_R.olderChildStop({ currentBed: bed, dob, admissionDate: admitDate, ga }) : "";
  const olderIssue = older ? D_R.olderChildFormIssue({ weightKg: oc.weightKg, dob: oc.dob, admissionDate: admitDate, heightCm: oc.heightCm, hcCm: oc.hcCm }) : "";
  const olderNote = older ? D_R.olderChildPretermNote({ dob: oc.dob, admissionDate: admitDate }) : "";
  // The ward last picked in Ward, kept while the bed number typed is no bed and across the two forms.
  const pickedRun = React.useRef("");
  const keepRun = (prefix) => { pickedRun.current = prefix; };
  const bedOk = D_R.TEST_AREA_OPEN && !skWard ? true : !!D_R.normalizeBed(bed);
  const canSubmit = older
    ? nameOk && sex !== "" && !olderIssue && !bedTaken && !admitIssue && !!D_R.normalizeBed(bed)
    : nameOk && bw > 0 && gaW !== "" && sex !== "" && !bedTaken && !admitIssue && !olderStop && bedOk;

  // An older child's record: the set it is filed under, the weight in grams, no GA and no twin letter.
  const olderPayload = () => ({
    sessionId, name, initials, bw: D_R.kgToGrams(oc.weightKg), ga: 0, twinSuffix: "", multiplesCount: 0, sex,
    currentBed: D_R.normalizeBed(bed), diagnosis: dx, status: "Active",
    pnIndication, liverDysfunction: liverDx, renalDysfunction: renalDx,
    admissionDate: admitDate, dob: oc.dob, ruleSet: D_R.OLDER_CHILD_SET,
    weights: [olderChildStartRow(olderForm)],
  });
  const newbornPayload = () => ({
    sessionId, name, initials, bw, ga, twinSuffix: twin,
    multiplesCount: twin ? (parseInt(multiplesCount) || 0) : 0, sex,
    currentBed: D_R.normalizeBed(bed), diagnosis: dx, status: "Active",
    pnIndication, liverDysfunction: liverDx, renalDysfunction: renalDx,
    admissionDate: admitDate,
    dob,
    // Birth weight, length and HC are the DAY OF BIRTH's, so they are
    // filed on DOL 1 — not on the admission DOL, where an outborn
    // infant's birth point used to sit at the admission PMA on the
    // growth chart and outrank the admission-day order's weight
    // (2026-09-24). DOL comes from `dob`, never from this row.
    weights: [{ dol: 1, w: bw, l: len || null, hc: hc || null }],
  });
  const registerPayload = () => (older ? olderPayload() : newbornPayload());

  return (
    <div className="picker-backdrop" onClick={onClose} data-back-confirm="Register new session">
      <div className="picker" style={{ width: 560 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ display: "flex", justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Register new session</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18 }}>
          {skWard && (
            <div className="seg reg-mode" role="group" aria-label="เลือกฟอร์ม" style={{ marginBottom: 12 }}>
              <button type="button" className={older ? "on" : ""} onClick={() => setMode("older")}>เด็กโต</button>
              <button type="button" className={older ? "" : "on"} onClick={() => setMode("newborn")}>Newborn</button>
            </div>
          )}
          <NameFields value={nameIn} onChange={setNameIn} />
          <div style={{ height: 10 }} />
          {older && (
            <>
              <OlderChildFields f={olderForm} on={onOlder} today={today} admitIssue={admitIssue} admitCE={admitCE} />
              {olderNote && (
                <div className="older-preterm-note" style={{ marginTop: 8, padding: "6px 10px", borderRadius: 8, fontSize: 12, lineHeight: 1.5,
                  background: "var(--warn-bg)", color: "var(--warn-ink)", border: "1px solid var(--warn-line)" }}>{olderNote}</div>
              )}
              <div style={{ height: 10 }} />
              <SkBedFields value={bed} onChange={setBed} wards={wards} occupancy={occupancy} startAt={pickedRun.current || ward} onWard={keepRun} />
              <div style={{ height: 10 }} />
              <div className="field">
                <label>Diagnosis</label>
                <input className="inp" value={dx} onChange={e => setDx(e.target.value)} placeholder="Short bowel · Intestinal failure …" />
              </div>
            </>
          )}
          {!older && (<>
          <div className="row-2 pair-row">
            <div className="field">
              <label>Multiples <span className="unit">(optional)</span></label>
              <select className="sel" value={twin} onChange={e => {
                setTwin(e.target.value);
                if (!e.target.value) setMultiplesCount("");
              }}>
                <option value="">—</option><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
              </select>
            </div>
            <div className="field">
              <label>How many <span className="unit">(twin/triplet/quad)</span></label>
              <select className="sel" value={multiplesCount} disabled={!twin} onChange={e => setMultiplesCount(e.target.value)}>
                <option value="">—</option>
                <option value="2">2 · Twin</option>
                <option value="3">3 · Triplet</option>
                <option value="4">4 · Quadruplet</option>
              </select>
            </div>
          </div>
          <div style={{ height: 10 }} />
          <div className="row-3">
            <div className="field">
              <label>Birth weight <span className="unit">(g)</span></label>
              <input type="number" min="0" className="inp" value={bw || ""} onChange={e => setBw(Math.max(0, parseInt(e.target.value) || 0))} placeholder="0" />
            </div>
            <div className="field">
              <label>GA <span className="unit">(weeks + days)</span></label>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <select className="sel" value={gaW} onChange={e => setGaW(e.target.value)} style={{ flex: 1 }}>
                  <option value="">wk</option>
                  {GA_WEEK_OPTIONS.map(w => <option key={w} value={w}>{w}</option>)}
                </select>
                <span style={{ color: "var(--ink-3)", fontWeight: 500 }}>+</span>
                <select className="sel" value={gaD} onChange={e => setGaD(e.target.value)} style={{ width: 68 }}>
                  <option value="">d</option>
                  {[0,1,2,3,4,5,6].map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Sex</label>
              <select className="sel" value={sex} onChange={e => setSex(e.target.value)}>
                {sex === "" && <option value="">— เลือก —</option>}
                <option value="boys">Male</option><option value="girls">Female</option>
              </select>
            </div>
          </div>
          <div style={{ height: 10 }} />
          <div className="row-2">
            <div className="field">
              <label>Admit date</label>
              <input type="date" className="inp" max={today} min={D_R.ADMIT_DATE_MIN}
                value={admitDate} onChange={e => setAdmitDate(e.target.value)} />
              <AdmitDateIssue issue={admitIssue} correction={admitCE} onFix={setAdmitDate} />
            </div>
            <div className="field">
              <label>DOL at admit</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="number" className="inp" min={1} style={{ flex: 1 }} value={admitDol}
                  onChange={e => {
                    const v = e.target.value;
                    setAdmitDol(v === "" ? "" : Math.max(1, parseInt(v, 10) || 1));
                  }} />
                {admitDol > 1 && (
                  <span style={{ fontSize: 11, color: "var(--ink-3)", whiteSpace: "nowrap" }}>
                    DOB: {dob}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div style={{ height: 10 }} />
          <div className="row-2">
            <div className="field">
              <label>Length at birth <span className="unit">(cm)</span></label>
              <input type="number" min="0" className="inp" step={0.1} value={len || ""} onChange={e => setLen(Math.max(0, parseFloat(e.target.value) || 0))} placeholder="0" />
            </div>
            <div className="field">
              <label>HC at birth <span className="unit">(cm)</span></label>
              <input type="number" min="0" className="inp" step={0.1} value={hc || ""} onChange={e => setHc(Math.max(0, parseFloat(e.target.value) || 0))} placeholder="0" />
            </div>
          </div>
          <div style={{ height: 10 }} />
          {skWard && (
            <>
              <SkBedFields value={bed} onChange={setBed} wards={wards} occupancy={occupancy} startAt={pickedRun.current || ward} onWard={keepRun} />
              <div style={{ height: 10 }} />
              <div className="field">
                <label>Diagnosis</label>
                <input className="inp" value={dx} onChange={e => setDx(e.target.value)} placeholder="ELBW · RDS …" />
              </div>
            </>
          )}
          {!skWard && (
          <div className="row-2">
            <div className="field">
              <label>Bed</label>
              <BedSelect value={bed} onChange={setBed} allowUnassigned={D_R.TEST_AREA_OPEN} occupancy={occupancy} wards={wards} />
              {D_R.TEST_AREA_OPEN && !D_R.normalizeBed(bed) && (
                <div className="test-bed-note" style={{ fontSize: 11, color: "var(--warn)", marginTop: 4 }}>
                  ไม่เลือกเตียง = คนไข้ทดสอบ เก็บในเครื่องนี้ ไม่บันทึกเข้าระบบ
                </div>
              )}
              {bedTaken && (
                <div style={{ fontSize: 11, color: "var(--crit)", marginTop: 4 }}>
                  {D_R.bedTakenMsg(D_R.normalizeBed(bed), bedTaken)}
                </div>
              )}
            </div>
            <div className="field">
              <label>Diagnosis</label>
              <input className="inp" value={dx} onChange={e => setDx(e.target.value)} placeholder="ELBW · RDS …" />
            </div>
          </div>
          )}
          </>)}
          <PnIndicationFields indication={pnIndication} onIndication={setPnIndication}
            liverDx={liverDx} onLiverDx={setLiverDx} renalDx={renalDx} onRenalDx={setRenalDx} />
          {olderStop && <div className="older-child-stop" role="alert" style={{ marginTop: 14, fontSize: 13, lineHeight: 1.55, color: "var(--crit)" }}>{olderStop}</div>}
          {olderChildIssueShown(olderIssue) && <div className="older-child-issue" role="alert" style={{ marginTop: 14, fontSize: 13, lineHeight: 1.55, color: "var(--crit)" }}>{olderIssue}</div>}
          {submitError && <div style={{ marginTop: 14 }}><SubmitError error={submitError} /></div>}
          {duplicateAskedFor(registerPayload()) && (
            <div className="duplicate-ask" role="group" style={{ marginTop: 8, padding: "8px 12px", border: "1px solid var(--warn-line, var(--line-2))",
              borderRadius: 8, fontSize: 12, lineHeight: 1.5 }}>
              <div style={{ whiteSpace: "pre-line", marginBottom: 6 }}>{duplicateAsk}</div>
              <button type="button" className="btn" disabled={busy} onClick={confirmNewInfant}>
                เป็นคนละคน — ลงทะเบียนเป็นรายใหม่
              </button>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 20 }}>
            {!canSubmit && (
              <span style={{ fontSize: 11.5, color: "var(--ink-3)", marginRight: "auto" }}>
                {bedTaken || !bedOk ? (skWard ? "ใส่เลขเตียงที่ว่างก่อนลงทะเบียน" : "เลือกเตียงที่ว่างก่อนลงทะเบียน")
                : olderStop ? (skWard ? "รายนี้พ้นช่วง newborn แล้ว กดเลือกฟอร์มเด็กโตด้านบน" : "รายนี้พ้นช่วง newborn แล้ว ให้เปิด New session จากวอร์ดของ สก แล้วใช้ฟอร์มเด็กโต")
                : admitIssue ? "แก้วันที่รับเข้าก่อนลงทะเบียน — ทุกเป้าหมายสารอาหารคิดจากวันนี้"
                : !nameOk ? "กรอกชื่อ + นามสกุล อย่างละ 2 ตัวอักษรก่อนลงทะเบียน"
                : older ? (olderChildIssueShown(olderIssue) ? "แก้ตามข้อความสีแดงก่อนลงทะเบียน" : olderIssue || "เลือก Sex ก่อนลงทะเบียน")
                : "กรอกน้ำหนักแรกเกิด · GA · เพศ ให้ครบก่อนลงทะเบียน"}
              </span>
            )}
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={!canSubmit || busy} onClick={() => submit(registerPayload())}>
              <Icon name="save" size={14} color="#fff" /> {busy ? "กำลังบันทึก…" : "Register"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Quick switcher (popup from topbar). It lists the whole unit — it is the
// way to any infant from any screen — and searches through the ward list's
// own D_R.searchPatients, so the two boxes answer a name the same way.
function PatientPicker({ patients, activeId, onSelect, onClose }) {
  const [q, setQ] = React.useState("");
  const byBed = [...patients].sort(bedSort);
  const found = q.trim() ? D_R.searchPatients(byBed, q).hits : byBed;
  // Every infant on the unit first, then those who have left it, each group
  // in bed (or search) order. A departed infant is still reachable here — an
  // admin works the archive through this list — but never above, or mistaken
  // for, the infant now in their old bed (see LeftUnitBed).
  const filtered = [...found.filter(isActivePatient), ...found.filter(p => !isActivePatient(p))];

  React.useEffect(() => {
    const h = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="picker-backdrop" onClick={onClose}>
      <div className="picker" onClick={e => e.stopPropagation()}>
        <div className="picker-h">
          <Icon name="search" size={16} color="var(--ink-3)" />
          {/* The ward list's wording (Pp, 2026-10-01); the label says "search". */}
          <input aria-label="ค้นหาผู้ป่วย" placeholder="เตียง / ชื่อ / นามสกุล" value={q} onChange={e => setQ(e.target.value)} autoFocus
            lang="th" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          <button className="btn sm" onClick={onClose}>Close</button>
        </div>
        <div style={{ padding: "6px 0", maxHeight: 480, overflowY: "auto" }}>
          {filtered.map(p => (
            <div key={p.sessionId}
              className="picker-row"
              onClick={() => { onSelect(p.sessionId); onClose(); }}
              style={{
                display: "grid",
                gridTemplateColumns: "84px 96px 64px 76px 1fr",
                gap: 10,
                alignItems: "center", padding: "10px 18px", cursor: "pointer",
                background: p.sessionId === activeId ? "var(--brand-bg)" : undefined,
                borderBottom: "1px solid var(--line-2)",
                opacity: isActivePatient(p) ? undefined : 0.6,
              }}
              onMouseEnter={e => { if (p.sessionId !== activeId) e.currentTarget.style.background = "var(--bg-2)"; }}
              onMouseLeave={e => { if (p.sessionId !== activeId) e.currentTarget.style.background = ""; }}
            >
              {isActivePatient(p)
                ? <BedChip p={p} stacked style={{ justifySelf: "start" }} />
                : <LeftUnitBed p={p} style={{ justifySelf: "start" }} />}
              <span>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{D_R.patientName(p) || "—"}</span>
                {/* Twins/multiples share initials by construction and are usually in
                    adjacent beds — without this label, two rows here can look identical
                    except for the small bed chip. Same label the registry table/cards
                    already show (multiplesLabel above); this is the one place it was missing. */}
                {p.twinSuffix && <span style={{ display: "block", fontSize: 10.5, color: "var(--ink-3)" }}>{multiplesLabel(p)}</span>}
              </span>
              <span className="mono" style={{ fontSize: 12, color: "var(--brand-2)", fontWeight: 600 }}>{D_R.isOlderChild(p) ? olderWho(p).age : D_R.fmtGA(p.ga)}</span>
              <span className="mono" style={{ fontSize: 12, color: "var(--ink-2)" }}>{D_R.isOlderChild(p) ? `${olderWho(p).kg} kg` : `${p.bw.toLocaleString()}g`}</span>
              <span style={{ color: "var(--ink-3)", fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.diagnosis || "—"}</span>
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: "32px 18px", textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>ไม่พบผู้ป่วย</div>
          )}
        </div>
      </div>
    </div>
  );
}

// Edit of an older child's record (data.js isOlderChild): the fields its form registered, and nothing of the
// newborn record's GA, DOL or growth rows. The bed and the status are changed from the ward list's two chips
// (Transfer, Status), as for every record.
function EditOlderChildModal({ patient, onClose, onSubmit, onDelete, mergeBaseFor }) {
  const today = D_R.todayLocal();
  const storedName = D_R.splitPatientName(patient.name);
  const [nameIn, setNameIn] = React.useState(storedName
    ? { first: storedName.first, last: storedName.last, foreign: storedName.foreign }
    : { first: "", last: "", foreign: false });
  const nameOk      = D_R.nameComplete(nameIn.first, nameIn.last, nameIn.foreign);
  const nameKept    = !storedName && !nameIn.first && !nameIn.last;
  const start = (patient.weights || [])[0] || {};
  const sexKnown = patient.sex === "boys" || patient.sex === "girls";
  const [f, setF] = React.useState({
    weightKg: patient.bw > 0 ? D_R.kgLabel(patient.bw) : "", sex: sexKnown ? patient.sex : "",
    admitDate: patient.admissionDate || "", dob: patient.dob || "",
    heightCm: start.l ? String(start.l) : "", hcCm: start.hc ? String(start.hc) : "",
  });
  const on = (part) => setF(o => ({ ...o, ...part }));
  const [dx, setDx]             = React.useState(patient.diagnosis || "");
  const [pnIndication, setPnIndication] = React.useState(patient.pnIndication || "");
  const [liverDx, setLiverDx]   = React.useState(patient.liverDysfunction === true);
  const [renalDx, setRenalDx]   = React.useState(patient.renalDysfunction === true);
  const admitIssue = D_R.admissionDateIssue(f.admitDate, today);
  const admitCE    = D_R.toChristianEraDateStr(f.admitDate, today);
  const mergeBase  = useMergeBase(mergeBaseFor, patient.sessionId);
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  // A record erased under PDPA keeps no date of birth, and the server refuses a changed admission date on it (it
  // cannot ask the age again): both dates are shut, with a line that says why (the cold reader, 2026-12-29).
  const erased = D_R.isPdpaErased(patient) && !patient.dob;
  const issue = D_R.olderChildFormIssue({ weightKg: f.weightKg, dob: f.dob, admissionDate: f.admitDate, heightCm: f.heightCm, hcCm: f.hcCm,
    dobErased: erased });
  const canSave = (nameOk || nameKept) && f.sex !== "" && !issue && !admitIssue;
  const save = () => {
    const named = nameOk
      ? { name: D_R.composePatientName(nameIn.first, nameIn.last, nameIn.foreign), initials: D_R.nameInitials(nameIn.first, nameIn.last) }
      : {};
    // The start row follows the corrected weight, height and HC; any later row stays as it is.
    const rows = patient.weights || [];
    const weights = [{ ...(rows[0] || {}), ...olderChildStartRow(f) }, ...rows.slice(1)];
    submit({
      ...patient, ...named,
      bw: D_R.kgToGrams(f.weightKg), ga: 0, twinSuffix: "", multiplesCount: 0, sex: f.sex,
      diagnosis: dx, pnIndication, liverDysfunction: liverDx, renalDysfunction: renalDx,
      admissionDate: f.admitDate, dob: f.dob, ruleSet: D_R.OLDER_CHILD_SET, weights,
    }, mergeBase);
  };
  const handleDelete = () => {
    if (!onDelete) return;
    const label = D_R.patientName(patient) || patient.sessionId;
    window.NEOFEED_ASK.askThen(
      `ลบ session ${label} ถาวรใช่หรือไม่? ข้อมูลผู้ป่วยและบันทึกประจำวันทั้งหมดของ session นี้จะถูกลบออกจากระบบ — การลบนี้ไม่สามารถย้อนกลับได้`,
      () => { onDelete(patient); onClose(); });
  };
  return (
    <div className="picker-backdrop" onClick={onClose} data-back-confirm="Edit session">
      <div className="picker" style={{ width: 560 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Edit session · {patient.sessionId}</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18 }}>
          <NameFields value={nameIn} onChange={setNameIn} />
          <div style={{ height: 10 }} />
          <OlderChildFields f={f} on={on} today={today} admitIssue={admitIssue} admitCE={admitCE} datesLocked={erased} />
          {erased && (
            <div className="older-erased-note" style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 6, lineHeight: 1.5 }}>
              รายนี้ลบข้อมูลระบุตัวตาม PDPA แล้ว Admit date และ Date of birth แก้ไม่ได้ และระบบจะไม่บันทึกชื่อที่กรอกใหม่
            </div>
          )}
          <div style={{ height: 10 }} />
          <div className="field">
            <label>Diagnosis</label>
            <input className="inp" value={dx} onChange={e => setDx(e.target.value)} />
          </div>
          <PnIndicationFields indication={pnIndication} onIndication={setPnIndication}
            liverDx={liverDx} onLiverDx={setLiverDx} renalDx={renalDx} onRenalDx={setRenalDx} />
          <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 10 }}>
            <div>{D_R.normalizeBed(patient.currentBed) ? <>เตียง {D_R.bedLabelOf(patient.currentBed)}</> : "รอเตียง"}</div>
            <div>ถ้าจะย้ายเตียงหรือ discharge ให้ไปหน้ารายชื่อผู้ป่วย แล้วกดที่เตียงหรือสถานะของรายนี้</div>
          </div>
          {olderChildIssueShown(issue) && <div className="older-child-issue" role="alert" style={{ marginTop: 14, fontSize: 13, lineHeight: 1.55, color: "var(--crit)" }}>{issue}</div>}
          {!canSave && !olderChildIssueShown(issue) && (issue || f.sex === "") && (
            <div className="older-edit-hint" style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 10 }}>
              {issue ? issue.replace("ก่อนลงทะเบียน", "ก่อนบันทึก") : "เลือก Sex ก่อนบันทึก"}
            </div>
          )}
          <SubmitError error={submitError} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
            {onDelete && (
              <button className="btn" style={{ marginRight: "auto", color: "var(--crit)", borderColor: "var(--crit-line)" }}
                onClick={handleDelete} disabled={busy}>
                <Icon name="trash" size={14} color="var(--crit)" /> Delete session
              </button>
            )}
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={!canSave || busy} onClick={save}><Icon name="save" size={14} color="#fff" /> {busy ? "กำลังบันทึก…" : "Save changes"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Edit session. An older child's record opens its own modal; every other record the one below.
function EditPatientModal(props) {
  return D_R.isOlderChild(props.patient) ? <EditOlderChildModal {...props} /> : <EditNewbornModal {...props} />;
}
function EditNewbornModal({ patient, patients, onClose, onSubmit, onDelete, mergeBaseFor, canDeleteHop = false }) {
  const today = D_R.todayLocal();   // local date, not UTC
  // ชื่อ + นามสกุล (NameFields). A name already in the two-part form opens in
  // its two boxes and must stay complete. One from before 2026-09-25 — the
  // two-letter "ปพ", a nickname, a PDPA-erased row — does not split into
  // parts, so the boxes open empty and the stored name is kept exactly as it
  // is unless a whole new one is typed: opening a record to fix its diagnosis
  // must not demand, or quietly rewrite, a name.
  const storedName = D_R.splitPatientName(patient.name);
  const oldName    = storedName ? "" : D_R.patientName(patient);
  const [nameIn, setNameIn]     = React.useState(storedName
    ? { first: storedName.first, last: storedName.last, foreign: storedName.foreign }
    : { first: "", last: "", foreign: false });
  const nameOk      = D_R.nameComplete(nameIn.first, nameIn.last, nameIn.foreign);
  const nameKept    = !storedName && !nameIn.first && !nameIn.last;
  const nameMissing = !nameOk && !nameKept;
  // Birth weight, GA and sex are corrections of what was typed at
  // registration, not new clinical events — and every one of them silently
  // rescales the whole chart downstream if it is wrong: the ESPGHAN kcal /
  // protein bands and fluid targets are per-kg of the *current* weight but
  // anchored on birth weight for the Δ-birth and growth-velocity readouts,
  // `ga` drives the Fenton percentile and the `ga < 32` HMF threshold, and
  // `sex` picks which Fenton curve set is plotted. Until 2026-08-19 they were
  // read-only chips here, so a transposed "1090 → 1900" could only be fixed by
  // deleting the session and re-registering it — which takes the entire
  // Daily_Log with it (deletePatient drops every row for the sessionId).
  //
  // sessionId is deliberately NOT re-derived when bw changes. It is the key
  // Patient_Registry and Daily_Log are matched on (registerPatient's upsert,
  // updateDailyNutrition, deletePatient all scan for it), so regenerating it
  // would leave the patient's whole log stranded under an id nothing points
  // at any more. The BW baked into an old id is a label from the day it was
  // issued (an id drawn since 2026-09-27 carries none); `patient.bw` is the
  // clinical value, and that is what every calculation reads. Same reason
  // editing the name has never renamed it.
  const [bw, setBw]             = React.useState(patient.bw || 0);
  // Decode through gaTotalDays, not Math.floor/×10 by hand, so a hand-edited
  // sheet value like 27.9 seeds the selects as 27+6 — exactly what every
  // other reader of this field already decodes it to.
  //
  // A stored GA outside GA_WEEK_OPTIONS is NOT carried as an extra option the
  // way BedSelect carries an off-list bed: an unrecognized bed label is still
  // a real place, while a GA of 20 or 50 wk is a data error that every
  // downstream calculation would keep reading. It seeds blank instead, which
  // leaves the save button disabled until a real GA is picked.
  const gaTd                    = D_R.gaTotalDays(patient.ga);
  const gaStoredW               = Math.floor(gaTd / 7);
  const gaInRange               = GA_WEEK_OPTIONS.includes(gaStoredW);
  const [gaW, setGaW]           = React.useState(gaInRange ? String(gaStoredW) : "");
  const [gaD, setGaD]           = React.useState(gaInRange ? String(gaTd % 7) : "");
  // A sex the Fenton chart cannot use ("M" typed into the sheet and not caught
  // by app.jsx's normalizeSex, a blank cell) seeds BLANK and must be picked
  // before saving. It used to seed "boys" silently, so editing the diagnosis
  // re-saved an unknown sex as male (review UP-S4).
  const sexKnown                = patient.sex === "boys" || patient.sex === "girls";
  const [sex, setSex]           = React.useState(sexKnown ? patient.sex : "");
  // Seeded from the patient's own bed, normalized (so a legacy "NICU 1-1"
  // preselects the real "NICU 1" rather than leaving the dropdown blank and
  // silently re-saving the bogus value) — and with **no fallback bed**: a
  // patient with none recorded stays unassigned here, so editing their
  // diagnosis can't quietly admit them to whatever bed the default happened
  // to name. BedSelect renders the explicit "ยังไม่ระบุเตียง" choice for that.
  const [bed, setBed]           = React.useState(D_R.normalizeBed(patient.currentBed));
  // This patient is excluded, so re-saving them on the bed they are already
  // in is never blocked — only moving them onto someone else's is. That is
  // the whole difference between "save again" and "double-book".
  const occupancy = React.useMemo(
    () => D_R.bedOccupancy(patients, patient.sessionId), [patients, patient.sessionId]);
  const [dx, setDx]             = React.useState(patient.diagnosis || "");
  // Frontend only (Pp, 2026-11-05): see PnIndicationFields.
  const [pnIndication, setPnIndication] = React.useState(patient.pnIndication || "");
  const [liverDx, setLiverDx]   = React.useState(patient.liverDysfunction === true);
  const [renalDx, setRenalDx]   = React.useState(patient.renalDysfunction === true);
  // A status that is not one of the four (a cell typed by hand, "Expird")
  // seeds BLANK and must be picked before saving, as an unknown sex does: the
  // server refuses to store one since 2026-10-28 (_normStatus), and it used to
  // write it as Active, which brought the infant back onto the ward list.
  const statusKnown             = D_R.PATIENT_STATUSES.includes(D_R.patientStatus(patient));
  const [status, setStatus]     = React.useState(statusKnown ? D_R.patientStatus(patient) : "");
  // Asks about the record as it would be saved — with the status picked here,
  // not the stored one — so a discharged record can be corrected after its old
  // bed is reused, while setting it back to Active on that bed is still refused.
  const bedTaken  = status ? D_R.bedBlocker(patients, { sessionId: patient.sessionId, status, currentBed: bed }) : null;
  // Seed the admission-DOL field from the anchor (D_R.admissionDol: the DOL
  // of the admission date, from dob), not from weights[0].dol. An outborn
  // infant's birth measurement becomes weights[0] with DOL 1, so seeding from
  // the array re-derived a wrong dob on every later edit and persisted it
  // (2026-09-24 blocker). admissionDol also refuses a dob that is not a birth
  // date (one after the admission date) rather than seeding 1 from it, and
  // falls back to the array only for a record with no usable admission date.
  const initialDol1 = D_R.admissionDol(patient);
  const [dol1, setDol1]         = React.useState(initialDol1);
  // A record with NO admission date keeps none until someone types the real
  // one. Seeding `today` here meant simply opening such a record and saving
  // any unrelated correction stamped today as the admission — and DOL 20
  // became DOL 1, taking every DOL-indexed target down with it (2026-09-23).
  // The save is blocked instead, which is the only honest answer: the app
  // cannot compute a day of life without knowing when day one was.
  const [admitDate, setAdmitDate] = React.useState(patient.admissionDate || "");
  const admitIssue = D_R.admissionDateIssue(admitDate, today);
  const admitCE    = D_R.toChristianEraDateStr(admitDate, today);
  // Frozen at open — see useMergeBase.
  const mergeBase  = useMergeBase(mergeBaseFor, patient.sessionId);
  // Date of birth, kept in step with the two fields that define it. dolAtDate
  // anchors day of life on dob, so an admit-date or DOL-แรกรับ correction that
  // did not move dob would be a correction the DOL never saw. Same derivation,
  // and the same UTC-anchored helper, as NewPatientModal.
  const dob = React.useMemo(() => {
    if (!admitDate || admitIssue) return patient.dob || "";
    return D_R.dobFromAdmitDol(admitDate, dol1);
  }, [admitDate, dol1, admitIssue, patient.dob]);
  // A cleared DOL แรกรับ used to save as 1 — every DOL, PMA and DOL-banded
  // target moved to admission-on-the-birthday without anyone typing it.
  const dol1Missing = String(dol1).trim() === "";

  // Growth-chart rows keep their calendar day when this edit moves the DOL
  // anchor (2026-09-24): a measurement taken on the 15th stays on the 15th,
  // as every order already does, the birth row stays DOL 1 and the admission
  // row follows the admission DOL (D_R.anchorShiftDays / moveGrowthRows). A
  // move that puts a row on or before the day of birth, or onto another row,
  // blocks Save and says which. Arrays the record does not carry are left out
  // of the save, so the server's merge cannot read them as deleted.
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

  // GA stored as WW.D shorthand (e.g. 26+4 → 26.4), not decimal weeks — same
  // encoding NewPatientModal writes; see the GA/PMA section of the walkthrough.
  const ga = gaW !== "" ? parseInt(gaW, 10) + parseInt(gaD || 0, 10) / 10 : 0;
  // Same gate as registration: a 0/blank BW or GA would corrupt every
  // subsequent dose for this patient, so it can be corrected but not cleared.
  const canSave = bw > 0 && gaW !== "" && sex !== "" && status !== "" && !nameMissing && !bedTaken && !admitIssue && !dol1Missing && !growth.conflict;
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  // A bed changed or cleared here is a move, and records the bed left in
  // "Previous beds" exactly as ⇄ does (Pp, 2026-09-27). Without it, clearing
  // the bed of an infant in NICU 5 who came up from SCN 2 read "รอเตียง · จาก
  // SCN 2" and moved them to the SCN list. Re-saving a legacy spelling
  // ("NICU-5" → "NICU 5") is not a move, and neither is giving a parked or
  // unbedded infant a bed: there is no bed to leave. Nor is correcting the
  // bed on a record that had already left the unit — that baby left the bed
  // on their discharge day, not today. One hop per dialog, so a retried save
  // re-sends the same one (see D_R.bedHop).
  const bedLeft  = D_R.normalizeBed(patient.currentBed);
  const hopRef   = React.useRef(null);
  const bedMoves = (next) => D_R.isOnUnit(patient) && !!bedLeft && next !== bedLeft;
  // "Previous beds" lines marked ลบ (Pp, 2026-11-12: easy to find, and one
  // more confirm before it goes). A tap marks a line; Save asks once more,
  // naming each line, then sends the record without them. Doctor and admin
  // only; the backend puts a line back for anyone else.
  const [hopsGone, setHopsGone] = React.useState(() => new Set());
  const toggleHop = (i) => setHopsGone(prev => {
    const next = new Set(prev);
    next.has(i) ? next.delete(i) : next.add(i);
    return next;
  });
  const hopLabel = (h) => `${D_R.bedLabelOf(D_R.normalizeBed(h.bed)) || "—"} until ${h.date}`;

  // Permanently deletes the session — removes it from Patient_Registry and
  // every Daily_Log row for it on the server (`handleDeletePatient` in
  // app.jsx → the `deletePatient` GAS action), not just this browser's view.
  // Used to be local-only (see HANDOFF.md for why that stopped being enough:
  // the next reload/sync just pulled the same row back in), so the confirm
  // below is now the only thing standing between a click and an
  // unrecoverable deletion — worded accordingly. onDelete is only ever
  // passed in for a doctor or an admin (gated at the call site in app.jsx,
  // Pp 2026-11-15); the Dashboard's per-entry trash icon stays admin only.
  const handleDelete = () => {
    if (!onDelete) return;
    const label = D_R.patientName(patient) || patient.sessionId;
    window.NEOFEED_ASK.askThen(
      `ลบ session ${label} ถาวรใช่หรือไม่? ข้อมูลผู้ป่วยและบันทึกประจำวันทั้งหมดของ session นี้จะถูกลบออกจากระบบ — การลบนี้ไม่สามารถย้อนกลับได้`,
      () => { onDelete(patient); onClose(); });
  };

  // Expired asks first, then a deleted Previous bed asks; each yes leads to the next.
  const save = () => confirmStatusChange(patient, status, () => {
    const keptHops = (patient.bedHistory || []).filter((_, i) => !(canDeleteHop && hopsGone.has(i)));
    const hopsDeleted = (patient.bedHistory || []).length - keptHops.length;
    if (hopsDeleted > 0) {
      window.NEOFEED_ASK.askThen(
        `ลบออกจาก Previous beds ${hopsDeleted} รายการ?\n` +
        (patient.bedHistory || []).filter((_, i) => hopsGone.has(i)).map(h => `• ${hopLabel(h)}`).join("\n") +
        `\n(ลงผิด) การลบนี้ไม่สามารถย้อนกลับได้`,
        () => saveEdit(keptHops, hopsDeleted));
      return;
    }
    saveEdit(keptHops, hopsDeleted);
  });
  const saveEdit = (keptHops, hopsDeleted) => {
    // status and statusDate as the ward list's status chip writes them
    // (D_R.statusChange): statusDate is the day the patient left Active, and
    // the list hides an archived name 7 days after it.
    const statusFields = D_R.statusChange(patient, status, today);
    // weights[0] is the measurement NewPatientModal seeds from the birth
    // weight, so a corrected BW has to carry into it or the Fenton chart and
    // the registry's "Δ birth" keep plotting the typo. Only when it still
    // matches the old bw, though: once someone has edited that first row on
    // its own (or the patient was admitted at DOL > 1, where it is an
    // admission weight rather than a birth weight that happens to differ),
    // it is a real measurement and not ours to overwrite.
    const bwChanged = Number(bw) !== Number(patient.bw);
    const seeded = (patient.weights || []).map((w, i) =>
      (i === 0 && w && bwChanged && Number(w.w) === Number(patient.bw)) ? { ...w, w: Number(bw) } : w);
    // Then every row keeps its calendar day through an anchor correction (see
    // `growth`). A plain edit (diagnosis, bed, discharge) moves no row: the
    // shift is 0 and the admission DOL unchanged (2026-09-24 blocker).
    const weights = D_R.moveGrowthRows(seeded, growth.shift, initialDol1, growth.dolAfter).rows;
    // sessionId never follows a corrected name (see the note on bw above);
    // `initials` does, as it always followed the name.
    const named = nameOk
      ? { name: D_R.composePatientName(nameIn.first, nameIn.last, nameIn.foreign),
          initials: D_R.nameInitials(nameIn.first, nameIn.last) }
      : {};
    const nextBed = D_R.normalizeBed(bed);
    const moved = bedMoves(nextBed)
      ? { bedHistory: [...keptHops, (hopRef.current = hopRef.current || D_R.bedHop(bedLeft))] }
      : hopsDeleted > 0 ? { bedHistory: keptHops } : {};
    submit({
      ...patient,
      ...named,
      ...moved,
      bw: Number(bw), ga, sex,
      currentBed: nextBed,
      diagnosis: dx,
      pnIndication, liverDysfunction: liverDx, renalDysfunction: renalDx,
      ...statusFields,
      admissionDate: admitDate,
      dob,
      weights,
      ...("lengths" in growth.moved ? { lengths: growth.moved.lengths } : {}),
      ...("hcs" in growth.moved ? { hcs: growth.moved.hcs } : {}),
    }, mergeBase);
  };

  return (
    <div className="picker-backdrop" onClick={onClose} data-back-confirm="Edit session">
      <div className="picker" style={{ width: 560 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Edit session · {patient.sessionId}</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row-3">
            <div className="field">
              <label>Birth weight <span className="unit">(g)</span></label>
              <input type="number" min="0" className="inp" value={bw || ""}
                onChange={e => setBw(Math.max(0, parseInt(e.target.value, 10) || 0))} placeholder="0" />
            </div>
            <div className="field">
              <label>GA <span className="unit">(weeks + days)</span></label>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <select className="sel" value={gaW} onChange={e => setGaW(e.target.value)} style={{ flex: 1 }}>
                  <option value="">wk</option>
                  {GA_WEEK_OPTIONS.map(w => <option key={w} value={w}>{w}</option>)}
                </select>
                <span style={{ color: "var(--ink-3)", fontWeight: 500 }}>+</span>
                <select className="sel" value={gaD} onChange={e => setGaD(e.target.value)} style={{ width: 64 }}>
                  <option value="">d</option>
                  {[0,1,2,3,4,5,6].map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Sex</label>
              <select className="sel" value={sex} onChange={e => setSex(e.target.value)}>
                {sex === "" && <option value="">— เลือก —</option>}
                <option value="boys">Male</option><option value="girls">Female</option>
              </select>
            </div>
          </div>
          {!sexKnown && (
            <div style={{ padding: "8px 12px", background: "var(--warn-bg)", border: "1px solid var(--warn-line)", borderRadius: 8, fontSize: 11.5, color: "var(--warn-ink)", lineHeight: 1.5 }}>
              เพศในทะเบียนของ session นี้ไม่ถูกต้อง{patient.sex ? <> (<strong>{String(patient.sex)}</strong>)</> : null} —
              เลือก Male หรือ Female ก่อนจึงจะบันทึกได้ (ใช้เลือกกราฟ Fenton)
            </div>
          )}
          {!statusKnown && (
            <div style={{ padding: "8px 12px", background: "var(--warn-bg)", border: "1px solid var(--warn-line)", borderRadius: 8, fontSize: 11.5, color: "var(--warn-ink)", lineHeight: 1.5 }}>
              Status ในทะเบียนของ session นี้ไม่ถูกต้อง (<strong>{D_R.patientStatus(patient)}</strong>) —
              เลือก Status ก่อนจึงจะบันทึกได้
            </div>
          )}
          {gaTd > 0 && !gaInRange && (
            <div style={{ padding: "8px 12px", background: "var(--warn-bg)", border: "1px solid var(--warn-line)", borderRadius: 8, fontSize: 11.5, color: "var(--warn-ink)", lineHeight: 1.5 }}>
              GA เดิมของ session นี้ (<strong>{D_R.fmtGA(patient.ga)} wk</strong>) อยู่นอกช่วง 22–43 wk ที่ระบบรองรับ —
              เลือก GA ใหม่ก่อนจึงจะบันทึกได้
            </div>
          )}
          {Number(bw) !== Number(patient.bw) && bw > 0 && (
            <div style={{ padding: "8px 12px", background: "var(--bg-2)", borderRadius: 8, fontSize: 11.5, color: "var(--ink-2)", lineHeight: 1.5 }}>
              แก้ BW จาก <strong>{patient.bw} g</strong> เป็น <strong>{bw} g</strong> — เป้าหมายสารอาหารและกราฟ Fenton
              จะคำนวณใหม่ทั้งหมด ส่วนรหัส session <strong>{patient.sessionId}</strong> ยังคงเดิม (เป็นคีย์ของบันทึกประจำวันทุกรายการ)
            </div>
          )}
          <NameFields value={nameIn} onChange={setNameIn} />
          {oldName && nameKept && (
            <div style={{ marginTop: -4, fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 }}>
              ชื่อเดิม <strong style={{ color: "var(--ink-2)" }}>{oldName}</strong> (แบบเดิม) —
              เว้นว่างไว้เพื่อใช้ชื่อเดิม หรือกรอกชื่อ + นามสกุลใหม่ อย่างละ 2 ตัวอักษร
            </div>
          )}
          <div className="row-3">
            <div className="field">
              <label>DOL แรกรับ</label>
              <input type="number" className="inp" min={1} value={dol1}
                onChange={e => {
                  const v = e.target.value;
                  setDol1(v === "" ? "" : Math.max(1, parseInt(v, 10) || 1));
                }} />
            </div>
            <div className="field">
              <label>Admit date</label>
              <input type="date" className="inp" max={today} min={D_R.ADMIT_DATE_MIN}
                value={admitDate} onChange={e => setAdmitDate(e.target.value)} />
              <AdmitDateIssue issue={admitIssue} correction={admitCE} onFix={setAdmitDate} />
            </div>
            <div className="field">
              <label>Status</label>
              <select className="sel" value={status} onChange={e => setStatus(e.target.value)}>
                {status === "" && <option value="">— เลือก —</option>}
                {D_R.PATIENT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="row-2">
            <div className="field">
              <label>Bed</label>
              <BedSelect value={bed} onChange={setBed} allowUnassigned occupancy={occupancy} />
            </div>
            <div className="field">
              <label>Diagnosis</label>
              <input className="inp" value={dx} onChange={e => setDx(e.target.value)} placeholder="ELBW · RDS …" />
            </div>
          </div>
          {(patient.bedHistory || []).length > 0 && (
            <div className="field">
              <label>Previous beds</label>
              {patient.bedHistory.map((h, i) => {
                const gone = canDeleteHop && hopsGone.has(i);
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40, fontSize: 13 }}>
                    <span style={gone ? { textDecoration: "line-through", color: "var(--ink-4)" } : null}>
                      {D_R.bedLabelOf(D_R.normalizeBed(h.bed)) || "—"} <span style={{ color: "var(--ink-4)" }}>until {h.date}</span>
                    </span>
                    {canDeleteHop && (
                      <button type="button" className="btn bed-hop-delete"
                        style={{ marginLeft: "auto", minHeight: 36, padding: "4px 14px", fontSize: 13,
                          ...(gone ? {} : { color: "var(--crit)", borderColor: "var(--crit-line)" }) }}
                        disabled={busy} aria-pressed={gone}
                        aria-label={`${gone ? "เลิกลบ" : "ลบ"} ${hopLabel(h)} ออกจาก Previous beds`}
                        onClick={() => toggleHop(i)}>
                        {gone ? "เลิกลบ" : "ลบ"}
                      </button>
                    )}
                  </div>
                );
              })}
              {canDeleteHop && hopsGone.size > 0 && (
                <div style={{ fontSize: 11.5, color: "var(--crit)" }}>
                  จะลบ {hopsGone.size} รายการเมื่อกด Save (ถามยืนยันอีกครั้ง)
                </div>
              )}
            </div>
          )}
          <PnIndicationFields indication={pnIndication} onIndication={setPnIndication}
            liverDx={liverDx} onLiverDx={setLiverDx} renalDx={renalDx} onRenalDx={setRenalDx} />
          {!canSave && (
            <div style={{ fontSize: 11.5, color: bedTaken || growth.conflict ? "var(--crit)" : "var(--ink-3)", textAlign: "right" }}>
              {bedTaken ? D_R.bedTakenMsg(D_R.normalizeBed(bed), bedTaken)
                : growth.conflict
                  ? `การแก้วันรับ/DOL แรกรับนี้จะย้ายค่าที่วัดไว้ของ DOL ${growth.conflict.dol} ไป${growth.conflict.to <= 1
                      ? "อยู่ตรงหรือก่อนวันเกิด"
                      : `ทับ DOL ${growth.conflict.to} ที่มีค่าที่วัดไว้แล้ว`} — ตรวจสอบวันรับและ DOL แรกรับ`
                : nameMissing ? "กรอกชื่อ + นามสกุลให้ครบ อย่างละ 2 ตัวอักษร"
                : dol1Missing ? "ต้องระบุ DOL แรกรับก่อนบันทึก"
                : admitIssue ? "แก้วันที่รับเข้าก่อนบันทึก"
                : sex === "" ? "ต้องระบุเพศก่อนบันทึก"
                : status === "" ? "ต้องเลือก Status ก่อนบันทึก"
                : "ต้องระบุน้ำหนักแรกเกิด · GA ก่อนบันทึก"}
            </div>
          )}
          <SubmitError error={submitError} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
            {onDelete && (
              <button className="btn" style={{ marginRight: "auto", color: "var(--crit)", borderColor: "var(--crit-line)" }}
                onClick={handleDelete} disabled={busy}>
                <Icon name="trash" size={14} color="var(--crit)" /> Delete session
              </button>
            )}
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={!canSave || busy} onClick={save}><Icon name="save" size={14} color="#fff" /> {busy ? "กำลังบันทึก…" : "Save changes"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Transfer bed modal ───────────────────────────────────────
// Moving a patient out of NICU is the one bed change that happens on a
// schedule (step-down to SCN), and the ward numbers its SCN beds by running
// order rather than by geography — so the ward buttons here jump straight to
// the next free number in a ward instead of making the user read down a
// 30-entry dropdown for the first gap. The dropdown is still there for a
// deliberate pick; occupied beds are disabled in both paths.
function TransferBedModal({ patient, patients, onClose, onSubmit, mergeBaseFor }) {
  // An older child of สก. (data.js isOlderChild) moves inside สก. only: the server refuses NICU and SCN
  // (PAED_WARD_MSG). Its dialog is the form's own Ward list and bed number, over every ward of สก.: a move may
  // go to a ward the account does not hold, as a newborn's may (BedSelect), and the server allows it.
  const older = D_R.isOlderChild(patient);
  // Both sides normalized so a legacy "NICU 1-1" record preselects "NICU 1"
  // and re-picking that same bed still counts as "no change" (rather than
  // writing a spurious bedHistory hop from "NICU 1-1" to "NICU 1").
  const currentBed = D_R.normalizeBed(patient.currentBed);
  const [bed, setBed] = React.useState(currentBed);
  // Excludes this patient: their own bed is not an obstacle to moving them.
  const occupancy = React.useMemo(
    () => D_R.bedOccupancy(patients, patient.sessionId), [patients, patient.sessionId]);
  const bedTaken = occupancy.get(D_R.normalizeBed(bed)) || null;
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  // Frozen at open — a transfer saved after a background sync must not carry
  // that sync's record as its merge base (see useMergeBase).
  const mergeBase = useMergeBase(mergeBaseFor, patient.sessionId);

  // Next free running number per ward, recomputed as the census changes. ""
  // means the ward is full — the button is disabled rather than clearing the
  // selection, since "no free bed" must never read as "unassign".
  // The infant's own bed is not free for this: it is where they are. Until
  // 2026-09-27 it was searched with them excluded, so an infant in NICU 1 was
  // offered "NICU · NICU 1", already highlighted, a move that goes nowhere.
  // One button per run of beds in the ward table (NICU, iso, SCN).
  const RUNS = D_R.WARD_BED_RUNS.map(r => r.prefix);
  const nextFree = React.useMemo(() => {
    const out = {};
    RUNS.forEach(w => { out[w] = D_R.nextFreeBed(patients, w); });
    return out;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patients]);

  // The hop this dialog records, made on the first save or park and re-sent
  // unchanged on a retry, so the server can tell a retry from a second move
  // (see D_R.bedHop).
  const hopRef = React.useRef(null);
  const hop = () => (hopRef.current = hopRef.current || D_R.bedHop(currentBed));

  const save = () => {
    const next = D_R.normalizeBed(bed);
    if (!next || next === currentBed) { onClose(); return; }
    // Re-checked here and not only at the dropdown: `patients` is a synced
    // snapshot, so another device can have filled this bed since it loaded.
    // The backend refuses it a third time — this is the message that explains
    // what to do about it.
    const holder = occupancy.get(next);
    if (holder) { window.NEOFEED_ASK.tell(D_R.bedTakenMsg(next, holder)); return; }
    // A parked patient already recorded the bed they left when they were
    // parked; a blank hop would only add an empty line to "Previous beds".
    const bedHistory = currentBed
      ? [...(patient.bedHistory || []), hop()]
      : (patient.bedHistory || []);
    submit({ ...patient, currentBed: next, bedHistory }, mergeBase);
  };

  // Park: leave this bed now, choose the new one later (Praew, 2026-09-23 —
  // "ให้สามารถย้ายเตียงแปะไว้ก่อนได้"). Frees the bed so the patient moving in
  // can be saved; this one stays on the same ward list as "รอเตียง" with every
  // order, weight and log untouched. A blank bed is not an occupancy, so the
  // backend's one-infant-per-bed check has nothing to refuse.
  const park = () => {
    if (!currentBed) { onClose(); return; }
    const bedHistory = [...(patient.bedHistory || []), hop()];
    submit({ ...patient, currentBed: "", bedHistory }, mergeBase);
  };

  return (
    <div className="picker-backdrop" onClick={onClose} data-back-confirm="Transfer bed">
      <div className="picker" style={{ width: 400 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Transfer bed · {D_R.patientName(patient)}</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>

          {older && (
            <div className="older-transfer">
              <div style={{ fontSize: 13, color: "var(--ink-2)", marginBottom: 10 }}>
                {currentBed
                  ? <>ตอนนี้อยู่ <span className="chip"><span className="d" />{D_R.bedLabelOf(currentBed)}</span></>
                  : <>ตอนนี้รอเตียง{D_R.lastBed(patient) ? <> (จาก {D_R.bedLabelOf(D_R.lastBed(patient))})</> : null}</>}
              </div>
              <SkBedFields value={bed} onChange={setBed} wards={null} occupancy={occupancy} quietTaken startAt={D_R.bedWard(currentBed || D_R.lastBed(patient))} />
            </div>
          )}

          {!older && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--ink-2)" }}>
            <span className="chip"><span className="d" />{D_R.bedLabelOf(currentBed) || "—"}</span>
            <span style={{ color: "var(--ink-3)" }}>→</span>
            <BedSelect value={bed} onChange={setBed} style={{ flex: 1 }} occupancy={occupancy} occupiedSelectable />
          </div>
          )}

          {/* Next free running number per ward — one tap for the common
              NICU → SCN step-down. */}
          {!older && (
          <div>
            <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginBottom: 6 }}>ย้ายไปเตียงว่างถัดไป</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {RUNS.map(w => (
                <button key={w} className={`btn${bed === nextFree[w] && nextFree[w] ? " primary" : ""}`}
                  style={{ fontSize: 12 }}
                  disabled={!nextFree[w]}
                  onClick={() => setBed(nextFree[w])}>
                  {(D_R.WARD_BED_RUNS.find(r => r.prefix === w) || {}).bedLabel || w} · {D_R.bedLabelOf(nextFree[w]) || "เต็ม"}
                </button>
              ))}
            </div>
          </div>
          )}

          {bedTaken && (
            <div style={{ fontSize: 11.5, color: "var(--crit)" }}>
              {D_R.bedTakenMsg(D_R.normalizeBed(bed), bedTaken)}
              <div style={{ color: "var(--ink-3)", marginTop: 4 }}>
                สลับเตียง: เปิด ⇄ ของ {D_R.patientName(bedTaken) || bedTaken.sessionId} แล้วกด
                "พักไว้ก่อน" เตียงนี้จะว่าง จึงย้ายรายนี้เข้าได้
              </div>
            </div>
          )}

          {!currentBed && (
            <div style={{ fontSize: 11.5, color: "var(--warn-ink)" }}>
              รอเตียง — ย้ายออกจาก {D_R.bedLabelOf(D_R.lastBed(patient)) || "เตียงเดิม"} แล้ว เลือกเตียงใหม่ด้านบน
            </div>
          )}

          {/* Bed history */}
          {(patient.bedHistory || []).length > 0 && (
            <div style={{ fontSize: 11.5, color: "var(--ink-3)" }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Previous beds</div>
              {/* A line entered by mistake is deleted in Edit (Pp, 2026-11-12). */}
              {patient.bedHistory.map((h, i) => (
                <div key={i}>{D_R.bedLabelOf(D_R.normalizeBed(h.bed)) || "—"} <span style={{ color: "var(--ink-4)" }}>until {h.date}</span></div>
              ))}
            </div>
          )}

          <SubmitError error={submitError} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
            {currentBed && (
              <button className="btn" onClick={park} disabled={busy} style={{ marginRight: "auto" }}
                title="ย้ายออกจากเตียงนี้ก่อน แล้วค่อยเลือกเตียงใหม่ — ข้อมูลและ order ยังอยู่ครบ">
                พักไว้ก่อน
              </button>
            )}
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" onClick={save}
              disabled={!bed || D_R.normalizeBed(bed) === currentBed || !!bedTaken || busy}>
              <Icon name="save" size={14} color="#fff" /> {busy ? "กำลังบันทึก…" : "Confirm transfer"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Status modal ─────────────────────────────────────────────
// Opened by the status chip on the ward list (Pp, 2026-10-28: "กดปุ่ม active
// ก็จะสามารถเปลี่ยนตัวเลือก status ได้ และให้ save ที่เดิมที่เคย save"). It
// saves where Edit session saves a status: onEdit → app.jsx
// handleEditPatient → registerPatient, with the merge base frozen at open and
// the statusDate rule in D_R.statusChange. Nothing else on the record changes.
// Every screen that shows a status or depends on one (the list and its
// archive, the Active / Logged today / Needs entry tiles, the Dashboard
// strip, the admin census, the alerts, the bed guard) reads it from that one
// saved record through D_R.patientStatus and D_R.isOnUnit, so they all follow.
function StatusModal({ patient, patients, onClose, onSubmit, mergeBaseFor }) {
  const today   = D_R.todayLocal();   // local date, not UTC
  const current = D_R.patientStatus(patient);
  const [status, setStatus] = React.useState(current);
  const { busy, error: submitError, submit } = useModalSubmit(onSubmit, onClose);
  // Frozen at open (see useMergeBase), as in Edit session.
  const mergeBase = useMergeBase(mergeBaseFor, patient.sessionId);
  const bed = D_R.normalizeBed(patient.currentBed);
  // Back to Active on a bed another infant has been given since is refused,
  // as Edit session refuses it: asked of the record as it would be saved.
  const bedTaken = D_R.bedBlocker(patients, { sessionId: patient.sessionId, status, currentBed: bed });
  const changed  = status !== current;

  const save = () => {
    if (!changed) { onClose(); return; }
    confirmStatusChange(patient, status, () => submit({ ...patient, ...D_R.statusChange(patient, status, today) }, mergeBase));
  };
  // An older child's Edit has no bed, so "กด Edit" below led nowhere (the cold reader, 2026-12-29). Such a child
  // comes back to the list waiting for a bed, on the ward it left, and takes one with ⇄ as a parked child does.
  // The line it adds to "Previous beds" is dated the day the child left the unit, not today (as Edit session
  // reads a bed left on discharge), and is made once, so a second tap after a lost answer re-sends the same line.
  // It keeps bedHop's `at`, which is what tells two returns to one bed on one day apart (data.js bedHop).
  const older = D_R.isOlderChild(patient);
  const backHop = React.useRef(null);
  const backWaiting = () => {
    backHop.current = backHop.current || { ...D_R.bedHop(bed), date: D_R.normalizeDateStr(patient.statusDate) || today };
    submit({ ...patient, ...D_R.statusChange(patient, "Active", today), currentBed: "",
      bedHistory: [...(patient.bedHistory || []), backHop.current] }, mergeBase);
  };

  return (
    <div className="picker-backdrop" onClick={onClose} data-back-confirm="Status">
      <div className="picker" style={{ width: 400 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Status · {D_R.patientName(patient) || patient.sessionId}</div>
          <button className="icon-btn" aria-label="ปิด" onClick={onClose}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="status-pick" role="radiogroup" aria-label="Status">
            {D_R.PATIENT_STATUSES.map(s => (
              <button key={s} type="button" role="radio" aria-checked={status === s}
                className={"btn" + (status === s ? " primary" : "")} onClick={() => setStatus(s)}>
                {s}
              </button>
            ))}
          </div>

          {changed && !bedTaken && (
            <div style={{ fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 }}>
              {status === "Active"
                ? <>กลับเข้ารายชื่อ ward{bed ? <> ที่เตียง <strong>{D_R.bedLabelOf(bed)}</strong></>
                    : D_R.lastBed(patient) ? <> · รอเตียง (จาก {D_R.bedLabelOf(D_R.lastBed(patient))}) เลือกเตียงด้วย ⇄</> : null}</>
                : current === "Active"
                  ? <>ย้ายไปอยู่ในรายการ Discharged / Transferred / Expired{bed ? <> · เตียง <strong>{D_R.bedLabelOf(bed)}</strong> จะว่าง</> : null}</>
                  : <>เปลี่ยนจาก {current} เป็น {status}</>}
            </div>
          )}
          {bedTaken && (
            <div style={{ fontSize: 11.5, color: "var(--crit)", lineHeight: 1.5 }}>
              {D_R.bedTakenMsg(bed, bedTaken)}
              {!older && <div style={{ color: "var(--ink-3)", marginTop: 4 }}>หรือกด Edit เพื่อเลือกเตียงอื่นพร้อมกับเปลี่ยน status</div>}
              {older && status === "Active" && (
                <div className="older-back-waiting" style={{ marginTop: 8 }}>
                  <div style={{ color: "var(--ink-3)", marginBottom: 6 }}>ให้กลับเข้ารายชื่อแบบรอเตียงก่อน แล้วเลือกเตียงใหม่ด้วย ⇄</div>
                  <button type="button" className="btn" disabled={busy} onClick={backWaiting}>กลับเข้ารายชื่อ รอเตียง</button>
                </div>
              )}
            </div>
          )}

          <SubmitError error={submitError} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" onClick={save} disabled={!changed || !!bedTaken || busy}>
              <Icon name="save" size={14} color="#fff" /> {busy ? "กำลังบันทึก…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

window.PatientRegistry    = PatientRegistry;
window.WardTpnPage        = WardTpnPage;
window.PatientPicker      = PatientPicker;
window.EditPatientModal   = EditPatientModal;
