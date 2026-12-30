// ============================================================
// NeoFeed — clinical data, formulas, reference values
// Sources:
//   PN  → ESPGHAN/ESPEN/ESPR/CSPEN 2018 (Clin Nutr 2018)
//   EN  → ESPGHAN Committee on Nutrition 2022 (JPGN 2022)
//   EN  → WHO 2023 Preterm Feeding Guidelines
//   Thai PN Guideline พ.ศ. 2564 (สมาคมโภชนาการเด็กแห่งประเทศไทย)
// ============================================================

// ── Provenance stamp ────────────────────────────────────────
// CONSTANTS_VERSION identifies the exact set of clinical constants that
// produced a printed number. It is written into Daily_Log columns AF/AG and
// printed in the order form's footer, so "which values compounded this bag?"
// stays answerable after the fact. Until 2026-08-26 nothing recorded it: the
// sheet knew WHO submitted an order and WHEN, never WHICH VALUES it used.
//
// 🔴 BUMP THIS whenever a change below can move a printed dose — KCMH_STOCK,
// MAX_DEXTROSE_G_KG, K_BAG_MEQ_PER_L, TPN_TARGETS, ENTERAL_TARGETS, EN_DB —
// and, since 2026-09-18, whenever calculator.jsx logic can move a printed
// figure. Not for comments, labels or UI. Not for FENTON_* or WHO_*_LMS: only
// fenton.jsx reads them, for the Growth tab, and nothing they give is printed,
// saved or dosed (2026-10-19; 2026-09-05.1 did bump for FENTON_WEIGHT). Every save stamps it into
// calcInput, and a saved order stamped with another version prints only after
// it is saved again (calculator.jsx, calcMoved). The register of what each
// version contains is docs/CLINICAL_CONSTANTS.md.
//
// The immediate reason this exists: the Na acetate (3 mEq/mL) and KCl
// (2 mEq/mL) stock strengths were INFERRED from the KCMH worksheet's divisors,
// not read off a strength label (BACKLOG.md § Now). If the shelf check comes
// back different, the question is "which printed orders used the old divisor?"
// — and this column is the only thing that can answer it.
//
// Format YYYY-MM-DD or YYYY-MM-DD.N (N = that day's change sequence). Pinned
// by test/verify-provenance-stamp.cjs, which also rejects a leading = + - @
// because the sheet would read that as a formula.
const CONSTANTS_VERSION = "2026-12-25.1";

// APP_VERSION identifies the frontend that ran the arithmetic. It used to be
// maintained by hand and was not bumped between 2026-08-27 and 2026-09-11,
// across PR #58 and two other frontend releases — so every row saved in that
// window claimed the 08-27 frontend (2026-09-11 review, P1). appVersion()
// below now derives the stamp from the ?v= cache-bust tokens actually loaded,
// which change on every deploy by definition. APP_VERSION stays only as the
// fallback for a context with no <script> tags (the Node test harnesses).
const APP_VERSION = "2026-09-11-review";
let _appVersionCache = null;
function appVersion() {
  if (_appVersionCache) return _appVersionCache;
  try {
    const parts = [];
    document.querySelectorAll('script[src*="?v="]').forEach(s => {
      const m = String(s.getAttribute("src")).match(/^(?:.*\/)?([A-Za-z][\w-]*)\.(?:jsx?)\?v=([\w.-]+)/);
      if (m) parts.push(m[1][0].toLowerCase() + "=" + m[2]);
    });
    // Starts with a letter by construction, so the sheet never reads it as a
    // formula (verify-provenance-stamp.cjs rejects a leading = + - @).
    if (parts.length) return (_appVersionCache = parts.join(";"));
  } catch (e) { /* no DOM — fall through */ }
  return APP_VERSION;
}

// ── Publish-lock rollout flag ───────────────────────────────
// Gates the "Save / Submit / Print" design (approved 2026-09-10): a saved
// Daily_Log row starts as a draft (prints with a "รอผลแลป" watermark) until a
// clinician explicitly Submits it, which locks the row — further edits create
// a new revision instead of overwriting it. The backend (publishLog,
// updateDailyNutrition's revision branch) is unconditional and always
// correct regardless of this flag; this only controls whether the Submit
// button and the draft watermark are shown to staff.
//
// Defaults OFF. NeoFeed is a live clinical tool with no frontend deploy gate
// (AI_SDLC.md §5) — a `main` push reaches every NICU workstation within
// minutes, so a UI-visible behaviour change like this ships dark first and is
// flipped on deliberately once the backend has been exercised against a real
// login, not just the harnesses in test/.
//
// Since 2026-10-28 the lock does not wait for this flag: the one Submit button
// (Save draft beside it) saves and then locks the row (calculator.jsx
// handleSave; TPN team, "Submit แล้วไม่ให้แก้แล้ว"). The flag now governs only
// the older second Submit step and its watermark, and stays off.
const ENABLE_PUBLISH_GATE = false;

// ── Sync freshness — the staleness banner's decision ────────
// "Is the number on screen still trustworthy?" is a clinical-safety rule, so
// it lives here in the Business Logic layer rather than as a ternary inside
// app.jsx (TDD.md §5.2 lists the layer violations we are not adding to).
// app.jsx only renders what this returns.
//
// The thresholds are this app's latency requirement written down: a registry
// under 5 minutes old is fine on a ward round, 5–15 minutes is worth
// flagging, and past 15 minutes the figures should not be acted on without a
// refresh. Stated as numbers on purpose — "real time" that cannot be given as
// a number is a preference, not a requirement.
const SYNC_WARN_MS  =  5 * 60 * 1000;
const SYNC_STALE_MS = 15 * 60 * 1000;

// How often a VISIBLE tab pulls from GAS on its own, with nobody touching it.
//
// Until 2026-09-16 there was no such interval: the app re-synced on login, on
// tab focus/visibilitychange, and on day rollover, and nothing else. On a
// ward workstation that is the one device it never fires for — the tab sits
// open and focused on the registry all shift, so no focus event is ever
// raised and the data simply ages. It crossed SYNC_WARN_MS after five
// minutes, SYNC_STALE_MS after fifteen, and then the staleness banner stayed
// on screen permanently, telling the ward to press Sync by hand — which is
// how "sync ใช้เวลานานกว่าปกติ" was reported: not a slow request, a sync that
// was never issued.
//
// 4 min, against SYNC_WARN_MS = 5: short enough that an ordinary visible tab
// never reaches even the warn tier, so the banner goes back to meaning what
// its own comment says it means — something is actually wrong — instead of
// meaning "nobody has clicked anything for a while".
//
// Cost is bounded on purpose, because every sync is also an Audit_Log row
// (logAudit("readRegistry") in gas-backend.gs) and that sheet already grows
// without bound (AI_SDLC.md § 1). 4 min = 15 rows/hour per open tab, and the
// poll is suppressed whenever the tab is hidden, the device is offline, or a
// request is already in flight — a backgrounded tab costs nothing at all.
const SYNC_POLL_MS = 4 * 60 * 1000;

// Age of the last SUCCESSFUL sync, clamped at 0. A device clock that jumps
// backwards (or a DST shift) would otherwise give a negative age and read as
// impossibly fresh — the one direction this must never fail in.
function _syncAgeMs(s) {
  if (s.lastSyncMs == null) return null;
  var now = s.nowMs == null ? Date.now() : s.nowMs;
  return Math.max(0, now - s.lastSyncMs);
}

// → { level: "local" | "offline" | "stale" | "warn" | "ok", ageMs }
function syncFreshness(s) {
  s = s || {};
  // GAS not configured → local/mock development. Never a clinical banner.
  if (!s.gasOn) return { level: "local", ageMs: null };
  // No network explains any sync error, so it outranks one. Showing "sync
  // error" to someone whose wifi has dropped sends them at the wrong problem.
  if (s.online === false) return { level: "offline", ageMs: _syncAgeMs(s) };

  var age = _syncAgeMs(s);
  // A failure one second ago is not freshness, and a session that has never
  // synced has nothing to trust. Both are stale.
  if (age === null || s.syncState === "error") return { level: "stale", ageMs: age };
  if (age >= SYNC_STALE_MS) return { level: "stale", ageMs: age };
  if (age >= SYNC_WARN_MS)  return { level: "warn",  ageMs: age };
  return { level: "ok", ageMs: age };
}

// ── Enteral feed composition per 100 mL ─────────────────────
// Units: kcal, pro/fat/cho in g, na/k in mmol, ca/p in mg, osm in mOsm/kg H₂O.
// 1 oz = 30 mL: 20 kcal/oz = 67, 22 = 73, 24 = 80, 26 = 87, 27 = 90, 30 = 100 kcal/100 mL.
//
// Rebuilt 2026-10-17 from the sources themselves (provenance audit, Pp). Until
// then most formula rows came from docs/Chula_Handbook_Ed3_Reference.md, an AI
// extraction whose tables do not match the scanned book (commit 357d095): HiQ
// LF phosphorus was 76% high, Infatrini calcium 25% high, BM + HMF protein 13%
// high. Never use that .md as a source.
//
// So the source tables are copied below AS PRINTED, in the source's own units,
// and EN_DB is computed from them: each literal can be checked against its
// page, and a 24 or 27 kcal/oz row can never drift from its 20 kcal/oz row.
// Every row names its `source`. A row with none carries `unsourced: true`, and
// the Formula reference page says "No source" for it; the Calculator still
// offers it (Pp, 2026-10-20, until the feed formulas are revised). Checked by
// test/verify-en-db-sources.cjs, which holds its own copy of these tables. `osm` is shown on the Formula reference page only, and no
// calculation reads it; null means the source gives none at that strength.
const EN_MG_PER_MMOL = { na: 22.99, k: 39.10, ca: 40.08, p: 30.97 };
const EN_KCAL_PER_100ML = { 20: 67, 22: 73, 24: 80, 26: 87, 27: 90, 30: 100, 35: 117, 40: 133 };

// Chula Pediatric Nutrition Handbook, 3rd ed. (2565), docs/Nutrition PedCu Ed3.pdf.
// The formula tables are per 100 kcal, Na and K in mg. `kcalOz` is the strength
// the book prints the product at, the only one its osmolality applies to.
// p. = the book's printed page (the scanned PDF's page − 8).
const EN_SRC_CHULA_PER_100_KCAL = {
  // Table 5, p. 16 — preterm formula
  enfalacPremature: { pro: 3,   fat: 5.1, cho: 11,   naMg: 58, kMg: 100, ca: 120, p: 66, osm: 310, kcalOz: 24 },
  preNan:           { pro: 2.9, fat: 5.2, cho: 10.7, naMg: 43, kMg: 103, ca: 130, p: 76, osm: 263, kcalOz: 24 },
  hiQLbw:           { pro: 3.3, fat: 4.8, cho: 11.5, naMg: 86, kMg: 99,  ca: 123, p: 69, osm: 360, kcalOz: 24 },
  // Table 7, p. 18 — lactose-free formula
  enfalacLf:        { pro: 2.1, fat: 5.4, cho: 10.6, naMg: 46, kMg: 115, ca: 115, p: 77, osm: 200, kcalOz: 20 },
  hiQLf:            { pro: 2.4, fat: 5.2, cho: 10.8, naMg: 34, kMg: 80,  ca: 64,  p: 34, osm: 170, kcalOz: 20 },
  // Table 13, p. 26 — extensive hydrolysed casein formula
  nutramigenLgg:    { pro: 2.8, fat: 5.0, cho: 11.0, naMg: 47, kMg: 122, ca: 113, p: 78, osm: 320, kcalOz: 20 },
  // Table 14, p. 27 — extensive hydrolysed whey formula
  hiQPeptiGastro:   { pro: 2.7, fat: 5.3, cho: 10.4, naMg: 28, kMg: 98,  ca: 75.7, p: 42.3, osm: 220, kcalOz: 20 },
  // Table 16, p. 29 — Infatrini powder (4 scoops, 20 g, + water 90 mL = 100 mL)
  infatriniPowder:  { pro: 2.6, fat: 5.4, cho: 10.3, naMg: 37, kMg: 100, ca: 99,  p: 54, osm: 345, kcalOz: 30 },
};

// WHO 2006, Optimal feeding of low-birth-weight infants: technical review.
// Box 1.3.1 (p. 16): term mature milk (> 30 days), per litre.
const EN_SRC_WHO_TERM_MILK_PER_L = { kcal: 640, pro: 12, fat: 34, cho: 67, naMmol: 9.0, kMmol: 13.9, caMmol: 6.5, pMmol: 4.8 };
// Donor human milk (Pp, 2026-11-24, after a PubMed search: "ใช้ Mansen 2026").
// Mansen K, Sanders H, Taylor SN, Dunstan R, Israel-Ballard K, Perrin MT. Impact
// of fortifiers on donor milk nutrient composition. JPEN 2026;50(5):684-692,
// PMID 41942687. Table 1: unfortified, Holder-pasteurised donor milk, 1000
// simulated pools of five US milk-bank donors (400 donors), averages, as printed:
// true protein, fat and lactose in g/dL; metabolizable energy (Atwater) in
// kcal/oz; minerals in mg/L. Protein is TRUE protein, where the WHO row and labels give total protein;
// carbohydrate is lactose alone (HMOs 0.5 g/dL are not counted).
const EN_SRC_MANSEN_DONOR = { trueProG: 0.8, fatG: 3.2, lactoseG: 6.8, kcalOz: 17.7,
  caMgL: 258.9, kMgL: 447.6, naMgL: 101.0, pMgL: 134.0 };
// Chula Handbook p. 10 (PDF p. 18), "Human milk fortifier (per 4 packages)",
// Enfamil HMF (Mead Johnson) powder. The protein row reads 1 in every column,
// so the table is per 1 g protein whatever its title says. Pp, 2026-10-20: BM +
// HMF takes its fortifier from this page, not from WHO Box 1.3.3.
const EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN = { kcal: 13, fat: 0.9, cho: 0.4, naMg: 14.5, kMg: 26.4, ca: 81.8, p: 40.9 };
// The book gives no dose. One 4 g dose (4 packets) for 100 mL carries 1.1 g
// protein: WHO 2006 Box 1.3.3 (p. 19), the same product.
const EN_HMF_PROTEIN_G_PER_DOSE = 1.1;

// A Chula per-100-kcal column at a ward strength, per 100 mL.
function _enFromChula(col, kcalOz) {
  const kcal = EN_KCAL_PER_100ML[kcalOz], s = kcal / 100;
  return { kcal, pro: col.pro * s, fat: col.fat * s, cho: col.cho * s,
    na: col.naMg * s / EN_MG_PER_MMOL.na, k: col.kMg * s / EN_MG_PER_MMOL.k,
    ca: col.ca * s, p: col.p * s, osm: kcalOz === col.kcalOz ? col.osm : null };
}

// Term mature milk, Box 1.3.1 per litre → per 100 mL. Energy is the one
// departure: 67 is the 20 kcal/oz the label promises, inside Chula p. 8's
// mature-milk range (65.2–70 kcal/100 mL); the Box gives 64 ± 8.
const _EN_BM = (() => {
  const w = EN_SRC_WHO_TERM_MILK_PER_L;
  return { kcal: 67, pro: w.pro / 10, fat: w.fat / 10, cho: w.cho / 10,
    na: w.naMmol / 10, k: w.kMmol / 10,
    ca: w.caMmol * EN_MG_PER_MMOL.ca / 10, p: w.pMmol * EN_MG_PER_MMOL.p / 10, osm: null };
})();
// Mature milk + one dose of Enfamil HMF: the p. 10 column × 1.1 g protein.
// Osmolality stays null: p. 10 gives osmolarity in mOsm/L (377 estimated, 401
// from the literature), not the mOsm/kg H2O this field holds.
const _EN_BM_HMF = (() => {
  const h = EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN, g = EN_HMF_PROTEIN_G_PER_DOSE, b = _EN_BM;
  return { kcal: b.kcal + h.kcal * g, pro: b.pro + g, fat: b.fat + h.fat * g, cho: b.cho + h.cho * g,
    na: b.na + h.naMg * g / EN_MG_PER_MMOL.na, k: b.k + h.kMg * g / EN_MG_PER_MMOL.k,
    ca: b.ca + h.ca * g, p: b.p + h.p * g, osm: null };
})();
// FBM with PF: breast milk mixed with concentrated Enfalac A+ Preterm (the ward's
// PF), as the milk room's chart does it (Pp, 2026-11-11, photographed: "1 measuring
// scoop + 10 mL water = 13.6 mL concentrated milk"; updated 2026-03-21 for 22 and 24).
// The chart gives the concentrate's share of the volume per strength:
// 22 → 0.5 in 10 mL, 24 → 1 in 10, 27 → 2 in 10 (30 → 3 in 10, not offered).
// The milk is BM_20 (67 kcal) at (1 − share); the concentrate brings the rest of
// the strength's energy with the Chula Table 5 Enfalac Premature column. That keeps
// each strength at its labelled kcal: the chart's shares imply a concentrate of
// about 180–200 kcal/100 mL, not one fixed figure. No osmolality.
const EN_FBM_PF_CONC_SHARE = { 22: 0.05, 24: 0.1, 27: 0.2 };
function _enBmPlusPf(kcalOz) {
  const b = _EN_BM, c = EN_SRC_CHULA_PER_100_KCAL.enfalacPremature;
  const f = EN_FBM_PF_CONC_SHARE[kcalOz], kcal = EN_KCAL_PER_100ML[kcalOz];
  const m = 1 - f, s = (kcal - m * b.kcal) / 100;   // PF kcal ÷ 100
  return { kcal, pro: m * b.pro + c.pro * s, fat: m * b.fat + c.fat * s, cho: m * b.cho + c.cho * s,
    na: m * b.na + c.naMg * s / EN_MG_PER_MMOL.na, k: m * b.k + c.kMg * s / EN_MG_PER_MMOL.k,
    ca: m * b.ca + c.ca * s, p: m * b.p + c.p * s, osm: null };
}
const _EN_INFATRINI = _enFromChula(EN_SRC_CHULA_PER_100_KCAL.infatriniPowder, 30);
// Mansen Table 1 per 100 mL. kcal/oz → kcal/100 mL with the ward's 1 oz = 30 mL
// (17.7 → 59; at 29.57 mL it would be 59.9). No osmolality in the paper.
// 30 mL, not the paper's 29.57: Pp, 2026-11-24, "30 mL เหมือนนมอื่น" (Vera asked).
const _EN_DONOR = (() => {
  const m = EN_SRC_MANSEN_DONOR;
  return { kcal: m.kcalOz * 100 / 30, pro: m.trueProG, fat: m.fatG, cho: m.lactoseG,
    na: m.naMgL / 10 / EN_MG_PER_MMOL.na, k: m.kMgL / 10 / EN_MG_PER_MMOL.k,
    ca: m.caMgL / 10, p: m.pMgL / 10, osm: null };
})();
// Alternating feeds: the mean of the two rows, per nutrient. The feeds are
// never mixed in one bottle, so there is no osmolality to average.
const _EN_FBM_INF_MIX = (() => {
  const mean = {};
  for (const f of ["kcal", "pro", "fat", "cho", "na", "k", "ca", "p"]) mean[f] = (_EN_BM_HMF[f] + _EN_INFATRINI[f]) / 2;
  return { ...mean, osm: null };
})();

const _EN_CHULA = EN_SRC_CHULA_PER_100_KCAL;
const EN_DB = {
  // ── Breast Milk ────────────────────────────────────────────
  // Composition varies widely — use measured values (mid-IR analyser) when available
  BM_20: {
    label: "Breast Milk (20 kcal/oz, mature)",
    ..._EN_BM, lf: false,
    source: "WHO 2006 technical review, Box 1.3.1 (term mature milk); kcal: Chula Handbook p. 8",
    note: "Term mature milk. Composition varies greatly — use measured values when available",
  },

  // ── Preterm formula ────────────────────────────────────────
  // Pp, 2026-11-11: "PF ใช้ข้อมูลจาก brand Enfalac Premature formula". Until
  // then BM_PF_20 had no source (a term-formula profile kept from the first
  // commit, Pp 2026-10-20). Every strength is the book's Enfalac Premature
  // column; the milk room makes 20, 22, 24, 26 and 27 (Pp, 2026-11-11).
  BM_PF_20: {
    label: "Preterm Formula (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 20), lf: false,
    source: "Enfalac Premature, Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  BM_PF_22: {
    label: "Preterm Formula (22 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 22), lf: false,
    source: "Enfalac Premature, Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  BM_PF_24: {
    label: "Preterm Formula (24 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 24), lf: false,
    source: "Enfalac Premature, Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  BM_PF_26: {
    label: "Preterm Formula (26 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 26), lf: false,
    source: "Enfalac Premature, Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  BM_PF_27: {
    label: "Preterm Formula (27 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 27), lf: false,
    source: "Enfalac Premature, Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  // 22 kcal/oz is the ward's strength: "Preterm Formula (22 kcal/oz)" at 73
  // kcal/100 mL from the first commit until 357d095 named it Enfalac Premature
  // and set 74. The book prints the product at 24, so its osmolality (310)
  // does not apply here.
  FBM_PF_22: {
    label: "Enfalac Premature (22 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 22), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
    note: "Enfalac Premature (MJN) · Ca:P 1.8:1 · whey:casein 60:40",
  },
  // Added by 357d095 at 22 kcal/oz; the book prints it at 24 (osmolality 263
  // there). The book lists Pre Nan with the preterm formulas (Table 5), and so
  // does the nutrition unit (2026-10-25); the Calculator grouped it as
  // post-discharge from 2026-09-28 until then.
  PRENAN_22: {
    label: "Pre Nan (22 kcal/oz)",
    ..._enFromChula(_EN_CHULA.preNan, 22), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
    note: "Pre Nan (Nestlé) · Ca:P 1.7:1 · whey:casein 70:30",
  },
  // The ward mixes Enfalac Premature and Pre Nan at 22 and at 24 kcal/oz
  // (nutrition unit, 2026-10-25). 24 is the strength the book prints them at,
  // so here its osmolality applies.
  ENFALAC_PREM_24: {
    label: "Enfalac Premature (24 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 24), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
    note: "Enfalac Premature (MJN) · Ca:P 1.8:1 · whey:casein 60:40",
  },
  PRENAN_24: {
    label: "Pre Nan (24 kcal/oz)",
    ..._enFromChula(_EN_CHULA.preNan, 24), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
    note: "Pre Nan (Nestlé) · Ca:P 1.7:1 · whey:casein 70:30",
  },
  // Pp, 2026-11-11: every preterm formula at 20, 22, 24 and 27 kcal/oz,
  // from the book's per-100-kcal column (_enFromChula), as the 22 rows are.
  ENFALAC_PREM_20: {
    label: "Enfalac Premature (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 20), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  ENFALAC_PREM_27: {
    label: "Enfalac Premature (27 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 27), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal), concentrated to 27 kcal/oz",
  },
  PRENAN_20: {
    label: "Pre Nan (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.preNan, 20), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  PRENAN_27: {
    label: "Pre Nan (27 kcal/oz)",
    ..._enFromChula(_EN_CHULA.preNan, 27), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal), concentrated to 27 kcal/oz",
  },
  HIQLBW_20: {
    label: "Hi-Q LBW (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLbw, 20), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  HIQLBW_22: {
    label: "Hi-Q LBW (22 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLbw, 22), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
  },
  HIQLBW_27: {
    label: "Hi-Q LBW (27 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLbw, 27), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal), concentrated to 27 kcal/oz",
  },
  ENFALAC_PREM_26: {
    label: "Enfalac Premature (26 kcal/oz)",
    ..._enFromChula(_EN_CHULA.enfalacPremature, 26), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal), concentrated to 26 kcal/oz",
  },
  PRENAN_26: {
    label: "Pre Nan (26 kcal/oz)",
    ..._enFromChula(_EN_CHULA.preNan, 26), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal), concentrated to 26 kcal/oz",
  },
  HIQLBW_26: {
    label: "Hi-Q LBW (26 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLbw, 26), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal), concentrated to 26 kcal/oz",
  },
  FBM_PF_24: {
    label: "Hi-Q LBW (24 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLbw, 24), lf: false,
    source: "Chula Handbook Table 5, p. 16 (per 100 kcal)",
    note: "Hi-Q LBW · Ca:P 1.8:1 · GOS/FOS, osmolality 360 → watch feed tolerance",
  },

  // ── BM + HMF ─────────────────────────────────────────────
  BM_HMF_24: {
    label: "FBM with HMF (24 kcal/oz)",
    ..._EN_BM_HMF, lf: false,
    source: "BM_20 + Enfamil HMF, Chula Handbook p. 10 (per 1 g protein) × 1.1 g protein per 4 g dose (WHO 2006 Box 1.3.3)",
    note: "Start HMF at ≥40 mL/kg/day · <32 wk or <1.5 kg (WHO 2023) · osmolarity 377 (estimated) to 401 mOsm/L (Chula p. 10)",
  },

  // ── FBM with PF: breast milk + concentrated Enfalac Premature (Pp, 2026-11-11) ─
  // 26 is not on the milk room's chart, so it is not offered.
  BM_PFP_22: {
    label: "FBM with PF (22 kcal/oz)",
    ..._enBmPlusPf(22), lf: false,
    source: "BM_20 mixed with concentrated Enfalac Premature (milk room chart), Chula Handbook Table 5, p. 16 (per 100 kcal), to 22 kcal/oz",
  },
  BM_PFP_24: {
    label: "FBM with PF (24 kcal/oz)",
    ..._enBmPlusPf(24), lf: false,
    source: "BM_20 mixed with concentrated Enfalac Premature (milk room chart), Chula Handbook Table 5, p. 16 (per 100 kcal), to 24 kcal/oz",
  },
  BM_PFP_27: {
    label: "FBM with PF (27 kcal/oz)",
    ..._enBmPlusPf(27), lf: false,
    source: "BM_20 mixed with concentrated Enfalac Premature (milk room chart), Chula Handbook Table 5, p. 16 (per 100 kcal), to 27 kcal/oz",
  },

  // ── Donor human milk (Pp, 2026-11-24) ─────────────────────
  DONOR_BM: {
    label: "Donor Breast Milk (18 kcal/oz, pooled, pasteurised)",
    ..._EN_DONOR, lf: false,
    source: "Mansen 2026, JPEN 50(5):684-692, Table 1 (unfortified Holder-pasteurised donor milk, simulated 5-donor pools)",
    note: "True protein 0.8 g/dL; 17.7 kcal/oz (59 kcal/100 mL). Donor milk varies (Table 1, 10th–90th centile of the simulated pools: 16.2–19.2 kcal/oz)",
  },

  // ── Lactose-free — HiQ LF (the Calculator's LF rows) ──────
  LF_20: {
    label: "LF — HiQ LF (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 20), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal)",
    note: "HiQ LF 20 kcal/oz · Ca:P 1.9:1",
  },
  LF_24: {
    label: "LF — HiQ LF (24 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 24), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 24 kcal/oz",
  },
  LF_27: {
    label: "LF — HiQ LF (27 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 27), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 27 kcal/oz",
    note: "Ca and P below the ESPGHAN goal at 150 mL/kg → supplement oral Ca and P. Na may need a supplement",
  },

  // Pp, 2026-11-24: lactose-free formula at 20, 22, 24, 26, 27, 30, 35 and 40 kcal/oz.
  LF_22: {
    label: "LF — HiQ LF (22 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 22), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 22 kcal/oz",
  },
  LF_26: {
    label: "LF — HiQ LF (26 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 26), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 26 kcal/oz",
  },
  LF_30: {
    label: "LF — HiQ LF (30 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 30), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 30 kcal/oz",
  },
  LF_35: {
    label: "LF — HiQ LF (35 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 35), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 35 kcal/oz",
  },
  LF_40: {
    label: "LF — HiQ LF (40 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQLf, 40), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 40 kcal/oz",
  },

  // ── HiQ LF — the same rows, for the Formula reference page ─
  HIQLF_20: {
    label: "HiQ LF — 20 kcal/oz (67 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 20), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal)",
  },
  HIQLF_24: {
    label: "HiQ LF — 24 kcal/oz (80 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 24), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 24 kcal/oz",
  },
  HIQLF_27: {
    label: "HiQ LF — 27 kcal/oz (90 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 27), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 27 kcal/oz",
    note: "Ca and P below the ESPGHAN goal at 150 mL/kg → supplement oral Ca and P",
  },
  HIQLF_22: {
    label: "HiQ LF — 22 kcal/oz (73 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 22), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 22 kcal/oz",
  },
  HIQLF_26: {
    label: "HiQ LF — 26 kcal/oz (87 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 26), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 26 kcal/oz",
  },
  HIQLF_30: {
    label: "HiQ LF — 30 kcal/oz (100 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 30), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 30 kcal/oz",
  },
  HIQLF_35: {
    label: "HiQ LF — 35 kcal/oz (117 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 35), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 35 kcal/oz",
  },
  HIQLF_40: {
    label: "HiQ LF — 40 kcal/oz (133 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.hiQLf, 40), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 40 kcal/oz",
  },

  // ── Enfalac LF (Mead Johnson) — the Formula reference page, and since
  // 2026-10-27 the Calculator's Lactose-free group (nutrition unit) ─
  ENFALAC_20: {
    label: "Enfalac LF — 20 kcal/oz (67 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 20), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal)",
  },
  ENFALAC_24: {
    label: "Enfalac LF — 24 kcal/oz (80 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 24), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 24 kcal/oz",
    note: "P goal met at 150 mL/kg — Na still below goal",
  },
  ENFALAC_27: {
    label: "Enfalac LF — 27 kcal/oz (90 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 27), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 27 kcal/oz",
    note: "Ca goal met at 150 mL/kg",
  },

  // Pp, 2026-11-24: lactose-free formula at 20, 22, 24, 26, 27, 30, 35 and 40 kcal/oz.
  ENFALAC_22: {
    label: "Enfalac LF — 22 kcal/oz (73 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 22), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 22 kcal/oz",
  },
  ENFALAC_26: {
    label: "Enfalac LF — 26 kcal/oz (87 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 26), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 26 kcal/oz",
  },
  ENFALAC_30: {
    label: "Enfalac LF — 30 kcal/oz (100 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 30), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 30 kcal/oz",
  },
  ENFALAC_35: {
    label: "Enfalac LF — 35 kcal/oz (117 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 35), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 35 kcal/oz",
  },
  ENFALAC_40: {
    label: "Enfalac LF — 40 kcal/oz (133 kcal/100mL)",
    ..._enFromChula(_EN_CHULA.enfalacLf, 40), lf: true,
    source: "Chula Handbook Table 7, p. 18 (per 100 kcal), concentrated to 40 kcal/oz",
  },

  // ── Extensively hydrolysed formula (Pp, 2026-11-24) ────────
  // Both lactose-free (corn syrup / glucose syrup only, Tables 13 and 14).
  // Nutramigen at 20 kcal/oz only (Pp); Hi-Q Pepti Gastro at 20, 22, 24, 27,
  // the higher ones mixed by proportion (nutrition unit, 2026-10-25).
  NUTRAMIGEN_20: {
    label: "Nutramigen LGG (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.nutramigenLgg, 20), lf: true,
    source: "Chula Handbook Table 13, p. 26 (per 100 kcal)",
    note: "Extensive casein hydrolysate · Ca:P 1.5:1",
  },
  HIQPEPTI_GASTRO_20: {
    label: "Hi-Q Pepti Gastro (20 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQPeptiGastro, 20), lf: true,
    source: "Chula Handbook Table 14, p. 27 (per 100 kcal)",
    note: "Extensive whey hydrolysate, MCT 50 % · Ca:P 1.8:1",
  },
  HIQPEPTI_GASTRO_22: {
    label: "Hi-Q Pepti Gastro (22 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQPeptiGastro, 22), lf: true,
    source: "Chula Handbook Table 14, p. 27 (per 100 kcal), concentrated to 22 kcal/oz",
  },
  HIQPEPTI_GASTRO_24: {
    label: "Hi-Q Pepti Gastro (24 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQPeptiGastro, 24), lf: true,
    source: "Chula Handbook Table 14, p. 27 (per 100 kcal), concentrated to 24 kcal/oz",
  },
  HIQPEPTI_GASTRO_27: {
    label: "Hi-Q Pepti Gastro (27 kcal/oz)",
    ..._enFromChula(_EN_CHULA.hiQPeptiGastro, 27), lf: true,
    source: "Chula Handbook Table 14, p. 27 (per 100 kcal), concentrated to 27 kcal/oz",
  },

  // ── Infatrini (Nutricia) — 100 kcal/100 mL ────────────────
  // Pre-concentrated, has lactose. The book's liquid column differs slightly
  // (Ca 100, P 56, osmolality 360); the powder is the one this row has used.
  INFATRINI_30: {
    label: "Infatrini (30 kcal/oz)",
    ..._EN_INFATRINI, lf: false,
    source: "Chula Handbook Table 16, p. 29 (Infatrini powder, per 100 kcal = per 100 mL)",
    note: "Infatrini powder (Nutricia) · 100 kcal/100mL · Ca:P 1.8:1",
  },

  // ── Mixed feeds ────────────────────────────────────────────
  FBM_INF_MIX: {
    label: "FBM 24 ↔ Infatrini 30 (alternating)",
    ..._EN_FBM_INF_MIX, lf: false,
    source: "Mean of BM_HMF_24 and INFATRINI_30",
    note: "Half feeds FBM 24, half Infatrini — values are the mean of the two rows",
  },
};

// ── What the Calculator's Step 2 offers: a feed, then its strength ─────────
// Pp, 2026-10-28: pick the milk, then its kcal/oz, for each of up to two
// feeds. Every strength is an EN_DB row above, so a saved order still holds
// one EN_DB key per feed (calcInput.enType / enType2) and every row keeps its
// source. The strengths are the ones the formulary already had (nutrition
// unit, 2026-10-25 and 2026-10-27); offering another one is a decision for Pp
// and the nutrition unit: add its EN_DB row from the book's per-100-kcal
// column (_enFromChula), then its [kcalOz, key] pair here. Product ids are
// lower case so they can never be read as an EN_DB key.
// Pp, 2026-11-06: "FBM 24 ↔ Infatrini 30 (alternating)" is no longer offered:
// feed 1 and feed 2 give FBM with HMF and Infatrini as two feeds. Its EN_DB row
// stays, so an order saved on it still computes and its picker shows it as
// saved (EnFeedPicker never swaps a key it does not offer). The HiQ LF product
// reads "HiQ LF", not "LF — HiQ LF": the group already says Lactose-free.
// Pp, 2026-11-11: every preterm formula at 20, 22, 24, 26 and 27 kcal/oz; breast
// milk stays 20 and Infatrini 30, each with one strength the picker locks.
const EN_PRODUCTS = [
  { id: "bm",          group: "Breast Milk",         label: "Breast Milk (mature)",          strengths: [[20, "BM_20"]] },
  // Hidden (Pp, 2026-11-11): "ตอนนี้ไม่มี HMF ในไทย ให้ซ่อนอันนี้ไว้ก่อน ให้ใช้เป็น FBM with PF แทน".
  // Not offered for a new feed; an order saved on BM_HMF_24 still computes and
  // shows it as saved. Pp also wants 24 and 27 when HMF returns: 27 needs a dose
  // of HMF decided first, so only 24 is here.
  { id: "bmHmf",       group: "Breast Milk",         label: "FBM with HMF",                  strengths: [[24, "BM_HMF_24"]], hidden: true },
  // Pp, 2026-11-24: donor breast milk, Mansen 2026 Table 1; one strength, the paper's 17.7 kcal/oz shown as 18.
  { id: "donorBm",     group: "Breast Milk",         label: "Donor Breast Milk",             strengths: [[18, "DONOR_BM"]] },
  { id: "fbmPf",       group: "Breast Milk",         label: "FBM with PF",                   strengths: [[22, "BM_PFP_22"], [24, "BM_PFP_24"], [27, "BM_PFP_27"]] },
  { id: "pf",          group: "Preterm formula",     label: "Preterm Formula",               strengths: [[20, "BM_PF_20"], [22, "BM_PF_22"], [24, "BM_PF_24"], [26, "BM_PF_26"], [27, "BM_PF_27"]] },
  { id: "enfalacPrem", group: "Preterm formula",     label: "Enfalac Premature",             strengths: [[20, "ENFALAC_PREM_20"], [22, "FBM_PF_22"], [24, "ENFALAC_PREM_24"], [26, "ENFALAC_PREM_26"], [27, "ENFALAC_PREM_27"]] },
  { id: "preNan",      group: "Preterm formula",     label: "Pre Nan",                       strengths: [[20, "PRENAN_20"], [22, "PRENAN_22"], [24, "PRENAN_24"], [26, "PRENAN_26"], [27, "PRENAN_27"]] },
  { id: "hiQLbw",      group: "Preterm formula",     label: "Hi-Q LBW",                      strengths: [[20, "HIQLBW_20"], [22, "HIQLBW_22"], [24, "FBM_PF_24"], [26, "HIQLBW_26"], [27, "HIQLBW_27"]] },
  { id: "infatrini",   group: "High-energy formula", label: "Infatrini",                     strengths: [[30, "INFATRINI_30"]] },
  // Pp, 2026-11-24: lactose-free formula at the strengths the ward uses, 20 to 40.
  { id: "hiQLf",       group: "Lactose-free",        label: "HiQ LF",                        strengths: [20, 22, 24, 26, 27, 30, 35, 40].map((oz) => [oz, `LF_${oz}`]) },
  { id: "enfalacLf",   group: "Lactose-free",        label: "Enfalac LF",                    strengths: [20, 22, 24, 26, 27, 30, 35, 40].map((oz) => [oz, `ENFALAC_${oz}`]) },
  // Pp, 2026-11-24: Nutramigen at 20 kcal/oz only; Hi-Q Pepti Gastro at 20, 22, 24, 27.
  { id: "nutramigen",  group: "Hydrolysed formula",  label: "Nutramigen LGG",                strengths: [[20, "NUTRAMIGEN_20"]] },
  { id: "hiQPepti",    group: "Hydrolysed formula",  label: "Hi-Q Pepti Gastro",             strengths: [20, 22, 24, 27].map((oz) => [oz, `HIQPEPTI_GASTRO_${oz}`]) },
];
// Feed 1 + feed 2 together, at most 8 feeds a day (q3h); q4h is 6 (Pp,
// 2026-10-28: "Feed 1+2 รวมกันมากสุดจะได้แค่ 8 มื้อ หรือถ้ากินทุก 4 ชม ก็จะได้
// 6 มื้อ"). Above it a two-feed order cannot be submitted, and the two must be
// on one regular schedule (24 h ÷ their total is whole hours: 6 + 2, 4 + 4, 3 + 3).
const EN_FEEDS_PER_DAY_MAX = 8;

// The product and strength an EN_DB key is offered as, or null for a key the
// Calculator does not offer (the Formula page's HIQLF_* copies). A hidden product
// (FBM with HMF) is still found, flagged by product.hidden, so a saved order's
// kcal/oz carries over when its milk is changed (Vera, 2026-11-11).
function enProductOf(key) {
  for (const product of EN_PRODUCTS) {
    const s = product.strengths.find(([, k]) => k === key);
    if (s) return { product, kcalOz: s[0] };
  }
  return null;
}

// Per 100 mL, what the day's feeds provide together: each feed's EN_DB row
// weighted by the mL/day it is given (Pp, 2026-10-28: two feeds). Every enteral
// figure is mL/day ÷ 100 × this, so it is the sum over the feeds. A day with
// one feed returns that feed's own row, so its figures are exactly what they
// were before there could be two. `feeds` is [{ key, mlPerDay }], feed 1 first.
// A feed given from a key EN_DB does not hold (a row removed since the order
// was saved, or written by a newer NeoFeed) has no composition: null, never
// the other feed's, and the Calculator refuses the order (enFeedsUnknown).
const EN_NUTRIENTS = ["kcal", "pro", "fat", "cho", "na", "k", "ca", "p"];
function enFeedsUnknown(feeds) {
  return feeds.filter(f => f.mlPerDay > 0 && !EN_DB[f.key]).map(f => f.key);
}
function enMixPer100mL(feeds) {
  if (enFeedsUnknown(feeds).length > 0) return null;
  const given = feeds.filter(f => f.mlPerDay > 0);
  if (given.length < 2) return EN_DB[(given[0] || feeds[0]).key] || null;
  const total = given.reduce((s, f) => s + f.mlPerDay, 0);
  const mix = { osm: null, lf: given.every(f => EN_DB[f.key].lf) };
  for (const n of EN_NUTRIENTS) mix[n] = given.reduce((s, f) => s + EN_DB[f.key][n] * f.mlPerDay, 0) / total;
  return mix;
}

// ── Amino acid product densities (g protein / 100 mL) ────────
const AA_PRODUCTS = {
  AMINOVEN_10:     { label: "Aminoven Infant 10% (0–1 yr)",  conc: 10 },
  AMIPAREN_10:     { label: "Amiparen 10% (>1 yr)",          conc: 10 },
  PRIMENE_10:      { label: "Primene 10% (neonatal)",         conc: 10 },
  AMINOLEBAN_8:    { label: "Aminoleban 8%",                  conc: 8  },
  NEPHROSTERIL_7:  { label: "Nephrosteril 7%",               conc: 7  },
  AMINOPLASMAL_15: { label: "Aminoplasmal 15%",              conc: 15 },
};

// ── Lipid emulsions ───────────────────────────────────────────
// ESPGHAN 2018: prefer composite ILE (SMOF) when PN lasts >few days
// 20% ILE = 0.2 g fat/mL = 2.0 kcal/mL
const LIPID_PRODUCTS = {
  SMOF_20:       { label: "SMOFlipid 20% (composite — preferred)", conc: 20, kcalPerML: 2.0, note: "ESPGHAN preferred: fish oil reduces PNALD risk" },
  INTRALIPID_20: { label: "Intralipid 20% (pure soy)",             conc: 20, kcalPerML: 2.0 },
  CLINOLEIC_20:  { label: "Clinoleic 20% (olive/soy)",            conc: 20, kcalPerML: 2.0 },
};

// ── Salt / electrolyte sources ────────────────────────────────
// Reference list of strengths that EXIST — NOT the ones the TPN calculator uses.
// KCMH_STOCK (below) is the single authority for what the calculator and the
// printed order form compound from; entries here marked "KCMH TPN" match it.
// Do not wire this table into the calculator without reconciling it first —
// its NaCl 3% / KCl 1 mEq/mL rows are other strengths, not KCMH's TPN stock.
const SALT_SOURCES = {
  // Sodium
  NaCl_3:      { label: "NaCl 3%",                   ion: "Na", mEqPerML: 0.51,  group: "sodium" },
  NaCl_5:      { label: "NaCl 5%",                   ion: "Na", mEqPerML: 0.86,  group: "sodium" },
  NaCl_15:     { label: "NaCl 15%",                  ion: "Na", mEqPerML: 2.56,  group: "sodium" },
  NaCl_20:     { label: "NaCl 20%",                  ion: "Na", mEqPerML: 3.42,  group: "sodium", note: "KCMH TPN stock" },
  Na_Acetate:  { label: "Na Acetate",                ion: "Na", mEqPerML: 3.0,   group: "sodium", note: "KCMH TPN stock · use to correct metabolic acidosis; contributes Na" },
  // Disodium glycerophosphate = Glycophos® — as on order form:
  // Input: mL/kg/day → Na = 2 mEq/mL · P = 31 mg/mL
  Na_diphos:   { label: "Disodium glycerophosphate (Glycophos®)", ion: "NaP",
                 mEqNaPerML: 2.0, pMgPerML: 31,
                 group: "sodium", note: "Na = 2 mEq/mL · P = 31 mg/mL — dose in mL/kg/d (preferred P source: organic phosphate)" },
  // Potassium
  KCl:         { label: "KCl (2 mEq/mL)",             ion: "K",  mEqPerML: 2.0,   group: "potassium", note: "KCMH TPN stock" },
  KCl_746:     { label: "KCl 7.46%",                  ion: "K",  mEqPerML: 1.0,   group: "potassium", note: "1 mEq/mL — not the TPN stock" },
  K2HPO4:      { label: "K₂HPO₄",                    ion: "KP", mEqKPerML: 1.0,  pMgPerMEqK: 15.5, group: "potassium", note: "K⁺ 1 mEq/mL · P 15.5 mg/mEq K" },
  // Calcium — order form: elemental Ca 9 mg/mL
  Ca_Gluconate:{ label: "Ca Gluconate 10%",            ion: "Ca", mgPerML: 9.01755, group: "calcium",  note: "KCMH TPN stock · elemental Ca 9.0 mg/mL (0.45 mEq/mL)" },
  // Magnesium — KCMH uses 10% only; the 50% row is gone (Pp, 2026-10-27)
  MgSO4_10:    { label: "MgSO₄ 10%",                 ion: "Mg", mEqPerML: 0.812, group: "magnesium", note: "KCMH TPN stock · preterm: 0.4 mEq/kg/day" },
};

// ── Vitamins / additives ──────────────────────────────────────
const ADDITIVE_PRODUCTS = {
  VITALIPID_INF: { label: "Vitalipid N Infant® (fat-soluble vit)",  dose: "4 mL/kg/day (max 10 mL/day) — add to lipid bag",   note: "BW <2.5 kg: 4 mL/kg · BW ≥2.5 kg: 10 mL/day" },
  SOLUVIT_N:     { label: "Soluvit N® (water-soluble vit)",          dose: "1 mL/kg/day — add to aqueous PN bag" },
  PEDITRACE:     { label: "Peditrace® (trace elements)",             dose: "1 mL/kg/day (maximum 15 mL/day) — add to aqueous PN bag", note: "Provides Zn 250 µg, Cu 20 µg, Mn <1 µg, Se 2 µg, I 1 µg per mL" },
};

// ============================================================
// TARGET SYSTEMS
// ============================================================

// The last DOL of Mihatsch 2018's "first days of life" Ca, P and Mg ranges
// (TPN team, 2026-10-25: "7 วัน").
const FIRST_DAYS_LAST_DOL = 7;

// Calcium with no phosphate from any source is critical (CR-CAP-NO-P) only
// after this DOL. On DOL 1-3 sodium glycophosphate often cannot be given yet
// while calcium must be, so the red line fired on most first orders; the Ca:P
// tile stays amber (Pp, 2026-12-25: "3 วันแรกไม่ควรขึ้นแดงดีไหม"). Alert
// threshold: it moves no dose.
const CAP_NO_P_GRACE_DOL = 3;

// Jochum 2018's "preterm neonate < 1500 g", on the weight the fluid tier uses
// (TARGETS.fluid): the dosing weight, held at birth weight until it is
// regained. With no weight known, the ≥ 1500 g row.
// 1,500 g itself is on the lighter row, as Jochum's "1000–1500 g", Avery
// Table 20.1 and Fanaroff Table 96.1 put it (Pp, 2026-11-20: "ย้ายตามแหล่ง
// อ้างอิง"); until then 1,500 g read as > 1500 g.
function _jochumUnder1500(wtG, bwG) {
  const w = (bwG && wtG < bwG) ? bwG : wtG;
  return w > 0 && w <= 1500;
}
// Jochum 2018's "term neonate" row, by PMA on the day of the order (GA at birth
// + DOL − 1, pmaShort): PMA 37 weeks or more and more than 1,500 g on the
// held weight (Pp, 2026-11-20, Q23: "ใช้ GA", then "ดู PMA ด้วย", and of the
// options "PMA ≥ 37 wk และ ≥ 1,500 g", made "ต้องเกิน 1,500 g" the same day). So a
// term-born infant is term, an ex-preterm moves to the term row at PMA 37
// weeks, and one of 1,500 g or less stays on the ≤ 1,500 g row. With no GA
// recorded, 2,500 g or more on the weight held at birth weight (the old fluid
// tier's term, kept here). With neither, not term.
function _jochumTerm(dol, wtG, bwG, ga) {
  if (gaTotalDays(Number(ga)) > 0) {
    // More than 1,500 g: 1,500 g itself is on the lighter preterm row (Pp,
    // 2026-11-20: "ต้องเกิน 1,500 g", which replaced her "คงแถว term" of the
    // same day once the two sessions' answers were set side by side).
    return gaTotalDays(pmaShort(Number(ga), dol)) >= PRETERM_GA_WK * 7 && !_jochumUnder1500(wtG, bwG);
  }
  const w = (bwG && wtG < bwG) ? bwG : wtG;
  return w >= 2500;
}
// Term for Ca, P, Mg and Ca:P: born at 37 weeks or more, and more than 1,500 g
// on the held weight. By GA at birth, not PMA as Na and K: an ex-preterm still
// has the preterm mineral needs at PMA 37, and the risk of metabolic bone
// disease (Pp, 2026-12-25, Q34). With no GA, birth weight 2,500 g or more, or
// today's weight when no birth weight is recorded.
function _bornTerm(wtG, bwG, ga) {
  if (gaTotalDays(Number(ga)) > 0) return gaTotalDays(Number(ga)) >= PRETERM_GA_WK * 7 && !_jochumUnder1500(wtG, bwG);
  return (bwG > 0 ? bwG : wtG) >= 2500;
}

// ── TPN_TARGETS — used below Full EN (fullEnReached, CR-U-SWITCH) ──
// Source: ESPGHAN/ESPEN/ESPR/CSPEN 2018 (Clin Nutr 2018)
// ESPGHAN 2021 JPGN update for critically ill term infants
// Thai PN Guideline 2564
// ── EARLY_ACUTE — the first day's bands (Pp, 2026-12-25, Q40) ──
// Moltu 2021 (ESPGHAN CoN, JPGN 2021;73:274–289) Table 2, p. 283: parenteral
// needs in the early acute phase of critical illness, preterm and term under 28
// days. Pp: an infant on this unit is ill on the first day, so day 1 reads this
// column for protein, GIR and energy. Energy keeps it on DOL 2 too, as its band
// always grouped DOL 1–2 (Moltu Fig. 3: early acute, day 1–2). The figures in
// brackets in the table, preterm GIR 7.0 and term GIR 10, are not the band. By
// DOL and not by phase: an infant who falls ill later does not return to it.
const EARLY_ACUTE = {
  preterm: { protein: [1.0, 2.0], gir: [3.5, 5.5], kcal: [40, 55] },
  term:    { protein: [0, 1.0],   gir: [3, 5],     kcal: [15, 40] },
};
const _earlyAcute = (wtG, bwG, ga) => (_bornTerm(wtG, bwG, ga) ? EARLY_ACUTE.term : EARLY_ACUTE.preterm);

const TPN_TARGETS = {
  // Amino acids g/kg/day — van Goudoever et al. 2018
  // R3.1: Day 1 ≥1.5 g/kg (LOE 1++, RG A) | R3.2: Day 2+ 2.5–3.5 g/kg (LOE 1+, RG A)
  // Day 1 is EARLY_ACUTE's since 2026-12-25 (Q40); it was 1.5–2.5, term 1.5–3.5.
  // Term (_bornTerm): 1.5–3.5 from day 2 (Pp, 2026-12-25). The Thai CPG 2565
  // Table 2.1 and R 3.4 give 1.5–3.0 for parenteral amino acid alone; the tile
  // counts the feed too, so she joined it with the 3.5 the unit already used.
  protein: (dol, wtG, bwG, ga) => {
    if (dol <= 1) return _earlyAcute(wtG, bwG, ga).protein;
    if (_bornTerm(wtG, bwG, ga)) return [1.5, 3.5];
    return [2.5, 3.5];                  // Day 2+: 2.5–3.5 g/kg (>3.5 research only)
  },

  // Total PN energy kcal/kg/day — Moltu SJ et al. JPGN 2021
  // DOL 1–2: EARLY_ACUTE (Q40); 45–55 for every infant until 2026-12-25.
  // Term (_bornTerm): Moltu's parenteral late acute and recovery columns,
  // 45–70 on DOL 3–7 and 75–85 from DOL 8 (Pp, 2026-12-25, Q40).
  // Advancing: 70–100 kcal/kg/day DOL 3–7. Not Moltu's figure (PN late acute,
  // preterm, is 60–80): the TPN team kept 70–100 as the unit's own range
  // (2026-10-25, targets audit of 2026-09-28 § 9).
  kcal: (dol, wtG, bwG, ga) => {
    if (dol <= 2) return _earlyAcute(wtG, bwG, ga).kcal;
    if (_bornTerm(wtG, bwG, ga)) return dol <= 7 ? [45, 70] : [75, 85];
    if (dol <= 7) return [70, 100];    // Intermediate: increasing substrate delivery
    return [90, 120];                   // Stable: approach full PN energy
  },

  // Lipid g/kg/day — Lapillonne A et al. 2018
  // Start immediately (no later than DOL 2). SMOF preferred over pure soy.
  // DOL 1 is 1.0–2.0 (Pp, 2026-11-20, Q15: "1.0–2.0 g/kg/d"); until then
  // 0.5–1.0, which no source gave as a day-1 dose. Lapillonne R 4.2 sets no
  // starting dose; SMOF needs 1 g/kg/d for the minimum linoleic acid (p2327).
  lipid: (dol) => {
    if (dol <= 1) return [1.0, 2.0];  // Day 1: start 1–2 g/kg
    return [1.0, 4.0];                 // Advance by 0.5–1 g/kg/day, max 4.0
  },

  // Electrolytes mEq/kg/day — Jochum F et al. 2018, Tables 1–3, preterm rows
  // (TPN team, 2026-10-25: "follow the source" for Na DOL 3–7 and K DOL ≤ 7).
  // DOL 1–5 are Table 1's day columns, DOL 6–7 Table 2 (intermediate phase),
  // DOL 8 on Table 3 (stable growth). The weight group is the fluid tier's
  // weight (_jochumUnder1500 below). A bracketed upper value in the tables,
  // "(7)", is for high urinary Na loss and is not the band. A term infant has
  // Jochum's term Na rows from DOL 3 (Q25); K's term rows equal the preterm
  // ones to DOL 7. From DOL 8 (Table 3, stable growth) the
  // three rows are Jochum's own, term included (Pp, 2026-11-20, Q5: "แยกตาม
  // Table 3"); the term row from PMA 37 weeks above 1,500 g (_jochumTerm,
  // Q23).
  na: (dol, wtG, bwG, ga) => {
    if (!dol || dol <= 2) return [0, 2];   // Table 1 D1–2: 0–2 (3)
    // The term row on DOL 3–7 too (Pp, 2026-11-20: of the options, "ใช้แถว
    // term"): Table 1 term D3 0–2, D4–5 1–3; Table 2 term 2–3.
    if (dol <= 7 && _jochumTerm(dol, wtG, bwG, ga)) return dol === 3 ? [0, 2] : dol <= 5 ? [1, 3] : [2, 3];
    if (dol === 3) return _jochumUnder1500(wtG, bwG) ? [0, 5] : [0, 3];  // D3: ≤ 1500 g 0–5 (7), > 1500 g 0–3
    if (dol <= 7) return [2, 5];           // D4–5 2–5 (7) · Table 2 preterm 2–5
    // Table 3: term 2–3, preterm > 1500 g 3–5, preterm < 1500 g 3–5 (7).
    // Until 2026-11-20 every infant was 2–5 here.
    return _jochumTerm(dol, wtG, bwG, ga) ? [2, 3] : [3, 5];
  },
  k: (dol, wtG, bwG, ga) => {
    if (!dol || dol <= 3) return [0, 3];   // Table 1 D1–3: 0–3
    if (dol <= 5) return [2, 3];           // Table 1 D4–5: 2–3
    if (dol <= 7) return [1, 3];           // Table 2 (intermediate): 1–3
    // Table 3: term 1.5–3, preterm > 1500 g 1–3, preterm < 1500 g 2–5.
    // Until 2026-11-20 every infant at or above 1500 g was 2–3 here.
    if (_jochumTerm(dol, wtG, bwG, ga)) return [1.5, 3];
    return _jochumUnder1500(wtG, bwG) ? [2, 5] : [1, 3];
  },

  // Calcium mg/kg/day — Mihatsch 2018 (ESPGHAN 2018)
  // First days: 0.8–2.0 mmol/kg × 40 = 32–80 mg/kg
  // Growing (stable): 1.6–3.5 mmol/kg × 40 = 64–140 mg/kg
  // Mihatsch never says when "the first days of life" end. The TPN team set
  // DOL 7 (2026-10-25); until then Ca and P switched after DOL 1, Mg after DOL 2.
  // Term (born at 37 weeks or more, _bornTerm): Mihatsch's birth-to-6-months row,
  // 0.8–1.5 mmol/kg = 30–60 mg/kg on every day (Pp, 2026-12-25).
  ca: (dol, wtG, bwG, ga) => {
    if (_bornTerm(wtG, bwG, ga)) return [30, 60];
    if (!dol || dol <= FIRST_DAYS_LAST_DOL) return [32, 80];   // 0.8–2.0 mmol×40 = 32–80 mg/kg
    return [64, 140];                          // Growing: 1.6–3.5 mmol×40 = 64–140 mg/kg
  },

  // Phosphorus mg/kg/day — Mihatsch 2018 (ESPGHAN 2018)
  // First days: 1.0–2.0 mmol/kg × 31 = 31–62 mg/kg
  // Growing premature: 1.6–3.5 mmol/kg × 31 = 50–108 mg/kg
  // Term: 0.7–1.3 mmol/kg = 20–40 mg/kg on every day (Pp, 2026-12-25).
  p: (dol, wtG, bwG, ga) => {
    if (_bornTerm(wtG, bwG, ga)) return [20, 40];
    if (!dol || dol <= FIRST_DAYS_LAST_DOL) return [31, 62];   // 1.0–2.0 mmol×31 = 31–62 mg/kg
    return [50, 108];                          // Growing: 1.6–3.5 mmol×31 = 50–108 mg/kg
  },

  // Magnesium, elemental mg/kg/day — Mihatsch 2018 (ESPGHAN 2018), the mg column:
  // first days 0.1–0.2 mmol/kg = 2.5–5 mg/kg · growing 0.2–0.3 mmol = 5–7.5 mg/kg.
  // In mg since 2026-10-28 (TPN team; Pp chose the guideline's round mg figures
  // over the exact 2.43 mg per 0.1 mmol). It was 0.2–0.4 / 0.4–0.6 mEq/kg.
  // Term: 0.1–0.2 mmol/kg = 2.4–5 mg/kg on every day, as the row prints it
  // (Pp, 2026-12-25).
  mg: (dol, wtG, bwG, ga) => {
    if (_bornTerm(wtG, bwG, ga)) return [2.4, 5];
    if (!dol || dol <= FIRST_DAYS_LAST_DOL) return [2.5, 5];
    return [5, 7.5];
  },

  // Ca:P mass ratio: one copy, TARGETS.caP (CR-TGT-CAP; Q7, 2026-11-20). The
  // "ESPGHAN 2018 molar 0.8–1.3" this comment cited until then is not the
  // guideline's: early PN is molar 0.8–1.0 (Mihatsch R 8.12).
  caP: (dol, wtG, bwG, ga) => TARGETS.caP(dol, wtG, bwG, ga),
};

// ── Full EN on a saved row (Pp, 2026-11-10) ──────────────────
// The same rule the calculator's useEnteralTargets applies before saving
// (fullEnReached, CR-U-SWITCH): the counted feed at FULL_EN_ML_KG (120) mL/kg/d,
// or giving 75 % of the enteral energy and protein needs, whichever comes
// first. A MEN feed never counts. enVolPerKg stays the feed actually given, so
// the MEN tick in calcInput decides. The feed's energy and protein are read
// from the feeds calcInput names (EN_DB); a row without them (legacy, or a
// feed EN_DB no longer holds) is judged on its volume alone, and one without
// enVolPerKg is parenteral, the safer of the two.
function isFullEn(entry) {
  if (!entry) return false;
  const ci = entry.calcInput || {};
  if (ci.isMEN) return false;
  const num = (v) => { const x = Number(v); return isFinite(x) ? x : 0; };
  const mlKg = num(entry.enVolPerKg);
  const feeds = [{ key: ci.enType, mlPerDay: num(ci.enVol) * num(ci.enFreq) },
                 { key: ci.enType2, mlPerDay: num(ci.enVol2) * num(ci.enFreq2) }];
  const mix = feeds.some(f => f.mlPerDay > 0) ? enMixPer100mL(feeds) : null;
  return fullEnReached({ mlKg, kcalKg: mix ? mlKg / 100 * mix.kcal : 0, proKg: mix ? mlKg / 100 * mix.pro : 0 });
}

// ── ENTERAL_TARGETS — used when Full EN (isFullEn) ──────────
// Source: ESPGHAN Committee on Nutrition 2022 (JPGN 2022)
//         WHO 2023 Preterm Feeding Guidelines
const ENTERAL_TARGETS = {
  // ESPGHAN 2022: 3.5–4.0 g/kg/day (target); up to 4.5 in catch-up situations
  protein: () => [3.5, 4.0],   // was [3.5, 4.5] — 4.5 is ceiling, not target

  // ESPGHAN 2022: 115–140 kcal/kg/day (max 160 for catch-up)
  kcal: () => [115, 140],       // was [110, 135] — updated to 2022 values

  // ESPGHAN 2022: 4.8–8.1 g/kg/day (upper limit raised from 2010 4.8–6.6)
  lipid: () => [4.8, 8.1],      // was [4.8, 6.6] — upper limit updated

  // ESPGHAN 2022: 3.0–5.0 mmol/kg/day (up to 8.0 in ELBW with high Na loss)
  na: () => [3.0, 5.0],

  // ESPGHAN 2022: 2.3–4.6 mmol/kg/day (increased from 2010 range of 1.7–3.4)
  k: () => [2.3, 4.6],          // was [2, 3] — significantly updated

  // ESPGHAN 2022: 3.0–5.0 mmol/kg/day = 120–200 mg/kg/day
  ca: () => [120, 200],          // was [100, 140] — updated to 2022 values

  // ESPGHAN 2022: 2.2–3.7 mmol/kg/day = 68–115 mg/kg/day → [70, 115]
  p: () => [70, 115],            // was [60, 90] — updated to 2022 values

  // Protein:Energy ratio — ESPGHAN 2022: 2.8–3.6 g/100 kcal
  peRatio: () => [2.8, 3.6],    // g protein per 100 kcal

  // Non-protein energy per g protein — ESPGHAN 2018: 30–40 kcal/g AA
  npePerG: () => [30, 40],
};

// Fanaroff 12th ed. Table 96.1 (ch 96 p. 4), total water by birth weight and
// age, mL/kg/day: the No-TPN minimum and the Step 1 default read its lower end
// (TARGETS.fluid; Pp, 2026-11-20), and TARGETS.fluidBand joins it with the CPG. One copy: the Reference page
// shows it through ESPGHAN_TARGETS.pn.fluid.
const FLUID_BY_BW = {
  under750:       { d1to2: [100, 200], d3to7: [120, 200], d8plus: [120, 180] },
  from750to1000:  { d1to2: [80, 150],  d3to7: [100, 150], d8plus: [120, 180] },
  from1001to1500: { d1to2: [60, 100],  d3to7: [80, 150],  d8plus: [120, 180] },
  over1500:       { d1to2: [60, 80],   d3to7: [100, 150], d8plus: [120, 180] },
};

// Thai CPG 2565 Tables 5.1 (p. 26) and 5.2 (p. 27), mL/kg/day: DOL 1 to 5, then
// the days 6-7 of its phase 2 and phase 3 after them. DOL 5 is in both tables;
// 5.1's figure is used. 1,500 g itself is on the 1,000-1,500 g row (Q26).
const FLUID_CPG = {
  term:           [[40, 60],  [50, 70],   [60, 80],   [60, 100],  [100, 140], [140, 170], [140, 160]],
  over1500:       [[60, 80],  [80, 100],  [100, 120], [120, 140], [140, 160], [140, 160], [140, 160]],
  from1000to1500: [[70, 90],  [90, 110],  [110, 130], [130, 150], [160, 180], [140, 160], [140, 160]],
  under1000:      [[80, 100], [100, 120], [120, 140], [140, 160], [160, 180], [140, 160], [140, 160]],
};

// ── TARGETS — general DOL + weight-aware lookup ───────────────
// Both PN and EN phases — highest-level reference used in calculator
const TARGETS = {

  // Fluid mL/kg/day by DOL and birth-weight tier (grams)
  // ESPGHAN 2018: Jochum F et al. — 4-tier by BW (ELBW / VLBW / preterm / term)
  // wtG is the current dosing weight; bwG (optional) applies the birth-weight
  // floor Pp set 2026-09-24: while the infant is still below birth weight
  // (postnatal loss) the tier is held at birth weight rather than dropping into
  // a lighter, higher-fluid tier off the nadir, and it tracks current weight
  // once regained. Called without bwG it floors nothing (legacy behaviour).
  // Fluid mL/kg/day: Fanaroff 12th ed. ch 96 p. 4, Table 96.1, "Maintenance
  // Fluid (Water) Requirements During the First Month of Life", by birth weight
  // only, for "full-term and preterm infants" (ch 96 p. 3): < 750, 750–1000,
  // 1001–1500, > 1500 g; Day 1–2, Day 3–7, Day 8–30 (NeoFeed keeps the Day
  // 8–30 band after day 30). Pp, 2026-11-20: "เอาตามน้ำหนัก อ้างอิงตาม fanaroff and
  // avery", then of the options "ตาม Avery/Fanaroff ทั้งตาราง" and "Fanaroff Table
  // 96.1"; 1,000 g itself on the 750–1000 g row. Until then Jochum 2018 Tables
  // 1–3 by day, with a term row (DOL 1 40–60). No term row and no GA here.
  // wtG is the current dosing weight; bwG (optional) applies the birth-weight
  // floor Pp set 2026-09-24: while the infant is still below birth weight
  // (postnatal loss) the tier is held at birth weight rather than dropping into
  // a lighter, higher-fluid tier off the nadir, and it tracks current weight
  // once regained. Called without bwG it floors nothing (legacy behaviour).
  fluid: (dol, wtG, bwG) => {
    const w = (bwG && wtG < bwG) ? bwG : wtG;
    const row = w < 750 ? FLUID_BY_BW.under750 : w <= 1000 ? FLUID_BY_BW.from750to1000
      : w <= 1500 ? FLUID_BY_BW.from1001to1500 : FLUID_BY_BW.over1500;
    return (!dol || dol <= 2) ? row.d1to2 : dol <= 7 ? row.d3to7 : row.d8plus;
  },
  // The fluid band the trend graph draws: `fluid` joined with the Thai CPG's row
  // for the day, lowest end to highest (Pp, 2026-12-25). Step 1's default plan
  // and the No-TPN minimum stay on `fluid`, so neither starts lower. Term is
  // _bornTerm, as for Ca, P and protein.
  fluidBand: (dol, wtG, bwG, ga) => {
    const w = (bwG && wtG < bwG) ? bwG : wtG;
    const rows = _bornTerm(wtG, bwG, ga) ? FLUID_CPG.term : w < 1000 ? FLUID_CPG.under1000
      : w <= 1500 ? FLUID_CPG.from1000to1500 : FLUID_CPG.over1500;
    const cpg = !dol || dol <= 1 ? rows[0] : dol <= 5 ? rows[dol - 1] : dol <= 7 ? rows[5] : rows[6];
    const base = TARGETS.fluid(dol, wtG, bwG);
    return [Math.min(base[0], cpg[0]), Math.max(base[1], cpg[1])];
  },

  // GIR mg/kg/min — Joosten K et al. 2018 (ESPGHAN)
  // Preterm: start 4–8, target 8–10, max 12
  // Return: [safe lower, max upper] for the meter bar. The amber floor is 2.5
  // for every infant, preterm included (Pp, 2026-11-18, Q9: "ใช้ 2.5 ทั้งหมด");
  // it was 4, Mesotten R 5.4's preterm minimum, where the term minimum is 2.5.
  gir: () => [2.5, 12],
  // The target by birth status and day (Pp, 2026-12-25): EARLY_ACUTE on DOL 1
  // (Q40), and from DOL 2 the row's target (Thai CPG 2565 Table 4.1, the same
  // figures as Mesotten R 5.4). No day known reads as day 1. The rows' "start"
  // is the guideline's day 1, shown on the Reference page only.
  // It grades nothing: the colours are gir's 2.5–12.
  girTarget: (dol, wtG, bwG, ga) => {
    if (!dol || dol <= 1) return _earlyAcute(wtG, bwG, ga).gir;
    return (_bornTerm(wtG, bwG, ga) ? TARGETS.girTerm() : TARGETS.girPreterm()).target;
  },
  girPreterm: () => ({ start: [4, 8], target: [8, 10], max: 12, step: 2 }),
  girTerm:    () => ({ start: [2.5, 5], target: [5, 10], max: 12 }),

  // Protein g/kg/day — combined best-practice target (PN or EN not yet distinguished)
  // ESPGHAN 2018 PN: Day 1 1.5–2.5, Day 2+ 2.5–3.5
  // ESPGHAN 2022 EN: 3.5–4.0
  protein: (dol) => {
    if (dol <= 1) return [1.5, 2.5];
    if (dol <= 7) return [2.5, 3.5];
    return [3.5, 4.0];
  },

  // Energy kcal/kg/day — phase-aware
  kcal: (dol) => {
    if (dol <= 2) return [45, 55];    // Early PN (non-protein + AA)
    if (dol <= 7) return [70, 100];   // Advancing
    return [115, 140];                 // Full nutrition target (ESPGHAN 2022 EN; was 110 — the 2010 floor)
  },

  // Lipid g/kg/day (DOL 1 as TPN_TARGETS.lipid: Pp, 2026-11-20, Q15)
  lipid: (dol) => {
    if (dol <= 1) return [1.0, 2.0];
    if (dol <= 7) return [1.0, 4.0];
    return [4.8, 8.1];   // Full enteral
  },

  // Sodium and potassium mEq/kg/day — the PN rows, TPN_TARGETS.na/k (Jochum
  // 2018 Tables 1–3; TPN team, 2026-10-25). One copy, so the two cannot drift.
  na: (dol, wtG, bwG, ga) => TPN_TARGETS.na(dol, wtG, bwG, ga),
  k:  (dol, wtG, bwG, ga) => TPN_TARGETS.k(dol, wtG, bwG, ga),

  // Calcium mg/kg/day — Mihatsch 2018 (ESPGHAN 2018)
  // First days (DOL 1–7): 0.8–2.0 mmol/kg × 40 = 32–80 mg/kg
  // Growing (stable): 1.6–3.5 mmol/kg × 40 = 64–140 mg/kg
  // Term: 30–60, TPN_TARGETS.ca.
  ca: (dol, isEnteral, wtG, bwG, ga) => {
    if (isEnteral) return [120, 200];       // ESPGHAN 2022 EN: 3.0–5.0 mmol×40
    return TPN_TARGETS.ca(dol, wtG, bwG, ga);
  },

  // Phosphorus mg/kg/day — Mihatsch 2018 (ESPGHAN 2018)
  // First days (DOL 1–7): 1.0–2.0 mmol/kg × 31 = 31–62 mg/kg
  // Growing premature: 1.6–3.5 mmol/kg × 31 = 50–108 mg/kg
  // Term: 20–40, TPN_TARGETS.p.
  p: (dol, isEnteral, wtG, bwG, ga) => {
    if (isEnteral) return [70, 115];        // ESPGHAN 2022 EN: 2.2–3.7 mmol×31
    return TPN_TARGETS.p(dol, wtG, bwG, ga);
  },

  // Magnesium, elemental mg/kg/day — TPN_TARGETS.mg: DOL 1–7 2.5–5, then 5–7.5,
  // the bounds the Mg chips sit on; term 2.4–5
  mg: (dol, wtG, bwG, ga) => TPN_TARGETS.mg(dol, wtG, bwG, ga),

  // Ca:P mass ratio (mass = molar × 40.08 / 30.97 = molar × 1.294).
  // DOL 1–7 (FIRST_DAYS_LAST_DOL): 1.0–1.3, Mihatsch 2018 R 8.12's molar
  // 0.8–1.0 in early PN (p2363; Pp, 2026-11-20, Q7: "แคบลงช่วง DOL 1–7").
  // From DOL 8: 1.25–1.85, the unit's own around the guideline's 1.7 (Pp,
  // 2026-12-25; 1.0–1.7 until then, TPN team 2026-10-25). 1.25 takes in
  // the PN bands' own ends paired (Ca 64 / P 50 is 1.28), 1.85 the preterm
  // formulas (Enfalac Premature is 1.82) (Q33). Mihatsch gives
  // no range there: molar 1.3 (mass 1.7) is the stable-growth optimum, which
  // p2363 quotes from previous recommendations. Until 2026-11-20 this comment
  // said "ESPGHAN molar 0.8–1.3", which the guideline does not say.
  // Term (_bornTerm): 1.0–1.7 on every day. R 8.12's lower ratio is for
  // preterm infants on early PN (Pp, 2026-12-25).
  caP: (dol, wtG, bwG, ga) => {
    if (_bornTerm(wtG, bwG, ga)) return [1.0, 1.7];
    return (!dol || dol <= FIRST_DAYS_LAST_DOL) ? [1.0, 1.3] : [1.25, 1.85];
  },

  // Non-protein energy per gram amino acid (classic NPC:N 150 ÷ 6.25 g AA/g N
  // = 24 kcal/g AA). No upper end: ESPGHAN's 30–40 kcal/g is a minimum, not a
  // ceiling, and the TPN team removed the > 32 hard limit (2026-10-25).
  // At least 24 (the tile turns amber below it) · red below 12 on the IV
  // portion (NPE_IV_CRIT_LO). The amber lines at 20 and 24 went on 2026-12-18 (Pp).
  npePerGAA: () => [24, Infinity],

  // Protein:Energy ratio — ESPGHAN 2022 EN
  // 2.8–3.6 g protein per 100 kcal → ensures lean mass accretion
  peRatio: () => [2.8, 3.6],
};

// ── KCMH pharmacy stock concentrations ────────────────────────
// Single source of truth for every "how many mL of stock solution" conversion.
// Source-verified 2026-08-06 against the official KCMH TPN worksheet
// ("TPN 05082569.xlsx", ward 9B2/NICU templates — sheets "NEW Temphate",
// "Starter TPN", "s tpn2/3"). Each `perMl` below is the divisor the official
// sheet uses, so NeoFeed's mL/day match what กลุ่มงานเภสัชกรรม compounds.
//
// DO NOT change these to textbook/other-hospital strengths — they describe
// what is physically on the shelf at KCMH. Changing one silently changes
// every printed order form.
const KCMH_STOCK = {
  d50w:        { label: "D50W",                  gPerMl: 0.5 },
  // Amino acid — `label` is what the pharmacy form prints, `short` what the
  // screen and the copied order say. Which one a patient may be ordered is
  // aaProductsFor() below, not this table.
  // `short` names no brand for the 10 % stock (Pp, 2026-12-23); the form still does.
  // PED AMINE is 10 % too, so the same mL (Pp, 2026-10-28); the form names both.
  aminoven10:  { label: "10% Aminoven infant / PED AMINE", short: "10% Amino acid", gPerMl: 0.10 },
  // B. Braun Aminoplasmal 15%: 150 g amino acids/L (UK SmPC; Na 5.3 mmol/L,
  // theoretical osmolarity 1290 mOsm/L — neither modelled, as for Aminoven).
  // Its label contraindicates it in newborn infants, infants and toddlers
  // under 2 years (UK SmPC; Singapore HSA), so it is kept for older children
  // and no newborn ward is offered it (Praew, 2026-09-18).
  aminoplasmal15: { label: "15% Aminoplasmal",   short: "Aminoplasmal 15%", gPerMl: 0.15,
                 caution: "ฉลากยา: ห้ามใช้ในทารกและเด็กอายุต่ำกว่า 2 ปี (not for < 2 years)" },
  smof20:      { label: "20% SMOF",              gPerMl: 0.20 },
  // Na sources — sheet rows 20/21/23
  naCl:        { label: "20% NaCl",              naMeqPerMl: 3.42 },  // H20 = mEq ÷ 3.42
  // acetateMeqPerMl: read it off the vial label before setting it. The TPN
  // team gave "Na 3, acetate 6 mEq" per mL (2026-09-28), but sodium acetate is
  // 1 : 1, so 6 may be the label's osmolarity; Praew chose to wait for the
  // label. While null, the calculator shows no acetate.
  naAcetate:   { label: "Na Acetate",            naMeqPerMl: 3.0, acetateMeqPerMl: null },  // H21 = mEq ÷ 3
  glycophos:   { label: "Glycophos®",            naMeqPerMl: 2, pMgPerMl: 31 },
  // K sources — sheet rows 27/29
  k2hpo4:      { label: "K₂HPO₄",                kMeqPerMl: 1, pMgPerKMeq: 15.5 },
  kCl:         { label: "KCl",                   kMeqPerMl: 2.0   },  // I29 = mEq ÷ 2
  // Mg — sheet row 32 offers both; the recipe line (J32) defaults to 10%
  mgso4_10:    { label: "10% MgSO₄",             mgMeqPerMl: 0.812 }, // I32 = mEq×2/8.12×5
  // Ca — sheet row 36: 0.45 mEq/mL × 20.039 = 9.01755 mg elemental Ca/mL
  caGluconate: { label: "10% Ca gluconate",      caMgPerMl: 9.01755, caMeqPerMl: 0.45 },
  // Additives — sheet rows 43/45/51
  soluvit:     { label: "Soluvit N®",            mlPerKg: 1.0, maxMl: 10 },
  // Zn 250 µg/mL, the fluoride-containing Peditrace (pharmacy, 2026-10-25).
  peditrace:   { label: "Peditrace",             mlPerKg: 1.0, maxMl: 15, znMgPerMl: 0.25 },
  // Pharmacy's ZnSO₄ stock: 1 mg elemental Zn/mL, and the paper form's "ZnSO₄
  // … mg" is elemental Zn too (pharmacy, 2026-10-25). Not on the KCMH sheet.
  znso4:       { label: "ZnSO₄",                 znMgPerMl: 1 },
  heparin:     { label: "Heparin",               unitsPerMl: 100 },
};

// Max dextrose, g/kg/day: Mesotten 2018 R 5.4, glucose at most 12 mg/kg/min
// = 17.3 g/kg/d (TPN team, 2026-10-25: follow the source). The KCMH sheet's
// own limit is 18 (F9 = 18 × weight), about 12.5 mg/kg/min, which this was
// until 2026-10-27.
const MAX_DEXTROSE_G_KG = 17.3;
// The TPN room's largest bottle, mL (TPN team, 2026-10-25). A bag whose
// prepared volume is above it cannot be ordered: Submit and Print refuse it,
// as for K⁺ over the route's maximum (Pp, 2026-10-27: "ห้ามสั่ง").
const TPN_BOTTLE_MAX_ML = 1250;
// Oral vitamin D is dosed per kg (ESPGHAN 2022, 400–700 IU/kg/d) with an
// upper border of 1,000 IU a day from the nutrition unit's range file
// (2026-10-25). Above it is a caution.
const VIT_D_MAX_IU_DAY = 1000;
// Heparin in the aqueous bag, U/mL: the usual 0.5–1 (KCMH default 1). Above
// it is a caution, so a tenfold 10 U/mL is caught (TPN team, 2026-10-25).
const HEPARIN_USUAL_MAX_U_ML = 1;
// K⁺ concentration in the finished bag, mEq/L, by route (TPN team meeting and
// Praew, 2026-09-28): amber above `warn`; critical above `red`, ordered only
// with a confirmed reason; and above `hardMax` not ordered at all — Save and
// Print refuse it (Praew: "K ทาง central ลดเป็น 120 ให้ขึ้นแดง แต่ max ที่ 200").
// Central red at 120 follows published neonatal practice (IWK Health NICU);
// nothing published supports more than 120 (docs/CLINICAL_CONSTANTS.md).
// Reviewing PR #129, Praew set the 200 maximum on both routes ("max 200
// ทั้งสองสาย"): on central only, switching a bag to Peripheral turned the stop
// into a critical alert that a typed reason cleared. On 2026-10-08 she lowered
// the peripheral maximum to 60 ("เพดาน K⁺ สาย peripheral จะให้อยู่ที่ 60"), the
// same figure as its red: above 60 a peripheral bag cannot be ordered at all,
// so the confirm-with-a-reason tier no longer exists on that route.
// Replaces the KCMH worksheet's single 40 mEq/L stop (G25), which the team
// cancelled.
const K_BAG_MEQ_PER_L = {
  peripheral: { warn: 40, red: 60,  hardMax: 60 },
  central:    { warn: 60, red: 120, hardMax: 200 },
};
const kBagLimitsFor = (route) => K_BAG_MEQ_PER_L[route === "central" ? "central" : "peripheral"];
// Lipid infusion rate ceiling, g/kg/h (TPN team meeting and Praew, 2026-09-28):
// the ceiling is `max`. Graded on the figure the pump card shows (2 decimals),
// so its colour never disagrees with its number. Until 2026-11-18 a `warn` of
// 0.13 turned the line amber; that is the Thai CPG's ceiling for children over
// 1 year, and Pp dropped it for infants (Q11). Amber is now a figure above
// `max` that lipidRateGrade does not call critical.
const LIPID_GKGH = { max: 0.17, pumpMax: 0.2 };
// Total elemental zinc reaching the infant per day — Peditrace plus ZnSO₄ —
// above which an order is a critical alert (KCMH TPN team, 2026-09-22).
const MAX_ZN_MG_DAY = 5;
// Zinc in the bag, mg/L, above which it may precipitate (Thai CPG 2565 p. 96, PDF p. 116,
// Q11: "ไม่เกิน 10 มก./ลิตร"). An amber line under the zinc total; it moves no dose.
const ZN_BAG_MAX_MG_L = 10;
// PN zinc, mg elemental Zn/kg/day, for an infant BORN preterm, else null. Two rows
// (ESPGHAN 2018, Domellöf R 7.8; the first also Thai CPG 2565 Table 7.1, p. 35, PDF p. 55):
//   before PMA 37 weeks   400–500 mcg/kg/d, preterm
//   from PMA 37 weeks     250, "infants from term to 3 months"
// The switch is by PMA on the day of the order, as Na and K (_jochumTerm): Pp,
// 2026-12-30, "ถ้าพ้นจาก P-term ก็ให้เป้ากลับลงมาเป็นแบบเทอม". Neither guideline says
// when the preterm row ends; UC Davis's NICU table does ("from birth to term"), though its
// dosing table keeps a preterm infant of 2.5–3 kg on 400 (CR-TGT-ZN).
// The term row covers 3 months, counted here from PMA 37 weeks (ZN_TERM_DAYS); after
// it no target shows, since the next row (100) is an older infant's.
// By PMA alone, whatever the weight. With no GA there is no PMA: birth weight and
// today's both below 2,500 g is the preterm row, else none. It moves no dose.
const ZN_TERM_DAYS = 91;
function znTargetFor(dol, wtG, bwG, ga) {
  const zn = ESPGHAN_TARGETS.pn.micronutrients.zn, mg = row => row.map(mcg => mcg / 1000);
  const born = gaTotalDays(Number(ga)), term = PRETERM_GA_WK * 7;
  if (!(born > 0)) return (bwG > 0 ? bwG : wtG) < 2500 && wtG < 2500 ? mg(zn.preterm) : null;
  if (born >= term) return null;
  const pastTerm = gaTotalDays(pmaShort(Number(ga), dol)) - term;
  return pastTerm < 0 ? mg(zn.preterm) : pastTerm < ZN_TERM_DAYS ? mg(zn.term) : null;
}
// The ZnSO₄ (mg/kg/d) that brings the total to the middle of the target on top of
// what Peditrace gives, to 0.05; 0 when the total has reached the target's floor.
function znTopUp(band, peditracePerKg, totalPerKg) {
  if (!band || !(gradeNum(totalPerKg) < band[0])) return 0;
  return Number((Math.round(((band[0] + band[1]) / 2 - peditracePerKg) / 0.05) * 0.05).toFixed(2));
}
// The TPN calc. weight, which the attending may type over the automatic one
// (calculator.jsx, since 2026-09-15); every dose and mL on the order follows
// it. Pp, 2026-10-08, after an outside review saved a 900 g infant's order
// dosed at 8,500 g: outside TPN_WT_RANGE_G the order cannot be saved at all,
// draft included (the bounds of a Daily_Log weight; gas-backend.gs refuses it
// too), and a typed weight more than TPN_WT_MANUAL_MAX_DIFF (a fraction) away
// from the automatic one is critical, so it is ordered only with a reason.
// Alert thresholds: they move no dose, so CONSTANTS_VERSION stays.
const TPN_WT_RANGE_G = [200, 8000];
const TPN_WT_MANUAL_MAX_DIFF = 0.2;
// A new order's TPN calc. weight stays the one the last order was dosed on until
// someone takes today's (the ward and Pp, 2026-12-30; from 2026-12-24 until then
// only when the two were more than 10 % apart). More than this fraction apart, a
// dialog asks which of the two to dose on, and Submit waits for the answer (Pp,
// 2026-12-24: "ต่างเกิน 15%").
const TPN_WT_ASK_DIFF = 0.15;
// Elemental Mg, MW 24.305 g/mol ÷ valence 2 = mg per mEq. Since 2026-10-28 the
// Mg box takes mg/kg/d and divides by this to store mEq (calcInput.mgPerKg);
// KCMH_STOCK.mgso4_10's mEq/mL stays the mL authority.
const MG_MG_PER_MEQ = 12.1525;
// A Mg dose above 0 and below this many mg/kg/d is critical: typed from mEq
// habit, it is a twelfth of the dose meant (Pp, 2026-10-29). An alert
// threshold: it moves no dose, so CONSTANTS_VERSION stays.
const MG_MEQ_HABIT_MG = 1;
// Glycophos typed in the wrong unit (Pp, 2026-11-06, after Vera). Its box takes
// mEq Na/kg/d (chips 1–4) or, with the P button, mg P/kg/d (chips 15–60), and
// one unit is 15.5 times the other. A Glycophos dose of this many mEq Na/kg/d
// or more (= P 155 mg/kg/d), whichever unit it was typed in, is critical and
// asks "พิมพ์เป็น mg P หรือเปล่า". Alert thresholds: they move no dose, so
// CONSTANTS_VERSION stays.
const GLYCO_NA_HABIT_MEQ = 10;
// …and one typed on P above 0 and below this many mg P/kg/d asks
// "พิมพ์เป็น mEq Na หรือเปล่า" (graded only while the box is on P).
const GLYCO_P_HABIT_MG = 10;
// Ceiling of minimal enteral / trophic feeding, mL/kg/day — the "MEF (trophic)
// 12–24 mL/kg/day" step of the app's own Feeding Advancement card. A feed
// ticked MEN counts toward neither fluid nor nutrition, and orders prefill
// from yesterday, so MEN still ticked above this is a warning (never a stop):
// the feed was probably advanced and the tick left on (Praew, 2026-09-18).
const MEN_MAX_ML_KG = 24;
// Full enteral feeding (CR-U-SWITCH). The tiles switch to ENTERAL_TARGETS, a
// saved row is Full EN (isFullEn), and the Protein : Energy tile and its alert
// show (CR-TGT-PE) when the counted feed reaches FULL_EN_ML_KG mL/kg/day, or
// gives FULL_EN_NEEDS_FRACTION of the enteral energy AND protein needs (the
// lower end of ENTERAL_TARGETS: 75 % of 115 kcal = 86.25 kcal/kg/d and 75 % of
// 3.5 g = 2.625 g/kg/d), whichever comes first. Pp, 2026-11-18, Q17: "หรือ",
// and asked what "needs" counts she chose energy and protein. Avery ch 60 p. 9:
// PN "until enteral intake is 120 mL/kg/day"; p. 1: "until at least 75% of the
// total protein and energy requirements are supplied by enteral nutrition";
// Thai CPG PDF p. 93, 75 %. Until 2026-11-18 the switch was 100 mL/kg/d,
// NeoFeed's own convention with no source. Breast milk with no fortifier
// switches at 120; Hi-Q LBW 24 at 107.8, the other 24 kcal/oz feeds at 109–120.
const FULL_EN_ML_KG = 120;
const FULL_EN_NEEDS_FRACTION = 0.75;
function fullEnNeeds(fraction = FULL_EN_NEEDS_FRACTION) {
  return { kcalKg: ENTERAL_TARGETS.kcal()[0] * fraction, proKg: ENTERAL_TARGETS.protein()[0] * fraction };
}
// `mlKg`, `kcalKg`, `proKg`: what the COUNTED feed gives per kg/day. Float noise
// is stripped, so 4.3 mL × 12 at 430 g is 120, not 119.99999999999999. `limits`
// lets the Calculator pass the two constants as it reads them (D.…), so a
// harness that plants another value sees the switch move with the text.
function fullEnReached({ mlKg = 0, kcalKg = 0, proKg = 0 } = {}, { fullMlKg = FULL_EN_ML_KG, fraction = FULL_EN_NEEDS_FRACTION } = {}) {
  const g = (v) => { const x = Number(v); return isFinite(x) ? Number(x.toPrecision(12)) : 0; };
  if (g(mlKg) >= fullMlKg) return true;
  const needs = fullEnNeeds(fraction);
  return g(kcalKg) >= needs.kcalKg && g(proKg) >= needs.proKg;
}
// A day ticked "No TPN" in Step 3: the counted feed must reach this many
// mL/kg/day, or the day's fluid requirement where that is lower (TARGETS.fluid's
// lower bound: DOL 1 at 1,000–1,499 g 70 and 1,500–2,499 g 60; term DOL 1–4 40,
// 50, 60, 60). Below it, a critical line whose reason prints (Pp, 2026-11-01:
// "cross check ว่าคนไข้เป็น enteral fluid ล้วน มากกว่า 80ml/kg/day หรือตาม fluid
// requirement ตามวัน", then "Submit with a reason"). It moves no dose, so
// CONSTANTS_VERSION stays.
const NO_TPN_EN_MIN_ML_KG = 80;
// The feed a no-TPN day needs, mL/kg/day: 80, or the day's fluid requirement
// (the lower bound of TARGETS.fluid, on the same weight tier) if that is less.
function noTpnEnMinPerKg(dol, wtG, bwG) {
  return Math.min(NO_TPN_EN_MIN_ML_KG, TARGETS.fluid(dol, wtG, bwG)[0]);
}
// A day ticked "No TPN" whose counted feed is more than this many mL/kg/day
// below Step 1's fluid plan: an amber line, in case the TPN was forgotten (Pp,
// 2026-11-01: "ถ้ามีฟูอิดแพลน แล้ว มากกว่าเอนเทอรัลเยอะๆ ให้alarmด้วย อ่า
// เผื่อลืมสั่ง ทีพีเอ็น"; she chose 20, the margin "Fluid: prescribed ≠ target"
// already uses, and amber). A caution only, so CONSTANTS_VERSION stays.
const NO_TPN_PLAN_GAP_ML_KG = 20;

// ── Numbers a person reads ────────────────────────────────────
// Every figure on a screen, the pharmacy form or a copied order goes through
// here: at most `maxDecimals`, and never a trailing zero — "18.0" can be read
// as 180 (Praew, 2026-09-22: "ห้ามมี .0 เช่น 18.0 คือ 18"; the ISMP rule). Display
// only: saved rows keep full precision. Rounds half away from zero (Pp,
// 2026-10-27: "1.25 > 1.3"), after clearing the float tail at 6 decimals of
// the scaled value: 1.5 × 0.7 is 1.0499999999999998 in JS and printed "1"
// beside a K₂HPO₄ mL of 1.1 (Vera, 2026-10-27). Takes numbers or numeric
// strings (GAS returns both); null, "", NaN and ±Infinity print "—".
function displayNum(value, maxDecimals = 2) {
  if (value === null || value === undefined || value === "") return "—";
  const x = Number(value);
  if (!isFinite(x)) return "—";
  const p = Math.pow(10, maxDecimals);
  const scaled = Math.round(Math.abs(x) * p * 1e6) / 1e6;
  const r = Math.sign(x) * Math.round(scaled) / p;
  return String(r === 0 ? 0 : r);   // never "-0"
}

// ── The printed order, larger (TPN unit and the ward, 2026-11-16) ──
// Pharmacy and the ward's older nurses asked for a bigger print: the print
// dialog's Scale at 115 % "ใหญ่กำลังดี ไม่ล้น" for an ordinary order. Pp then
// asked for the figures to stand out too, "โดยคงให้เป็น 1 หน้า A4 เท่าเดิม". So
// just before the print dialog lays a sheet out (calculator.jsx, beforeprint),
// a copy of it is laid out off-screen at the page's width and the sheet gets the
// first of these steps that fits one A4 page: `zoom` scales the whole sheet and
// `fig` its bold values (<strong>: the figures, the name, the ID, the date) on
// top of that. The last step is the sheet as it printed before, so a long order
// (several critical alerts, a long reason) is never printed smaller than it was
// (Pp: "115% แต่ย่อให้พอดีหน้าเดียว"). The shells' CSS reads the two values as
// --print-zoom and --print-fig, with that last step as the default.
const PRINT_FIT_STEPS = [
  { zoom: 1.15, fig: 1.15 }, { zoom: 1.1, fig: 1.15 }, { zoom: 1.05, fig: 1.15 },
  { zoom: 1, fig: 1.15 }, { zoom: 1, fig: 1 },
];
// A4 inside the shells' @page margins (8 mm top and bottom, 10 mm each side),
// less 2 mm in case the printer's layout runs a little longer than the screen's.
const PRINT_AREA_MM = { width: 190, height: 279 };
function fitPrintSheet(sheet) {
  const doc = sheet.ownerDocument;
  const probe = doc.createElement("div");
  probe.className = "print-probe";   // the shells' CSS: off-screen, 190 mm wide, the print rules
  const copy = sheet.cloneNode(true);
  copy.removeAttribute("id");
  probe.appendChild(copy);
  doc.body.appendChild(probe);
  let pick = PRINT_FIT_STEPS[PRINT_FIT_STEPS.length - 1];
  try {
    for (const step of PRINT_FIT_STEPS) {
      copy.style.setProperty("--print-zoom", String(step.zoom));
      copy.style.setProperty("--print-fig", step.fig + "em");
      // The unzoomed wrapper, not the zoomed copy: a zoomed element's own box
      // reads at its zoomed size only since Chromium 128 (standardized CSS
      // zoom), and the ward's PCs may run older. The wrapper holds the copy at
      // its printed height in both (cold reader, 2026-11-16).
      const mm = probe.getBoundingClientRect().height * 25.4 / 96;
      if (mm <= PRINT_AREA_MM.height) { pick = step; break; }
    }
  } finally {
    probe.remove();
  }
  sheet.style.setProperty("--print-zoom", String(pick.zoom));
  sheet.style.setProperty("--print-fig", pick.fig + "em");
  return pick;
}

// ── Sticker figures (TPN room, Pp 2026-10-30) ─────────────────
// What the TPN unit's three stickers print, computed once, here, and saved
// with the order (Daily_Log AM, printJson). The TPN-room page copies these
// strings and computes nothing (openspec/changes/tpn-room-stickers, D1, D2).
// Rows and units follow the unit's sample sticker of 2026-10-30; each figure
// goes through displayNum with the sample's decimals as the maximum, so there
// is no trailing zero (Pp, 2026-10-30: the ISMP rule holds on a sticker too).
// A stock NeoFeed cannot order prints 0, for the two the unit keeps (Amiparen,
// Addamel N). The unit dropped Aminoleban, Nephrosteril and MgSO₄ 50 % on
// 2026-11-03 (tasks.md 0.3 g), so they have no row. null means NeoFeed has no figure for
// it, and the page will not print that order. That is also the answer when the
// inputs cannot make a whole sticker: no volume or weight, a calc without its
// solVol, a negative WFI, an amino-acid volume of a product the stickers have
// no row for, or any figure that would print "—". Weight, amino-acid product
// and the vitamins in the bag are read from the calc, not from the form, so
// the figures cannot disagree with the rows they sit beside. Addamel is the
// one tick read from the form: the calc has no volume for it.
// A figure whose meaning changes once orders are saved with it needs a new version
// too, or those orders keep the old meaning with no notice; the backend goes first.
const STICKER_SCHEMA_VERSION = 1;
function stickerFigures(o) {
  const c = o && o.calc;
  if (!c || !c.solVol || !(c.totalTPN_mL > 0) || !(c.wtKg > 0) || c.wfiVol < 0) return null;
  const aaKey = c.aaStockKey;
  if (c.solVol.aa > 0 && aaKey !== "aminoven10" && aaKey !== "aminoplasmal15") return null;
  const n = displayNum;
  const wt = c.wtKg;
  const aa = (key, v) => (aaKey === key ? v : 0);
  // What reaches the infant: 1 mL/kg, capped, when the bag holds it. The bag
  // holds this × Factor (calc.soluvitVol), which is the worksheet's row.
  const vit = (stock, inBag) => (inBag ? Math.min(stock.mlPerKg * wt, stock.maxMl) : 0);
  const date = normalizeDateStr(o.orderDate);
  const figures = {
    v: STICKER_SCHEMA_VERSION,
    constantsVersion: CONSTANTS_VERSION,
    orderDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    dol: n(o.dol, 0),
    dosingWeightKg: n(wt, 2),
    factor: n(c.factor, 2),
    // Volumes at one decimal, as the doctor's form (Pp, 2026-10-30): whole mL
    // rounded the calc's 0.1 mL value a second time and was 1 mL off in 4–8 %
    // of orders.
    deliveredMl: n(c.totalTPN_mL, 1),
    deadMl: null,   // filled in below, from the two printed volumes
    preparedMl: n(c.preparedVol, 1),
    stockMl: {
      d50w: n(c.d50wVol, 1),
      aminoven10: n(aa("aminoven10", c.solVol.aa), 1),
      amiparen10: "0",
      aminoplasmal15: n(aa("aminoplasmal15", c.solVol.aa), 1),
      nacl20: n(c.solVol.naCl, 1),
      glycophos: n(c.solVol.glycophos, 1),
      k2hpo4: n(c.solVol.k2hpo4, 1),
      naAcetate: n(c.solVol.naAcet, 1),
      kcl: n(c.solVol.kCl, 1),
      mgso4_10: n(c.solVol.mg, 1),
      caGluconate: n(c.solVol.ca, 1),
      soluvit: n(c.soluvitVol, 1),
      peditrace: n(c.peditrace_vol, 1),
      heparin: n(c.solVol.heparin, 1),
      wfi: n(c.wfiVol, 1),
      znso4: n(c.solVol.znso4, 1),
      addamel: o.inclAddamel ? null : "0",
    },
    delivered: {
      // A typed dose prints as typed, as on the doctor's sheet: 12.25 is not 12.3.
      dextrosePct: n(o.dexPct, 2),
      dextroseG: n(c.dexG, 1),
      aminoAcidPct: n(c.osmIn ? c.osmIn.aaPct : 0, 2),
      aminoAcidG: {
        aminoven10: n(aa("aminoven10", c.aaG), 1),
        amiparen10: "0",
        aminoplasmal15: n(aa("aminoplasmal15", c.aaG), 1),
      },
      naMeq: n(c.naKg * wt, 1),
      kMeq: n(c.kKg * wt, 1),
      caMg: n(o.caPerKg * wt, 1),
      mgMg: n(o.mgPerKg * MG_MG_PER_MEQ * wt, 1),
      phosphateMg: n(c.pTotal_mg, 1),
      // The label's acetate is the Na acetate ordered, 1 : 1 (Pp, 2026-10-30:
      // "Acetate คือ Na acetate"). KCMH_STOCK.naAcetate.acetateMeqPerMl, which
      // the calculator's own screen waits on, is a separate question.
      acetateMeq: n((o.naAcet || 0) * wt, 1),
      // TPN unit, 2026-11-03 (tasks.md 0.3 b): chloride from 20% NaCl and KCl
      // only, 1 : 1 with their Na and K, (NaCl + KCl) × weight.
      clMeq: n(((o.naCl || 0) + (o.kCl || 0)) * wt, 1),
      znMg: n(c.znTotal_mg, 1),
      // TPN unit, 2026-11-03 (tasks.md 0.3 a): what reaches the infant,
      // min(1 mL/kg × weight, cap), "ใส่ปริมาตรที่เด็กได้จริง". The worksheet's rows
      // above stay × Factor, what goes in the bag.
      soluvitMl: n(vit(KCMH_STOCK.soluvit, c.soluvitVol > 0), 1),
      peditraceMl: n(vit(KCMH_STOCK.peditrace, c.peditrace_vol > 0), 1),
      addamelMl: o.inclAddamel ? null : "0",
      // TPN unit, 2026-11-03 (tasks.md 0.3 d): heparin U/mL × delivered mL, not
      // the bag's units.
      heparinUnits: n(o.heparinUmL * c.totalTPN_mL, 1),
      osmolarity: n(c.osm, 0),
      // TPN unit, 2026-11-03 (tasks.md 0.3 c): dextrose × 3.4 + amino acid × 4 in
      // the delivered volume, the aqueous bag only (the KCMH sheet's E53 without
      // its fat term).
      kcal: n(c.dexKcal + c.aaKcal, 0),
    },
  };
  // Dead space on the PN label is Prepared − Delivered as both are printed, so
  // the label's three volumes always add up (47.55 + 30 prints 47.6 + 32.4 = 80,
  // not 47.6 + 32.5). It is what the line and the round-up keep (preparedVolFor,
  // 2026-11-16), as on the KCMH sheet (G7 = C7 + G8); before 2026-11-16 it was the
  // dead space typed. The meaning moved under printJson v 1: a row's
  // constantsVersion (2026-11-16.1 on) says which, and the TPN room refuses any
  // other version, so the schema version stays (a bump needs the backend first).
  figures.deadMl = n(Number(figures.preparedMl) - Number(figures.deliveredMl), 1);
  // displayNum prints "—" for a missing or non-numeric input. The sticker must
  // never carry one, so the order has no figures and the page says "save again".
  // A negative figure is the same, and so is one past 12 characters. The input
  // boxes cannot type a minus sign, so only a damaged saved row can bring one, and
  // gas-backend.gs refuses both, which would stop the doctor's save. The version
  // and the date are not figures: a tenth version in a day is 13 characters.
  const dash = (x) => x === "—" || (typeof x === "string" && (x[0] === "-" || x.length > 12)) || (x !== null && typeof x === "object" && Object.values(x).some(dash));
  const { constantsVersion, orderDate, ...printed } = figures;
  if (dash(printed)) return null;
  return {
    ...figures,
    critical: o.critOverride
      ? { alerts: (o.critOverride.alerts || []).map(String), reason: String(o.critOverride.reason || "") }
      : null,
  };
}

// ── A tab left open across a release (2026-11-17) ─────────────
// compiled/tpn-room-version.js is the release's own CONSTANTS_VERSION and
// STICKER_SCHEMA_VERSION, written by tools/build.mjs from this file, and both
// hosts serve it. `tabDiffersFromServed(text)` reads that file's text as the host
// serves it now: true when it names other versions than this tab loaded, false
// when they are the same, null when the text is not that file. A ward PC keeps a
// tab open for days and a sign-out does not load new code, so on 2026-11-17 a tab
// opened before the 23:21 release went on saving the old calculation, and the
// TPN room asked for Submit three times. Other versions either way is a reload:
// newer is a release, older a rollback.
function tabDiffersFromServed(text) {
  const m = /constantsVersion: ("[^"]*"), stickerSchema: (\d+)/.exec(String(text == null ? "" : text));
  if (!m) return null;
  let served;
  try { served = JSON.parse(m[1]); } catch { return null; }
  return served !== CONSTANTS_VERSION || Number(m[2]) !== STICKER_SCHEMA_VERSION;
}

// ── Traffic-light status helper ───────────────────────────────
// Float noise is stripped before grading (toPrecision(12), as kGrade and caPStatus do),
// so a value that is exactly a limit on paper is graded at the limit. Without it 1.2 kg on
// 172.8 mL of D12 is GIR 12.000000000000002 and raised "GIR critically high", and protein
// 4.5 at 960 g, energy 160 at 980 g raised critical too (code review, 2026-11-19). A real
// decimal stays: 12.01 is above 12.
function gradeNum(value) {
  return typeof value === "number" && isFinite(value) ? Number(value.toPrecision(12)) : value;
}
function rangeStatus(value, [lo, hi], { hardHi = null, hardLo = null } = {}) {
  value = gradeNum(value);
  if (value === 0) return "empty";
  // Positive Infinity = nutrient present with no opposing nutrient (e.g. Ca with zero P)
  if (!isFinite(value)) return value > 0 ? "crit" : "empty";
  if (hardHi != null && value > hardHi) return "crit";
  if (hardLo != null && value < hardLo) return "crit";
  if (value < lo || value > hi) return "warn";
  return "ok";
}

// ── GIR: ONE grading, used by every screen that grades a GIR ──
// The Calculator graded GIR as rangeStatus(gir, [4,12], { hardHi: 13 }) while
// the Alerts page graded the SAME saved number as `gir > 12 → critical`. A
// logged GIR of 12.5 was therefore amber on the order it came from and red on
// the alert list, with no way for a nurse to tell which screen to believe
// (2026-09-23). The threshold was never in dispute — only that two screens
// each carried their own copy of it. It now lives here, and both call this.
//   2.5–12 mg/kg/min  ok   · outside that  warn  · above GIR_HARD_HI  crit
// (the floor was 4 until Pp, 2026-11-18)
// 12 is Mesotten 2018 R 5.4's maximum (TPN team, 2026-10-25: follow the
// source). From 2026-09-22 to 2026-10-27 it was 13, with 12–13 an amber
// margin (Praew: "GIR bar turn red at >13").
const GIR_HARD_HI = 12;
// Energy has no red: above its band it is amber at any figure, with no reason
// asked (Pp, 2026-12-25). Until then above 160 kcal/kg/d was critical.
// Hard limits that had no source from the first commit until the TPN team set
// them (2026-10-25, provenance audit of 2026-10-17 § 3.8). Each is critical
// above the figure, so it is ordered only with a reason; NPE:AA below 12 is a
// red line that asks for none (Pp, 2026-10-27).
//   protein, total TPN + EN, g/kg/d: 4.5 (was 4.8; ESPGHAN 2022's enteral ceiling)
//   lipid, IV only, g/kg/d:          4.0 (was 4.5; ESPGHAN 2018, at most 4)
//   K, IV only, mEq/kg/d:            5.0 at every weight (was 3.5; Jochum 2018
//                                    Table 3 gives < 1500 g 2–5; Pp, 2026-10-27)
//   NPE:AA, IV only, kcal/g AA:      red below 12, no reason asked; the > 32
//                                    ceiling is gone
//   osmolarity, peripheral, mOsm/L:  900 and above as printed (the KCMH form
//                                    says "<900"; Pp, 2026-10-27); the 850
//                                    caution had no source and is gone
// Protein stays critical only above 4.5 on TPN + feed. Parenteral amino acid
// above 3.5 is amber, not critical (Pp, 2026-11-18, Q10): TPN_TARGETS.protein
// tops out at 3.5, and a feed large enough for the enteral band (fullEnReached)
// adds at least 1.4 g/kg/d (breast milk at 120 mL/kg/d, the leanest EN_DB feed),
// which with amino acid above 3.5 is over 4.5 anyway.
const PROTEIN_HARD_HI = 4.5;
// Energy of IV lipid, kcal/g: a 20 % emulsion is 2.0 kcal/mL with its glycerol
// (ESPGHAN 2018, Lapillonne; Thai CPG 10 kcal/g). Pp, 2026-11-18, Q8: "ESPGHAN
// กับ Thai CPG ใช้ 10". Until then 9, the KCMH worksheet's Atwater figure (E53),
// so NeoFeed's kcal now reads 1 kcal per g of IV lipid above that printout.
// Feed fat in the energy split stays 9 kcal/g: it is not an emulsion.
const LIPID_IV_KCAL_PER_G = 10;
// Ca:P is graded with float noise stripped: 52.7 / 31 is 1.7 on paper and
// 1.7000000000000002 in JS, which graded High beside a printed "1.7:1" (Pp,
// 2026-11-18, Q6). A real decimal stays: 1.86 is above 1.85.
function caPStatus(ratio, dol, wtG, bwG, ga) {
  return rangeStatus(isFinite(ratio) ? Number(ratio.toPrecision(12)) : ratio, TARGETS.caP(dol, wtG, bwG, ga));
}
const LIPID_IV_HARD_HI = 4.0;
const K_IV_HARD_HI = 5.0;
const NPE_IV_CRIT_LO = 12;
// The IV NPE:AA caution at 20 (NPE_IV_WARN_LO) was removed on 2026-12-18 with the
// other amber lines (Pp: an amber alert that leaves no trace is removed, not logged).
const OSM_PERIPHERAL_MAX = 900;
// Dextrose above 12.5 % needs a central line: the Calculator's "Central only!"
// chip on a peripheral or unset route, and the Reference page. Avery ch 60 p. 8,
// Fanaroff ch 42 p. 10 (see CR-OSM-PERIPH). The chip only flags; the
// osmolarity limit is what grades the bag.
const DEX_PERIPHERAL_MAX_PCT = 12.5;
// Pump rates to 0.1 mL/hr (Pp, 2026-11-06: "Pump rate ให้ปรับเป็นทศนิยม 1 ตำแหน่ง และแจ้ง
// infusion in กี่ hr ให้ ถ้าเกิน 24 ชม. ให้ปัดเพิ่ม rate แทน"). Both pumps: the TPN aqueous
// pump (its volume over 24 h) and the lipid syringe (its bag over the hours typed).
// The rate is the nearest 0.1 mL/hr, half up; where that would run the volume past
// 24 h, it is rounded up to the next 0.1 instead (asked, Pp chose 24 h, not the hours
// typed, as the limit). `hours` is how long the pump actually runs at that rate:
// volume ÷ rate. null with no volume.
const PUMP_MAX_HOURS = 24;
function pumpRate(volMl, hours = 24) {
  if (!(volMl > 0) || !(hours > 0)) return null;
  const exact = volMl / hours;
  let rate = Number(displayNum(exact, 1));
  if (!(rate > 0) || Number((volMl / rate).toPrecision(12)) > PUMP_MAX_HOURS) {
    rate = Math.ceil(Number((exact * 10).toPrecision(12))) / 10;
  }
  return { rate, hours: volMl / rate };
}
// Lipid g/kg/h, graded by CR-LIPID-RATE: the dose over the hours the lipid pump
// actually runs at its rounded rate (Pp, 2026-11-06), to 2 decimals as shown.
function lipidGkghAt(lipidPerKg, bagMl, hours) {
  const pump = pumpRate(bagMl, hours);
  return lipidPerKg > 0 && pump ? Math.round(lipidPerKg / pump.hours * 100) / 100 : 0;
}
// The grade of CR-LIPID-RATE. The figure shown and the amber come from the pump's
// hours. Critical needs the dose above the ceiling over the hours ordered as well,
// so a rate rounded up to the next 0.1 cannot make a line critical by itself: at
// 4 g/kg/d over 24 h it did at 30 of the 50 weights under 1 kg, each asking a
// reason (Pp, 2026-11-09). Above LIPID_GKGH.pumpMax at the pump it is critical
// whatever the hours ordered: 200 g on 4 g/kg/d runs 0.24 (Vera; Pp, 2026-11-10).
// `overByRounding` marks an amber line above the ceiling. Amber, since the 0.13
// line went (Pp, 2026-11-18, Q11), is either figure above the ceiling without
// both: the pump's hours only (the rate rounded up) or the hours ordered only
// (the rate rounded down and the run grew longer).
function lipidRateGrade(lipidPerKg, bagMl, hours) {
  const gkgh = lipidGkghAt(lipidPerKg, bagMl, hours);
  const gkghOrdered = lipidPerKg > 0 && hours > 0 ? Math.round(lipidPerKg / hours * 100) / 100 : 0;
  const over = gkgh > LIPID_GKGH.max;
  const status = (over && gkghOrdered > LIPID_GKGH.max) || gkgh > LIPID_GKGH.pumpMax ? "crit"
    : over || gkghOrdered > LIPID_GKGH.max ? "warn" : "ok";
  return { status, gkgh, gkghOrdered, overByRounding: over && status !== "crit" };
}
// The ward sets no volume limit on the TPN pump (Pp, 2026-11-10), so it runs its
// rate for 24 h and draws the extra from the bag's dead space. A rate rounded up
// then gives more than ordered: 12.5 mL at 0.6 mL/hr is 14.4 mL, 15 % more. From
// TPN_OVER_NOTE_PCT up it is said (Q21; Pp chose to say it, 2026-11-10). null below.
const TPN_OVER_NOTE_PCT = 5;
function tpnOverDelivery(volMl) {
  const pump = pumpRate(volMl, 24);
  if (!pump) return null;
  const givenMl = Number((pump.rate * 24).toFixed(1));
  const extraMl = Number((givenMl - volMl).toFixed(1));
  const pct = Number(displayNum(extraMl / volMl * 100, 0));   // as every whole number a person reads
  return pct >= TPN_OVER_NOTE_PCT ? { givenMl, extraMl, pct } : null;
}
// The 20% lipid syringe to a whole mL/day (Pp, 2026-11-06: "ถ้ากดที่ลิพิตโวลุ่มจะ
// rounding ให้ หน่วยเป็น ml/day และย้อนกลับไปคำนวณ"). Tapping Step 3's "Lipid
// volume" rounds the syringe to the nearest whole mL (half up) and sets the dose
// that volume gives, so the pump rate and g/kg/h follow it. A tap never makes a
// critical lipid line the typed dose did not have (Pp, the same day, for 4.0): where
// the nearest mL would take the dose above 4.0 g/kg/d (CR-LIPID-IV-MAX) or make the
// g/kg/h grade critical (lipidRateGrade, CR-LIPID-RATE), the whole mL below is
// used. A dose typed above 4.0 already rounds down, to the whole mL below it, never
// up (Pp, 2026-11-18, Q22: "ถ้าไขมันเกิน 4.0 อยู่แล้ว ให้ปัดลง"); at or under 4.0
// the nearest mL stays. Under 0.5 mL there is no whole mL
// to round to, and the dose is returned unchanged (Vera on this PR: 1 mL would
// multiply a small dose). The dose is kept to 2 decimals, else 3, whichever still
// gives exactly that mL at the 0.1 mL the TPN room measures (CR-R-STOCK-ML); 3 is
// always enough up to 8 kg. `hours` and `vitalipidMl` are the lipid pump's, for the
// g/kg/h. Returns the dose in g/kg/d, or null with no lipid or no weight.
function lipidDoseAtWholeMl(lipidPerKg, wtKg, { hours = 24, vitalipidMl = 0 } = {}) {
  const gPerMl = KCMH_STOCK.smof20.gPerMl;
  if (!(lipidPerKg > 0) || !(wtKg > 0)) return null;
  const mlOf = (dose) => Number(displayNum(dose * wtKg / gPerMl, 1));
  const overDose = (dose) => Number(dose.toPrecision(12)) > LIPID_IV_HARD_HI;
  // Both guards grade a dose the way the Calculator will once it is set: on the
  // dose itself and its own syringe volume (dose × kg ÷ 0.2, plus Vitalipid).
  // The typed dose and every candidate are graded the same way, and a candidate
  // is the dose this function would return (2 or 3 decimals), never the
  // unrounded one: graded unrounded, 2.797 g/kg/d read 0.17 over the 16 h
  // ordered (amber) and the 2.8 returned read 0.18, critical; and a dose a tap had just returned could
  // grade differently from its own whole mL, so a second tap took another mL
  // (new-agent re-check, 2026-11-18; both kinds of fault were there since 2026-11-06).
  const overRate = (dose) => lipidRateGrade(dose, dose * wtKg / gPerMl + vitalipidMl, hours).status === "crit";
  const doseAt = (ml) => {
    const exact = ml * gPerMl / wtKg;
    for (const d of [2, 3]) {
      const dose = Math.round(exact * 10 ** d) / 10 ** d;
      if (mlOf(dose) === ml) return dose;
    }
    return exact;
  };
  const typedOverDose = overDose(lipidPerKg);
  // Above 4.0 the whole mL below, counted on the 0.1 mL the TPN room measures:
  // 37.8 mL is 37, and the 4.4 g/kg/d that gives (36.96 mL, measured 37.0) is
  // 37 again. Floored on the exact mL, each tap took off another mL (4.5 → 4.4
  // → 4.29; cold reader, 2026-11-18). A dose that already measures a whole mL
  // is left as typed, so a dose above 4.0 never goes up.
  if (typedOverDose && Number.isInteger(mlOf(lipidPerKg)) && mlOf(lipidPerKg) > 0) return lipidPerKg;
  let ml = typedOverDose ? Math.floor(mlOf(lipidPerKg)) : Number(displayNum(lipidPerKg * wtKg / gPerMl, 0));
  if (!(ml > 0)) return lipidPerKg;
  const typedOverRate = overRate(lipidPerKg);
  const crosses = (m) => (!typedOverDose && overDose(doseAt(m))) || (!typedOverRate && overRate(doseAt(m)));
  while (ml > 1 && crosses(ml)) ml -= 1;
  // Even 1 mL crosses (a tiny infant on lipid over 5 h or less): no whole mL is
  // safe, so the dose is left as typed, as under 0.5 mL.
  if (crosses(ml)) return lipidPerKg;
  return doseAt(ml);
}
function girStatus(gir) {
  return rangeStatus(gir, TARGETS.gir(), { hardHi: GIR_HARD_HI });
}

// ── Osmolarity estimate (mOsm/L) ─────────────────────────────
// Matches the official KCMH worksheet cell E52 exactly (verified 2026-08-06
// by reproducing its own cached results: 856 and 896 mOsm/L on sheets s tpn2/s tpn3):
//   Osm (mOsm/L) = 50×D% + 100×AA% + 2×Na(mEq/L) + 2×K(mEq/L) + 1.4×Ca(mEq/L) + 1×Mg(mEq/L)
// Ca unit: caMgPerL = elemental Ca mg/L → convert to mEq/L ÷20 (MW=40, valence=2)
// Peripheral limit: <900 mOsm/L · Central: no upper limit (Praew, 2026-09-28; it
// used to warn above 1800 mOsm/L)
function estimateOsmolarity({ dexPct, aaPct, naMeqPerL, kMeqPerL, caMgPerL = 0, mgMeqPerL = 0 }) {
  return (
    50  * dexPct     +   // dextrose %
    100 * aaPct      +   // amino acid %
    2   * naMeqPerL  +   // Na  mEq/L
    2   * kMeqPerL   +   // K   mEq/L
    1.4 * (caMgPerL / 20) +  // Ca mEq/L (elemental mg/L ÷ 20)
    1   * mgMeqPerL         // Mg mEq/L
  );
}

// ── GIR helper ────────────────────────────────────────────────
// GIR (mg/kg/min) = dexG(g/day) × 1000 / (1440 × wtKg)
// Or: GIR = dextrose %()/100 × TPN_vol_mL/day × 1000 / 1440 / wtKg
function calcGIR(dexG_per_day, wtKg) {
  return dexG_per_day * 1000 / (1440 * wtKg);
}
// Reverse: glucose g/kg/day from GIR
function girToGPerKg(gir) {
  return gir * 1.44;  // mg/kg/min × 1.44 = g/kg/day
}

// ============================================================
// COMPREHENSIVE ESPGHAN REFERENCE (read-only, for display)
// Organised by component — can be shown in a "Reference" panel
// ============================================================
const ESPGHAN_TARGETS = {
  // ── PN targets (ESPGHAN 2018) ──────────────────────────────
  pn: {
    aa: {
      preterm: {
        day1:    { range: [1.5, 2.5], note: "LOE 1++, RG A — start ≥1.5 from birth", unit: "g/kg/day" },
        day2plus:{ range: [2.5, 3.5], note: "LOE 1+, RG A — accompanied by NPE ≥65 kcal/kg", unit: "g/kg/day" },
        above35: "Research only (LOE 2+, RG 0)",
        cysteine:"50–75 mg/kg/day — conditionally essential in preterm",
      },
      term: { range: [1.5, 3.0], note: "LOE 1+, RG B" },
    },
    gir: {
      preterm: { start: [4, 8], target: [8, 10], max: 12, step: 2, unit: "mg/kg/min" },
      term:    { start: [2.5, 5], target: [5, 10], max: 12, unit: "mg/kg/min" },
      hyperglycemia: {
        threshold1: 145,  // BG mg/dL → reduce GIR first
        threshold2: 180,  // BG mg/dL → insulin if GIR already minimal
        insulin: "0.01–0.05 U/kg/hr (after GIR reduced to minimum)",
      },
      peripheralMaxDex: DEX_PERIPHERAL_MAX_PCT, // % max for peripheral IV
    },
    lipid: {
      start:   1.0,   // g/kg/day, Day 1 or no later than Day 2: TPN_TARGETS.lipid(1)'s floor (Q15)
      step:    1.0,   // advance 0.5–1 g/kg/day
      max:     4.0,
      tgCutoff:265,   // mg/dL — reduce ILE if above
      preferred: "Composite ILE (SMOF lipid) — reduces PNALD risk vs pure soy",
      kcalPerMl_20pct: 2.0,
    },
    fluid: {
      unit: "mL/kg/day",
      // TARGETS.fluid's rows: Fanaroff Table 96.1 (Pp, 2026-11-20).
      ...FLUID_BY_BW,
      note: "Fanaroff Table 96.1: a starting point, adjusted to the clinical situation. ELBW in humidified incubator: IWL ≈30 vs open warmer ≈120 mL/kg/day",
    },
    electrolytes: {
      // TPN_TARGETS.na/k: Jochum Table 1 to DOL 5, Table 2 DOL 6–7, Table 3 DOL 8+.
      // under1500 is preterm 1,500 g or less, over1500 above it (Q26); term is
      // PMA 37 weeks or more above 1,500 g (2,500 g with no GA), with
      // Jochum's term Na rows from DOL 3 and its Table 3 rows from DOL 8 (Q5,
      // Q23, Q25, 2026-11-20). K's term rows equal the preterm ones to DOL 7.
      na: {
        under1500: { d1to2:[0,2], d3:[0,5], d4to7:[2,5], stable:[3,5] },
        over1500:  { d1to2:[0,2], d3:[0,3], d4to7:[2,5], stable:[3,5] },
        term:      { d1to2:[0,2], d3:[0,2], d4to5:[1,3], d6to7:[2,3], stable:[2,3] },
        unit: "mmol/kg/day",
      },
      k: {
        under1500: { d1to3:[0,3], d4to5:[2,3], d6to7:[1,3], stable:[2,5] },
        over1500:  { d1to3:[0,3], d4to5:[2,3], d6to7:[1,3], stable:[1,3] },
        term:      { d1to3:[0,3], d4to5:[2,3], d6to7:[1,3], stable:[1.5,3] },
        unit: "mmol/kg/day",
      },
      // First days = DOL 1–7 (FIRST_DAYS_LAST_DOL; TPN team, 2026-10-25).
      ca: { dol1:[0.8,2.0], growing:[1.6,3.5], term:[0.8,1.5], unit:"mmol/kg/day" },  // × 40.08 = mg/kg
      // growing was [1.5, 2.0] until 2026-09-11 — the 2026-09-05 correction of
      // TPN_TARGETS.p (1.6–3.5 mmol = 50–108 mg/kg) never reached this display copy.
      p:  { dol1:[1.0,2.0], growing:[1.6,3.5], term:[0.7,1.3], unit:"mmol/kg/day" },  // × 30.97 = mg/kg
      mg: { dol1:[0.1,0.2], growing:[0.2,0.3], term:[0.1,0.2], unit:"mmol/kg/day" },
      // Molar Ca:P: early PN 0.8–1.0 (Mihatsch R 8.12); 1.3 is the stable-growth
      // optimum (p2363, from previous recommendations), not the top of a range.
      caP_molar:  { firstDays: [0.8, 1.0], growingOptimum: 1.3 },
      // The tile's bands (TARGETS.caP, CR-TGT-CAP), by mass: preterm DOL 1–7 1.0–1.3, then 1.25–1.85; term 1.0–1.7
      caP_mass:   { firstDays: TARGETS.caP(1), growing: TARGETS.caP(FIRST_DAYS_LAST_DOL + 1), term: TARGETS.caP(1, 3000) },
    },
    micronutrients: {
      zn: { preterm:[400,500], term:[250,250], unit:"µg/kg/day" },
      fe: { preterm:[200,250], term:[50,100],  unit:"µg/kg/day", note:"Prefer enteral Fe when possible" },
      // Domellöf 2018 R 7.10: preterm 40, term 20 (TPN team, 2026-10-25). It
      // read 40 for every age until then.
      cu: { preterm: 40, term: 20, unit: "µg/kg/day" },
      // Peditrace® 1 mL/kg/day (maximum 15 mL/day) covers Zn, Cu, Se, Mn, I
    },
    energy: {
      kcalPerGGlucose: 3.4,
      kcalPerGAA: 4.0,
      kcalPerGLipid: 9.0,
      kcalPerMlILE20: 2.0,
      npePerGAA: [24, Infinity],   // kcal non-protein per g amino acid, at least 24 (TARGETS.npePerGAA)
    },
    additives: {
      vitalipid: "BW <2.5 kg: 4 mL/kg/day · BW ≥2.5 kg: 10 mL/day (add to lipid bag)",
      soluvit:   "1 mL/kg/day (add to aqueous PN bag)",
      peditrace: "1 mL/kg/day, maximum 15 mL/day (add to aqueous PN bag)",
    },
    light: "Protect all PN bags and lipid from light — reduces peroxide formation (ESPGHAN 2018)",
  },

  // ── EN targets (ESPGHAN 2022) ──────────────────────────────
  en: {
    energy:  { range:[115,140], max:160,   unit:"kcal/kg/day", note:"Max 160 for catch-up EUGR" },
    protein: { range:[3.5,4.0], max:4.5,   unit:"g/kg/day",   note:"PER 2.8–3.6 g/100 kcal" },
    fat:     { range:[4.8,8.1],             unit:"g/kg/day",   note:"DHA 30–65 mg/kg/day · ARA 30–100 mg/kg/day ↑↑" },
    cho:     { range:[11,17],               unit:"g/kg/day"   },
    na:      { range:[3.0,5.0], high:8.0,  unit:"mmol/kg/day" },
    k:       { range:[2.3,4.6],             unit:"mmol/kg/day", note:"↑ from 2010 range" },
    ca:      { range:[3.0,5.0], mgPerKg:[120,200], unit:"mmol/kg/day", note:"↑ upper limit" },
    p:       { range:[2.2,3.7], mgPerKg:[70,115],  unit:"mmol/kg/day", note:"↑ from 2010" },
    vitD:    { range:[400,700], maxIuDay:VIT_D_MAX_IU_DAY, unit:"IU/kg/day", note:"Per kg (not per day) — changed in 2022! At most 1,000 IU/day (nutrition unit)" },
    fe:      { range:[2,3], max:6,          unit:"mg/kg/day",  note:"Start at 2 weeks" },
    zn:      { range:[2.0,3.0],             unit:"mg/kg/day",  note:"↑↑ from 2010: 1.1–2.0" },
    fluid:   { range:[150,200], target:165, unit:"mL/kg/day", note:"ESPGHAN 150–180; attending may use up to 200 mL/kg/day" },
    growth:  { weight:[17,20], length:0.8, hc:0.5, unit:"g/kg/day | cm/week | cm/week" },
    peRatio: { range:[2.8,3.6],             unit:"g/100 kcal", note:"For lean mass accretion" },
    advancement: {
      mef:      [12, MEN_MAX_ML_KG],   // mL/kg/day minimal enteral feeding; the top is the MEN ceiling
      step:     [18,30],   // advance per day (WHO 2023: up to 30 mL/kg/day safe)
      hmfStart: 40,         // start HMF at ≥40 mL/kg/day
      fullFeeds: FULL_EN_ML_KG, // ≥120 mL/kg/day, or 75 % of enteral energy and protein needs (fullEnReached) = full EN → wean PN + switch to EN targets
      maxVol: 200,           // max enteral volume — attending discretion, some go to 200 mL/kg/day
      hmfIndication: "<32 wk gestation or <1.5 kg birth weight on MOM or DHM",
      grNote: "No routine gastric residual monitoring in stable infants (ESPGHAN 2022 GOR B)",
    },
    schedule: "Scheduled feeds q2–3h for <34 wk preferred over demand (WHO 2023 conditional, low certainty)",
  },

  // ── WHO 2023 new recommendations ─────────────────────────────
  who2023: {
    caP_supplement: "NOT recommended for formula-fed preterm/LBW infants (changed 2023)",
    hmf: "Conditionally recommended for <32 wk or <1.5 kg on MOM/DHM (low-moderate certainty)",
    iron: "2–4 mg/kg/day when EN established (strong, moderate certainty)",
    zinc: "1–3 mg/kg/day when EN established (conditional, low certainty)",
    vitD: "400–800 IU/day when EN established (conditional, low certainty)",
    earlyEN: "Feed as early as possible from Day 1 (strong, moderate certainty)",
    advancement: "Up to 30 mL/kg/day increments (conditional, moderate certainty)",
  },
};

// ============================================================
// FENTON 2025 GROWTH CHART — third-generation (F_2025)
// Source: Fenton TR, Elmrayed S, Alshaikh BN. Fenton third-
//   generation growth charts of preterm infants without
//   abnormal fetal growth: a systematic review and
//   meta-analysis. Paediatr Perinat Epidemiol. 2025.
//   PMID: 40534585 · doi: 10.1111/ppe.70035
// Data: LMS parameters from official size-at-birth calculator
//   (ucalgary.ca/fenton). Percentiles computed via Box-Cox
//   normal distribution. Sources: iNeo International Consortium
//   2025, Netherlands, Australia, US 2014-2022, Finland, Japan,
//   China. Past 50 weeks, and from birth for an infant born at term:
//   WHO_WEIGHT_LMS, WHO_LENGTH_LMS and WHO_HC_LMS, further down.
// Columns: [GA in completed weeks, 3rd, 10th, 50th, 90th, 97th]
// A row covers GA+0 to GA+6, mean age GA + 0.5, which is where the
// official chart and fenton.jsx draw it (2026-10-17). Column 0 is not
// an exact PMA: reading a row at x = GA puts the curve half a week early.
// ============================================================

// Weight (g) — EVERY WEEK 22–42 (the reference's own resolution). Until
// 2026-12-26 four more rows followed at 44, 46, 48 and 50, labelled "WHO
// Growth Standard 2026": no such standard exists, every value was a multiple
// of 10, and the 50-week 50th (4230 g, boys) was 1.6 kg under WHO's at 10
// weeks of age (5835 g). Nothing drew them since 2026-08-10, and they are gone
// now that the real WHO rows are below. It used to be 2-weekly throughout, with odd weeks
// linearly interpolated at render time in fenton.jsx; since the source
// publishes all 21 weekly rows that interpolation was pure avoidable error
// (worst case 56 g at girls GA 41, right where a borderline SGA call sits).
// Verified 2026-08-10 against the Fenton 2025 LMS + percentile tables:
// p3/p10/p90 reproduce the published integers exactly, p50 is the LMS
// median M, p97 is reconstructed from L/M/S (the table carries no p97).
// Re-checked 2026-09-05 against the official "2025_ASSIGN_size_for_
// gestational_age..._v2.pdf" cutoff table (ucalgary.ca/fenton, same PMID
// 40534585 source, dated v2). GA 36-41 boys and GA 36/40/41 girls were off
// by 8-51 g on p3/p10/p90/p97 — the 2026-08-10 session's reference table
// evidently predates this v2 revision at those weeks specifically (GA <=35
// and GA 42 already matched v2 within +-4 g, so those were left as-is).
// Corrected p3/p10/p90/p97 to v2; p50 (LMS median) is NOT in the v2 table
// (it only carries the SGA/LGA cutoffs) and was left untouched — GA 42 and
// the unaffected weeks show p50 was already fine, so there's no evidence it
// needs revisiting. 2026-12-18: "within +-4 g" was not "equal". A cell-by-
// cell compare with the same v2 PDF found 37 of the 168 p3/p10/p90/p97
// cells 22-42 off by 1-4 g (22 rows, both sexes; GA 42 boys and GA 37-39
// girls among them); all now equal the PDF, and
// test/verify-fenton-v2-cutoffs-1218.cjs holds the PDF table and fails on any
// difference. p50 again untouched. Length and head circumference have no public numeric
// table either; since 2026-11-16 they are FENTON_LENGTH_GROWTH_LMS and
// FENTON_HC_GROWTH_LMS below, solved from Fenton's own calculator.
const FENTON_WEIGHT = {
  boys: [
    [22,  367,  411,  505,  599,  643],
    [23,  436,  488,  597,  704,  754],
    [24,  511,  571,  697,  820,  876],
    [25,  594,  665,  812,  953, 1018],
    [26,  684,  767,  938, 1102, 1177],
    [27,  785,  877, 1071, 1263, 1352],
    [28,  899,  996, 1211, 1436, 1544],
    [29, 1025, 1125, 1359, 1623, 1757],
    [30, 1159, 1263, 1520, 1826, 1990],
    [31, 1300, 1413, 1695, 2046, 2237],
    [32, 1450, 1577, 1893, 2282, 2496],
    [33, 1616, 1757, 2107, 2535, 2766],
    [34, 1792, 1949, 2334, 2796, 3044],
    [35, 1970, 2143, 2561, 3056, 3317],
    [36, 2141, 2330, 2782, 3306, 3579],
    [37, 2317, 2523, 3009, 3558, 3838],
    [38, 2494, 2714, 3225, 3791, 4075],
    [39, 2655, 2888, 3420, 4000, 4288],
    [40, 2801, 3040, 3585, 4178, 4471],
    [41, 2927, 3171, 3725, 4324, 4620],
    [42, 2973, 3215, 3763, 4352, 4643],
  ],
  girls: [
    [22,  359,  392,  470,  558,  603],
    [23,  423,  464,  558,  662,  713],
    [24,  492,  542,  654,  774,  832],
    [25,  570,  631,  765,  902,  968],
    [26,  658,  729,  884, 1044, 1120],
    [27,  753,  834, 1012, 1197, 1285],
    [28,  854,  944, 1147, 1359, 1463],
    [29,  964, 1062, 1288, 1536, 1660],
    [30, 1086, 1194, 1448, 1735, 1882],
    [31, 1220, 1340, 1627, 1958, 2130],
    [32, 1366, 1501, 1822, 2199, 2394],
    [33, 1524, 1673, 2031, 2447, 2663],
    [34, 1691, 1856, 2247, 2699, 2932],
    [35, 1863, 2042, 2469, 2954, 3203],
    [36, 2034, 2229, 2688, 3204, 3468],
    [37, 2213, 2419, 2900, 3436, 3707],
    [38, 2410, 2620, 3105, 3645, 3916],
    [39, 2590, 2801, 3291, 3828, 4098],
    [40, 2736, 2953, 3449, 4002, 4276],
    [41, 2828, 3051, 3583, 4128, 4410],
    [42, 2859, 3087, 3610, 4184, 4470],
  ],
};

// Weight, growth monitoring, 36.5–50 wk: [exact PMA in weeks, L, M (g), S].
// FENTON_WEIGHT above is Fenton's size-at-birth table. Fenton's growth chart
// follows it to about 37 weeks, then bends towards WHO at 50 (Fenton 2025
// Table 3), so from 37 weeks those rows are the wrong curve for monitoring:
// up to 10.2 centile points off Fenton's own calculator (2026-10-17). These
// rows are that calculator's monitoring curve. Fenton's LMS are not published;
// L, M and S were solved at each half week from fentongrowth.ca's z-scores
// (API 2.1.3.0, 2026-10-19) for three made-up weights per knot, near the
// 10th, 50th and 90th (test/fenton-official-1019.json). 24 held-out points
// and the 10 of 2026-10-17 read back within 0.02 centile points; an LMS fit
// to the digitised printed chart agrees on M within 2 g. Unlike the rows
// above, column 0 is an exact age, not completed weeks. fenton.jsx uses this
// table for weight from 36.5 weeks, except a DOL-1 weight, which is a size at
// birth and stays on FENTON_WEIGHT, as Fenton's Birth size evaluation does.
//
// 42.5–50 (Pp, 2026-12-27: "เรื่อง fenton to who ลองทำถึง 50 wk"): solved the
// same way from one more round at the same calculator (API 2.1.3.0,
// 2026-12-27; test/fenton-official-1227.json, tools/fenton-lms-solve.cjs),
// which takes ages to 50 weeks. The three weights of each knot read back to
// the third decimal of z, and 12 held-out weights per sex within 0.002 z.
// At 50.0 the 50th is WHO's at 9.5 weeks of age to the gram (boys 5733 g,
// girls 5273 g): Fenton's chart joins WHO with age 0 at PMA 40.5.
const FENTON_WEIGHT_GROWTH_LMS = {
  boys: [
    [36.5, +0.060,  2782.1, 0.13630],
    [37.0, +0.056,  2890.8, 0.13531],
    [37.5, +0.052,  2999.1, 0.13434],
    [38.0, +0.044,  3107.4, 0.13338],
    [38.5, +0.048,  3216.2, 0.13249],
    [39.0, +0.048,  3325.1, 0.13171],
    [39.5, +0.052,  3434.1, 0.13096],
    [40.0, +0.060,  3543.6, 0.13022],
    [40.5, +0.064,  3653.0, 0.12951],
    [41.0, +0.072,  3762.5, 0.12887],
    [41.5, +0.080,  3872.0, 0.12825],
    [42.0, +0.092,  3982.0, 0.12773],
    [42.5, +0.099,  4091.8, 0.12719],
    [43.0, +0.103,  4201.2, 0.12672],
    [43.5, +0.111,  4311.0, 0.12625],
    [44.0, +0.126,  4421.0, 0.12583],
    [44.5, +0.132,  4530.8, 0.12540],
    [45.0, +0.141,  4640.3, 0.12507],
    [45.5, +0.154,  4750.2, 0.12471],
    [46.0, +0.158,  4859.4, 0.12440],
    [46.5, +0.161,  4968.9, 0.12406],
    [47.0, +0.166,  5078.1, 0.12384],
    [47.5, +0.180,  5187.7, 0.12353],
    [48.0, +0.185,  5296.8, 0.12330],
    [48.5, +0.185,  5406.0, 0.12307],
    [49.0, +0.190,  5515.0, 0.12288],
    [49.5, +0.195,  5623.9, 0.12264],
    [50.0, +0.201,  5733.2, 0.12240],
  ],
  girls: [
    [36.5, +0.260,  2687.9, 0.14198],
    [37.0, +0.228,  2796.7, 0.14162],
    [37.5, +0.180,  2904.0, 0.14166],
    [38.0, +0.128,  3009.6, 0.14177],
    [38.5, +0.076,  3113.6, 0.14195],
    [39.0, +0.036,  3216.1, 0.14220],
    [39.5, +0.000,  3317.0, 0.14227],
    [40.0, -0.016,  3416.5, 0.14224],
    [40.5, -0.016,  3515.0, 0.14198],
    [41.0, -0.008,  3612.1, 0.14146],
    [41.5, +0.000,  3708.0, 0.14073],
    [42.0, +0.008,  3803.1, 0.13978],
    [42.5, +0.023,  3897.8, 0.13870],
    [43.0, +0.033,  3991.4, 0.13759],
    [43.5, +0.044,  4084.4, 0.13640],
    [44.0, +0.044,  4176.6, 0.13517],
    [44.5, +0.051,  4268.8, 0.13401],
    [45.0, +0.063,  4360.7, 0.13291],
    [45.5, +0.065,  4452.0, 0.13198],
    [46.0, +0.075,  4543.7, 0.13122],
    [46.5, +0.075,  4635.0, 0.13065],
    [47.0, +0.083,  4726.3, 0.13017],
    [47.5, +0.077,  4817.2, 0.12979],
    [48.0, +0.090,  4908.7, 0.12953],
    [48.5, +0.090,  4999.7, 0.12936],
    [49.0, +0.090,  5090.8, 0.12926],
    [49.5, +0.096,  5181.8, 0.12915],
    [50.0, +0.091,  5272.8, 0.12909],
  ],
};

// Length and head circumference (cm): Fenton's growth-monitoring curves as
// L, M, S at each whole week to 50, [exact PMA, L, M, S], the shape of
// FENTON_WEIGHT_GROWTH_LMS above. The rows past 42.0 are of 2026-12-27
// (test/fenton-official-1227.json): L solved freely came out 0.98–1.02, the
// knots read back within 0.001 z with L at 1 and 12 held-out points per sex
// and measure within 0.007 z. Fenton's LMS are not published; M and S were
// solved from fentongrowth.ca's z-scores (API 2.1.3.0, 2026-11-16) for three
// made-up values per week (test/fenton-official-1116.json;
// tools/fenton-lms-solve.cjs). L is 1: solved freely it came out 0.97–1.04 at
// every week, the noise of a 3-decimal z, so both sizes are normal at a given
// age in Fenton's model, and with L fixed at 1 the three points of each week
// read back within 0.001 z. The half-week points no row was built from read
// back within 0.02 z (under one centile point), and so do the 24 length and
// head points of 2026-10-17 (test/fenton-official-1017.json): 12 of them
// between whole weeks, 8 on DOL 1 (up to 35+4).
//
// What was asked of the calculator: 22 weeks (not accepted), 23.0 (a head
// z-score, none for length), 23.5 and later (both). So head starts at 23.0
// and length at 24.0, the first week with three points. fenton.jsx reads a
// measurement before the first row as having no reference, and says so.
//
// These replace FENTON_LENGTH and FENTON_HC (five centiles every 4 weeks, never
// checked against a source). At their rows (26.5, 30.5, 34.5, 38.5 as drawn)
// the old 50th matched this curve; between rows 34.5 and 38.5 it read as low
// as the 44th centile for head and the 47th for length. Length's outer lines
// were too narrow from about 33 weeks (at 38.5 the old boys' 3rd/10th/90th/
// 97th read 7/16/84/94). Past 38.5 both ran
// straight to a 42-week row that was wrong: at 42 weeks the old length "50th"
// is this curve's 82nd centile (boys) and 79th (girls), and the old head
// "50th" is its 26th (boys) and 32nd (girls), with the old head "3rd" below
// the 1st (2026-11-16).
const FENTON_LENGTH_GROWTH_LMS = {
  boys: [
    [24.0, +1.000, 30.792, 0.07768],
    [25.0, +1.000, 32.221, 0.07520],
    [26.0, +1.000, 33.663, 0.07273],
    [27.0, +1.000, 35.144, 0.07028],
    [28.0, +1.000, 36.626, 0.06789],
    [29.0, +1.000, 38.085, 0.06552],
    [30.0, +1.000, 39.526, 0.06320],
    [31.0, +1.000, 40.929, 0.06093],
    [32.0, +1.000, 42.280, 0.05876],
    [33.0, +1.000, 43.597, 0.05664],
    [34.0, +1.000, 44.874, 0.05461],
    [35.0, +1.000, 46.073, 0.05270],
    [36.0, +1.000, 47.209, 0.05086],
    [37.0, +1.000, 48.256, 0.04915],
    [38.0, +1.000, 49.204, 0.04759],
    [39.0, +1.000, 50.117, 0.04610],
    [40.0, +1.000, 51.003, 0.04472],
    [41.0, +1.000, 51.868, 0.04342],
    [42.0, +1.000, 52.715, 0.04220],
    [43.0, +1.000, 53.545, 0.04107],
    [44.0, +1.000, 54.359, 0.03999],
    [45.0, +1.000, 55.178, 0.03898],
    [46.0, +1.000, 56.025, 0.03802],
    [47.0, +1.000, 56.830, 0.03709],
    [48.0, +1.000, 57.588, 0.03618],
    [49.0, +1.000, 58.348, 0.03529],
    [50.0, +1.000, 59.042, 0.03443],
  ],
  girls: [
    [24.0, +1.000, 30.197, 0.07598],
    [25.0, +1.000, 31.592, 0.07367],
    [26.0, +1.000, 33.013, 0.07134],
    [27.0, +1.000, 34.460, 0.06904],
    [28.0, +1.000, 35.918, 0.06678],
    [29.0, +1.000, 37.358, 0.06454],
    [30.0, +1.000, 38.797, 0.06235],
    [31.0, +1.000, 40.206, 0.06021],
    [32.0, +1.000, 41.551, 0.05818],
    [33.0, +1.000, 42.812, 0.05617],
    [34.0, +1.000, 44.061, 0.05430],
    [35.0, +1.000, 45.303, 0.05251],
    [36.0, +1.000, 46.446, 0.05081],
    [37.0, +1.000, 47.500, 0.04923],
    [38.0, +1.000, 48.456, 0.04776],
    [39.0, +1.000, 49.344, 0.04638],
    [40.0, +1.000, 50.191, 0.04512],
    [41.0, +1.000, 51.022, 0.04394],
    [42.0, +1.000, 51.846, 0.04284],
    [43.0, +1.000, 52.657, 0.04182],
    [44.0, +1.000, 53.444, 0.04087],
    [45.0, +1.000, 54.200, 0.03994],
    [46.0, +1.000, 54.916, 0.03909],
    [47.0, +1.000, 55.599, 0.03825],
    [48.0, +1.000, 56.314, 0.03746],
    [49.0, +1.000, 57.024, 0.03668],
    [50.0, +1.000, 57.615, 0.03591],
  ],
};

const FENTON_HC_GROWTH_LMS = {
  boys: [
    [23.0, +1.000, 20.436, 0.06384],
    [24.0, +1.000, 21.522, 0.06179],
    [25.0, +1.000, 22.587, 0.06037],
    [26.0, +1.000, 23.622, 0.05940],
    [27.0, +1.000, 24.674, 0.05851],
    [28.0, +1.000, 25.741, 0.05762],
    [29.0, +1.000, 26.789, 0.05545],
    [30.0, +1.000, 27.762, 0.05366],
    [31.0, +1.000, 28.698, 0.05323],
    [32.0, +1.000, 29.667, 0.05184],
    [33.0, +1.000, 30.600, 0.04975],
    [34.0, +1.000, 31.499, 0.04738],
    [35.0, +1.000, 32.328, 0.04511],
    [36.0, +1.000, 33.039, 0.04319],
    [37.0, +1.000, 33.669, 0.04132],
    [38.0, +1.000, 34.264, 0.03966],
    [39.0, +1.000, 34.825, 0.03811],
    [40.0, +1.000, 35.355, 0.03665],
    [41.0, +1.000, 35.857, 0.03529],
    [42.0, +1.000, 36.335, 0.03398],
    [43.0, +1.000, 36.788, 0.03276],
    [44.0, +1.000, 37.219, 0.03169],
    [45.0, +1.000, 37.625, 0.03102],
    [46.0, +1.000, 38.009, 0.03074],
    [47.0, +1.000, 38.385, 0.03050],
    [48.0, +1.000, 38.726, 0.03020],
    [49.0, +1.000, 39.042, 0.02996],
    [50.0, +1.000, 39.400, 0.02970],
  ],
  girls: [
    [23.0, +1.000, 19.969, 0.06587],
    [24.0, +1.000, 21.040, 0.06259],
    [25.0, +1.000, 22.109, 0.05991],
    [26.0, +1.000, 23.164, 0.05843],
    [27.0, +1.000, 24.214, 0.05750],
    [28.0, +1.000, 25.257, 0.05632],
    [29.0, +1.000, 26.315, 0.05465],
    [30.0, +1.000, 27.292, 0.05323],
    [31.0, +1.000, 28.238, 0.05241],
    [32.0, +1.000, 29.199, 0.05079],
    [33.0, +1.000, 30.103, 0.04895],
    [34.0, +1.000, 30.972, 0.04696],
    [35.0, +1.000, 31.789, 0.04478],
    [36.0, +1.000, 32.533, 0.04315],
    [37.0, +1.000, 33.165, 0.04129],
    [38.0, +1.000, 33.717, 0.03965],
    [39.0, +1.000, 34.229, 0.03838],
    [40.0, +1.000, 34.714, 0.03709],
    [41.0, +1.000, 35.175, 0.03595],
    [42.0, +1.000, 35.613, 0.03492],
    [43.0, +1.000, 36.031, 0.03401],
    [44.0, +1.000, 36.432, 0.03328],
    [45.0, +1.000, 36.815, 0.03280],
    [46.0, +1.000, 37.187, 0.03251],
    [47.0, +1.000, 37.565, 0.03204],
    [48.0, +1.000, 37.927, 0.03148],
    [49.0, +1.000, 38.250, 0.03124],
    [50.0, +1.000, 38.527, 0.03139],
  ],
};

// Length and head circumference AT BIRTH (cm), for a DOL-1 measurement:
// Fenton's "Birth size evaluation" as L, M, S, [exact GA, L, M, S], the shape
// of the growth-monitoring rows above. Solved as they were (tools/
// fenton-lms-solve.cjs, L fixed at 1) from that calculator's z-scores for three
// made-up values per week (API 2.1.3.0, 2026-11-16;
// test/fenton-official-birth-1116.json). Pp asked for this round on
// 2026-11-16: a DOL-1 length or head from 36 weeks was read on the monitoring
// curve, which Fenton says differs from size at birth after 36 weeks.
//
// What the calculator said: at 33, 34 and 35 weeks the birth-size curve IS
// the monitoring curve (M within 0.002 cm, S within 0.00003), so these rows
// start at 35.0 and a DOL-1 point before that is read on the monitoring rows.
// From 36 weeks they part: length's S falls faster (at 41 weeks 0.0389 against
// 0.0434 for boys), and from 38 weeks head's M grows more slowly (at 41
// weeks 35.28 cm against 35.86 for boys). A boy born at 41+0 with a 35.9 cm head, the
// monitoring 50th, is the 69th centile at birth.
//
// The Birth size evaluation ends at 41 4/7 (41.5714): rows at 41 5/7, 41 6/7,
// 41.8, 41.99, 42, 42 0/7 and 42 1/7 came back empty. So the last row is
// 41.5714, and fenton.jsx reads a DOL-1 point from 41+5 to 42+0 on that last
// row (held, not extrapolated). Past 41 4/7 there is no reference to prove which
// is closer; holding moves M by about 0.1 cm over those days, the monitoring
// curve sits about 0.5 SD away for head. The three points of each week read
// back within 0.001 z (0.0007 at worst, rows as stored), and the 8 half-week
// and probe points a sex no row was built from within 0.015 z.
const FENTON_LENGTH_BIRTH_LMS = {
  boys: [
    [35.0, +1.000, 46.073, 0.05269],
    [36.0, +1.000, 47.207, 0.05005],
    [37.0, +1.000, 48.261, 0.04743],
    [38.0, +1.000, 49.228, 0.04506],
    [39.0, +1.000, 50.066, 0.04288],
    [40.0, +1.000, 50.763, 0.04085],
    [41.0, +1.000, 51.362, 0.03891],
    [41.5714, +1.000, 51.666, 0.03782],
  ],
  girls: [
    [35.0, +1.000, 45.303, 0.05249],
    [36.0, +1.000, 46.445, 0.05017],
    [37.0, +1.000, 47.504, 0.04757],
    [38.0, +1.000, 48.441, 0.04491],
    [39.0, +1.000, 49.217, 0.04218],
    [40.0, +1.000, 49.903, 0.03940],
    [41.0, +1.000, 50.494, 0.03659],
    [41.5714, +1.000, 50.768, 0.03498],
  ],
};

const FENTON_HC_BIRTH_LMS = {
  boys: [
    [35.0, +1.000, 32.328, 0.04510],
    [36.0, +1.000, 33.039, 0.04319],
    [37.0, +1.000, 33.669, 0.04131],
    [38.0, +1.000, 34.240, 0.03967],
    [39.0, +1.000, 34.687, 0.03818],
    [40.0, +1.000, 35.000, 0.03699],
    [41.0, +1.000, 35.276, 0.03615],
    [41.5714, +1.000, 35.431, 0.03574],
  ],
  girls: [
    [35.0, +1.000, 31.789, 0.04478],
    [36.0, +1.000, 32.533, 0.04314],
    [37.0, +1.000, 33.164, 0.04127],
    [38.0, +1.000, 33.696, 0.03963],
    [39.0, +1.000, 34.079, 0.03808],
    [40.0, +1.000, 34.350, 0.03699],
    [41.0, +1.000, 34.636, 0.03591],
    [41.5714, +1.000, 34.810, 0.03525],
  ],
};

// ============================================================
// WHO CHILD GROWTH STANDARDS (2006) — past the Fenton rows
// Source: WHO Multicentre Growth Reference Study Group. WHO Child Growth
//   Standards: methods and development. Geneva: WHO; 2006 (weight-for-age,
//   length-for-age) and 2007 (head circumference-for-age).
// Data: L, M and S at every 7th day of age, 0 to 182 (26 weeks), both sexes,
//   copied from the daily tables of WHO's own R package anthro
//   (github.com/WorldHealthOrganization/anthro, data-raw/growthstandards/
//   weianthro.txt, lenanthro.txt, hcanthro.txt; commit b776d8a, read
//   2026-12-26). Days 0 to 91 by sevens are the rows of WHO's published
//   weekly tables. Weight also has days 1 to 6: a newborn loses weight in
//   the first days, and a straight line from day 0 to day 7 was up to 0.14 z
//   off the daily table there. test/who-growth-standards-2006.json holds the
//   daily rows and test/verify-who-growth-1226.cjs fails on any difference.
// Rows: [age in days, L, M, S]. Weight's M is in grams here (the source's
//   kg × 1000); length and head circumference are in cm.
// Pp asked on 2026-12-26 for WHO past 42 weeks PMA, by sex. fenton.jsx reads
// these where the Fenton rows above end, straight line between rows: at
// corrected age (PMA − 40 weeks) for an infant born before 37+0, at age since
// birth for one born at term. Every day from 0 to 182 then reads within
// 0.015 z of the daily table.
// Since 2026-12-27 the Fenton rows above run to 50.0 weeks and WHO is read
// past that. At 42 weeks, where the line was first built, the two did not
// meet: WHO's 50th at 2 weeks is 229 g (boys) and 234 g (girls) below
// Fenton's at 42.0. At 50.0 Fenton's median is WHO's at 9.5 weeks of age, so
// read at corrected age WHO sits half a week of growth above it (fenton.jsx).
// ============================================================
const WHO_WEIGHT_LMS = {
  boys: [
    [  0, +0.3487, 3346.4, 0.14602],
    [  1, +0.3127, 3317.4, 0.14693],
    [  2, +0.3029, 3337.0, 0.14676],
    [  3, +0.2959, 3362.7, 0.14647],
    [  4, +0.2903, 3391.5, 0.14611],
    [  5, +0.2855, 3422.3, 0.14571],
    [  6, +0.2813, 3454.5, 0.14528],
    [  7, +0.2776, 3487.9, 0.14483],
    [ 14, +0.2581, 3752.9, 0.14142],
    [ 21, +0.2442, 4060.3, 0.13807],
    [ 28, +0.2331, 4367.1, 0.13497],
    [ 35, +0.2237, 4659.0, 0.13215],
    [ 42, +0.2155, 4930.3, 0.12960],
    [ 49, +0.2081, 5181.7, 0.12729],
    [ 56, +0.2014, 5414.9, 0.12520],
    [ 63, +0.1952, 5631.9, 0.12330],
    [ 70, +0.1894, 5834.6, 0.12157],
    [ 77, +0.1840, 6024.2, 0.12001],
    [ 84, +0.1789, 6201.9, 0.11860],
    [ 91, +0.1740, 6369.0, 0.11732],
    [ 98, +0.1694, 6526.5, 0.11618],
    [105, +0.1651, 6675.5, 0.11516],
    [112, +0.1609, 6816.8, 0.11425],
    [119, +0.1568, 6951.3, 0.11345],
    [126, +0.1529, 7079.4, 0.11274],
    [133, +0.1492, 7201.8, 0.11212],
    [140, +0.1456, 7318.7, 0.11158],
    [147, +0.1421, 7430.7, 0.11111],
    [154, +0.1387, 7537.9, 0.11070],
    [161, +0.1354, 7640.6, 0.11035],
    [168, +0.1322, 7739.4, 0.11005],
    [175, +0.1290, 7834.4, 0.10980],
    [182, +0.1260, 7926.0, 0.10959],
  ],
  girls: [
    [  0, +0.3809, 3232.2, 0.14171],
    [  1, +0.3259, 3195.7, 0.14578],
    [  2, +0.3101, 3210.4, 0.14637],
    [  3, +0.2986, 3231.5, 0.14657],
    [  4, +0.2891, 3255.8, 0.14658],
    [  5, +0.2810, 3282.1, 0.14646],
    [  6, +0.2737, 3309.9, 0.14626],
    [  7, +0.2671, 3338.8, 0.14600],
    [ 14, +0.2304, 3569.3, 0.14339],
    [ 21, +0.2024, 3835.2, 0.14060],
    [ 28, +0.1789, 4098.7, 0.13805],
    [ 35, +0.1582, 4347.6, 0.13583],
    [ 42, +0.1395, 4579.3, 0.13392],
    [ 49, +0.1224, 4795.0, 0.13228],
    [ 56, +0.1065, 4995.9, 0.13087],
    [ 63, +0.0918, 5184.2, 0.12966],
    [ 70, +0.0779, 5361.8, 0.12861],
    [ 77, +0.0648, 5529.5, 0.12770],
    [ 84, +0.0525, 5688.3, 0.12691],
    [ 91, +0.0407, 5839.3, 0.12622],
    [ 98, +0.0295, 5983.1, 0.12561],
    [105, +0.0188, 6120.2, 0.12507],
    [112, +0.0086, 6251.1, 0.12459],
    [119, -0.0013, 6376.1, 0.12417],
    [126, -0.0107, 6495.6, 0.12380],
    [133, -0.0198, 6609.9, 0.12346],
    [140, -0.0285, 6719.2, 0.12317],
    [147, -0.0369, 6823.8, 0.12291],
    [154, -0.0450, 6924.1, 0.12268],
    [161, -0.0529, 7020.5, 0.12248],
    [168, -0.0605, 7113.3, 0.12231],
    [175, -0.0678, 7202.9, 0.12217],
    [182, -0.0749, 7289.4, 0.12205],
  ],
};

const WHO_LENGTH_LMS = {
  boys: [
    [  0, +1.0000, 49.8842, 0.03795],
    [  7, +1.0000, 51.1152, 0.03723],
    [ 14, +1.0000, 52.3461, 0.03652],
    [ 21, +1.0000, 53.3905, 0.03609],
    [ 28, +1.0000, 54.3881, 0.03570],
    [ 35, +1.0000, 55.3374, 0.03534],
    [ 42, +1.0000, 56.2357, 0.03501],
    [ 49, +1.0000, 57.0851, 0.03470],
    [ 56, +1.0000, 57.8889, 0.03442],
    [ 63, +1.0000, 58.6536, 0.03416],
    [ 70, +1.0000, 59.3872, 0.03392],
    [ 77, +1.0000, 60.0894, 0.03369],
    [ 84, +1.0000, 60.7605, 0.03348],
    [ 91, +1.0000, 61.4013, 0.03329],
    [ 98, +1.0000, 62.0130, 0.03311],
    [105, +1.0000, 62.5966, 0.03294],
    [112, +1.0000, 63.1533, 0.03278],
    [119, +1.0000, 63.6842, 0.03263],
    [126, +1.0000, 64.1906, 0.03249],
    [133, +1.0000, 64.6744, 0.03236],
    [140, +1.0000, 65.1380, 0.03223],
    [147, +1.0000, 65.5834, 0.03212],
    [154, +1.0000, 66.0121, 0.03201],
    [161, +1.0000, 66.4256, 0.03191],
    [168, +1.0000, 66.8254, 0.03182],
    [175, +1.0000, 67.2132, 0.03174],
    [182, +1.0000, 67.5904, 0.03166],
  ],
  girls: [
    [  0, +1.0000, 49.1477, 0.03790],
    [  7, +1.0000, 50.3298, 0.03742],
    [ 14, +1.0000, 51.5120, 0.03694],
    [ 21, +1.0000, 52.4695, 0.03669],
    [ 28, +1.0000, 53.3809, 0.03647],
    [ 35, +1.0000, 54.2454, 0.03627],
    [ 42, +1.0000, 55.0642, 0.03609],
    [ 49, +1.0000, 55.8406, 0.03593],
    [ 56, +1.0000, 56.5767, 0.03578],
    [ 63, +1.0000, 57.2761, 0.03564],
    [ 70, +1.0000, 57.9436, 0.03552],
    [ 77, +1.0000, 58.5816, 0.03540],
    [ 84, +1.0000, 59.1922, 0.03530],
    [ 91, +1.0000, 59.7773, 0.03520],
    [ 98, +1.0000, 60.3393, 0.03511],
    [105, +1.0000, 60.8795, 0.03503],
    [112, +1.0000, 61.3991, 0.03495],
    [119, +1.0000, 61.8988, 0.03488],
    [126, +1.0000, 62.3795, 0.03482],
    [133, +1.0000, 62.8423, 0.03476],
    [140, +1.0000, 63.2884, 0.03471],
    [147, +1.0000, 63.7196, 0.03466],
    [154, +1.0000, 64.1370, 0.03461],
    [161, +1.0000, 64.5422, 0.03457],
    [168, +1.0000, 64.9366, 0.03454],
    [175, +1.0000, 65.3214, 0.03451],
    [182, +1.0000, 65.6978, 0.03448],
  ],
};

const WHO_HC_LMS = {
  boys: [
    [  0, +1.0000, 34.4618, 0.03686],
    [  7, +1.0000, 35.1634, 0.03472],
    [ 14, +1.0000, 35.8649, 0.03258],
    [ 21, +1.0000, 36.5216, 0.03197],
    [ 28, +1.0000, 37.0926, 0.03148],
    [ 35, +1.0000, 37.6010, 0.03107],
    [ 42, +1.0000, 38.0609, 0.03072],
    [ 49, +1.0000, 38.4824, 0.03041],
    [ 56, +1.0000, 38.8724, 0.03014],
    [ 63, +1.0000, 39.2368, 0.02990],
    [ 70, +1.0000, 39.5797, 0.02969],
    [ 77, +1.0000, 39.9033, 0.02950],
    [ 84, +1.0000, 40.2096, 0.02933],
    [ 91, +1.0000, 40.5008, 0.02918],
    [ 98, +1.0000, 40.7785, 0.02905],
    [105, +1.0000, 41.0436, 0.02893],
    [112, +1.0000, 41.2970, 0.02882],
    [119, +1.0000, 41.5394, 0.02872],
    [126, +1.0000, 41.7715, 0.02863],
    [133, +1.0000, 41.9939, 0.02855],
    [140, +1.0000, 42.2071, 0.02848],
    [147, +1.0000, 42.4115, 0.02841],
    [154, +1.0000, 42.6076, 0.02835],
    [161, +1.0000, 42.7957, 0.02830],
    [168, +1.0000, 42.9762, 0.02825],
    [175, +1.0000, 43.1495, 0.02821],
    [182, +1.0000, 43.3160, 0.02817],
  ],
  girls: [
    [  0, +1.0000, 33.8787, 0.03496],
    [  7, +1.0000, 34.5529, 0.03374],
    [ 14, +1.0000, 35.2272, 0.03251],
    [ 21, +1.0000, 35.8430, 0.03231],
    [ 28, +1.0000, 36.3761, 0.03215],
    [ 35, +1.0000, 36.8472, 0.03202],
    [ 42, +1.0000, 37.2711, 0.03191],
    [ 49, +1.0000, 37.6584, 0.03182],
    [ 56, +1.0000, 38.0167, 0.03173],
    [ 63, +1.0000, 38.3516, 0.03166],
    [ 70, +1.0000, 38.6673, 0.03158],
    [ 77, +1.0000, 38.9661, 0.03152],
    [ 84, +1.0000, 39.2501, 0.03146],
    [ 91, +1.0000, 39.5210, 0.03140],
    [ 98, +1.0000, 39.7802, 0.03135],
    [105, +1.0000, 40.0284, 0.03130],
    [112, +1.0000, 40.2664, 0.03125],
    [119, +1.0000, 40.4946, 0.03121],
    [126, +1.0000, 40.7136, 0.03117],
    [133, +1.0000, 40.9239, 0.03112],
    [140, +1.0000, 41.1259, 0.03108],
    [147, +1.0000, 41.3200, 0.03105],
    [154, +1.0000, 41.5066, 0.03101],
    [161, +1.0000, 41.6861, 0.03098],
    [168, +1.0000, 41.8589, 0.03094],
    [175, +1.0000, 42.0253, 0.03091],
    [182, +1.0000, 42.1855, 0.03088],
  ],
};

// ============================================================
// Mock patient registry (replace with GAS fetch in production)
// Session ID format: Initials + BW + TwinSuffix — a *pseudonym*, not
// anonymous data: on a small NICU census, initials + birthweight can still
// be reverse-mapped to a patient by staff. Treat sessionId as identifying
// for PDPA purposes (access control, erasure requests) even though it
// avoids storing the full name as the primary key. See the residual-risk
// note on pseudonymizePatient() in gas-backend.gs.
// ============================================================
const MOCK_PATIENTS = [
  // Test fixture: 28+1, BW 900g, admitted DOL 1 nine days ago → today DOL 10
  // NPO DOL 1-2 → trophic DOL 3 → step-feed advance → full EN by DOL 10
  {
    sessionId: "TT-BW900-A", initials: "ทท", name: "ทท", bw: 900, ga: 28.1, sex: "boys",
    dob: "2026-05-15", admissionDate: "2026-05-15", twinSuffix: "",
    status: "Active", currentBed: "NICU 2", diagnosis: "VLBW · RDS · step-feed",
    weights: [
      { dol: 1,  w: 900 }, { dol: 2,  w: 870 }, { dol: 3,  w: 850 },
      { dol: 4,  w: 830 }, { dol: 5,  w: 815 }, { dol: 6,  w: 810 },
      { dol: 7,  w: 820 }, { dol: 8,  w: 840 }, { dol: 9,  w: 870 },
      { dol: 10, w: 900 },
    ],
    lengths: [{ dol: 1, v: 35.0 }, { dol: 7, v: 35.2 }],
    hcs:     [{ dol: 1, v: 25.5 }, { dol: 7, v: 25.8 }],
  },
  {
    sessionId: "PP-BW850-A", initials: "PP", name: "ปพ", bw: 850, ga: 26.4, sex: "boys",
    dob: "2026-05-04", admissionDate: "2026-05-04", twinSuffix: "A",
    status: "Active", currentBed: "NICU 3", diagnosis: "ELBW · RDS · PDA",
    weights: [
      { dol: 1, w: 850 }, { dol: 2, w: 815 }, { dol: 3, w: 790 },
      { dol: 4, w: 778 }, { dol: 5, w: 785 }, { dol: 6, w: 805 },
      { dol: 7, w: 830 }, { dol: 8, w: 858 },
    ],
    lengths: [{ dol: 0, v: 33.5 }, { dol: 7, v: 33.8 }],
    hcs:     [{ dol: 0, v: 23.5 }, { dol: 7, v: 23.9 }],
  },
  {
    sessionId: "SS-BW1180-A", initials: "SS", name: "สส", bw: 1180, ga: 29.0, sex: "girls",
    dob: "2026-04-22", admissionDate: "2026-04-22", twinSuffix: "",
    status: "Active", currentBed: "NICU 7", diagnosis: "VLBW · feeding intolerance",
    weights: [
      { dol: 1, w: 1180 }, { dol: 3, w: 1110 }, { dol: 5, w: 1095 },
      { dol: 7, w: 1130 }, { dol: 10, w: 1240 }, { dol: 14, w: 1380 },
      { dol: 18, w: 1530 }, { dol: 20, w: 1620 },
    ],
    lengths: [{ dol: 0, v: 37.0 }, { dol: 7, v: 37.5 }, { dol: 14, v: 38.4 }],
    hcs:     [{ dol: 0, v: 26.5 }, { dol: 7, v: 27.1 }, { dol: 14, v: 27.8 }],
  },
  {
    sessionId: "NK-BW720-B", initials: "NK", name: "นก", bw: 720, ga: 25.2, sex: "boys",
    dob: "2026-05-09", admissionDate: "2026-05-09", twinSuffix: "B",
    status: "Active", currentBed: "NICU 1", diagnosis: "ELBW Twin B · IVH gr.II",
    weights: [
      { dol: 1, w: 720 }, { dol: 2, w: 690 }, { dol: 3, w: 670 },
    ],
    lengths: [{ dol: 0, v: 32.0 }],
    hcs:     [{ dol: 0, v: 22.8 }],
  },
  {
    sessionId: "AT-BW1450-A", initials: "AT", name: "อท", bw: 1450, ga: 31.0, sex: "girls",
    dob: "2026-04-10", admissionDate: "2026-04-10", twinSuffix: "",
    status: "Active", currentBed: "SCN 2", diagnosis: "Growing premie",
    weights: [
      { dol: 1, w: 1450 }, { dol: 5, w: 1390 }, { dol: 10, w: 1490 },
      { dol: 15, w: 1650 }, { dol: 20, w: 1820 }, { dol: 25, w: 2010 },
      { dol: 30, w: 2210 },
    ],
    lengths: [{ dol: 0, v: 40.0 }, { dol: 7, v: 40.8 }, { dol: 14, v: 41.6 }, { dol: 21, v: 42.5 }, { dol: 28, v: 43.4 }],
    hcs:     [{ dol: 0, v: 28.5 }, { dol: 7, v: 29.0 }, { dol: 14, v: 29.6 }, { dol: 21, v: 30.2 }, { dol: 28, v: 30.8 }],
  },
];

const MOCK_DAILY_LOG = {
  "TT-BW900-A": [
    // Fields pro/kcal/na/k/ca/p are PN+EN combined (per-kg). enVolPerKg drives target choice (Full EN, isFullEn → EN targets, else PN).
    { dol: 1,  ts: "2026-05-15", weight: 900, fluid: 80,  gir: 5.6, pro: 1.5, kcal: 33,  na: 0,   k: 0,   ca: 40,  p: 22, enVolPerKg: 0,   route: "TPN central",      status: "submitted" },
    { dol: 2,  ts: "2026-05-16", weight: 870, fluid: 100, gir: 7.0, pro: 2.5, kcal: 55,  na: 1.5, k: 0,   ca: 60,  p: 34, enVolPerKg: 0,   route: "TPN central",      status: "submitted" },
    { dol: 3,  ts: "2026-05-17", weight: 850, fluid: 120, gir: 8.0, pro: 3.0, kcal: 75,  na: 2.0, k: 1.0, ca: 75,  p: 42, enVolPerKg: 10,  route: "TPN + trophic",    status: "submitted" },
    { dol: 4,  ts: "2026-05-18", weight: 830, fluid: 135, gir: 9.0, pro: 3.5, kcal: 90,  na: 2.5, k: 1.5, ca: 85,  p: 48, enVolPerKg: 25,  route: "TPN + EBM 25 mL/kg", status: "submitted" },
    { dol: 5,  ts: "2026-05-19", weight: 815, fluid: 150, gir: 10,  pro: 3.5, kcal: 100, na: 3.0, k: 2.0, ca: 95,  p: 52, enVolPerKg: 40,  route: "TPN + EBM 40 mL/kg", status: "submitted" },
    { dol: 6,  ts: "2026-05-20", weight: 810, fluid: 160, gir: 10,  pro: 3.5, kcal: 105, na: 3.0, k: 2.5, ca: 105, p: 56, enVolPerKg: 55,  route: "TPN + EBM 55 mL/kg", status: "submitted" },
    { dol: 7,  ts: "2026-05-21", weight: 820, fluid: 165, gir: 9,   pro: 3.5, kcal: 115, na: 3.0, k: 2.5, ca: 115, p: 60, enVolPerKg: 75,  route: "TPN + EBM 75 mL/kg", status: "submitted" },
    { dol: 8,  ts: "2026-05-22", weight: 840, fluid: 160, gir: 7,   pro: 3.5, kcal: 120, na: 3.0, k: 2.5, ca: 125, p: 65, enVolPerKg: 95,  route: "TPN + EBM 95 mL/kg", status: "submitted" },
    { dol: 9,  ts: "2026-05-23", weight: 870, fluid: 155, gir: 5,   pro: 3.0, kcal: 125, na: 3.0, k: 2.5, ca: 135, p: 72, enVolPerKg: 115, route: "TPN + EBM 115 mL/kg",status: "submitted" },
    { dol: 10, ts: "2026-05-24", weight: 900, fluid: 150, gir: 0,   pro: 4.0, kcal: 130, na: 3.5, k: 3.0, ca: 145, p: 78, enVolPerKg: 135, route: "Full EN 135 mL/kg",  status: "submitted" },
  ],
  "PP-BW850-A": [
    { dol: 1, ts: "2026-05-04", weight: 850, fluid: 80,  gir: 4.5, pro: 1.5, kcal: 35, na: 0,   k: 0,   route: "TPN central" },
    { dol: 2, ts: "2026-05-05", weight: 815, fluid: 100, gir: 6.0, pro: 2.5, kcal: 55, na: 0,   k: 0,   route: "TPN central" },
    { dol: 3, ts: "2026-05-06", weight: 790, fluid: 120, gir: 7.5, pro: 3.5, kcal: 75, na: 3,   k: 2,   route: "TPN + trophic" },
    { dol: 4, ts: "2026-05-07", weight: 778, fluid: 140, gir: 9.0, pro: 3.8, kcal: 90, na: 3.5, k: 2,   route: "TPN + MOM 10" },
    { dol: 5, ts: "2026-05-08", weight: 785, fluid: 150, gir:10.0, pro: 4.0, kcal:105, na: 3.5, k: 2.5, route: "TPN + MOM 20" },
    { dol: 6, ts: "2026-05-09", weight: 805, fluid: 160, gir:11.0, pro: 4.0, kcal:115, na: 4,   k: 2.5, route: "TPN + MOM 40" },
    { dol: 7, ts: "2026-05-10", weight: 830, fluid: 160, gir:10.5, pro: 3.8, kcal:120, na: 3.5, k: 2.5, route: "TPN + MOM 60" },
    { dol: 8, ts: "2026-05-11", weight: 858, fluid: 160, gir: 9.8, pro: 3.6, kcal:122, na: 3.5, k: 2.5, route: "Mostly EN" },
  ],
};



// ============================================================
// GA / PMA — stored as WW.D shorthand (e.g. 26.4 = 26 wk 4 d).
// Days digit is literal (0-6), NOT decimal-week fraction.
// Display: "26+4". Internal math goes through gaTotalDays().
// ============================================================
function gaTotalDays(ga) {
  if (!isFinite(ga) || ga <= 0) return 0;
  const weeks = Math.floor(ga);
  // First decimal digit = days, clamped 0-6 — the same rule parseGAInput applies.
  // These used to disagree: parseGAInput("27.9") clamps to 27+6 (189 d) while
  // this carried to 28+2 (198 d), so a hand-edited sheet value decoded
  // differently depending on which helper the caller reached for.
  const raw = Math.min(6, Math.max(0, Math.round((ga - weeks) * 10)));
  return weeks * 7 + raw;
}
function daysToGA(totalDays) {
  if (!isFinite(totalDays) || totalDays < 0) return 0;
  const w = Math.floor(totalDays / 7);
  const d = totalDays % 7;
  return w + d / 10;
}
function fmtGA(ga) {
  const td = gaTotalDays(ga);
  if (td <= 0) return "—";
  return Math.floor(td / 7) + "+" + (td % 7);
}
// PMA in WW.D shorthand: GA + (DOL-1) days
function pmaShort(ga, dol) {
  return daysToGA(gaTotalDays(ga) + Math.max(0, (dol || 1) - 1));
}
// True decimal weeks (for Fenton x-axis plotting) — NOT same as ga
function gaToDecimalWeeks(ga) {
  return gaTotalDays(ga) / 7;
}
// Parse user input: accepts "28+4" / "28.4" / "28" → ga value (clamps days 0-6)
function parseGAInput(s) {
  if (typeof s === "number") return s;
  s = String(s || "").trim();
  let w, d;
  if (s.includes("+")) { const [a, b] = s.split("+"); w = parseInt(a, 10); d = parseInt(b, 10) || 0; }
  else { const n = parseFloat(s); w = Math.floor(n); d = Math.round((n - w) * 10); }
  if (!isFinite(w) || w <= 0) return 0;
  d = Math.min(6, Math.max(0, d || 0));
  return w + d / 10;
}
// Corrected age in days = PMA − 40 weeks. Negative = still preterm.
// Display: "CA 2+3 wk" (2 weeks 3 days past term), or null when preterm.
function correctedAge(ga, dol) {
  const caDays = gaTotalDays(pmaShort(ga, dol)) - 280; // 40 * 7
  return caDays; // caller checks: caDays >= 0 → post-term, else preterm
}

// ============================================================
// Calendar dates — always local (Bangkok), never UTC.
//
// `new Date().toISOString().slice(0,10)` is the *UTC* date. Bangkok is UTC+7,
// so for any local time before 07:00 it returns YESTERDAY. Two distinct
// defects came out of that, fixed 2026-08-08:
//   • liveDol() ran a day behind for the whole 00:00–07:00 night shift — the
//     shift on which the next day's TPN is written — putting DOL and every
//     DOL-derived target (fluid, protein, kcal, Ca, P, Mg, PMA) one day back.
//   • NewPatientModal derived DOB by taking local midnight through
//     toISOString(), which rolled back across the offset and produced a DOB
//     one day early for EVERY patient, at any hour.
//
// Use todayLocal() for "what day is it here", and addDaysToDateStr() for
// arithmetic on a YYYY-MM-DD string. Neither goes near toISOString().
// The timezone is pinned rather than left to the browser so a mis-set NICU
// workstation can't reintroduce the drift.
// ============================================================
const _BKK_DATE_FMT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }); // sv-SE formats as YYYY-MM-DD
function todayLocal() {
  return _BKK_DATE_FMT.format(new Date());
}
// Coerce anything date-shaped into the canonical "YYYY-MM-DD" string every
// date comparison in the app assumes. Needed because Google Sheets stores the
// Daily_Log `ts` cell as a real date value, so the backend can hand back
// "Sun Aug 17 2026 00:00:00 GMT+0700 (Indochina Time)" instead of
// "2026-08-17" — which silently fails every `e.ts === todayLocal()` check
// (that's what pinned "Logged today" at 0 and left every patient in "Needs
// entry"). Already-canonical strings are sliced, never re-parsed, so no
// timezone shift can creep in.
function normalizeDateStr(val) {
  if (val == null || val === "") return "";
  if (val instanceof Date) return isNaN(val) ? "" : _BKK_DATE_FMT.format(val);
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d) ? s : _BKK_DATE_FMT.format(d);
}

// Daily_Log entries as they arrive from the backend: `ts` normalized (above)
// and sorted oldest → newest. Several views read `entries[entries.length - 1]`
// as "the latest entry", which is only true if the array is in date order —
// the sheet returns rows in insertion order, so a back-filled past date lands
// after the entries it precedes.
function normalizeLogEntries(entries) {
  return (entries || [])
    // A superseded row (see gas-backend.gs updateDailyNutrition's revision
    // branch) is the OLD copy a Submit-then-edit left behind — the current
    // revision is a separate row already in this array. Dropping it here,
    // once, keeps every reader (TrendGraph, the entry table, "logged today")
    // from double-counting a date that has more than one row on record.
    .filter(e => !e.supersededAt)
    .map(e => ({ ...e, ts: normalizeDateStr(e.ts) }))
    .sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
}
function normalizeLogMap(logMap) {
  const out = {};
  for (const sid of Object.keys(logMap || {})) out[sid] = normalizeLogEntries(logMap[sid]);
  return out;
}

// True if this patient's log already has an entry stamped with `date`
// (default: today). Checks every entry, not just the last one — a back-dated
// entry saved after today's would otherwise hide today's from the check.
function hasLogOnDate(entries, date) {
  const target = normalizeDateStr(date || todayLocal());
  return finalEntries(entries).some(e => normalizeDateStr(e.ts) === target);
}
// A draft saved today — the ward list shows it as "DRAFT", not "✓ LOGGED".
function hasDraftOnDate(entries, date) {
  const target = normalizeDateStr(date || todayLocal());
  return (entries || []).some(e => isDraftEntry(e) && normalizeDateStr(e.ts) === target);
}

// Today's draft still waits for the infant's weight: none on the draft, none
// measured that day (Pp, 2026-12-24). The ward list says so on its DRAFT badge.
function draftNeedsWeight(patient, entries, date) {
  const target = normalizeDateStr(date || todayLocal());
  const dol = dolAtDate(patient, target);
  return (entries || []).some(e => isDraftEntry(e) && normalizeDateStr(e.ts) === target && !(Number(e.weight) > 0))
    && !(hasDolAnchor(patient) && (patient?.weights || []).some(m => Number(m?.w) > 0 && Number(m.dol) === dol));
}

// ── Draft orders (Praew, 2026-09-23) ──────────────────────────
// "Save draft" keeps an order whose required boxes are not all filled yet
// (Daily_Log column O, status "draft"). A draft is not a record of what the
// infant received: its blank urine output reads as 0 and its figures may be
// half-typed. So it stays out of every trend, alert, weight series, "logged
// today" count and previous-order prefill, and it cannot print, until it is
// completed and Submitted (status "submitted"). Every row saved before drafts
// existed carries "submitted" (the calculator always wrote it; the backend
// defaults a blank to it), so old orders count as submitted.
// A saved order with no TPN (Pp, 2026-11-01): its calcInput carries the "No TPN"
// tick, or it is a SUBMITTED order saved before the tick existed that recorded
// its TPN volume and has neither a bag nor lipid. A draft is not read that way
// (its TPN may only not have been filled in yet), nor is a row whose calcInput
// never recorded a TPN volume (missing data). Such an order prints no TPN
// order (Pp: "ถ้า ไม่มี tpn เราก็จะไม่ปริ้นท order"), at most the short sheet of
// orderPrints below, which the ward's Print ทั้งหมด reads.
const NO_TPN_BAG_KEYS = ["totalTPN_mL", "dexPct", "aaPerKg", "lipidPerKg", "naCl", "naAcet", "glycophosP",
  "kCl", "k2hpo4", "mgPerKg", "caPerKg", "znPerKg"];
function orderIsNoTpn(entry) {
  const ci = entry && entry.calcInput;
  if (!ci || typeof ci !== "object") return false;
  const has = (k) => Object.prototype.hasOwnProperty.call(ci, k);
  if (has("noTpn")) return ci.noTpn === true;
  if (isDraftEntry(entry) || !has("totalTPN_mL")) return false;
  return !NO_TPN_BAG_KEYS.some(k => Number(ci[k]) > 0);
}
// A saved order that had TPN: a bag or lipid, and not read as No TPN.
function orderHadTpn(entry) {
  const ci = entry && entry.calcInput;
  if (!ci || typeof ci !== "object" || orderIsNoTpn(entry)) return false;
  return NO_TPN_BAG_KEYS.some(k => Number(ci[k]) > 0);
}
// Whether this infant has ever had a drain volume entered, on an order dated on
// or before `onOrBeforeDate` (Pp, 2026-12-18). Drain content is then a required
// box every day, with a "ไม่มี drain" tick for the days it is 0; for an infant
// who never had one the box can stay empty and the order still submits.
function drainEverEntered(entries, onOrBeforeDate) {
  return (Array.isArray(entries) ? entries : []).some(e => {
    if (!e || typeof e !== "object" || isDraftEntry(e)) return false;   // a draft is not an order
    if (onOrBeforeDate) {
      const d = normalizeDateStr(e.ts);
      if (!d || d > onOrBeforeDate) return false;
    }
    const ci = e.calcInput && typeof e.calcInput === "object" ? e.calcInput : {};
    return Number(e.drainContent) > 0 || Number(ci.drainContent) > 0;
  });
}
// A No TPN order that replaces a submitted order of the same day that had TPN
// (Vera, fifth review; Pp, 2026-11-01: "Yes, print it"). Pharmacy may already
// hold that day's TPN sheet, so this order's short sheet tells it "TPN stopped
// today". The Calculator records calcInput.replacesTpn when it saves a
// revision of such an order, and carries it to each later revision of the day.
function orderCancelsTpn(entry) {
  return orderIsNoTpn(entry) && entry.calcInput.replacesTpn === true;
}
// Whether a saved order prints (Pp, 2026-11-01). An order with TPN does. A No
// TPN order prints a short sheet only when pharmacy must hear the TPN has
// stopped: on the first No TPN day after a day with TPN ("Yes, a 'TPN stopped'
// line"), or when it cancels a TPN order submitted the same day
// (orderCancelsTpn). The sheet says "TPN stopped today", with any oral orders
// (Step 6: vitamin D, Ca, PO4, iron, MTV) under "8. Other". Oral orders alone
// print nothing (Pp, 2026-12-19; from 2026-11-01 they printed a "No TPN today"
// sheet).
// `previousEntry` is the order before it (previousFinalEntry).
function orderPrints(entry, previousEntry) {
  if (!orderIsNoTpn(entry)) return true;
  // A trial's bag (isTrialOrder) was never made, so a real order has none of it to stop.
  return (orderHadTpn(previousEntry) && !(isTrialOrder(previousEntry) && !isTrialOrder(entry))) || orderCancelsTpn(entry);
}
// The last submitted order strictly before `targetDate`: the order a new one is
// copied from and compared with. A draft is not yesterday's order. One rule for
// app.jsx (previousLogEntry) and the ward's Print order list.
function previousFinalEntry(entries, targetDate) {
  const target = normalizeDateStr(targetDate);
  if (!target) return null;
  return finalEntries(entries)
    .filter(entry => {
      const entryDate = normalizeDateStr(entry && entry.ts);
      return entryDate && entryDate < target;
    })
    .slice()
    .sort((a, b) => normalizeDateStr(a.ts).localeCompare(normalizeDateStr(b.ts)))
    .slice(-1)[0] || null;
}
// The infant's latest submitted order says No TPN, so the ward list can tag it
// (nutrition team, 2026-10-28; Pp, 2026-11-08). By date, not array order: a
// back-filled day arrives last. A draft is not an order.
function latestOrderIsNoTpn(entries) {
  return orderIsNoTpn(previousFinalEntry(entries, "9999-12-31"));
}
// A No TPN infant's feeds are entered every 3 days, not every day (Pp,
// 2026-11-14: "ถ้า no TPN ไม่ต้อง needs entry", then "ทุกๆ 3 วัน ให้ขึ้นมาลง
// นมใหม่เผื่อมีการเปลี่ยนแปลง"). Latest Submitted order No TPN, dated D: the
// ward list asks for no entry on D+1 and D+2, and asks again from D+3. It moves
// no dose and prints nothing; it decides only who the ward list says still
// needs an entry.
const NO_TPN_ENTRY_EVERY_DAYS = 3;
// Except an order Submitted with the critical "No TPN: feeds below 80 mL/kg/d
// or the day's minimum" (CR-NO-TPN-EN): feeds still short of the bar change day
// to day, so that infant is asked every day (Pp, 2026-11-14, asked: "ขึ้นทุก
// วัน"). The title is the key a saved critOverride lists, so its wording must
// not change; calculator.jsx builds the alert from it. A title saved under an
// earlier limit still matches by its prefix.
const NO_TPN_FEEDS_LOW_PREFIX = "No TPN: feeds below ";
const NO_TPN_FEEDS_LOW_TITLE = `${NO_TPN_FEEDS_LOW_PREFIX}${NO_TPN_EN_MIN_ML_KG} mL/kg/d or the day's minimum`;
// The date that infant is next asked for an entry, or null when the latest
// Submitted order has TPN, carries the feeds-below critical, or there is none:
// then every day asks.
function noTpnEntryDueOn(entries) {
  const last = previousFinalEntry(entries, "9999-12-31");
  if (!orderIsNoTpn(last)) return null;
  const crit = last.calcInput.critOverride;
  if (crit && Array.isArray(crit.alerts) && crit.alerts.some(t => String(t).startsWith(NO_TPN_FEEDS_LOW_PREFIX))) return null;
  // On IV fluid (Other IV above 0) the feed check no longer runs, so nothing is
  // saved to read; such an infant is asked every day as well (Pp, 2026-11-24:
  // "ทุกวัน", Vera on the IV-fluid change).
  if (Number(last.calcInput.otherIV_mL) > 0) return null;
  const d = normalizeDateStr(last.ts);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? addDaysToDateStr(d, NO_TPN_ENTRY_EVERY_DAYS) : null;
}
// Whether the ward list asks for an entry on `date` (default today): nothing
// Submitted that day, and not a No TPN infant inside its 3 days. A draft saved
// that day is an order begun and not Submitted, so it is asked inside the 3
// days too, and every draft stays inside Needs entry (the ward strip's Draft
// tile and the census's "draft N" both read that). One rule for the row badge,
// the Needs entry tile and its list, the ward gate tile, the Print order
// list's count and the admin census.
function needsEntryOn(entries, date) {
  const target = normalizeDateStr(date || todayLocal());
  if (hasLogOnDate(entries, target)) return false;
  if (hasDraftOnDate(entries, target)) return true;
  const due = noTpnEntryDueOn(entries);
  return !(due && target < due);
}
// Whether the lists ask this child for an entry on `date`. A record nobody can
// order for (ruleSetKnown: an older child of สก., a parked record) is asked for
// none, as entryGapsOf already reads it: a NEEDS ENTRY badge nobody can answer
// would sit on the ward list every day. The Needs entry tile, the ward tiles,
// the dashboard's count and the order-owed mark read this one rule.
function entryAskedOf(p, entries, date) {
  return ruleSetKnown(p) && needsEntryOn(entries, date);
}
// Yesterday's Need Entry holds the ward's new work (Pp, 2026-12-25: "ถ้าวันก่อนหน้า
// ยังลง Need Entry ได้ไม่ครบวันถัดไปจะไม่สามารถเริ่มต้นเซสชันใดได้เลย"): while an infant
// of the ward was asked for an entry yesterday and has none Submitted, nobody
// registers a New session there or opens an order dated today. Her answers the
// same day: it starts on 2026-12-26, and an urgent case goes on with a reason.
// It moves no dose and prints nothing. `from` is the first day it can hold.
const ENTRY_LOCK = { from: "2026-12-26", wards: ["NICU", "SCN"] };
// Who is still missing: the ward's infants on the unit now and yesterday whom
// needsEntryOn asked yesterday. Entries dated after yesterday are left out first,
// or today's order would move the No TPN 3 days. An infant whose rule set this
// release does not hold cannot be ordered for, so it never holds the ward.
function entryLockGaps(patients, log, ward, date) {
  const today = normalizeDateStr(date || todayLocal());
  if (!ENTRY_LOCK.wards.includes(ward) || today < ENTRY_LOCK.from) return [];
  const yesterday = addDaysToDateStr(today, -1);
  return (patients || []).filter(p => {
    if (!isOnUnit(p) || patientWard(p) !== ward || !ruleSetKnown(p)) return false;
    if (normalizeDateStr(p.admissionDate) > yesterday) return false;
    const upTo = ((log || {})[p.sessionId] || []).filter(e => normalizeDateStr(e.ts) <= yesterday);
    return needsEntryOn(upTo, yesterday);
  });
}
function isDraftEntry(e) {
  return !!e && String(e.status || "").toLowerCase() === "draft";
}
function finalEntries(entries) {
  return (entries || []).filter(e => !isDraftEntry(e));
}

// ── The ward's TPN page, "TPN ทั้งหอ" (Pp, 2026-11-14 and 2026-11-15) ──
// One row per Active infant of a ward who is on TPN or came off it lately, with
// the latest Submitted order's AA, lipid, GIR and EN and the care flags: only
// what today's order can still change. It shows no QI figure (Pp, 2026-11-14:
// "งาน QI เก็บข้อมูลหลังบ้านไว้ก่อน ยังไม่โชว์อะไร"). Display only: nothing here
// is saved, printed or dosed, so CONSTANTS_VERSION stays.
//
// Who is listed: an Active infant (isOnUnit) whose latest Submitted order has
// TPN (orderHadTpn), or whose latest order with TPN is dated within
// WARD_TPN_RECENT_DAYS of today (Pp, 2026-11-14: "ทุกคนที่ยังมีการสั่ง TPN
// หรือมีการ submit ครั้งสุดท้ายภายใน 14 วัน"). A No TPN infant is asked for an
// order every 3 days, so the 14 days count from the last order with TPN, not
// the last submit (Pp, 2026-11-15): an infant who never had TPN is not listed,
// and one who stopped leaves the page 14 days after that order's date.
const WARD_TPN_RECENT_DAYS = 14;
// Preterm, for the AA and lipid flags: GA below 37 weeks (Pp, 2026-11-15, the
// same line as decision 6.6 of the QI note). A record with no usable GA counts
// as preterm, so a missing GA never hides a flag.
const PRETERM_GA_WK = 37;
// AA below 2.5 g/kg/d on DOL 2–7 while counted EN is below 50 mL/kg/d, preterm
// only. By today's DOL, also for an infant admitted after birth (Pp, 2026-11-14:
// "ให้ดูตาม DOL เพราะใช้ค่า optimum ตาม guideline"), and today's, not the
// order's, when the latest order is older (Pp, 2026-11-15). 2.5 is the DOL 2
// floor of van Goudoever 2018 (ESPGHAN PN, amino acids) R 3.2; EN < 50 is
// NeoFeed's own (the QI indicator pn_aa_ge_2_5).
const WARD_AA_FLAG = { belowGPerKg: 2.5, fromDol: 2, toDol: 7, enBelowMlKg: 50 };
// No lipid on DOL 2, preterm only: Lapillonne 2018 (ESPGHAN PN, lipids) R 4.2,
// lipid emulsion from no later than day 2.
const WARD_LIPID_FLAG_DOL = 2;
// PN still ordered once counted EN reaches the line to stop it (Pp, 2026-11-15,
// every GA): NICE NG154 rec 1.8.2, born before 28+0 weeks, "consider stopping
// ... within 24 hours once the enteral feed volume is 140 to 150 ml/kg/day",
// and rec 1.8.3, born at or after 28+0 weeks and term, 120 to 140 (PDF p. 21).
// The flag takes the lower end of each range. Not the Calculator's switch to
// the enteral targets (CR-U-SWITCH: 120 mL/kg/d, or 75 % of the enteral energy
// and protein needs), which is a different question. A
// record with no usable GA takes the lower line, so the flag comes no later.
const PN_STOP_EN_ML_KG = { belowGaWk: 28, below: 140, atOrAbove: 120 };

// A low GIR is not flagged on the ward's screens when feeds are more than half
// the day's fluid (Pp, 2026-12-04: "ถ้าเด็กกินนมมากกว่า 50% ของวันนั้นๆ ก็ไม่ต้อง
// flag GIR น้อยกว่า 2.5"): the glucose then comes mostly from the milk, and GIR
// counts IV dextrose only. "Of that day" is the saved order's own counted feed
// (countedEnPerKg: a MEN feed counts nothing) over its prescribed fluid (the
// saved `fluid`, CR-U-FLUID: TPN + lipid + other IV + drugs + counted feed),
// both per kg on the same weight. More than half, so exactly 50 % still flags.
// A row with no fluid saved is never exempt, so a missing figure keeps the flag.
// Display only: TPN ทั้งหอ and the Alerts page (so the admin census's Caution
// too). The Calculator raises no amber GIR line since 2026-12-18 (its tile turns
// amber), and GIR above GIR_HARD_HI is critical whatever the feeds.
const GIR_LOW_EN_SHARE_ABOVE = 0.5;
function enShareOfFluid(entry) {
  const fluid = Number(entry && entry.fluid);
  if (!(isFinite(fluid) && fluid > 0)) return null;
  return Number((countedEnPerKg(entry) / fluid).toPrecision(12));
}
function girLowExemptByFeeds(entry) {
  const share = enShareOfFluid(entry);
  return share != null && share > GIR_LOW_EN_SHARE_ABOVE;
}

function isPretermGa(ga) {
  const td = gaTotalDays(Number(ga));
  return !(td > 0) || td < PRETERM_GA_WK * 7;
}
function pnStopEnFor(ga) {
  const td = gaTotalDays(Number(ga));
  return td > 0 && td < PN_STOP_EN_ML_KG.belowGaWk * 7 ? PN_STOP_EN_ML_KG.below : PN_STOP_EN_ML_KG.atOrAbove;
}
// The feed a saved order counts, mL/kg/d: a MEN feed counts nothing (CR-U-MEN,
// isFullEn). A blank column reads 0, as the backend sends it.
function countedEnPerKg(entry) {
  if (!entry || (entry.calcInput && entry.calcInput.isMEN)) return 0;
  const x = Number(entry.enVolPerKg);
  return isFinite(x) ? x : 0;
}
// When a saved order was submitted, as an ISO stamp ("" when none). Submit saves
// and locks the order in one press, and the server stamps calcInput.orderAt on
// every save that changes the order; an I/O-only save (a nurse's, or a doctor's
// since 2026-11-15) keeps the stamp, so it never moves the order's time. This is
// the time the Calculator prints beside "บันทึกโดย". A row saved before orderAt
// existed (2026-11-07) falls back to its lock (published), then its last save.
function orderSubmittedAt(entry) {
  const ok = (v) => (typeof v === "string" && v && !isNaN(Date.parse(v)) ? v : "");
  const ci = entry && entry.calcInput && typeof entry.calcInput === "object" ? entry.calcInput : {};
  return ok(ci.orderAt) || ok(entry && entry.published) || ok(entry && entry.lastModified);
}

// One infant's row on the page, or null when the infant is not listed. `today`
// is "YYYY-MM-DD". The figures are the latest Submitted order's, as ordered
// (calcInput.aaPerKg, calcInput.lipidPerKg, the saved IV GIR, enVolPerKg); a No
// TPN order has no AA, lipid or GIR to show. `flags` lists, in this order:
//   noTpn      info  the latest order is No TPN (orderIsNoTpn)
//   aa         warn  WARD_AA_FLAG, preterm; a No TPN order counts as AA 0
//   lipid      warn  no lipid on WARD_LIPID_FLAG_DOL, preterm; No TPN as well,
//                    while counted EN is below WARD_AA_FLAG's line
//   gir        crit above GIR_HARD_HI, warn below the band (girStatus), not
//                    below it while feeds are above half the day's fluid
//                    (girLowExemptByFeeds; Pp, 2026-12-04)
//   pnAfterEn  warn  PN (dextrose, AA or lipid) with counted EN at the NICE line
// gir and pnAfterEn read only an order with TPN. AA and lipid flag a No TPN
// order too (Pp, 2026-11-17: a preterm infant off PN on DOL 2–7 with EN < 50
// is something today's order can still change), and only below that EN line:
// she was asked about EN < 50 for both (Vera, 2026-11-18). AA, lipid and EN are
// graded as the page prints them (AA and lipid to 2 decimals, EN to 1), so EN
// 49.96 shown as "50" is not "EN < 50", and an EN that a float tail leaves at
// 139.999… is at the 140 line; no other screen grades these. GIR is graded raw
// by girStatus, as the Calculator and the Alerts page grade the same saved
// number (Vera, 2026-11-18): one GIR, one grading on every screen.
function wardTpnRow(p, entries, today) {
  if (!isOnUnit(p)) return null;
  const latest = previousFinalEntry(entries, "9999-12-31");
  if (!latest) return null;
  const byDate = finalEntries(entries)
    .filter(e => normalizeDateStr(e && e.ts))
    .slice()
    .sort((a, b) => normalizeDateStr(a.ts).localeCompare(normalizeDateStr(b.ts)));
  // The last order with TPN, and the first day of the run it ends: a No TPN
  // order ends a run, an order that says neither (no calcInput) does not.
  let lastTpn = null, runStart = null;
  byDate.forEach(e => {
    if (orderHadTpn(e)) { lastTpn = e; if (!runStart) runStart = normalizeDateStr(e.ts); }
    else if (orderIsNoTpn(e)) runStart = null;
  });
  if (!lastTpn) return null;
  const onTpn = orderHadTpn(latest);
  const lastTpnDate = normalizeDateStr(lastTpn.ts);
  const sinceTpn = daysBetweenDateStr(lastTpnDate, today);
  if (!onTpn && !(sinceTpn != null && sinceTpn <= WARD_TPN_RECENT_DAYS)) return null;

  const ci = latest.calcInput && typeof latest.calcInput === "object" ? latest.calcInput : {};
  const num = (v) => { const x = Number(v); return isFinite(x) ? x : 0; };
  // As printed: displayNum clears the float tail and rounds half away from zero.
  const shown = (v, dp) => Number(displayNum(num(v), dp));
  const dol = dolAtDate(p, today);
  const noTpn = orderIsNoTpn(latest);
  const aa = noTpn ? 0 : shown(ci.aaPerKg, 2), lipid = noTpn ? 0 : shown(ci.lipidPerKg, 2);
  const gir = num(latest.gir), en = shown(countedEnPerKg(latest), 1);
  const flags = [];
  if (noTpn) flags.push({ key: "noTpn", level: "info" });
  if (onTpn || noTpn) {
    const preterm = isPretermGa(p.ga);
    const A = WARD_AA_FLAG;
    if (preterm && dol >= A.fromDol && dol <= A.toDol && en < A.enBelowMlKg && aa < A.belowGPerKg)
      flags.push({ key: "aa", level: "warn", noTpn });
    if (preterm && dol === WARD_LIPID_FLAG_DOL && !(lipid > 0) && (!noTpn || en < A.enBelowMlKg))
      flags.push({ key: "lipid", level: "warn", noTpn });
  }
  if (onTpn) {
    const gs = girStatus(gir);
    const girLow = gir < TARGETS.gir()[0];
    // A low GIR with feeds above half the day's fluid is not flagged
    // (GIR_LOW_EN_SHARE_ABOVE; Pp, 2026-12-04). A high one always is.
    if ((gs === "crit" || gs === "warn") && !(gs === "warn" && girLow && girLowExemptByFeeds(latest)))
      flags.push({ key: "gir", level: gs, low: girLow });
    const stopAt = pnStopEnFor(p.ga);
    if ((num(ci.dexPct) > 0 || aa > 0 || lipid > 0) && en >= stopAt)
      flags.push({ key: "pnAfterEn", level: "warn", stopAt });
  }
  // Every flag above is a newborn line: a record of a set this release does not hold carries this one only.
  if (!ruleSetKnown(p)) flags.splice(0, flags.length, { key: "ruleSet", level: "crit" });
  const level = flags.some(f => f.level === "crit") ? "crit" : flags.some(f => f.level === "warn") ? "warn" : "none";
  return {
    p, sessionId: p.sessionId, latest, dol, onTpn, noTpn, flags, level,
    // Day of PN today: from the first order of the current run, while the
    // latest order has TPN. Today's, like the DOL beside it.
    pnDay: onTpn && runStart ? Math.max(1, (daysBetweenDateStr(runStart, today) || 0) + 1) : null,
    aa: onTpn ? aa : null, lipid: onTpn ? lipid : null, gir: onTpn ? gir : null,
    en: num(latest.enVolPerKg), men: !!ci.isMEN,
    // The EN the flags read: a MEN feed counts nothing (countedEnPerKg).
    enCounted: en,
    submittedAt: orderSubmittedAt(latest),
    lastTpnDate,
    // The last day an infant whose latest order has no TPN stays listed.
    listedUntil: onTpn ? null : addDaysToDateStr(lastTpnDate, WARD_TPN_RECENT_DAYS),
  };
}
// Every listed infant of `ward` (patientWard), unsorted.
function wardTpnRows(patients, log, ward, today) {
  return (patients || [])
    .filter(p => patientWard(p) === ward)
    .map(p => wardTpnRow(p, (log || {})[p.sessionId], today))
    .filter(Boolean);
}

// The CONSTANTS_VERSION a saved row's figures were computed with. Saves stamp it
// as calcInput.constantsVersion. The first 2026-09-18.1 frontend went live (PR
// #77, 11:17 ICT on 2026-09-18) before the stamp shipped, so its rows carry none
// — but it was the first release to save calcInput.aaProduct, and that key dates
// them. Neither → null: a row from before 2026-09-18, which matches no version.
// One rule for the Calculator's Print gate (calculator.jsx calcMoved) and the
// ward list (orderHeldForResubmit); moved here from calculator.jsx on 2026-11-17.
const FIRST_AA_PRODUCT_VERSION = "2026-09-18.1";
function savedCalcVersionOf(entry) {
  const ci = entry && entry.calcInput;
  if (!ci) return null;
  if (ci.constantsVersion) return String(ci.constantsVersion);
  return Object.prototype.hasOwnProperty.call(ci, "aaProduct") ? FIRST_AA_PRODUCT_VERSION : null;
}
// A saved order the Calculator's Print gate holds until it is saved again,
// because NeoFeed's calculation moved after it was saved (calcMoved): printed
// now, its figures would differ from the order the doctor submitted.
function orderHeldForResubmit(entry) {
  return !!entry && savedCalcVersionOf(entry) !== CONSTANTS_VERSION;
}
// The order that tags an infant "ต้อง Submit ใหม่" on the ward list (Pp,
// 2026-11-17, from a render: "ใช้แบบนี้"), or null: a Submitted order for
// `today` or the day after that would print (orderPrints) and is held
// (orderHeldForResubmit). A doctor opens it, checks the figures that moved and
// Submits it again. An earlier day's order is not asked for: its bag has been
// given, and a new Submit would only supersede the signed row.
// Returns { entry, tomorrow }, today's order first.
function resubmitDue(entries, today) {
  const t = normalizeDateStr(today || todayLocal());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const next = addDaysToDateStr(t, 1);
  for (const day of [t, next]) {
    const held = finalEntries(entries).find(e => normalizeDateStr(e && e.ts) === day
      && orderPrints(e, previousFinalEntry(entries, day)) && orderHeldForResubmit(e));
    if (held) return { entry: held, tomorrow: day === next };
  }
  return null;
}

// React hook form of todayLocal(): the current local date, re-rendering the
// caller when the day rolls over. NICU workstations and the installed PWA stay
// open for days, so without this "today"-derived UI (DOL, Logged today / Needs
// entry, the discharged auto-hide) freezes at whatever day the tab was opened.
// Polls once a minute and re-checks on tab focus — cheap, and unlike a
// setTimeout aimed at midnight it also survives a device sleeping through it.
function useTodayLocal() {
  const [today, setToday] = React.useState(todayLocal);
  React.useEffect(() => {
    const check = () => setToday(prev => { const now = todayLocal(); return prev === now ? prev : now; });
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  return today;
}

// Date-string arithmetic with no timezone exposure at all: parse as UTC, shift
// in UTC, render in UTC. Anchoring both ends to UTC makes the round-trip exact,
// which is what the local-midnight + toISOString() pattern got wrong.
function addDaysToDateStr(dateStr, deltaDays) {
  const d = new Date(dateStr + "T00:00:00Z");
  if (isNaN(d)) return dateStr;
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

// ============================================================
// Admission / birth date plausibility (2026-09-23)
// ============================================================
// Every DOL, PMA and DOL-indexed target in the app is measured from one of
// these two dates, and until now nothing checked either of them. Three values
// were accepted and all three silently pinned DOL at 1 — the day-1 fluid,
// energy, Na, K, Ca and P bands — for an infant of any age:
//
//   • blank        — dolAtDate had no anchor and fell back to the stored
//                    weights[] DOL;
//   • a future date — daysSince went negative and Math.max clamped it away;
//   • a Buddhist-era year (2569 for 2026) — a date 543 years in the future,
//     which is the same negative case, and the single likeliest typo on a
//     Thai ward where every paper form is dated in BE.
//
// Returns null when the date is usable, else { code, message } with the
// message already in the language the ward reads. `today` is injectable so
// the harnesses can pin a date.
const ADMIT_DATE_MIN = "2000-01-01";   // NeoFeed holds live admissions only
function admissionDateIssue(dateStr, today) {
  const s = normalizeDateStr(dateStr);
  const now = normalizeDateStr(today || todayLocal());
  if (!s) return { code: "missing", message: "ต้องระบุวันที่ — ระบบใช้วันนี้คำนวณ DOL, PMA และเป้าหมายสารอาหารทุกค่า" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(new Date(s + "T00:00:00Z")))
    return { code: "unparseable", message: `วันที่ไม่ถูกต้อง (${s}) — ใช้รูปแบบ ปี-เดือน-วัน ค.ศ.` };
  // Check BE before "future": a BE year is a future date, and naming it as the
  // typo it is beats telling the user their date is in the future.
  const year = Number(s.slice(0, 4));
  const nowYear = Number(now.slice(0, 4)) || year;
  if (year >= nowYear + 400) {
    return { code: "buddhistEra", message:
      `ปี ${year} เป็นปี พ.ศ. — กรอกเป็น ค.ศ. (${year - 543})` };
  }
  if (s > now) return { code: "future", message: `วันที่ ${s} เป็นวันในอนาคต — ตรวจสอบอีกครั้ง` };
  if (s < ADMIT_DATE_MIN) return { code: "tooOld", message: `วันที่ ${s} เก่าเกินกว่าที่ระบบรับได้` };
  return null;
}
// Best-effort correction of the one typo worth auto-correcting: a Buddhist-era
// year typed into a date field. Everything else is returned untouched for
// admissionDateIssue to report — silently rewriting a date the user meant is
// how a wrong DOL gets saved without anyone seeing it happen.
function toChristianEraDateStr(dateStr, today) {
  const s = normalizeDateStr(dateStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const issue = admissionDateIssue(s, today);
  if (!issue || issue.code !== "buddhistEra") return s;
  return String(Number(s.slice(0, 4)) - 543).padStart(4, "0") + s.slice(4);
}

// ============================================================
// Live DOL — single source of truth for "day of life as of today".
// Falls back to last stored weight's DOL if no admissionDate.
// Used by app.jsx PatientStrip, Calculator, Registry table, Fenton.
// ============================================================
function liveDol(patient) {
  return dolAtDate(patient, todayLocal());
}

// ============================================================
// The weight series — BOTH stores, read as one (2026-09-23)
// ============================================================
// A weight reaches NeoFeed by two doors and they were never connected:
//
//   • the Fenton chart's MeasurementLogger writes patient.weights[]
//   • every TPN order writes its dosing weight to Daily_Log.weight
//
// Nothing copied either way, so a ward that weighs the infant once a day and
// types that weight into the order — which is most of them — built a complete
// weight history that the growth chart, the "Wt now" figure on the patient
// strip and the stale-weight alert could not see at all. The result was a
// one-point growth chart and a red "Weight measurement >7 days overdue" on an
// infant weighed that morning.
//
// This joins them at READ time rather than copying at write time. Copying
// would mean a second server write after every order, a second chance for the
// two stores to disagree, and a merge to get wrong; joining cannot drift
// because there is only ever one answer. A deliberate measurement outranks an
// order's working figure on the same day: MeasurementLogger is someone
// recording a weight, an order is someone using one.
//
// Returns [{ dol, w, src: "measured" | "order", ts? }] sorted by DOL.
function weightSeries(patient, entries) {
  const byDol = new Map();
  for (const e of finalEntries(entries)) {
    const w = Number(e?.weight);
    if (!isFinite(w) || w <= 0) continue;
    const dol = entryDol(patient, e);
    byDol.set(dol, { dol, w, src: "order", ts: normalizeDateStr(e.ts) });
  }
  for (const m of (patient?.weights || [])) {
    if (!m || m.w == null) continue;
    const dol = Number(m.dol) || 1;
    byDol.set(dol, { dol, w: Number(m.w), src: "measured" });   // measured wins
  }
  return [...byDol.values()].sort((a, b) => a.dol - b.dol);
}

// A day weighed with no order, on milk alone (Pp, 2026-12-24: "บางทีไม่ได้ Submit
// ในหน้า Fluid รวมเพราะกินนมเท่าเดิม"): the last order's own volumes over the new
// weight. Shown beside the orders and never saved, printed or counted as one.
//   - only after an order the ward list asks for again in 3 days
//     (noTpnEntryDueOn: No TPN, no IV fluid, feeds not under the bar), and only
//     up to that day, when the milk itself has to be checked again;
//   - every per-kg figure of such an order is a fixed daily amount over the
//     dosing weight, so all of them scale by old kg over new kg;
//   - the new divisor is the weight, never under birth weight, as for an order.
// Returns rows { carried: true, ts, dol, weight, from (the order's DOL), … }.
const CARRIED_PER_KG = ["fluid", "gir", "pro", "kcal", "na", "k", "ca", "p", "enVolPerKg"];
function carriedMilkRows(patient, entries) {
  if (!hasDolAnchor(patient)) return [];
  const birth = dolAtDate(patient, todayLocal());
  const rows = [];
  for (const m of (patient?.weights || [])) {
    const w = Number(m?.w), dol = Number(m?.dol);
    if (!(w > 0) || !(dol >= 1) || dol > birth) continue;
    const ts = addDaysToDateStr(todayLocal(), dol - birth);
    if ((entries || []).some(e => normalizeDateStr(e?.ts) === ts)) continue;
    const last = previousFinalEntry(entries, ts);
    const due = last ? noTpnEntryDueOn([last]) : null;
    if (!due || ts > due) continue;
    const ci = last.calcInput || {};
    const ml = (Number(ci.enVol) || 0) * (Number(ci.enFreq) || 0) + (Number(ci.enVol2) || 0) * (Number(ci.enFreq2) || 0);
    const oldG = Number(ci.tpnWtG) > 0 ? Number(ci.tpnWtG) : ml / Number(last.enVolPerKg) * 1000;
    if (!(ml > 0) || !(oldG > 0) || !isFinite(oldG)) continue;
    const newG = Math.max(w, Number(patient?.bw) || 0);
    const row = { carried: true, ts, dol, weight: w, from: entryDol(patient, last), route: last.route };
    for (const k of CARRIED_PER_KG) {
      const v = last[k];
      row[k] = v == null || v === "" || !isFinite(Number(v)) ? v : Number(v) * oldG / newG;
    }
    rows.push(row);
  }
  return rows;
}

// A weight recorded for one DOL, merged into weights[] exactly the way the
// growth chart's MeasurementLogger merges it: an entry already on that DOL
// keeps its length/HC and takes the new weight; otherwise a new entry is added
// and the array stays sorted by DOL. The nursing I/O form records its weight
// through this (UX roadmap #4), so a nurse's weight is an ordinary measurement
// — one store, the one every weight reader already joins (weightSeries).
function upsertWeight(weights, dol, w) {
  const list = Array.isArray(weights) ? weights : [];
  const n = Number(dol);
  if (list.some(x => x && x.dol === n)) return list.map(x => (x && x.dol === n) ? { ...x, w } : x);
  return [...list, { dol: n, w, l: null, hc: null }].sort((a, b) => a.dol - b.dol);
}

// ── Nursing Intake/Output (UX roadmap #4, 2026-09-24) ────────────────────────
// One record per infant per date: the ward's 24-hour totals, dated the morning
// the total CLOSED — so an order written that morning reads it as "the past
// 24 h" (the Calculator's Intake/Output card offers it with one tap, Pp's D4).
// Every volume is mL per 24 h and may be null: null means "not recorded" and
// must never be read as a measured 0 (gas-backend.gs _numOrNull).
// What went in, IV + enteral — and only when BOTH were recorded: IV 100 with
// the enteral total blank is not an intake of 100 (blank ≠ 0; the nurses type 0
// for "none"). Rounded to 0.1 mL, so 0.1 + 0.2 reads 0.3 on the card and in
// the Calculator's box.
function nursingIntakeMl(rec) {
  const iv = rec?.ivInMl, en = rec?.enInMl;
  if (iv == null || en == null) return null;
  return Math.round(((Number(iv) || 0) + (Number(en) || 0)) * 10) / 10;
}
// The record for one date, or null.
function nursingRecordOn(records, date) {
  const d = normalizeDateStr(date);
  if (!d) return null;
  return (records || []).find(r => normalizeDateStr(r?.ts) === d) || null;
}
// Every record's date as YYYY-MM-DD (Sheets can hand `ts` back as a Date),
// newest first — the order the Dashboard card lists them in.
function normalizeNursingMap(map) {
  const out = {};
  for (const [sid, recs] of Object.entries(map || {})) {
    if (!Array.isArray(recs)) continue;
    out[sid] = recs
      .filter(r => r && typeof r === "object")
      .map(r => ({ ...r, ts: normalizeDateStr(r.ts) }))
      .filter(r => r.ts)
      .sort((a, b) => b.ts.localeCompare(a.ts));
  }
  return out;
}

// ============================================================
// Current weight — the ONE answer to "what does this infant weigh" (2026-09-24)
// ============================================================
// Praew, 2026-09-24: an infant's weight must read the same on every screen,
// from one place. It did not: the patient strip showed whatever was being
// typed in the Calculator, a new order started from the growth chart alone,
// and the Trend read the orders alone. Every screen that shows or starts from
// "the current weight" — the patient strip, the Ward list, a new order's
// Current weight box, the I/O divisor, the stale-weight alert — now calls this
// with the patient's Daily_Log.
//
// It is the latest point of weightSeries (both stores, drafts excluded, a
// measurement winning over an order on the same DOL) on or before `asOfDol`,
// or the latest overall when `asOfDol` is omitted. A back-fill passes its own
// DOL, so an earlier day is never given a later weight. Called with no log it
// is the growth chart alone, which is right only for a caller that genuinely
// has none (Center Point, the quick calc). It replaces lastWeighed and
// weightAtOrBeforeDol, which read the growth chart unless handed the log.
// Null-safe through weightSeries: a length/HC-only row (`w: null`) is not a
// weight, and a stored array can carry a null element (SEC-B3).
//
// Returns { dol, w, src: "measured" | "order", ts? } or null.
function currentWeight(patient, entries, asOfDol) {
  const series = weightSeries(patient, entries || []);
  for (let i = series.length - 1; i >= 0; i--) {
    if (asOfDol == null || series[i].dol <= asOfDol) return series[i];
  }
  return null;
}

// ============================================================
// Growth velocity (g/kg/day) — and, as importantly, when NOT to judge it
// ============================================================
// The alert built on this used to take the first and last of the past seven
// weight rows and grade the slope against ≥15 g/kg/d unconditionally. Two ways
// that was wrong at the bedside (2026-09-23), and a third found on 2026-09-24:
//
//   1. **Physiological weight loss.** Every newborn loses weight in the first
//      days — up to ~10% of birth weight for a preterm infant, regained by
//      about DOL 7–14. Across that window the slope is NEGATIVE by design, so
//      a textbook-normal infant raised "Growth velocity critically low" every
//      day of its first week. Velocity is only meaningful once the nadir is
//      past, which is why it is conventionally measured from the regain of
//      birth weight — so that is where this starts measuring.
//
//   2. **No reference past term.** ≥15 g/kg/d is a PRETERM target (ESPGHAN
//      2022, intrauterine growth). Past 42 weeks PMA the infant is past term
//      (the chart still reads a centile there, on Fenton to 50 weeks and on
//      WHO after, since 2026-12-27; neither gives a g/kg/d target),
//      and a term infant growing a healthy ~20–30 g/day is well under 15 g/kg/d
//      at 3 kg — so the same rule that false-alarmed in week one false-alarms
//      again after term, from the opposite direction. Rather than grade against
//      a target that does not apply, say so: the caller renders that as an
//      informational line, not an alarm.
//
//   3. **Back AT birth weight is not growth** (Pp, 2026-09-24). A weight that
//      has only returned to birth weight has not gained anything yet, so it is
//      not graded either. The regain is the first weight >= birth weight, and
//      grading used to start right there: two order weights left at the
//      birth-weight prefill (1,200 g on a 1,200 g infant, DOL 8 and 10) read
//      "0 g/kg/d" in critical red on DOL 10. Now velocity is graded only once a
//      weight rises ABOVE birth weight. It is still measured from the regain,
//      so a week spent flat at birth weight still counts against it.
//
//   4. **At least five days between the two weights** (Pp, 2026-12-20). Two
//      weights a day or two apart turned a day's fluid or stool into a figure:
//      the same 1,200 g twice, two days apart, read "0 g/kg/d" in critical red.
//      Fenton's review advises weight gain over at least 5 to 7 days (Fenton
//      TR et al., Adv Nutr 2024;15:100220, citing ref 51). The slope runs over
//      the last seven weighed rows since the regain, as before; when those
//      span fewer than GROWTH_VEL_MIN_DAYS it is not graded ("shortSpan").
//
//   5. **Back below birth weight is alerted** (Pp, 2026-12-21: "เตือน"), when
//      the weight rose above it fewer than GROWTH_VEL_MIN_DAYS ago: that slope
//      is noise, but the drop is a fact, so words and no g/kg/d. A rise by DOL 7
//      is not the regain (Pp, 2026-12-21: "ภายใน DOL 7"): a drop after it, up to
//      REGAIN_EXPECTED_BY_DOL, is the normal loss of the first days (point 1).
//      A rise 5 days ago or more is graded by the slope, as before.
//
//   6. **Only days the infant was weighed** (Pp, 2026-12-24). A daily order that
//      repeats the last weight is not a weighing: until that day the box came
//      filled with it. Counted as one, it filled the seven rows of an infant weighed weekly: 0 g/kg/d in
//      critical red the day before each weigh, too high the day after. The slope
//      now runs from the newest weighing six days back or more (for daily
//      weights the same seven rows as before), else the first since the regain.
//      The same weight for over a week does count, as no gain: that infant is
//      either not growing or not weighed, and the page must not go quiet.
//
//   7. **From 2 kg, 20 g/day passes as well** (Pp, 2026-12-24: "ถ้ามากกว่า
//      20-30g/day ก็ให้เทียบเท่ากับ มากกว่า 15g/kg/day"; asked, she took 20 g/day
//      from 2 kg). At 2 kg, 15 g/kg/d is already 30 g/day. `gPerDay` is returned
//      with `vel`; under 20 g/day the g/kg/d lines grade as before.
//
// Returns { status, vel, days, from, to, reason } where status is one of
//   "ok" | "low" | "critical"          — a real, gradeable velocity
//   "physiologicalLoss"                — not yet above birth weight, DOL <= 14, or
//                                        fell back after a rise by DOL 7 (point 5)
//   "notRegained"                      — not yet above birth weight past DOL 14
//   "beyondReference"                  — past PMA_REFERENCE_MAX weeks
//   "insufficientData"                 — fewer than two usable weights
//   "shortSpan"                        — usable weights span < GROWTH_VEL_MIN_DAYS
//   "belowBirthWeight"                 — fell back under birth weight < 5 days
//                                        after rising above it (alerted; point 5)
// `reason` is ward-readable text for the non-gradeable cases. The two
// not-yet-above states also carry `bw`, and `atBirthWeight`: true when the
// latest weight equals birth weight, false when it is below it. The Growth
// chart's readout says "Weight at/below birth weight" from these.
const PMA_REFERENCE_MAX = 42;            // past term: the preterm g/kg/d target stops here (the chart's curves run on)
const GROWTH_VEL_TARGET = 15;            // g/kg/d, ESPGHAN 2022 minimum
const GROWTH_VEL_CRITICAL = 10;          // g/kg/d
const REGAIN_EXPECTED_BY_DOL = 14;       // birth weight normally regained by ~DOL 7–14
const GROWTH_VEL_MIN_DAYS = 5;           // days between the two weights (point 4)
const GROWTH_VEL_WINDOW_DAYS = 6;        // days back the slope starts, at least (point 6)
const GROWTH_REPEAT_MAX_DAYS = 7;        // a repeated weight older than this counts as no gain (point 6)
const GROWTH_GAIN_OK_G_DAY = 20;         // g/day that passes too (point 7) …
const GROWTH_GAIN_OK_FROM_G = 2000;      // … from this weight, g
const EARLY_RISE_MAX_DOL = 7;            // a rise above birth weight this early is not the regain (point 5)
function growthVelocity(patient, entries) {
  // Both stores (weightSeries): a ward that records weight only in the order
  // otherwise had no velocity at all, or one computed from two points weeks
  // apart.
  const wts = entries
    ? weightSeries(patient, entries)
    : (patient?.weights || []).filter(w => w && w.w != null)
        .slice().sort((a, b) => (a.dol || 0) - (b.dol || 0));
  if (wts.length < 2) return { status: "insufficientData", vel: null, days: 0 };

  const latest = wts[wts.length - 1];

  // Past the reference the target does not apply — report, don't grade.
  const pma = gaTotalDays(pmaShort(patient?.ga || 0, latest.dol)) / 7;
  if (patient?.ga && pma > PMA_REFERENCE_MAX) {
    return { status: "beyondReference", vel: null, days: 0, to: latest, pma,
      reason: `PMA ${displayNum(pma, 1)} สัปดาห์ — เป้าหมาย ≥${GROWTH_VEL_TARGET} g/kg/d เป็นเป้าของทารกเกิดก่อนกำหนด ไม่ใช้หลัง PMA ${PMA_REFERENCE_MAX} สัปดาห์ (ครบกำหนด) — ระบบไม่ตัดสินอัตราการเจริญเติบโตในช่วงนี้` };
  }

  // Measure from the regain of birth weight, not from whatever row happens to
  // be seven back. Before regain there is nothing to grade.
  const bw = Number(patient?.bw) || 0;
  // Point 5: a weight back BELOW birth weight after it had risen above it. Read
  // before the regain and the seven-row window, because an early weight just
  // above birth weight counts as the regain and the window then starts at the
  // nadir, so a fall under birth weight yesterday read "ok" in green.
  let fellFromFirst = false;
  if (bw > 0 && latest.w < bw) {
    let rise = wts.length - 1;
    while (rise >= 0 && !(wts[rise].w > bw)) rise--;
    while (rise > 0 && wts[rise - 1].w > bw) rise--;   // the first day of that spell above it
    if (rise >= 0) {
      const riseDol = wts[rise].dol;
      if (riseDol <= EARLY_RISE_MAX_DOL && latest.dol <= REGAIN_EXPECTED_BY_DOL) {
        return { status: "physiologicalLoss", vel: null, days: 0, to: latest, bw, atBirthWeight: false,
          reason: `น้ำหนักต่ำกว่าน้ำหนักแรกเกิด (${bw} g) DOL ${latest.dol} ยังอยู่ในช่วงน้ำหนักลดตามสรีรวิทยา ยังไม่ประเมินอัตราการเจริญเติบโต` };
      }
      if (latest.dol - riseDol < GROWTH_VEL_MIN_DAYS) {
        return { status: "belowBirthWeight", vel: null, days: latest.dol - riseDol, to: latest,
          bw, atBirthWeight: false,
          reason: `น้ำหนักกลับลงมาต่ำกว่าน้ำหนักแรกเกิด (${bw} g) หลังจากเคยขึ้นเกินแล้ว` };
      }
      // A history whose first weight is already above birth weight has no regain
      // to find: measure the fall from that first weight, or it goes ungraded.
      fellFromFirst = rise === 0;
    }
  }
  // Skip the loss window only when there is one to skip: either the series
  // dipped below birth weight, or its first point sits exactly AT birth weight
  // (the birth point itself, which is not a "regain"). A series that begins
  // already ABOVE birth weight — an outborn infant admitted grown, or an
  // order-only history — has no loss to skip, so its first point IS the start,
  // and two such points now grade instead of returning insufficientData
  // (2026-09-24). A record that did lose and regain is unaffected.
  const hasLossWindow = wts.some(w => w.w < bw) || (wts[0]?.w ?? Infinity) <= bw;
  const regainIdx = bw > 0 && !fellFromFirst
    ? (hasLossWindow ? wts.findIndex(w => w.w >= bw && w.dol > (wts[0]?.dol ?? 1)) : 0)
    : 0;
  // Graded only once a weight on or after the regain is ABOVE birth weight
  // (point 3 above). Until then the latest weight is at or below birth weight:
  // either nothing after birth reached it (regainIdx -1), or everything from
  // the regain on is <= it. A series that starts above birth weight passes.
  const aboveBirthWeight = regainIdx !== -1 && wts.slice(regainIdx).some(w => w.w > bw);
  if (bw > 0 && !aboveBirthWeight) {
    const stillLosing = latest.dol <= REGAIN_EXPECTED_BY_DOL;
    const atBirthWeight = latest.w >= bw;
    return {
      status: stillLosing ? "physiologicalLoss" : "notRegained",
      vel: null, days: 0, to: latest, bw, atBirthWeight,
      reason: atBirthWeight
        ? (stillLosing
          ? `น้ำหนักเท่ากับน้ำหนักแรกเกิด (${bw} g) ยังไม่เพิ่มขึ้น — DOL ${latest.dol} ยังไม่ประเมินอัตราการเจริญเติบโตจนกว่าน้ำหนักจะเกินน้ำหนักแรกเกิด`
          : `น้ำหนักยังไม่เกินน้ำหนักแรกเกิด (${bw} g) ภายใน DOL ${REGAIN_EXPECTED_BY_DOL} — ตรวจสอบปริมาณสารอาหารที่ได้รับ`)
        : (stillLosing
          ? `ยังไม่กลับถึงน้ำหนักแรกเกิด (${bw} g) — DOL ${latest.dol} อยู่ในช่วงน้ำหนักลดตามสรีรวิทยา ยังไม่ประเมินอัตราการเจริญเติบโต`
          : `ยังไม่กลับถึงน้ำหนักแรกเกิด (${bw} g) ภายใน DOL ${REGAIN_EXPECTED_BY_DOL} — ตรวจสอบปริมาณสารอาหารที่ได้รับ`),
    };
  }

  // The weighings since the regain (point 6). The regain itself always counts.
  const usable = wts.filter((r, i) => i >= regainIdx && (i === regainIdx || !(r.src === "order" && r.w === wts[i - 1].w)));
  if (latest.dol - usable[usable.length - 1].dol > GROWTH_REPEAT_MAX_DAYS) usable.push(latest);
  if (usable.length < 2) return { status: "insufficientData", vel: null, days: 0, to: latest };
  const to = usable[usable.length - 1];
  const from = usable.filter(r => to.dol - r.dol >= GROWTH_VEL_WINDOW_DAYS).pop() || usable[0];
  // Point 4: with nothing six days back, the slope starts at the first weighing
  // since the regain, and there is nothing further back to reach for.
  if (to.dol - from.dol < GROWTH_VEL_MIN_DAYS) {
    return { status: "shortSpan", vel: null, days: to.dol - from.dol, to: latest,
      reason: `ชั่งน้ำหนักห่างกันไม่ถึง ${GROWTH_VEL_MIN_DAYS} วัน ยังไม่คำนวณอัตราการเจริญเติบโต` };
  }
  const days = Math.max(1, to.dol - from.dol);
  const avgKg = (from.w + to.w) / 2 / 1000;
  if (!avgKg) return { status: "insufficientData", vel: null, days: 0, to: latest };
  const vel = (to.w - from.w) / days / avgKg;
  const gPerDay = (to.w - from.w) / days;
  const byGain = to.w >= GROWTH_GAIN_OK_FROM_G;
  const status = vel >= GROWTH_VEL_TARGET || (byGain && gPerDay >= GROWTH_GAIN_OK_G_DAY) ? "ok"
    : vel < GROWTH_VEL_CRITICAL ? "critical" : "low";
  const target = `≥ ${GROWTH_VEL_TARGET} g/kg/d${byGain ? ` หรือ ≥ ${GROWTH_GAIN_OK_G_DAY} g/day` : ""}`;
  return { status, vel, gPerDay, target, days, from, to };
}

// Divisor (grams) for intake/output mL/kg/day math: the previous day's
// weight, unless the infant hasn't yet regained birth weight — in which
// case birth weight is used instead, per KCMH bedside convention (avoids
// inflating mL/kg/day off a still-low post-natal-weight-loss nadir).
//
// `todayWeightG` (optional) is the weight entered in the current calculator
// session for this log day. When the previous-day lookup falls back to birth
// weight — no prior weight on record, or a still-below-birth-weight nadir —
// but today's actual weight already exceeds birth weight, today's weight is
// used instead so the divisor doesn't stay pinned to birth weight once the
// infant has clearly grown past it.
//
// `entries` is the patient's Daily_Log. "The previous day's weight" is read
// from the same series as every other weight in the app (currentWeight, as of
// DOL − 1): until 2026-09-24 it came from the growth chart alone, so a ward
// that weighs in the order had its urine mL/kg/h divided by the birth weight
// or a weeks-old measurement (Praew's decision, 2026-09-24). The floor rules
// above are unchanged.
//
// `tpnWtG` (optional): the order's TPN calc. weight, passed only when the order
// ticks "I/O ใช้น้ำหนักคำนวณ TPN" (Pp, 2026-11-15: an infant on bed 10 went from
// 460 to 560 g in days, and the ward wanted intake per kg on the weight the TPN
// was dosed on). It replaces every rule above; source "tpn".
function ioDivisorG(patient, dol, todayWeightG, entries, tpnWtG) {
  if (Number(tpnWtG) > 0) return { g: Number(tpnWtG), source: "tpn" };
  const bw = patient?.bw || 0;
  const prevW = currentWeight(patient, entries, (dol || 1) - 1)?.w ?? null;
  const base = prevW != null ? prevW : bw;
  const divisor = base ? (base < bw ? bw : base) : (bw || null);
  if (divisor === bw && todayWeightG > bw) return { g: todayWeightG, source: "today" };
  return { g: divisor, source: divisor === bw ? "birth" : "prevDay" };
}

// The TPN calc. weight (g) the I/O of one date divides by, or null for the
// usual divisor: the submitted order of that date, when it ticked
// ioUseTpnWt and recorded its dosing weight (calcInput.tpnWtG). The nurses'
// I/O card reads this, so its urine mL/kg/h matches that order's card. The
// newest submitted row of the date wins (a revision replaces the order);
// drafts are not orders yet.
function ioTpnWeightOn(entries, date) {
  const d = normalizeDateStr(date);
  if (!d) return null;
  const rows = finalEntries(entries).filter(e => normalizeDateStr(e?.ts) === d);
  const e = rows[rows.length - 1];
  const ci = e?.calcInput || {};
  const g = Number(ci.tpnWtG);
  return ci.ioUseTpnWt === true && isFinite(g) && g > 0 ? g : null;
}

// Whole days between two "YYYY-MM-DD" strings, or null if either is unusable.
// Both anchored to UTC ("Z"), not local midnight — the difference is then an
// exact multiple of 86 400 000 by construction, independent of the browser's
// timezone or any DST rule. Same reasoning as addDaysToDateStr() above.
function daysBetweenDateStr(fromStr, toStr) {
  const a = new Date(String(fromStr || "") + "T00:00:00Z");
  const b = new Date(String(toStr || "") + "T00:00:00Z");
  if (isNaN(a) || isNaN(b)) return null;
  return Math.floor((b - a) / 86400000);
}

// DOL as of an arbitrary calendar date (YYYY-MM-DD) — same math as liveDol,
// used to back-date a log entry to the DOL that applied on that date.
//
// ANCHORED ON DATE OF BIRTH, which is what "day of life" actually counts from:
// DOL = (date − dob) + 1, so the day an infant is born is DOL 1.
//
// It used to anchor on `weights[0].dol` — the DOL of the first measurement —
// with admissionDate supplying the elapsed days. That conflated a *clinical
// measurement* with the *admission anchor*, and weights[] is sorted by DOL, so
// recording a birth measurement for an outborn infant prepended a DOL-1 row and
// silently re-dated the entire record: an infant admitted on DOL 5 and nine days
// in went DOL 8 → 4, PMA 31+0 → 30+3, and with them the fluid, energy and Na
// bands and the DOL printed on the pharmacy form (2026-09-23). dob cannot move
// that way — it is a fact about the infant, not a row in an editable array, and
// both registry modals derive and store it from admit date + DOL at admit.
//
// The weights[0].dol + admissionDate path stays as the fallback for a record
// with no dob (registered before dob was stored, or imported). For a record
// whose dob was derived the usual way the two agree exactly, so this changes
// no correct patient's DOL — only stops an editable array from moving it.
// Primary anchor: date of birth. Only a plausible one — a blank, future or
// Buddhist-era dob would peg every DOL at 1 (see admissionDateIssue).
// (Validity is a property of the stored date itself — judged against today,
// never against the date being asked about, which may legitimately be a
// back-dated log entry.)
//
// …and a dob LATER than the admission date is not a birth date: an infant
// cannot be admitted before it is born. That combination means the dob is
// wrong — a legacy row where it was defaulted to the registration date, most
// likely — and trusting it would report DOL 1 for an infant ten days in.
// When the two disagree, the pair that agrees with each other wins.
function dobCredible(patient) {
  return !!(patient?.dob
    && !admissionDateIssue(patient.dob)
    && (!patient.admissionDate || normalizeDateStr(patient.dob) <= normalizeDateStr(patient.admissionDate)));
}
// True when dolAtDate can measure a date from something real: a credible dob,
// or a usable admission date. Without either it can only repeat the last
// stored weights[] DOL, which is no DOL for a date at all.
function hasDolAnchor(patient) {
  return dobCredible(patient) || !!(patient?.admissionDate && !admissionDateIssue(patient.admissionDate));
}

function dolAtDate(patient, dateStr) {
  if (!patient) return 1;
  const admitDol = patient.weights?.[0]?.dol ?? 1;
  const lastDol  = patient.weights?.slice(-1)[0]?.dol ?? admitDol;
  if (!dateStr) return lastDol;

  if (dobCredible(patient)) {
    const sinceBirth = daysBetweenDateStr(patient.dob, dateStr);
    if (sinceBirth != null) return Math.max(1, sinceBirth + 1);
  }

  // Fallback: admission date + the DOL the first measurement was taken on.
  if (!patient.admissionDate || admissionDateIssue(patient.admissionDate)) return lastDol;
  const daysSince = daysBetweenDateStr(patient.admissionDate, dateStr);
  if (daysSince == null) return lastDol;
  return Math.max(admitDol, admitDol + daysSince);
}

// DOL to SHOW for an already-saved Daily_Log row.
//
// The `dol` column is only ever a snapshot of what DOL was at the moment the
// row was written, so it goes stale exactly like a cached liveDol() would:
//   • a row saved before the patient had an admissionDate got dolAtDate()'s
//     fallback (the last stored weight's DOL, typically 1) frozen into it;
//   • correcting a patient's admission date afterwards re-dates every DOL in
//     the app EXCEPT those already-written rows, so the log table ends up
//     showing e.g. "DOL 1" against a date nine days into the admission.
// The row's calendar date (`ts`) is the durable fact, so re-derive DOL from
// it — same "DOL is always computed live, never trusted from storage" rule
// the rest of the app follows. `dol` survives only as the fallback for a row
// with no date, or a patient with no admission date to measure from.
// `ts` goes through normalizeDateStr first: Sheets hands the Daily_Log date
// cell back as a real date value, and dolAtDate parses "YYYY-MM-DD" only, so
// a raw "Sun Aug 17 2026 00:00:00 GMT+0700" would fall through to the stored
// column — the exact staleness this function exists to avoid. syncFromGAS
// already normalizes the whole log map, so this is belt-and-braces for any
// caller holding an entry that didn't come through there.
// The gate is hasDolAnchor, not "has an admission date" (2026-09-24): a record
// with a dob and no admission date showed stored DOLs in the log beside a
// dob-based DOL in the strip, and one whose admission date was unusable had
// every row collapse onto the same frozen DOL.
function entryDol(patient, entry) {
  if (!entry) return 1;
  const ts = normalizeDateStr(entry.ts);
  if (ts && hasDolAnchor(patient)) return dolAtDate(patient, ts);
  return entry.dol || 1;
}

// The DOL of the admission day — what the Dashboard's "Day admit" counts from
// and the Edit form's "DOL แรกรับ" opens on. From the anchor, never from
// weights[0]: that is the birth row for any record with a birth measurement,
// which read every order as five days further into the admission than it was
// for an infant admitted on DOL 6 (2026-09-24). Only a record with no usable
// admission date falls back to the first row, as it always did.
function admissionDol(patient) {
  const adm = normalizeDateStr(patient?.admissionDate);
  if (adm && !admissionDateIssue(adm)) return dolAtDate(patient, adm);
  return Number(patient?.weights?.[0]?.dol) || 1;
}

// Date of birth from an admission date and the DOL on that day: admission date
// − (DOL − 1). The one place it is computed (2026-09-27, single source of
// truth): the Register and Edit modals and dobFromAdmission below each had
// their own copy of this arithmetic. A blank or non-numeric DOL counts as 1.
function dobFromAdmitDol(admitDate, admitDol) {
  const dol = Math.max(1, parseInt(admitDol, 10) || 1);
  return addDaysToDateStr(admitDate, -(dol - 1));
}

// The dob a legacy record without one implies: admission date − (the first
// row's DOL − 1). app.jsx gives every such record one at sync, so DOL is on the
// anchor that cannot move; the first edit of the record persists it. "" when
// there is no usable admission date to derive from.
function dobFromAdmission(patient) {
  if (!patient?.admissionDate || admissionDateIssue(patient.admissionDate)) return "";
  return dobFromAdmitDol(normalizeDateStr(patient.admissionDate), patient.weights?.[0]?.dol);
}

// ============================================================
// Growth-chart rows follow a corrected DOL anchor (2026-09-24)
// ============================================================
// weights[], lengths[] and hcs[] rows are keyed by the DOL that applied on the
// day each was taken, and carry no date. Orders re-derive their DOL from their
// own date (entryDol), so correcting the admission date or the DOL at
// admission moved every order and left every measurement where it was: a
// weight and an order from the same morning ended up days apart, and
// "measured wins on the same DOL" then paired weights from different days.
//
// anchorShiftDays is how far every DOL moves when a record changes from
// `before` to `after` (0 if either has no anchor). moveGrowthRows applies it,
// keeping each row on its calendar day, except the two rows the anchor itself
// defines:
//   • the birth row (DOL ≤ 1) — birth is DOL 1 whatever the anchor;
//   • rows on the old admission DOL — a legacy registration filed the birth
//     weight there — which move to the new admission DOL.
// It returns { rows, conflict }. `conflict` is { dol, to } for the first row
// that would land on or before the day of birth, or onto another row; the
// rows are then returned unmoved and the edit must not save.
function anchorShiftDays(before, after) {
  if (!hasDolAnchor(before) || !hasDolAnchor(after)) return 0;
  const ref = todayLocal();
  return dolAtDate(after, ref) - dolAtDate(before, ref);
}
function moveGrowthRows(rows, shift, admitDolBefore, admitDolAfter) {
  const list = Array.isArray(rows) ? rows : [];
  if (!shift && admitDolBefore === admitDolAfter) return { rows: list, conflict: null };
  const out = list.map(r => {
    if (!r || typeof r !== "object") return r;
    const dol = Number(r.dol);
    if (!isFinite(dol) || dol <= 1) return r;
    if (admitDolBefore > 1 && dol === admitDolBefore) return { ...r, dol: Math.max(1, admitDolAfter) };
    return { ...r, dol: dol + shift };
  });
  // Each conflict is named by the row that moved: first one pushed onto or
  // before the day of birth, then one landing on a DOL another row holds (two
  // rows that already shared a DOL are not this edit's doing). A row on the
  // admission DOL follows the admission, so it may land on DOL 1 — an infant
  // admitted on its birthday, whose registration row IS the birth weight —
  // and only a birth row already there (the second check) refuses it.
  const followsAdmission = (dol) => admitDolBefore > 1 && dol === admitDolBefore;
  for (let i = 0; i < out.length; i++) {
    const was = Number(list[i]?.dol), now = Number(out[i]?.dol);
    if (was > 1 && now <= 1 && !followsAdmission(was)) return { rows: list, conflict: { dol: was, to: now } };
  }
  for (let i = 0; i < out.length; i++) {
    const was = Number(list[i]?.dol), now = Number(out[i]?.dol);
    if (was === now) continue;
    for (let j = 0; j < out.length; j++) {
      if (j !== i && now === Number(out[j]?.dol) && was !== Number(list[j]?.dol)) {
        return { rows: list, conflict: { dol: was, to: now } };
      }
    }
  }
  return { rows: out.slice().sort((a, b) => (Number(a?.dol) || 0) - (Number(b?.dol) || 0)), conflict: null };
}

// ============================================================
// The ward table (Pp, 2026-11-22; openspec/changes/paediatric-wards, design D1).
// One row per ward, in the order every screen lists them: the ward page's
// tiles, "TPN ทั้งหอ"'s tabs, the census and usage cards, the bed picker, the
// transfer dialog's next-free buttons, the TPN room's groups and its bed sort.
// Until 2026-11-22 each of those wrote NICU and SCN out by hand, in about
// twelve places across five files.
//
//   key           what a patient's ward is called in code and in Usage_Log /
//                 QI_SubmitTimes ("other" is taken: no bed, or a bed in no row)
//   label, sub    the tile's two lines ("TPN ทั้งหอ" and the census use label)
//   stickerLabel  the ward on the TPN room's bag sticker
//   group         (optional) the wards behind one tile, "สก". A new record on a ward with a
//                 group must be under the newborn age line (olderChildStop)
//   tpnPending    (optional) the TPN room has not given stickerLabel and deadVolMl yet
//   trialOnly     (optional) the ward only tries the calculation (Pp, 2026-12-25): an order written there is a
//                 trial (calcInput.trialOrder), never shown to the TPN room and never printed
//   beds          runs of beds, each a prefix and either `count` (flat beds
//                 "<prefix> 1" … "<prefix> <count>") or `rooms` (beds per room:
//                 [2, 2, 4] is "<prefix> 1-1", "1-2", "2-1", "2-2", "3-1" … "3-4").
//                 A flat run may carry `bedLabel`, how its beds read on screen and paper:
//                 "SK15A 1" shows as "สก 15A-1" (bedLabelOf). Without it a bed shows as stored
//   deadVolMl     the dead space (ปริมาตรคาสาย) a new TPN order on the ward
//                 starts with, mL/day: the ward's giving set (defaultDeadVolFor).
//                 It moves printed bag amounts, so a new ward's value comes from
//                 the TPN room (tasks gate 0.6), never a guess.
//
// It holds no rule-set flag: the rules follow the child's age (ruleSetFor),
// never the ward. gas-backend.gs and tpn-room-core.js cannot load
// this file, so each keeps a copy that tools/ward-table.cjs writes, and a
// blocking check fails when a copy differs. Adding a ward: REFERENCE.md §
// Adding a ward.
//
// NICU's beds are NICU 1–12 and the isolation rooms. The iso rooms are NICU
// rooms: they are staffed and rounded as part of NICU, so an isolated infant
// is on NICU's list. SCN runs 1–30 (widened from 1–10 on 2026-09-15 at the
// ward's request). Widening is safe in a way narrowing is not: every bed a
// patient already occupies stays in the list. If a ward is ever narrowed,
// patients above the new ceiling keep their label (BedSelect carries an
// off-list bed as an extra option) but can no longer be re-picked, so check
// the census first.
// ============================================================
// Dead space (ปริมาตรคาสาย, sheet G8) a new TPN order starts with on NICU and
// SCN, mL/day — what stays in the giving set, so pharmacy prepares delivered +
// this and the Factor scales every additive. Praew (2026-09-18): "ใน SCN+NICU
// แก้เป็น +30 ml อัตโนมัติไปเลย". Until then every order started at 0 (no
// overfill). It is a starting value — the field and its chips still change it
// per order — and a saved order keeps its own. Each ward row carries its own
// (deadVolMl); since 2026-11-25 both rows read this one constant.
const NEWBORN_DEAD_VOL_ML = 30;
const WARDS = freezeWards([
  { key: "NICU", label: "NICU", sub: "NICU 1–12 · iso 1–3", stickerLabel: "9B2(NICU)",
    beds: [{ prefix: "NICU", count: 12 }, { prefix: "iso", rooms: [2, 2, 4] }], deadVolMl: NEWBORN_DEAD_VOL_ML },
  { key: "SCN", label: "SCN", sub: "SCN 1–30", stickerLabel: "9B1(SCN)",
    beds: [{ prefix: "SCN", count: 30 }], deadVolMl: NEWBORN_DEAD_VOL_ML },
  // The wards of สก. The first three on 2026-12-25 (Pp), the other eight on 2026-12-26 ("เปิดวอร์ด สก. อื่นๆ ให้หมดเลย").
  // `tpnPending`: the TPN room has not given the sticker label and dead space, so neither is guessed: the room
  // cannot print the sticker, and a TPN order needs its dead space typed. Fill both and drop the flag when the
  // room answers.
  // `trialOnly`: "ห้อง TPN ยังไม่ได้ใช้ ในสก ตอนนี้แค่ให้ลองคำนวณ" (Pp, 2026-12-25). Drop it when the room starts taking the
  // ward's orders; an order saved before that stays a trial until it is Submitted again.
  // สก 15A is the former 15G2 and สก 15B the former 15G1 (Pp, 2026-12-27: "สก 15A คือ 15G2 เดิม สก 15B คือ 15G1 เดิม").
  // Since 2026-12-29 the list is the one สก. sent with its registration form (Pp: "ตาม สก ทั้งหมด"): in its order,
  // with สก CVT added, สก 14B read as "สก 14 (Ped Surgery)" (its key and its records keep SK14B), and beds 1–40 on
  // every run, IPCCU and PICU too. สก 6 and IPCCU stay one ward; `pickLabel` is how each run reads in the form's
  // Ward list. The server's copy of this table holds each run's `count` (since 2026-12-29, for _checkBedNumber) and no pickLabel.
  { key: "SK6", label: "สก 6 / IPCCU", sub: "สก 6 เตียง 1–40 · IPCCU เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK6", count: 40, bedLabel: "สก 6", pickLabel: "สก 6 (สามัญ/พิเศษ)" },
      { prefix: "IPCCU", count: 40, bedLabel: "IPCCU", pickLabel: "สก 6 (IPCCU)" }], deadVolMl: null },
  { key: "SK14B", label: "สก 14 (Ped Surgery)", sub: "เดิม สก 14B · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK14B", count: 40, bedLabel: "สก 14" }], deadVolMl: null },
  { key: "SK15A", label: "สก 15A", sub: "เดิม 15G2 เด็กโต · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK15A", count: 40, bedLabel: "สก 15A" }], deadVolMl: null },
  { key: "SK15B", label: "สก 15B", sub: "เดิม 15G1 · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK15B", count: 40, bedLabel: "สก 15B" }], deadVolMl: null },
  { key: "SK16A", label: "สก 16A", sub: "เดิม 18C · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK16A", count: 40, bedLabel: "สก 16A" }], deadVolMl: null },
  { key: "SK16B", label: "สก 16B", sub: "Transplant · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK16B", count: 40, bedLabel: "สก 16B" }], deadVolMl: null },
  { key: "SK17A", label: "สก 17A", sub: "เดิม 28B · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK17A", count: 40, bedLabel: "สก 17A" }], deadVolMl: null },
  { key: "SK17B", label: "สก 17B", sub: "เดิม 19C2 · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK17B", count: 40, bedLabel: "สก 17B" }], deadVolMl: null },
  { key: "SK18A", label: "สก 18A", sub: "เดิม 21C · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK18A", count: 40, bedLabel: "สก 18A" }], deadVolMl: null },
  { key: "SK18B", label: "สก 18B", sub: "เดิม 19C1 · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SK18B", count: 40, bedLabel: "สก 18B" }], deadVolMl: null },
  { key: "SKCVT", label: "สก CVT", sub: "เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "SKCVT", count: 40, bedLabel: "สก CVT" }], deadVolMl: null },
  { key: "PICU", label: "PICU", sub: "ภส 18C · เตียง 1–40", group: "สก", tpnPending: true, trialOnly: true,
    stickerLabel: "", beds: [{ prefix: "PICU", count: 40, bedLabel: "PICU" }], deadVolMl: null },
]);
function freezeWards(rows) {
  return Object.freeze(rows.map(w => Object.freeze({
    ...w, beds: Object.freeze(w.beds.map(r => Object.freeze({ ...r, ...(r.rooms ? { rooms: Object.freeze([...r.rooms]) } : {}) }))),
  })));
}
// Every run of beds, in table order: { prefix, ward, rooms }. `rooms` is true
// for a two-part "<room>-<bed>" label. The transfer dialog offers one button
// per run, and the ward list and the TPN room sort beds by run.
const WARD_BED_RUNS = Object.freeze(WARDS.flatMap(w => w.beds.map(r => Object.freeze({ prefix: r.prefix, ward: w.key, rooms: !!r.rooms,
  ...(r.bedLabel ? { bedLabel: r.bedLabel } : {}), ...(r.pickLabel ? { pickLabel: r.pickLabel } : {}),
  ...(Number.isInteger(r.count) ? { count: r.count } : {}) }))));
function bedRunOf(prefix) {
  const p = String(prefix || "").toLowerCase();
  return WARD_BED_RUNS.find(r => r.prefix.toLowerCase() === p) || null;
}
function wardByKey(key) {
  return WARDS.find(w => w.key === key) || null;
}
// A ward's run prefixes, any case, as a regular expression alternative.
const BED_PREFIXES = WARD_BED_RUNS.map(r => r.prefix).join("|");
const BED_LABEL_RE = new RegExp(`^(${BED_PREFIXES})\\s*-?\\s*(\\d+)(?:\\s*-\\s*(\\d+))?$`, "i");
const BED_WORD_RE = new RegExp(`^(${BED_PREFIXES})\\b`, "i");

// ============================================================
// Bed labels — canonical form is exactly what BED_OPTIONS below offers:
// "NICU <n>" (1–12) and "SCN <n>" (1–30) are flat bed numbers, while the
// isolation rooms genuinely are two-part ("iso <room>-<bed>"). Which prefixes
// exist, and which are two-part, is the ward table's.
//
// Stored records carry non-canonical spellings that all name the same bed
// and must not be shown verbatim:
//   • a bogus "-1" sub-index ("NICU 1-1") — the registry modals used to
//     default the bed field to that literal string, which was never in
//     BED_OPTIONS, so it neither matched an <option> nor could be spotted in
//     the dropdown, and every patient admitted without touching the field
//     was filed under it;
//   • a hyphen where the ward name ends ("NICU-3", "SCN-2");
//   • stray casing or doubled whitespace.
// Normalizing on read shows the bed the ward actually calls it, and the
// value is rewritten for real the next time that patient row is saved.
// ============================================================
function normalizeBed(bed) {
  const s = String(bed ?? "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  const m = s.match(BED_LABEL_RE);
  if (!m) return s;                       // unrecognized free-text bed — leave alone
  const run = bedRunOf(m[1]);
  if (run.rooms) return m[3] ? `${run.prefix} ${m[2]}-${m[3]}` : `${run.prefix} ${m[2]}`;
  // A flat bed is a single number; a trailing "-<n>" is the old default's
  // artifact rather than a real sub-bed, so it is dropped.
  return `${run.prefix} ${m[2]}`;
}

// A bed as people read it: "SK15A 1" is "สก 15A-1" (its ward's bedLabel); NICU, SCN, iso and a
// free-text bed read as stored. For the screen and paper only: a record always holds normalizeBed's.
function bedLabelOf(bed) {
  const s = normalizeBed(bed);
  const m = s.match(BED_LABEL_RE);
  const run = m ? bedRunOf(m[1]) : null;
  return run && run.bedLabel ? `${run.bedLabel}-${m[2]}` : String(bed ?? "");
}

// The canonical bed list, from the ward table. It lives here rather than in
// registry.jsx because three things need it and only one of them is a
// dropdown: the picker, the one-patient-per-bed occupancy guard, and the
// "next free bed" the transfer modal pre-selects. registry.jsx reads it as
// D_R.BED_OPTIONS so there is still exactly one <select> rendering it.
function bedRunLabels(run) {
  if (run.rooms) return run.rooms.flatMap((n, room) => Array.from({ length: n }, (_, b) => `${run.prefix} ${room + 1}-${b + 1}`));
  return Array.from({ length: run.count }, (_, i) => `${run.prefix} ${i + 1}`);
}
const BED_OPTIONS = Object.freeze(WARDS.flatMap(w => w.beds.flatMap(bedRunLabels)));

// Which run a bed label belongs to: "NICU" | "SCN" | "iso" | "" (no bed) |
// "other" (free-text bed from the sheet). The ward gate on the registry and
// the next-free-bed search both group by this, so they can't disagree about
// where a bed lives.
function bedWard(bed) {
  const s = normalizeBed(bed);
  if (!s) return "";
  const m = s.match(BED_WORD_RE);
  if (!m) return "other";
  return bedRunOf(m[1]).prefix;
}

// Which ward the registry's entry screen puts a patient under: the table row
// that holds the bed's run, so the iso rooms are NICU's. Everything with no
// bed, or a free-text bed typed straight into the sheet, falls into "other",
// the ยังไม่ได้เลือกเตียง tile, so no patient can be made unreachable by a bed label
// nobody recognizes.
function wardGroup(bed) {
  const w = bedWard(bed);
  const run = w && w !== "other" ? bedRunOf(w) : null;
  return run ? run.ward : "other";
}

// ============================================================
// Rule sets (openspec/changes/paediatric-wards, design D3; tasks group 3).
// A rule set is the tables, limits and products an order is computed and
// checked under. It follows the child's age on the admission date of the
// registry record, is fixed for that admission, and never follows the bed or
// the ward: a newborn boarded in another ward keeps the newborn rules.
//
// Only the newborn set exists. Until a paediatric set is signed (tasks group 4,
// gates 0.3–0.5) every patient is on it, whatever the bed and with or without a
// date of birth, so no figure moves. gas-backend.gs keeps the same answer
// (_ruleSetOf) and refuses an order whose set differs from it;
// test/verify-rule-set.cjs compares the two.
// ============================================================
// The newborn age line (Pp, 2026-12-23): under 28 days, or born before 37 weeks and under 44+0 weeks PMA.
// Older than that needs the older-child rules, which do not exist yet, so no such child is registered as a newborn
// record on a ward with a `group` (สก.): since 2026-12-29 the form there has a second mode for it (the older-child
// block below). NICU and SCN keep taking them on the newborn rules, as before. gas-backend.gs keeps the same rule
// (_pastNewbornLine) and refuses the registration; test/verify-sk-wards-1225.cjs compares them.
const NEWBORN_LINE = Object.freeze({ ageDays: 28, termWk: 37, pmaDays: 44 * 7 });
// null when the dates do not say.
function pastNewbornLine(dob, onDate, ga) {
  const age = daysBetweenDateStr(normalizeDateStr(dob), normalizeDateStr(onDate));
  if (age == null || age < 0) return null;
  if (age < NEWBORN_LINE.ageDays) return false;
  const g = Number(ga);
  if (g > 0 && g < NEWBORN_LINE.termWk) {
    const gaDays = Math.floor(g) * 7 + Math.round((g - Math.floor(g)) * 10);
    if (gaDays + age < NEWBORN_LINE.pmaDays) return false;
  }
  return true;
}
const OLDER_CHILD_MSG = "รายนี้พ้นช่วง newborn แล้ว ให้ลงทะเบียนด้วยฟอร์มเด็กโต ฟอร์ม Newborn รับเด็กอายุตอน admit ไม่ถึง 28 วัน ส่วนเด็กเกิดก่อน 37 สัปดาห์รับถ้า PMA ยังไม่ถึง 44 สัปดาห์";
function olderChildStop(p) {
  if (isOlderChild(p)) return "";   // registered from the older child's form, which has its own checks
  const ward = wardByKey(patientWard(p));
  return ward && ward.group && pastNewbornLine(p.dob, p.admissionDate, p.ga) === true ? OLDER_CHILD_MSG : "";
}
// ── Older children on สก.: registered, not yet ordered for (Pp, 2026-12-29: "เปิดลงทะเบียนก่อน") ──
// สก. asked for its own registration form (2026-12-23, again 2026-12-29): weight, height and HC at the start, a date
// of birth with the age in years and months, no GA and no multiples. A child registered from it is past the newborn
// line and is stored under the set "paed". That set has no tables yet, so RULE_SETS below does not list it:
// ruleSetKnown stays false for such a record, every patient page shows OLDER_CHILD_NOTICE in place of the newborn
// screens, and gas-backend.gs refuses an order under it. The registry is the only place that holds the child.
const OLDER_CHILD_SET = "paed";
function isOlderChild(p) {
  return String(p && p.ruleSet != null ? p.ruleSet : "").trim().toLowerCase() === OLDER_CHILD_SET;
}
const OLDER_CHILD_NOTICE = Object.freeze({
  title: "ยังสั่ง TPN ให้เด็กโตใน NeoFeed ไม่ได้",
  body: "รายนี้ลงทะเบียนไว้แล้ว ย้ายเตียงและ discharge ได้ตามปกติ ส่วน TPN ให้สั่งบนกระดาษไปก่อน จนกว่าจะเปิดใช้ชุดเกณฑ์เด็กโต",
});
// What the form refuses, from สก.'s sheet "tolerable values" of 2026-12-29: weight above 0 to 300 kg, height to
// 250 cm, HC to 100 cm. They catch a slip of the hand or of the unit; they are no clinical target. The oldest date
// of birth taken is ADMIT_DATE_MIN, as for every record. gas-backend.gs keeps the same three (PAED_LIMITS);
// test/verify-sk-older-child-1229.cjs compares them.
const OLDER_CHILD_LIMITS = Object.freeze({ weightKgMax: 300, heightCmMax: 250, hcCmMax: 100 });
// Age in whole years and months on a date, by the calendar; null when the dates do not say.
function ageYearsMonths(dob, onDate) {
  const a = normalizeDateStr(dob), b = normalizeDateStr(onDate);
  const days = daysBetweenDateStr(a, b);
  if (days == null || days < 0) return null;
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const months = (by - ay) * 12 + (bm - am) - (bd < ad ? 1 : 0);
  return { years: Math.floor(months / 12), months: months % 12, days };
}
// "5 ปี 3 เดือน"; under one year the months alone, under one month the days. "" when the dates do not say.
function ageLabel(dob, onDate) {
  const a = ageYearsMonths(dob, onDate);
  if (!a) return "";
  return a.years > 0 ? `${a.years} ปี ${a.months} เดือน` : a.months > 0 ? `${a.months} เดือน` : `${a.days} วัน`;
}
// A record keeps every weight in grams, an older child's too; people read kilograms.
function kgToGrams(kg) {
  const n = Number(kg);
  return isFinite(n) && n > 0 ? Math.round(n * 1000) : 0;
}
function kgLabel(grams) {
  const n = Number(grams);
  return isFinite(n) && n > 0 ? String(Math.round(n) / 1000) : "—";
}
// The first thing wrong with an older child's form, in the words shown under it; "" when nothing is.
// Height and HC may be left blank.
function olderChildFormIssue(f) {
  const L = OLDER_CHILD_LIMITS;
  const kg = Number(f.weightKg);
  if (!(kg > 0)) return "กรอก Weight at start (kg) ก่อนลงทะเบียน";
  if (kg > L.weightKgMax) return `Weight at start ${f.weightKg} kg เกิน ${L.weightKgMax} kg ช่องนี้กรอกเป็นกิโลกรัม เช็กหน่วยอีกครั้ง`;
  // A record erased under PDPA has no date of birth and takes none back (the server keeps the cell blank): its
  // Edit asks for none, so the rest of the record can still be corrected.
  if (!normalizeDateStr(f.dob) && f.dobErased) return cmIssue(f);
  if (!normalizeDateStr(f.dob)) return "กรอก Date of birth ก่อนลงทะเบียน";
  const age = ageYearsMonths(f.dob, f.admissionDate);
  if (!age) return "Date of birth เป็นวันหลัง Admit date เช็กวันที่อีกครั้ง ปีต้องเป็น ค.ศ.";
  if (age.days < NEWBORN_LINE.ageDays) return `อายุตอน admit ${age.days} วัน ยังไม่ถึง ${NEWBORN_LINE.ageDays} วัน ให้ลงทะเบียนด้วยฟอร์ม Newborn`;
  if (normalizeDateStr(f.dob) < ADMIT_DATE_MIN) return `ระบบยังไม่รับ Date of birth ก่อนปี ค.ศ. ${ADMIT_DATE_MIN.slice(0, 4)} ช่องนี้กรอกเป็นปี ค.ศ. เช็กปีเกิดอีกครั้ง`;
  return cmIssue(f);
}
function cmIssue(f) {
  const L = OLDER_CHILD_LIMITS;
  const cm = (v, max, name) => (v === "" || v == null || Number(v) === 0 ? "" : !(Number(v) > 0) || Number(v) > max ? `${name} ${v} cm ต้องมากกว่า 0 และไม่เกิน ${max} cm เช็กตัวเลขอีกครั้ง` : "");
  return cm(f.heightCm, L.heightCmMax, "Height at start") || cm(f.hcCm, L.hcCmMax, "HC at start");
}
// A record whose identifiers were erased under PDPA: the server marks the name cell (gas-backend.gs _isPdpaErased).
function isPdpaErased(p) {
  return String(p && p.name != null ? p.name : "").startsWith("[PDPA-erased");
}
// A synced record with no date of birth gets the one its admission row encodes (dobFromAdmission), so DOL has an
// anchor. Never an older child: its first row is the start of the stay, not a birth, and the only such record
// with no date of birth is an erased one, which then read "0 วัน" on its admission day (the cold reader, 2026-12-29).
function withDerivedDob(p) {
  if (!p || p.dob || isOlderChild(p)) return p;
  const dob = dobFromAdmission(p);
  return dob ? { ...p, dob } : p;
}
// The older child's form asks no GA, so it cannot tell the one child of 28 days or more who is still a newborn here:
// born before 37 weeks and under 44+0 weeks PMA. From 28 days until 154 (44+0 weeks less 22+0, the lowest GA the
// Newborn form takes) the form says so, and the person registering, who knows the GA, picks the form. A note and
// no refusal (Vera, 2026-12-29). "" outside those days.
function olderChildPretermNote(f) {
  const age = ageYearsMonths(f.dob, f.admissionDate);
  if (!age || age.days < NEWBORN_LINE.ageDays || age.days >= NEWBORN_LINE.pmaDays - 22 * 7) return "";
  return `ถ้าเกิดก่อน ${NEWBORN_LINE.termWk} สัปดาห์ และ PMA ยังไม่ถึง ${NEWBORN_LINE.pmaDays / 7} สัปดาห์ ให้ใช้ฟอร์ม Newborn`;
}
// The runs of beds on the wards with a `group` that an account holds (every one when `wards` is no list), as
// the form's Ward list reads them: a run's pickLabel, else its ward's label when it is the ward's only run.
function groupBedRuns(wards) {
  return WARDS.filter(w => w.group && (!Array.isArray(wards) || wards.includes(w.key)))
    .flatMap(w => w.beds.map(r => ({ prefix: r.prefix, ward: w.key, count: r.count || 0,
      label: r.pickLabel || (w.beds.length === 1 ? w.label : r.bedLabel || r.prefix) })));
}
const RULE_SETS = Object.freeze(["newborn"]);
function ruleSetFor(patient) {
  return "newborn";
}
// Whether this release holds the set the server stored on the record (the sync's `ruleSet`; blank on a
// row no save has written since the column was added). A record of a set from a later release must not be
// graded or ordered here: app.jsx opens a notice instead of a patient page, and gas-backend.gs refuses it.
function ruleSetKnown(patient) {
  const stored = patient ? patient.ruleSet : null;
  const s = String(stored == null ? "" : stored).trim().toLowerCase();
  return s === "" || RULE_SETS.includes(s);
}
// The target tables of a patient's rule set. The Calculator reads its bands
// from here, never from TARGETS, TPN_TARGETS or ENTERAL_TARGETS by name, so a
// second set's tables can sit beside these without a newborn band moving.
const RULE_SET_TABLES = Object.freeze({
  newborn: Object.freeze({ TARGETS, TPN_TARGETS, ENTERAL_TARGETS }),
});
function ruleTablesFor(patient) {
  return RULE_SET_TABLES[ruleSetFor(patient)];
}
// The newborn rules: Fenton (a preterm chart) and the weekly length and HC
// (weeklyGrowthMissing), and the amino-acid list below. Since 2026-11-25 by
// rule set; until then by ward (OLDER_CHILD_WARDS, which held no ward).
function isNewbornUnit(patient) {
  return ruleSetFor(patient) === "newborn";
}

// Which amino-acid stocks (KCMH_STOCK keys) a patient may be ordered from,
// default first: the products their rule set lists, nothing else. The newborn
// set lists Aminoven only. Aminoplasmal 15% is contraindicated under 2 years by
// its label; Praew (2026-09-18): "plan ไว้สำหรับเด็กโตในอนาคต ปิดช่องนี้ไม่โชว์ใน
// newborn (NICU+SCN)". It joins the paediatric set by label age (tasks 4.5).
function aaProductsFor(patient) {
  return isNewbornUnit(patient) ? ["aminoven10"] : [];
}

// Soluvit N or Peditrace for the day, mL: mL/kg × kg, capped at the label's daily
// maximum (CR-SOLUVIT-CAP, CR-PEDITRACE-CAP), before the overfill. A function so
// the caps, which no orderable weight reaches, are tested directly: since
// 2026-11-06 the Calculator no longer shows the mL (Pp: "Hide them all").
function vitaminMlPerDay(stockKey, wtKg) {
  const s = KCMH_STOCK[stockKey];
  return Math.min(s.mlPerKg * wtKg, s.maxMl);
}
// The dead space a new order starts with is the ward's giving set (WARDS
// deadVolMl, design D1), not a rule set: the patient's ward (their bed's, or
// while parked the bed they left), and with no ward the newborn units' 30 mL,
// as every order had before the ward table held it (Quick calc included).
function defaultDeadVolFor(patient) {
  const ward = wardByKey(patientWard(patient));
  if (ward && ward.tpnPending) return 0;   // not known: typed for each order (deadVolPending)
  return ward ? ward.deadVolMl : NEWBORN_DEAD_VOL_ML;
}
// Whether the TPN room still owes this patient's ward its dead space: an order with a bag then needs one typed.
function deadVolPending(patient) {
  const ward = wardByKey(patientWard(patient));
  return !!(ward && ward.tpnPending);
}
// Whether this patient's ward only tries the calculation (WARDS trialOnly), and whether a saved order is such a trial.
// The mark is the order's own, never read from the bed: an order Submitted on NICU stays real after a move to PICU,
// with its bag already at the TPN room, and a trial stays one after a move to NICU until it is Submitted there.
function trialWard(patient) {
  const ward = wardByKey(patientWard(patient));
  return !!(ward && ward.trialOnly);
}
function isTrialOrder(entry) {
  return !!(entry && entry.calcInput && entry.calcInput.trialOrder === true);
}
// A Submitted order the TPN room holds: not a trial, and it has a bag (the room lists TPN routes) or replaced one.
// The same test as gas-backend.gs _isRoomOrder, on the same two fields.
function isRoomOrder(entry) {
  return !!entry && !isDraftEntry(entry) && !isTrialOrder(entry)
    && (/^TPN/.test(String(entry.route || "")) || !!(entry.calcInput && entry.calcInput.replacesTpn === true));
}
// The labels of the wards that start at `ml` of dead space, in table order.
// The calculator's dead-space hint names them ("NICU/SCN starts at 30").
function wardLabelsStartingAt(ml) {
  return WARDS.filter(w => w.deadVolMl === ml).map(w => w.label);
}
// The volume pharmacy prepares, mL/day (sheet G7): delivered plus the dead
// space, rounded UP to the next 10 mL above that sum. The TPN set holds exactly
// 30 mL, so a bag of delivered + 30 left nothing over for the line; the ward's
// nurses asked for a round number with more than 30 mL to spare (Pp, 2026-11-16:
// "ปัดขึ้นเป็นเลขกลมๆหรือเผื่อสายมากกว่า 30 mL", and she chose "next ten,
// always above"). 48 + 30 = 78 → 80, and 110 + 30 = 140 → 150, so a 30 mL dead
// space leaves more than 30 and at most 40 mL. The Factor is still prepared ÷ delivered × weight, so
// every additive is scaled up with the bag and the infant gets the dose ordered.
// No dead space (0 = no overfill) is not rounded, and no volume is no bag.
function preparedVolFor(totalTPN_mL, deadVol_mL) {
  const delivered = Number(totalTPN_mL) || 0, dead = Number(deadVol_mL) || 0;
  if (!(delivered > 0)) return 0;
  if (!(dead > 0)) return delivered;
  const sum = Math.round((delivered + dead) * 100) / 100;   // clear a float tail first
  return Math.floor(sum / 10) * 10 + 10;
}

// The four statuses a session can carry, in the order every picker lists
// them: Edit session's select and the ward list's status chip (Pp,
// 2026-10-28). The server accepts exactly these (VALID_STATUS, gas-backend.gs).
const PATIENT_STATUSES = ["Active", "Discharged", "Transferred", "Expired"];

// The "Indication for PN" dropdown next to Diagnosis, in picker order (Pp,
// 2026-10-28 nutrition meeting; BACKLOG.md § Now). Frontend only as of
// 2026-11-05 — no Patient_Registry column yet, so this and the Liver/Renal
// Dysfunction ticks are lost on reload until the backend ships.
const PN_INDICATIONS = [
  "Short bowel syndrome", "Motility disorder", "Mucosal disease", "Preterm infant",
  "NEC", "Post-surgery", "Feeding intolerance", "For supplementation",
];

// Only a patient still on the unit occupies a bed — a discharged/transferred/
// expired session keeps its `currentBed` in the record (that is where they
// were), but the bed itself is free for the next admission. Same definition
// of "still here" as registry.jsx's isActivePatient, deliberately: if these
// two ever disagree, a bed reads as occupied by someone the registry no
// longer lists, and nothing on screen explains why it can't be picked.
function isOnUnit(p) {
  return !!p && patientStatus(p) === "Active";
}

// Weekly length and head circumference (Pp, 2026-11-16: "ทุกเช้าวันอาทิตย์ตามเวลา
// ประเทศไทย ให้เมื่อเข้าชื่อผู้ป่วย ให้เด้งหน้าไปกรอก HC and length weekly ด้วยเลย").
// On the growth day, Bangkok time, opening a patient goes to the growth page until
// that day's DOL carries both a length and a head circumference. Her answers:
// doctors and nurses both; all of that day from 00:00, not the morning only;
// it can be put off, and then asks again the next time the patient is opened.
// One value is not enough: the page keeps asking until both are there.
// Monday since 2026-11-29 (Pp: "ให้ปรับเป็นบังคับลงวันจันทร์แทน"). The ward measures
// length and HC on Sunday after the round, and Sunday's TPN order is written at
// that round, before the measuring, so every Sunday order was held (ward photo,
// 29 Nov, 09:50). On Monday Sunday's values are 1 day old and count. The prompt
// and the order's gate move together: they are one rule.
// The day the weekly length and HC are asked for: 0 Sunday … 6 Saturday, as getUTCDay.
const GROWTH_WEEKDAY = 1;
function isGrowthDayBangkok(now) {
  // The calendar day in Bangkok (UTC+7, no daylight saving), whatever the
  // device's own time zone is set to.
  const ms = now == null ? Date.now() : (now instanceof Date ? now.getTime() : Number(now));
  return new Date(ms + 7 * 3600e3).getUTCDay() === GROWTH_WEEKDAY;
}
// Which of the two a patient already has on `dol`: a row of patient.lengths /
// patient.hcs, or a weights row carrying l / hc (MeasurementLogger writes those).
function growthOnDol(p, dol) {
  return growthSince(p, Number(dol), Number(dol));
}
// The same, for any DOL from `fromDol` to `toDol`, both included.
function growthSince(p, fromDol, toDol) {
  const on = (rows, pick) => (Array.isArray(rows) ? rows : []).some((r) => {
    if (!r) return false;
    const d = Number(r.dol);
    if (!(d >= fromDol && d <= toDol)) return false;
    const v = pick(r);
    return v != null && v !== "" && Number(v) > 0;
  });
  return {
    length: on(p && p.lengths, (r) => r.v) || on(p && p.weights, (r) => r.l),
    hc: on(p && p.hcs, (r) => r.v) || on(p && p.weights, (r) => r.hc),
  };
}
// A length or HC measured in the 6 days before the growth day is still this week's:
// that day asks for neither, and the next week's does (Pp, 2026-11-22: "ให้วัด
// ทุกวันอาทิตย์ ที่ HC and length ล่าสุดมากกว่า 6 วัน คืออาทิตย์ต่อไป", said of Sunday). So a
// value on DOL today − 6 to today counts, and last week's growth day (7 days old) does
// not. On Monday that takes in Sunday's values, measured after the round. Each of the
// two is judged on its own latest value.
const GROWTH_FRESH_DAYS = 6;
// What is still missing on the growth day, whoever is asking: { dol, missing } with
// missing ["Length"], ["HC"] or both, or null when nothing is due (not that day,
// both measured in the last GROWTH_FRESH_DAYS days, or an infant nobody measures here). weeklyGrowthDue adds the roles;
// the TPN order's gate (calculator.jsx growthMissing) reads this directly.
function weeklyGrowthMissing(p, now) {
  if (!p) return null;
  // A discharged infant is not measured, a test patient is saved nowhere, and
  // a record with no bed in the system is read-only: a save would be refused.
  if (!isOnUnit(p) || isTestSession(p.sessionId) || isReadOnlyOther(p)) return null;
  // Fenton is a preterm chart: a child on another rule set (isNewbornUnit) is
  // not asked weekly, nor is their TPN order held (Vera, 2026-11-22).
  if (!isNewbornUnit(p)) return null;
  if (!isGrowthDayBangkok(now)) return null;
  const dol = liveDol(p);
  const have = growthSince(p, dol - GROWTH_FRESH_DAYS, dol);
  const missing = [!have.length && "Length", !have.hc && "HC"].filter(Boolean);
  return missing.length ? { dol, missing } : null;
}
function weeklyGrowthDue(p, role, now) {
  if (!p || (role !== "doctor" && role !== "nurse")) return false;
  return weeklyGrowthMissing(p, now) !== null;
}
// The weekly length and HC as a gate on the TPN order (Pp, 2026-11-22: "แก้ไขให้หมอ
// ยังต้องไปกรอก HC and length weekly ด้วย ยังไงก็ได้ ถ้าไม่กรอก submit และพิมพ์ ไม่ได้").
// Her answers the same day: the growth-page prompt's day only (Sunday then, Monday
// since 2026-11-29); a reason why the infant cannot be measured unlocks it, kept with
// the order (calcInput.growthSkip) and not printed; only the order dated that day is
// held, so an older order reprinted on that day still prints. True when the order
// dated `orderDate` is held: today is the growth day, orderDate is today, one of
// the two is missing on today's DOL, and `skip` is not a reason given for that DOL.
function growthDayHolds(p, orderDate, skip, now) {
  const m = weeklyGrowthMissing(p, now);
  const today = now == null ? todayLocal() : _BKK_DATE_FMT.format(new Date(now instanceof Date ? now.getTime() : Number(now)));
  if (!m || String(orderDate || "") !== today) return false;
  return !growthSkipCovers(skip, m.dol, today);
}
// A reason counts for the DOL it was given on, or for the day it was given on
// (`day`, YYYY-MM-DD in Bangkok), so a DOB corrected later that day, which
// moves the DOL, does not undo it (Vera, 2026-11-22). A blank reason never counts.
function growthSkipCovers(skip, dol, day) {
  if (!skip || typeof skip !== "object" || String(skip.reason == null ? "" : skip.reason).trim() === "") return false;
  if (Number(skip.dol) === Number(dol)) return true;
  const at = Date.parse(skip.at);
  return !!day && isFinite(at) && _BKK_DATE_FMT.format(new Date(at)) === day;
}
// True when a save the server wrote as a row of its own (res.revised) kept the
// order's number: an I/O-only save, or Current weight corrected with the TPN as it
// was (gas-backend.gs _ioOnlyRevision, _weightOnlyRevision). The ward is then told
// the day was updated, not that a new version was made (Vera, 2026-12-27). A
// backend that does not say which number it stored reads as a new version.
// `replaced` is the row the save replaced, as the ward's log holds it.
function savedSameOrder(replaced, res) {
  const stored = Number(res && res.orderRev);
  if (!(stored > 0) || !replaced) return false;
  return stored === (Number(replaced.calcInput && replaced.calcInput.orderRev) || Number(replaced.revisionNumber) || 1);
}

// Current weight of a submitted order, corrected from the log page (Pp, 2026-12-27:
// "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น"). The order keeps the weight it
// was dosed on (calcInput.tpnWtG), so no figure on it moves and it stays the same
// version; gas-backend.gs _weightFixEntry decides, and this is the same reading
// for the dialog. `closed`: this row cannot be corrected there at all (a draft, a
// row from before tpnWtG or printedFigures, a stored reason for the weight line).
// Otherwise `why` says what is wrong with the weight typed: not a whole number
// of grams, outside TPN_WT_RANGE_G, the weight the order already has, or one
// whose automatic TPN calc. weight (the larger of it and the birth weight) is
// more than TPN_WT_MANUAL_MAX_DIFF from the dosed weight, where the Calculator
// asks for a reason and makes a new version. `heldG` is the dosed weight when
// it is kept as a typed one, 0 when it is the automatic weight anyway.
const WEIGHT_LINE_TITLE = "TPN calc. weight far from automatic";
const WEIGHT_FIX_OPEN = "เปิดใบสั่งใน Calculator แล้วแก้ที่นั่น";
function weightFixCheck(patient, entry, newWtG) {
  const ci = entry && entry.calcInput;
  const closed = (why) => ({ ok: false, closed: true, why });
  if (!entry || entry.carried || !entry.entryId) return closed(`แถวนี้ไม่ใช่ใบสั่ง`);
  if (isDraftEntry(entry)) return closed(`ใบนี้ยังเป็น draft — ใส่น้ำหนักใน Calculator แล้ว Submit`);
  const dosedG = Number(ci && ci.tpnWtG);
  if (!ci || typeof ci !== "object" || !(dosedG > 0) || !ci.printedFigures || typeof ci.printedFigures !== "object") {
    return closed(`ใบสั่งนี้แก้ Current weight ที่หน้า log ไม่ได้ — ${WEIGHT_FIX_OPEN}`);
  }
  const named = ci.critOverride && typeof ci.critOverride === "object" ? ci.critOverride.alerts : null;
  if (named != null && (!Array.isArray(named) || named.includes(WEIGHT_LINE_TITLE))) {
    return closed(`ใบสั่งนี้มีเหตุผลเรื่อง TPN calc. weight ห่างจากน้ำหนักอัตโนมัติ — แก้ Current weight ใน Calculator แล้ว Submit (เป็นฉบับใหม่)`);
  }
  // A birth weight corrected since Submit moves the automatic weight, not the order's
  // (Pp, 2026-12-30), so it does not close the row.
  const bw = Number(patient && patient.bw) || 0;
  const typed = typeof newWtG === "number" ? String(newWtG) : String(newWtG == null ? "" : newWtG).trim();
  if (typed === "") return { ok: false, why: "", dosedG };
  if (!/^\d+$/.test(typed)) return { ok: false, why: `Current weight ต้องเป็นตัวเลขจำนวนเต็ม (g)`, dosedG };
  const wtG = Number(typed);
  const [lo, hi] = TPN_WT_RANGE_G;
  if (wtG < lo || wtG > hi) return { ok: false, why: `Current weight ${wtG} g อยู่นอกช่วง ${lo}–${hi} g — ตรวจว่าพิมพ์ถูกหลัก`, dosedG };
  if (wtG === Number(ci.curWtG) && wtG === Number(entry.weight)) return { ok: false, why: `Current weight เท่าเดิม (${wtG} g) ไม่มีอะไรให้แก้`, dosedG };
  const autoG = bw > 0 && wtG < bw ? bw : wtG;
  if (autoG !== dosedG && Number((Math.abs(dosedG - autoG) / autoG).toPrecision(12)) > TPN_WT_MANUAL_MAX_DIFF) {
    return { ok: false, far: true, dosedG, autoG,
      why: `Current weight ${wtG} g ห่างจาก TPN calc. weight ${dosedG} g เกิน ${TPN_WT_MANUAL_MAX_DIFF * 100}% — เปิดใบสั่งใน Calculator แล้ว Submit (เป็นฉบับใหม่)` };
  }
  return { ok: true, wtG, dosedG, autoG, heldG: autoG !== dosedG ? dosedG : 0 };
}

// What a patient's status reads as, on every screen. A blank status is Active,
// the rule isOnUnit applies, so no chip reads blank or "Active" while the
// list it sits on says otherwise. A cell typed into the sheet by hand
// ("Active ", "discharged") reads as the status it names. Anything else stays
// as typed and is not on the unit: a mistyped "Expird" is not an Active infant
// holding a bed. gas-backend.gs reads a status the same way (_readStatus,
// 2026-10-28) in its sync window, its bed guard and its merge, and refuses to
// store a status that is not one of the four (_normStatus), so Edit session
// asks for one when the stored status is not (registry.jsx). Until then
// "Active " synced and dropped off the ward's list here (Vera, 2026-10-28),
// "active" reached no ward device, and "Expird" came back as Active on save.
function patientStatus(p) {
  const s = String((p && p.status) ?? "").trim();
  if (!s) return "Active";
  return PATIENT_STATUSES.find(k => k.toLowerCase() === s.toLowerCase()) || s;
}

// The two fields a status change writes: `status`, and `statusDate`, the day
// the patient left Active, from which the ward list hides an archived name
// after 7 days. Re-stamped only when the status actually changes, so saving
// the same archived status again does not restart those 7 days. An Active
// record that had no statusDate keeps the exact empty value it came with (""
// from the sheet), not null: under the three-way merge (app.jsx
// handleEditPatient, UP-S1) a phantom "" → null change would blank the
// statusDate another device had just stamped on a discharge. Edit session and
// the status chip both save through this.
//
// A stored status that is not one of the four ("Expird", typed by hand) is a
// typo of a status, not a status of its own: picking the one it meant keeps
// the date already recorded rather than stamping today (Vera, 2026-10-28). For
// Expired that date is the day of death, and today would also restart the
// 7-day archive hide and the server's 30-day sync window.
function statusChange(patient, status, today) {
  const prev = patientStatus(patient);
  const prevKnown = PATIENT_STATUSES.includes(prev);
  const statusDate = status === "Active"
    ? (prev === "Active" && !patient.statusDate ? (patient.statusDate ?? null) : null)
    : ((status !== prev && prevKnown) || !patient.statusDate) ? today : patient.statusDate;
  return { status, statusDate };
}

// Map of bed label → the patient holding it. `excludeSessionId` drops one
// patient from the map, which is what makes "save my own record again"
// different from "move onto someone else's bed": every caller that is
// editing an existing patient passes that patient's own id.
function bedOccupancy(patients, excludeSessionId) {
  const map = new Map();
  (patients || []).forEach(p => {
    if (!isOnUnit(p)) return;
    if (excludeSessionId && String(p.sessionId) === String(excludeSessionId)) return;
    const bed = normalizeBed(p.currentBed);
    if (!bed) return;
    // First writer wins, so a pre-existing double-booking (two rows typed
    // straight into the sheet) names the same patient everywhere it is
    // reported instead of flipping with list order.
    if (!map.has(bed)) map.set(bed, p);
  });
  return map;
}

// The patient already in `bed`, or null. Null for a blank bed: "not yet
// assigned" is not an occupancy, and several unbedded patients are normal.
function bedOccupant(patients, bed, excludeSessionId) {
  const b = normalizeBed(bed);
  if (!b) return null;
  return bedOccupancy(patients, excludeSessionId).get(b) || null;
}

// Who, if anyone, stops `record` being saved on the bed it names. A record
// that is not on the unit claims no bed: a discharged patient keeps their old
// bed label after the bed goes to the next admission, and correcting that
// record must not read as a double-book. Mirrors _bedConflict in gas-backend.gs.
function bedBlocker(patients, record) {
  if (!isOnUnit(record)) return null;
  return bedOccupant(patients, record.currentBed, record.sessionId);
}

// The one message for a bed someone else holds (2026-09-27, single source of
// truth: the modals and App's last check worded it two ways). It says who is in
// it and what to do, because "เตียงไม่ว่าง" alone leaves the user clicking the
// same option again. The server words its own refusal (_bedConflict).
function bedTakenMsg(bed, holder) {
  const who = patientName(holder) || holder.sessionId;
  return `เตียง ${bedLabelOf(bed)} มี ${who} อยู่แล้ว — ต้องย้าย ${who} ออกก่อน (Transfer) จึงจะบันทึกเตียงนี้ได้`;
}

// A patient "parked" mid-move (Praew, 2026-09-23: "ย้ายเตียงแปะไว้ก่อน"): they
// hold no bed right now but have left one, recorded in bedHistory. A swap of
// two occupied beds is park A → move B into A's bed → move A into B's — the
// one-infant-per-bed rule (here and _bedConflict in gas-backend.gs) never
// bends, because a blank bed is not an occupancy.
function lastBed(p) {
  const h = (p && Array.isArray(p.bedHistory)) ? p.bedHistory : [];
  for (let i = h.length - 1; i >= 0; i--) {
    const b = normalizeBed(h[i] && h[i].bed);
    if (b) return b;
  }
  return "";
}
// Only an infant still on the unit is waiting for a bed. One discharged,
// transferred or expired while parked keeps the blank bed and the history,
// and read "รอเตียง" in the warn colour on the archive rows, Switch patient
// and the Dashboard strip (2026-09-27).
function isParked(p) {
  return !!p && isOnUnit(p) && !normalizeBed(p.currentBed) && !!lastBed(p);
}
// One "Previous beds" entry: the bed left, the local day, and the moment.
// `at` makes every move its own entry. gas-backend.gs merges bedHistory
// append-only and skips an incoming entry equal to one it already holds, so
// with only { bed, date } a same-day return — NICU 4 → SCN 1 → NICU 4, then
// park — lost its last hop, and every device then read "รอเตียง · จาก SCN 1"
// on the SCN list (2026-09-27). A dialog makes its hop once and re-sends that
// same hop on a retry, so a retried save still reads as the same move.
function bedHop(bed) {
  return { bed: normalizeBed(bed), date: todayLocal(), at: new Date().toISOString() };
}
// Which ward list a patient belongs on: their bed's ward, or — while parked —
// the ward of the bed they left, so they stay on the list the nurse is
// working from instead of dropping into "อื่นๆ" in the middle of a swap.
function patientWard(p) {
  const bed = normalizeBed(p && p.currentBed);
  if (bed) return wardGroup(bed);
  const last = lastBed(p);
  return last ? wardGroup(last) : "other";
}

// The lowest-numbered free bed in a ward — what the transfer modal
// pre-selects so moving a patient out of NICU lands them on the next running
// SCN number instead of on whatever bed happened to be listed first.
// Returns "" when the ward is full, which callers must treat as "leave the
// current selection alone", never as "unassign the patient".
function nextFreeBed(patients, ward, excludeSessionId) {
  const occupied = bedOccupancy(patients, excludeSessionId);
  return BED_OPTIONS.find(b => bedWard(b) === ward && !occupied.has(b)) || "";
}

// ============================================================
// KCMH Enteral Supplement Formulary
// Source: Chula Pediatric Nutrition Handbook 3rd edition
// ============================================================
const SUPP_DB = {

  // ── Multivitamin drops ──────────────────────────────────────
  MTV_MUNTIVIM: {
    label: "Munti-vim Drop",
    category: "mtv",
    form: "drop", unitVol: 1, unitLabel: "mL",
    dose_default: 1,                  // 1 mL/day (fixed dose)
    vitD_iu_per_ml:  400,
    vitA_iu_per_ml:  2000,
    vitC_mg_per_ml:  40,
    b1_mg_per_ml:    2,
    b2_mg_per_ml:    2,
    b3_mg_per_ml:    15,
    b6_mg_per_ml:    1.8,
    b12_mcg_per_ml:  5,
    ca_mg_per_ml:    5,
    note: "1 mL/day · มี Vit D3 400 IU — นับรวมกับ supplement Vit D ด้วย",
  },

  // ── Phosphate solutions (oral) ──────────────────────────────
  // Phosphate Solution: 5 mL = Na 4.94 mEq + PO4 265 mg (8.55 mmol)
  PO4_PHOSPHATE: {
    label: "Phosphate Solution",
    category: "po4",
    form: "solution", unitVol: 5, unitLabel: "mL",
    po4_mg_per_ml:   53,              // 265 mg / 5 mL
    po4_mmol_per_ml: 265 / 31 / 5,   // ≈ 1.710 mmol/mL
    na_meq_per_ml:   4.94 / 5,       // ≈ 0.988 mEq/mL
    k_meq_per_ml:    0,
    note: "5 mL = PO4 265 mg (8.55 mmol) + Na 4.94 mEq",
  },
  // Neutral Phos: 5 mL = Na 0.475 mEq + K 0.475 mEq + PO4 72 mg (2.32 mmol)
  PO4_NEUTRAL: {
    label: "Neutral Phos Solution",
    category: "po4",
    form: "solution", unitVol: 5, unitLabel: "mL",
    po4_mg_per_ml:   14.4,
    po4_mmol_per_ml: 72 / 31 / 5,    // ≈ 0.465 mmol/mL
    na_meq_per_ml:   0.475 / 5,      // ≈ 0.095 mEq/mL
    k_meq_per_ml:    0.475 / 5,
    note: "5 mL = PO4 72 mg (2.32 mmol) + Na 0.475 mEq + K 0.475 mEq",
  },

  // ── Iron drops ──────────────────────────────────────────────
  // Ferdek Drop: 1 mL = 25 mg elemental Fe (ferric iron complex)
  FE_FERDEK: {
    label: "Ferdek Drop",
    category: "fe",
    form: "drop", unitVol: 1, unitLabel: "mL",
    fe_mg_per_ml:    25,
    note: "25 mg elem Fe/mL · ESPGHAN 2022: 2–3 mg/kg/day · เริ่มอายุ 2–4 สัปดาห์",
  },
  // Ferrokid: 1 mL = 5 mg elemental Fe
  FE_FERROKID: {
    label: "Ferrokid Suspension",
    category: "fe",
    form: "suspension", unitVol: 1, unitLabel: "mL",
    fe_mg_per_ml:    5,
    note: "5 mg elem Fe/mL",
  },

  // ── Calcium oral ─────────────────────────────────────────────
  // CaCO3 350 mg tab: 140 mg elem Ca (7 mEq) per tab
  CA_CACO3_350: {
    label: "CaCO₃ 350 mg",
    category: "ca",
    form: "tab", unitVol: 1, unitLabel: "tab",
    ca_mg_per_unit:  140,             // elemental Ca per tab
    ca_meq_per_unit: 7,
    note: "140 mg elem Ca/tab (7 mEq) · บด + ละลายน้ำให้นม",
  },
  // CaCO3 1000 mg tab: 400 mg elem Ca (20 mEq)
  CA_CACO3_1000: {
    label: "CaCO₃ 1000 mg",
    category: "ca",
    form: "tab", unitVol: 1, unitLabel: "tab",
    ca_mg_per_unit:  400,
    ca_meq_per_unit: 20,
    note: "400 mg elem Ca/tab (20 mEq)",
  },
  // Calcetate 1000 mg: 253 mg elem Ca (12.6 mEq)
  CA_CALCETATE: {
    label: "Calcetate 1000 mg",
    category: "ca",
    form: "tab", unitVol: 1, unitLabel: "tab",
    ca_mg_per_unit:  253,
    ca_meq_per_unit: 12.6,
    note: "253 mg elem Ca/tab (12.6 mEq)",
  },

  // ── Vitamin D drops ──────────────────────────────────────────
  // (Generic — D3 drops vary by brand; user inputs IU/kg/day and concentration)
  VITD_GENERIC: {
    label: "Vitamin D3 drops (generic)",
    category: "vitd",
    form: "drop", unitVol: 1, unitLabel: "drop",
    vitD_iu_per_drop: 400,           // typical Thai market: 400 IU/drop
    note: "ตรวจสอบ concentration ตามยี่ห้อ · เป้าหมาย 400–700 IU/kg/day (ESPGHAN 2022)",
  },
};

// ============================================================
// Patient name (ชื่อ + นามสกุล) and the patient search
// ============================================================
// Pp, 2026-09-25: "ใส่ชื่อ เป็นชื่อ + นามสกุล เอาตัวอักษรไทย สองตัวแรก", then
// "ให้ใส่เป็นชื่อภาษาไทย (ยกเว้นต่างชาติ)", then "ให้ใช้เป็นตัวอักษรเท่านั้น
// ไม่นับสระหรือวรรณยุกต์ เช่น ทองดี ใช้ ทอ, เรยา ใช้ รย". Until then a name was
// ONE box of two characters, the first letter of the first name and of the
// surname ("ปพ"), and the ward reported it as close to unsearchable
// ("ค้นหายากมาก"): one letter of a name matches half the unit. A name is now
// two parts, the first two LETTERS of the first name and of the surname,
// stored in the one `name` column as "รย ทอ" (one space between; Pp's own
// example was "กค จด").
//
// A letter is one of the 44 consonants (พยัญชนะ). Every vowel is dropped —
// before the letter (เ แ โ ใ ไ), after it (ะ า ำ ๅ), above or below it — and
// so is every tone mark and ์. ฤ and ฦ are vowels in Thai grammar although
// Unicode files them among the consonants, so they are dropped too. อ ย ว ห
// are consonants wherever they stand: ทองดี → ทอ, เรยา → รย, สมศรี → สม,
// ใจดี → จด, พัฒนา → พฒ, น้ำฝน → นฝ.
//
// Except a name with fewer than two letters (Pp, 2026-09-27: "ฤดี จะใช้ ฤด …
// ถ้าเกิดขึ้นจริง ให้นับสระเฉพาะชื่อแบบนี้"). There its vowels count too, ฤ and
// ฦ with them, in the order typed, so it still keeps two characters: ฤดี → ฤด,
// ใจ → ใจ, คำ → คำ. Tone marks and ์ never count. Until then such a name could
// not be registered at all: two letters were required, and it has one.
//
// Thai, so every name is typed and searched from one keyboard. The exception
// is a foreign infant (`foreign`): the first two English letters, the first
// capitalised ("John Smith" → "Jo Sm"). Which one a stored name is needs no
// column of its own: its letters say so.
const NAME_PART_CHARS = 2;
// The 44: ก–ร, ล, ว–ฮ (U+0E24 ฤ and U+0E26 ฦ left out).
const THAI_CONSONANTS_RE = /[\u0E01-\u0E23\u0E25\u0E27-\u0E2E]/g;
// A name with fewer than two letters is cut from these instead: the letters,
// ฤ ฦ, and the vowels (ะ–ู, เ–ๅ). None of the marks: ็ ่ ้ ๊ ๋ ์ ํ ๎.
const THAI_SHORT_NAME_RE = /[\u0E01-\u0E2E\u0E30-\u0E39\u0E40-\u0E45]/g;
const HAS_THAI_RE  = /[\u0E00-\u0E7F]/;
const HAS_LATIN_RE = /[A-Za-z]/;
// A word's letters, in order: what a Thai name part is cut from, and what a
// search word is compared by.
function thaiLetters(s) {
  return String(s ?? "").match(THAI_CONSONANTS_RE) || [];
}

// The part of one typed name that is kept. Both patient modals run what is
// typed through this, so a box shows exactly what will be saved, and typing
// on past two letters changes nothing.
function namePart(raw, foreign) {
  const s = String(raw ?? "").normalize("NFC");
  if (foreign) {
    // "José" → "Jo": accents off, then letters only.
    const letters = s.normalize("NFD").replace(/[\u0300-\u036F]/g, "").replace(/[^A-Za-z]/g, "")
      .slice(0, NAME_PART_CHARS);
    return letters.charAt(0).toUpperCase() + letters.slice(1).toLowerCase();
  }
  const letters = thaiLetters(s);
  if (letters.length >= NAME_PART_CHARS) return letters.slice(0, NAME_PART_CHARS).join("");
  // Fewer than two letters: the vowels count as well (ฤดี → ฤด, ใจ → ใจ).
  return (s.match(THAI_SHORT_NAME_RE) || []).slice(0, NAME_PART_CHARS).join("");
}

// Both parts at their full two letters. Registration requires it; an edit
// requires it as soon as anything is typed into either box.
function nameComplete(first, last, foreign) {
  const full = (x) => { const p = namePart(x, foreign); return p === String(x ?? "") && Array.from(p).length === NAME_PART_CHARS; };
  return full(first) && full(last);
}

// The stored form, "ชื่อ นามสกุล".
function composePatientName(first, last, foreign) {
  return `${namePart(first, foreign)} ${namePart(last, foreign)}`.trim();
}

// A stored name back into its two parts, or null when it is not in the
// two-part form: a name registered before 2026-09-25 (the two-letter "ปพ", a
// Latin nickname), a cell typed by hand, a PDPA-erased row. Callers keep such
// a name exactly as it is unless somebody types a new one.
function splitPatientName(name) {
  const m = /^(\S+) (\S+)$/.exec(String(name ?? "").trim());
  if (!m) return null;
  const foreign = !HAS_THAI_RE.test(m[0]);
  return nameComplete(m[1], m[2], foreign) ? { first: m[1], last: m[2], foreign } : null;
}

// The two letters of the `initials` column: the first letter of each part, so
// "สม จด" → "สจ" (ฤด → ด: ฤ is a vowel). A new sessionId began with them until
// 2026-09-27; it is random now (newSessionId, below). For a word that is not a
// stored part (the old two-letter names' search, below) it is the first
// consonant: เพ็ญ → พ.
function nameInitial(part) {
  const s = String(part ?? "");
  const t = thaiLetters(s);
  return t.length ? t[0] : s.charAt(0).toUpperCase();
}
function nameInitials(first, last) {
  return nameInitial(first) + nameInitial(last);
}

// The infant's name as every screen, form and search shows it: the `name`
// column, or the `initials` one for a record from before names were stored, or
// "". The one definition (2026-09-27, single source of truth); each caller adds
// only its own placeholder, "—" or the NeoFeed ID where someone must be named.
function patientName(p) {
  return String((p && (p.name || p.initials)) || "");
}

// ── NeoFeed ID ────────────────────────────────────────────────
// A new infant's sessionId is "NF-" and six random digits (Pp, 2026-09-27:
// "สร้าง ID … มันก็แค่ ID ที่หลังบ้านจะเข้าใจตรงกันเฉยๆ user ไม่ต้องรู้ความหมาย
// แค่บอกว่าเป็น ID เดียวกัน"). Until then it was the initials, the birth weight
// and the twin letter ("สจ-BW900-A"). That put patient data into every order
// copied to LINE, and two unrelated infants with the same initials and weight
// drew the same id, which the server refused with advice nobody could follow.
// The id is the key of every Patient_Registry and Daily_Log row, so an existing
// one never changes: only new registrations get this form. An id that is
// already taken is refused by the server, and handleAddPatient (app.jsx) draws
// another one.
const SESSION_ID_PREFIX = "NF-";
function newSessionId() {
  const c = (typeof globalThis !== "undefined" && globalThis.crypto)
    || (typeof window !== "undefined" && window.crypto);
  let n;
  if (c && typeof c.getRandomValues === "function") {
    const a = new Uint32Array(1);
    // 4294000000 is the largest multiple of 10^6 below 2^32: no modulo bias.
    do { c.getRandomValues(a); } while (a[0] >= 4294000000);
    n = a[0] % 1000000;
  } else {
    n = Math.floor(Math.random() * 1000000);
  }
  return SESSION_ID_PREFIX + String(n).padStart(6, "0");
}

// ── The "อื่นๆ" group is a test area (Pp, 2026-11-14) ──────────
// "อันที่เป็นอื่นๆ ให้ขึ้นเป็น test ระบบ ไม่ให้มี save เข้า backend เลย": a
// patient registered with no bed is a TEST patient. Its id carries TEST-, and
// everything about it (record, orders, I/O, weights) lives in this browser's
// localStorage only; app.jsx never sends a TEST- id to the backend, and its
// writeGAS refuses one if any path ever tries. A test patient cannot move to a
// real bed (Pp's choice the same day): a real infant gets a new session with a
// bed. A record the SERVER already holds with no bed (or a bed typed straight
// into the sheet) still lists under "อื่นๆ", read-only: nothing can be saved
// against it until it is given a real bed, or deleted.
// Closed since 2026-12-23 (Pp): no ทดสอบระบบ tile or tab, no test patient is read or made, and a
// registration needs a bed. True opens it again as it was. The bedless records above are then the only
// ones in "other", under the name ยังไม่ได้เลือกเตียง, and only an admin's sync carries them.
const TEST_AREA_OPEN = false;
const TEST_SESSION_PREFIX = "TEST-";
const TEST_STORE_KEY = "neofeed_test_ward_v1";
function isTestSession(id) { return String(id == null ? "" : id).startsWith(TEST_SESSION_PREFIX); }
function testSessionId() { return TEST_SESSION_PREFIX + newSessionId(); }
function isReadOnlyOther(p) {
  return !!p && !isTestSession(p.sessionId) && patientWard(p) === "other";
}

// ── Search ────────────────────────────────────────────────────
// What two spellings of one name have in common: for comparing, never for
// storing. Tone marks and the other marks from U+0E47 are dropped (they are
// what gets left out or mistyped), ํ+า is ำ, zero-width characters go, Latin
// is lower-cased, and dots and white space become single spaces.
function searchFold(s) {
  return String(s ?? "")
    .normalize("NFC")
    .replace(/\u0E4D\u0E32/g, "\u0E33")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\u0E47-\u0E4E]/g, "")
    .toLowerCase()
    .replace(/[\s.]+/g, " ")
    .trim();
}

// Honorifics a query may begin with when it is copied from the hospital
// record. A query is tried with them and without, so a real name that starts
// the same way (นางนวล) is still found. Longest first, so บุตรนาง wins over บุตร.
const NAME_TITLES = ["เด็กหญิง", "เด็กชาย", "ด.ญ.", "ด.ช.", "บุตรนางสาว", "บุตรนาง", "บุตร",
  "นางสาว", "น.ส.", "นาง", "นาย", "ทารก"].map(searchFold).sort((a, b) => b.length - a.length);
function stripNameTitles(folded) {
  let s = folded;
  for (let again = true; again;) {
    again = false;
    for (const t of NAME_TITLES) {
      if (s.startsWith(t) && s.length > t.length) { s = s.slice(t.length).trim(); again = true; break; }
    }
  }
  return s;
}

// A query typed with the keyboard left in English, read as the Thai keys it
// was meant for: "l;ylfu" is "สวัสดี". Both shift levels of the Kedmanee
// layout, generated from its X11 definition (xkb symbols/th "basic").
const KEDMANEE_EN = "`~1!2@3#4$5%6^7&8*9(0)-_=+qQwWeErRtTyYuUiIoOpP[{]}aAsSdDfFgGhHjJkKlL;:'\"\\|zZxXcCvVbBnNmM,<.>/?";
const KEDMANEE_TH = "_%ๅ+/๑-๒ภ๓ถ๔ุูึ฿ค๕ต๖จ๗ข๘ช๙ๆ๐ไ\"ำฎพฑะธัํี๊รณนฯยญบฐล,ฟฤหฆกฏดโเฌ้็่๋าษสศวซง.ฃฅผ(ป)แฉอฮิฺื์ท?มฒใฬฝฦ";
function qwertyToThai(s) {
  return Array.from(String(s ?? "")).map(c => {
    const i = KEDMANEE_EN.indexOf(c);
    return i < 0 ? c : KEDMANEE_TH[i];
  }).join("");
}

// One folded query against one patient's name.
//   100  the words are the two parts exactly ("รย ทอ")
//    80  every word begins a part, or a part begins the word — so a whole
//        "เรยา" finds "รย", and "ร" finds it too — first name or surname
//    70  the two parts typed together, without the space ("รยทอ")
//    60  a name from before 2026-09-25, matched as it always was: the query
//        anywhere in it, or it at the start of the query
//  45/40/35  such a name that is two Thai letters — the old initials — against
//        the initials of the words typed, so "สมศรี ใจดี" still finds the
//        "สใ" registered last week (both words, the first, the second)
// A Thai word is compared by its letters alone (thaiLetters), exactly as the
// stored part was cut: "ทองดี", "ทอง" and "ทอ" all read ทอ…, whatever vowels
// or tone marks were typed or left out. An English word by its letters.
function nameSearchRank(name, q) {
  const words = q.split(" ").filter(Boolean);
  if (!words.length) return 0;
  const either = (a, b) => a.startsWith(b) || b.startsWith(a);
  const parts = splitPatientName(name);
  if (parts) {
    const key = (w) => parts.foreign ? w.replace(/[^a-z]/g, "") : thaiLetters(w).join("");
    const f = key(searchFold(parts.first)), l = key(searchFold(parts.last));
    const keys = words.map(key).filter(Boolean);
    if (!keys.length) return 0;
    if (keys.every(k => either(k, f) || either(k, l))) {
      return keys.length === 2 && keys[0] === f && keys[1] === l ? 100 : 80;
    }
    return keys.length > 1 && either(keys.join(""), f + l) ? 70 : 0;
  }
  const whole = searchFold(name);
  if (!whole) return 0;
  if (whole.includes(q) || q.startsWith(whole)) return 60;
  if (/^[\u0E01-\u0E2E\u0E40-\u0E44]{2}$/.test(whole)) {
    // Whoever typed the old initials may have written a leading vowel (ใ of
    // ใจดี) or the consonant after it (จ): either counts.
    const starts = (w, letter) => w.charAt(0) === letter || nameInitial(w) === letter;
    if (words.length >= 2) return starts(words[0], whole[0]) && starts(words[1], whole[1]) ? 45 : 0;
    if (starts(words[0], whole[0])) return 40;
    if (starts(words[0], whole[1])) return 35;
  }
  return 0;
}

// A bed: a number is a bed number (50 exact, 30 as its start — "1" is NICU 1
// first, then 10–12); anything else anywhere in the label, 30. A parked
// infant answers to the bed they left, which is what their card shows.
function bedSearchRank(p, q) {
  const bed = (normalizeBed(p.currentBed) || lastBed(p)).toLowerCase();
  if (!bed) return 0;
  if (/^\d+(-\d+)?$/.test(q)) {
    const num = (/\d+(?:-\d+)?$/.exec(bed) || [""])[0];
    return num === q ? 50 : num.startsWith(q) ? 30 : 0;
  }
  const flat = q.replace(/\s+/g, "");
  // "สก 15A" as it reads on screen, or "SK15A" as stored.
  const reads = [bed, bedLabelOf(bed).toLowerCase()].map(b => b.replace(/\s+/g, ""));
  return flat.length >= 2 && reads.some(b => b.includes(flat)) ? 30 : 0;
}

// How well one patient answers the search box: 0 is not at all, and higher is
// a better answer — the name (above), then the bed, then the NeoFeed ID as
// printed on the order form (20), then the diagnosis (10). A query that
// starts with an honorific is also tried without it.
//
// The ID is compared without its hyphens, so "สจ-BW900", "nf-482913" and
// "nf482913" all find theirs. Four or more digits alone are the digits of an
// NF id (482913 finds NF-482913): no bed number is that long.
function idSearchRank(id, v) {
  const flat = v.replace(/[\s-]/g, "");
  const idFlat = id.replace(/[\s-]/g, "");
  if (/^\d+$/.test(flat)) return flat.length >= 4 && idFlat.startsWith(SESSION_ID_PREFIX.replace(/-/g, "").toLowerCase() + flat) ? 20 : 0;
  return flat.length >= 3 && idFlat.startsWith(flat) ? 20 : 0;
}
function patientSearchRank(p, query) {
  const q = searchFold(query);
  if (!q || !p) return 0;
  const bare = stripNameTitles(q);
  const id = searchFold(p.sessionId), dx = searchFold(p.diagnosis);
  let best = 0;
  for (const v of bare && bare !== q ? [q, bare] : [q]) {
    best = Math.max(best,
      nameSearchRank(patientName(p), v),
      bedSearchRank(p, v),
      idSearchRank(id, v),
      v.length >= 2 && dx.includes(v) ? 10 : 0);
  }
  return best;
}

// The search box over a list: the patients that answer `query`, best first,
// ties in the order given (the ward list passes them in bed order). One
// function behind every search box, so no two can disagree. When nothing
// answers and the query has English letters and no Thai, it is read once more
// as typed on the Thai layout; `thai` is then that reading, so the list can
// say what it searched for. It is "" whenever the query was used as typed.
function searchPatients(patients, query) {
  const list = Array.isArray(patients) ? patients : [];
  const run = (q) => list
    .map((p, i) => ({ p, i, r: patientSearchRank(p, q) }))
    .filter(x => x.r > 0)
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .map(x => x.p);
  const text = String(query ?? "");
  const hits = run(text);
  if (hits.length || !HAS_LATIN_RE.test(text) || HAS_THAI_RE.test(text)) return { hits, thai: "" };
  const thai = qwertyToThai(text.trim());
  const thaiHits = run(thai);
  return thaiHits.length ? { hits: thaiHits, thai } : { hits: [], thai: "" };
}

// ============================================================
// Export
// ============================================================
// ── The order's calculation (2026-12-30) ─────────────────────
// Every figure of an order from its inputs. It was the body of the Calculator's
// `calc` memo until 2026-12-30, moved here unchanged so the app and the backend
// run one calculation: tools/order-calc.cjs writes a copy of these functions, and of
// the constants they read, into gas-backend.gs (Apps Script cannot load this file),
// and CI fails when the two differ. After a change here, or to a constant read here,
// run `node tools/order-calc.cjs --write`.
//
// `D` is the table of constants and helpers: window.NEOFEED_DATA in the app, the
// generated copy in the backend. Pure: it reads nothing but its two arguments (and
// roundMl, roundWholeMl and EN_NO_FEED beside it), and changes neither.
// The mL pharmacy draws up from a stock vial: one decimal, half up (Pp,
// 2026-10-27: "ของจริง นับทศนิยม 1 ตำแหน่ง เช่น 1.25 > 1.3 ml"). Every stock
// goes through it, MgSO₄, K₂HPO₄, ZnSO₄ and heparin included (they had 2
// decimals). displayNum clears the float tail before it rounds; toFixed(1)
// read a KCl of 0.35 mL as 0.3, because 0.35 is stored as 0.34999….
const roundMl = (n) => Number(displayNum(n, 1));
// D50W, the amino acid and SWFI are drawn up with large syringes, so their mL
// are whole numbers (TPN unit pharmacists, 2026-11-16: "Dextrose, amino, SWI
// ขอไม่มีทศนิยม เพราะใช้ syringe scale ใหญ่ในการตวง ที่ผ่านมาถ้าได้ทศนิยมจะปัดให้").
// Half up, as displayNum. The order, the screen and the printed doses keep the
// ordered figures; the bag may hold up to half a mL of each stock more or less,
// the tolerance pharmacy used by hand. D50W has two exceptions (see d50wVol).
const roundWholeMl = (n) => Number(displayNum(n, 0));
// What `calc` costs a day's feeds at when they have no composition: nothing
// is fed, or a feed's key is not in EN_DB, which refuses the order (feedUnknown).
const EN_NO_FEED = { kcal: 0, pro: 0, fat: 0, cho: 0, na: 0, k: 0, ca: 0, p: 0, osm: null, lf: false };
// The day's feeds, feed 1 first, each with the mL/day it is given. `oneFeed`:
// a Center Point order, whose packet holds one feed.
function orderFeeds(o, oneFeed) {
  return [
    { key: o.enType, mlPerDay: o.enVol * o.enFreq },
    { key: o.enType2, mlPerDay: oneFeed ? 0 : o.enVol2 * o.enFreq2 },
  ];
}
function computeOrder(D, {
  wtKg, fluidTargetPerKg, otherIV_mL, drug_mL,
  totalTPN_mL, deadVol_mL, dexPct, aaPerKg, aaStockKey, lipidPerKg,
  naCl, naAcet, glycophosP, kCl, k2hpo4, mgPerKg, caPerKg, extraP_mg_kg,
  enFeeds, isMEN, route, inclSoluvit, inclPeditrace, znPerKg, heparinUmL,
}) {
  const S = D.KCMH_STOCK;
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
}
// The totals an order is saved with (Daily_Log's figure columns), not rounded.
function orderTotalsOf(calc) {
  return {
    fluid: calc.totalFluidPerKg, gir: calc.gir,
    pro: calc.proteinKg, kcal: calc.kcalKg, na: calc.naTotalDelivered, k: calc.kTotalDelivered,
    ca: calc.caKg, p: calc.pKg, enVolPerKg: calc.enVolPerKg,
  };
}

window.NEOFEED_DATA = {
  // Enteral formula database, and the HMF dose and Chula p. 10 column BM + HMF
  // is computed from (the Calculator names them in Step 2, NF-12)
  EN_DB, EN_HMF_PROTEIN_G_PER_DOSE, EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN,
  // Step 2's feed and strength pickers, and the two-feed composition
  EN_PRODUCTS, enProductOf, enMixPer100mL, enFeedsUnknown, EN_FEEDS_PER_DAY_MAX,
  // KCMH supplement formulary
  SUPP_DB,
  // Product reference
  AA_PRODUCTS, LIPID_PRODUCTS, ADDITIVE_PRODUCTS,
  // Display-only strength reference. NOT compounding divisors — KCMH_STOCK is
  // the sole authority for those, and this table deliberately lists strengths
  // KCMH does not stock (NaCl 3%, KCl 1 mEq/mL). Renamed so it can't be reached
  // for by mistake alongside KCMH_STOCK; see the warning at its declaration.
  SALT_SOURCES_REFERENCE_ONLY: SALT_SOURCES,
  // Target systems (backward-compatible function API)
  TARGETS, TPN_TARGETS, ENTERAL_TARGETS, EARLY_ACUTE, bornTerm: _bornTerm, isFullEn, fullEnReached, fullEnNeeds, FULL_EN_NEEDS_FRACTION,
  // mg per mmol (Na, K, Ca, P), for a page that converts between them
  EN_MG_PER_MMOL,
  // Comprehensive ESPGHAN reference object (for display panels)
  ESPGHAN_TARGETS,
  // Growth charts
  FENTON_WEIGHT, FENTON_WEIGHT_GROWTH_LMS, FENTON_LENGTH_GROWTH_LMS, FENTON_HC_GROWTH_LMS,
  FENTON_LENGTH_BIRTH_LMS, FENTON_HC_BIRTH_LMS,
  WHO_WEIGHT_LMS, WHO_LENGTH_LMS, WHO_HC_LMS,
  // Patient data (mock — replace with GAS fetch)
  MOCK_PATIENTS, MOCK_DAILY_LOG,
  // Utility functions
  rangeStatus, estimateOsmolarity, calcGIR, girToGPerKg, displayNum,
  // The ONE GIR grading — the Calculator and the Alerts page both call it, so
  // the same saved GIR can never be amber on one screen and red on the other.
  girStatus, gradeNum, GIR_HARD_HI,
  PROTEIN_HARD_HI, LIPID_IV_KCAL_PER_G, caPStatus, LIPID_IV_HARD_HI, K_IV_HARD_HI, NPE_IV_CRIT_LO, OSM_PERIPHERAL_MAX, DEX_PERIPHERAL_MAX_PCT,
  // Step 3's Lipid volume tap: the syringe to a whole mL, the dose from it;
  // both pumps' rates to 0.1 mL/hr and the hours they run; lipid g/kg/h on those
  lipidDoseAtWholeMl, pumpRate, PUMP_MAX_HOURS, lipidGkghAt, lipidRateGrade, tpnOverDelivery, TPN_OVER_NOTE_PCT,
  // The TPN room's sticker figures, computed once and saved with the order
  STICKER_SCHEMA_VERSION, stickerFigures,
  computeOrder, orderFeeds, orderTotalsOf,
  // A tab left open across a release: Submit reloads first (calculator.jsx)
  tabDiffersFromServed,
  // The printed order at up to 115 %, shrunk a step at a time to one A4 page
  PRINT_FIT_STEPS, PRINT_AREA_MM, fitPrintSheet,
  // KCMH pharmacy stock strengths + the sheet's hard safety ceilings
  KCMH_STOCK, MAX_DEXTROSE_G_KG, K_BAG_MEQ_PER_L, kBagLimitsFor, LIPID_GKGH, MAX_ZN_MG_DAY, ZN_BAG_MAX_MG_L, ZN_TERM_DAYS, znTargetFor, znTopUp, TPN_WT_RANGE_G, TPN_WT_MANUAL_MAX_DIFF, TPN_WT_ASK_DIFF, MG_MG_PER_MEQ, MG_MEQ_HABIT_MG, GLYCO_NA_HABIT_MEQ, GLYCO_P_HABIT_MG, MEN_MAX_ML_KG, FULL_EN_ML_KG, NO_TPN_EN_MIN_ML_KG, noTpnEnMinPerKg, NO_TPN_PLAN_GAP_ML_KG,
  TPN_BOTTLE_MAX_ML, VIT_D_MAX_IU_DAY, HEPARIN_USUAL_MAX_U_ML, FIRST_DAYS_LAST_DOL, CAP_NO_P_GRACE_DOL,
  // Newborn units (every ward today): which amino-acid stock, what dead space a new order starts with
  RULE_SETS, ruleSetFor, ruleSetKnown, RULE_SET_TABLES, ruleTablesFor, isNewbornUnit, wardLabelsStartingAt, aaProductsFor, NEWBORN_DEAD_VOL_ML, defaultDeadVolFor, preparedVolFor, vitaminMlPerDay,
  // Provenance — which constants and which frontend produced a printed number.
  // Written to Daily_Log AF/AG and printed on the order form. Bump
  // CONSTANTS_VERSION whenever a value above can move a dose.
  CONSTANTS_VERSION, APP_VERSION, appVersion,
  // Publish-lock rollout flag — see its declaration above.
  ENABLE_PUBLISH_GATE,
  // Staleness decision for the sync banner + the thresholds behind it
  syncFreshness, SYNC_WARN_MS, SYNC_STALE_MS, SYNC_POLL_MS,
  // Live DOL helper. entryDol re-derives a saved log row's DOL from its date
  // instead of trusting the stored (snapshot, goes stale) `dol` column;
  // admissionDol is the admission day's DOL, from the anchor.
  liveDol, dolAtDate, entryDol, admissionDol, daysBetweenDateStr,
  GROWTH_WEEKDAY, isGrowthDayBangkok, growthOnDol, growthSince, GROWTH_FRESH_DAYS, weeklyGrowthDue, weeklyGrowthMissing, growthDayHolds, growthSkipCovers, savedSameOrder, weightFixCheck,
  dobCredible, hasDolAnchor, dobFromAdmission, dobFromAdmitDol,
  // Growth-chart rows follow a corrected anchor (EditPatientModal)
  anchorShiftDays, moveGrowthRows,
  // Admission/birth-date plausibility. Every DOL, PMA and DOL-indexed target
  // is measured from these, and a blank / future / Buddhist-era value used to
  // pin DOL at 1 silently. Both registry modals and dolAtDate check it.
  admissionDateIssue, toChristianEraDateStr, ADMIT_DATE_MIN,
  // Growth velocity, and when it must NOT be graded: before any weight is
  // above birth weight (below it, or only back AT it), and past the Fenton
  // reference at 42 weeks PMA. REGAIN_EXPECTED_BY_DOL (14) splits the
  // not-yet-above case into the expected window and a caution past it.
  growthVelocity, PMA_REFERENCE_MAX, GROWTH_VEL_TARGET, GROWTH_VEL_CRITICAL, REGAIN_EXPECTED_BY_DOL,
  GROWTH_VEL_MIN_DAYS, GROWTH_GAIN_OK_G_DAY, GROWTH_GAIN_OK_FROM_G,
  // The ward table (2026-11-22): every ward, its beds in runs, and a ward by key
  WARDS, WARD_BED_RUNS, wardByKey, bedLabelOf, NEWBORN_LINE, pastNewbornLine, olderChildStop, OLDER_CHILD_MSG,
  OLDER_CHILD_SET, isOlderChild, OLDER_CHILD_NOTICE, OLDER_CHILD_LIMITS, ageYearsMonths, ageLabel, kgToGrams, kgLabel, olderChildFormIssue, olderChildPretermNote, isPdpaErased, withDerivedDob, groupBedRuns, deadVolPending, trialWard, isTrialOrder, isRoomOrder,
  // Canonical bed label ("NICU 1-1"/"NICU-1" → "NICU 1"; iso keeps room-bed),
  // the one bed list, and the one-patient-per-bed occupancy helpers
  normalizeBed, BED_OPTIONS, bedWard, wardGroup, bedOccupancy, bedOccupant, bedBlocker, bedTakenMsg, nextFreeBed,
  lastBed, isParked, patientWard, bedHop,
  // "Still on the unit" — the one definition the bed guard, the Alerts badge
  // and the admin census all read, so a discharged infant cannot hold a bed on
  // one screen, raise an alarm on a second and count as a census on a third.
  isOnUnit,
  // The status list, how a status reads, and what changing it writes — the
  // one source for Edit session, the ward list's status chip and the strip
  PATIENT_STATUSES, patientStatus, statusChange,
  // "Indication for PN" dropdown options, in picker order — one list for
  // New session, Edit session and the printed sheet.
  PN_INDICATIONS,
  // Local (Bangkok) calendar dates — use instead of toISOString().slice(0,10),
  // which yields the UTC date and is a day behind before 07:00 local
  todayLocal, addDaysToDateStr,
  // "What day is it" as a live value — re-renders the caller at midnight
  useTodayLocal,
  // Date coercion + Daily_Log normalization: the sheet can hand back `ts` as a
  // Date object, so never compare a raw entry.ts to a YYYY-MM-DD string
  normalizeDateStr, normalizeLogEntries, normalizeLogMap, entryAskedOf, hasLogOnDate, hasDraftOnDate, draftNeedsWeight, isDraftEntry, orderIsNoTpn, latestOrderIsNoTpn, NO_TPN_ENTRY_EVERY_DAYS, NO_TPN_FEEDS_LOW_TITLE, noTpnEntryDueOn, needsEntryOn, ENTRY_LOCK, entryLockGaps, orderHadTpn, drainEverEntered, orderCancelsTpn, orderPrints, previousFinalEntry, finalEntries,
  // The ward's TPN page (Pp, 2026-11-14 and 2026-11-15): who is listed and the care flags.
  WARD_TPN_RECENT_DAYS, PRETERM_GA_WK, WARD_AA_FLAG, WARD_LIPID_FLAG_DOL, PN_STOP_EN_ML_KG,
  isPretermGa, pnStopEnFor, countedEnPerKg, orderSubmittedAt, wardTpnRow, wardTpnRows,
  GIR_LOW_EN_SHARE_ABOVE, enShareOfFluid, girLowExemptByFeeds,
  savedCalcVersionOf, orderHeldForResubmit, resubmitDue,
  // THE current weight — every screen calls it with the patient's Daily_Log
  // (see currentWeight) — and the joined series it reads.
  currentWeight, weightSeries, carriedMilkRows,
  // A weight merged into weights[] the growth chart's way (the nursing form
  // records its weight through it), and the nursing I/O helpers
  upsertWeight, nursingIntakeMl, nursingRecordOn, normalizeNursingMap,
  // The birth-weight-floor divisor for intake/output mL/kg/day math (see
  // calculator.jsx Step 1); its previous-day weight is currentWeight's
  ioDivisorG, ioTpnWeightOn,
  // GA / PMA helpers (WW.D shorthand)
  gaTotalDays, daysToGA, fmtGA, pmaShort, gaToDecimalWeeks, parseGAInput,
  // Corrected age in days (negative = still preterm)
  correctedAge,
  // Patient name: ชื่อ + นามสกุล, two characters each (Thai; English for a
  // foreign infant), and the one search every search box goes through
  NAME_PART_CHARS, namePart, nameComplete, composePatientName, splitPatientName, nameInitials,
  newSessionId, patientName,
  // The test area ("อื่นๆ", 2026-11-14)
  TEST_AREA_OPEN, TEST_SESSION_PREFIX, TEST_STORE_KEY, isTestSession, testSessionId, isReadOnlyOther,
  searchFold, qwertyToThai, patientSearchRank, searchPatients,
};
