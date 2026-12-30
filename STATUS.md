# NeoFeed — Status

> **How to read this file.** The first entry is what the ward runs now, with the backend's rollback. The frontend
> rolls back to the target its release PR names: for #367 that is release #362 (`1c931cb`), by
> `npx wrangler rollback` or the Worker's Deployments tab (`REFERENCE.md` § Before and after, and rolling back).
> The 📝 entries after it keep the mark they were written with: some already say they are live, and nobody has
> sorted them since. The sections under the entries still carry versions from September 2026 (`@56`,
> `31a4226`); where one disagrees with the first entry, the first entry wins. Older entries, the state block of
> 2026-11-01 and every "How … was verified" section are in `STATUS-HISTORY.md`, moved there word for word on
> 2026-12-23. After a release, the next PR on this repo, beside its own work, writes the new ✅ entry at the top
> and moves the ✅ entry before it, and the entries that release made live, to the top of `STATUS-HISTORY.md`,
> unchanged.

> ✅ **2026-12-29 — Release #387 is live on both hosts (`release-2026-12-29-pr387`, `239b0a0`), with #386; the backend is at `@88`.** The backend went first (`@87` to `@88`, cut from `main` `4600b82`), then the frontend; `verify-release.mjs` had 101 passes and 0 failures on Cloudflare and on GitHub Pages. From a ward of สก., New session opens on the เด็กโต form (Weight at start in kg, Date of birth with the age in years and months, a Ward list of thirteen names, a bed number 1–40), with Newborn beside it; NICU and SCN see what they saw. `calc-compare` between the two releases: 100 made-up newborn orders, 15,409 figures, none different. `CONSTANTS_VERSION` stays 2026-12-25.1. **The switch is still closed:** `PAED_ENABLED` could not be set on the editor's Settings page (read-only past 50 properties), so the server answers a new older child with "ยังไม่เปิดใช้ชุดเกณฑ์เด็กโต" until `openPaedSwitch` (the entry below) has run. `applySkWardsGrant` ran on 2026-12-29: 94 doctor rows changed, and a dry run after it found all 94 holding every ward of สก., สก CVT included. Release #385 (`release-2026-12-27-pr385`, `d2e5d96`, with #384, backend unchanged) went live on 2026-12-27 and had no entry here; its 📝 entry is in `STATUS-HISTORY.md` with this release's. Rollback: frontend `release-2026-12-27-pr385` (`d2e5d96`) first, then backend `@87`; once a child is on `paed`, run `parkOlderChildRows` then `applyParkOlderChildRows` before either. Not tried: a signed-in session on the live app, a registration from a สก. account, a ward phone.

> 📝 **2026-12-30 (4) — `node tools/dev-local.mjs --nursing` shows the nurses' I/O form on made-up infants; without it dev local keeps the form off, as on the live project; branch `pulse/2026-12-30-dev-local-nursing`.** Test tooling only; nothing either host serves changes, nothing to deploy. `CHANGELOG.md` 2026-12-30 (4).

> 📝 **2026-12-30 (2) — A harness scenario that passed is no longer reported as "did not finish (exit 0)" when its output is read late: the shared test boot and the compiled loader wait until their last lines are written; branch `claude/fervent-cannon-m3prbi`.** Test tooling only; nothing either host serves changes, `CONSTANTS_VERSION` stays, nothing to deploy. `CHANGELOG.md` 2026-12-30 (2).

> 📝 **2026-12-30 — Typing Current weight no longer moves TPN calc. weight: an order stays on the weight the last one was dosed on until someone presses for today's, and a submitted order stays on its own when Current weight or birth weight is corrected, keeps its ฉบับ and prints; an infant's first order still follows Current weight; branch `claude/practical-thompson-lvf2ov`, PR #389, frontend and backend, live with a release and a `clasp` deploy.** No limit, dose formula or saved order moves, `CONSTANTS_VERSION` stays (`CR-WT-HOLD`). `CHANGELOG.md` 2026-12-30.

> 📝 **2026-12-29 (2) — The older-child switch is opened and closed by functions run from the editor: `paedSwitch` reads it, `openPaedSwitch` stores `PAED_ENABLED` as `true`, `closePaedSwitch` deletes it. Branch `claude/paed-switch-editor`; backend only, it works once `clasp push` has put it in the editor.** The editor's Project Settings page is read-only once a project holds more than 50 Script Properties, and this one does, so the property could be neither set nor deleted there: the older-child form went live on 2026-12-29 with its switch closed, and the documented off switch could not have been thrown. Each change writes an `Audit_Log` row first, then the property, then reads it back; a second run writes nothing; `doPost` has no action for them. `test/verify-sk-older-child-1229.cjs` § 3s (31 checks), red against the tree before. Each function logs a fixed sentence, never the stored text. No frontend file moves and `CONSTANTS_VERSION` stays. Not done: the functions have not run on the live project.

> 📝 **2026-12-24 (4) — A `QI_WeeklyTotals` tab gives the unit's TPN orders per finished week (infants, orders, after the 14:00 cut-off, revised) and energy and protein per 28 days by day of life, for NICU and SCN together: hidden below 5 infants, small counts blank, and a finished period written once and never rebuilt; branch `claude/qi-weekly-totals`, in use only once Pp runs `clasp push` and then `qiWeeklyTotalsRefresh`, after the DPO's answer on QI use.** Backend only, editor-run, nothing reachable from `doPost`; no figure that is saved, printed or dosed moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-24 (4).

> 📝 **2026-12-23 (2) — The ward page shows only the wards an admin gave the account; ทดสอบระบบ is closed (`TEST_AREA_OPEN`), so New session needs a bed; a "ยังไม่ได้เลือกเตียง" tile appears only when a record has no bed or a bed in no ward; New session offers only the held wards' beds; admins see "สก. ยังไม่เปิดใช้", a label with no ward behind it; branch `claude/paed-floor-2a`, PR #352, live in release #353.** Frontend only; no figure or printed order moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-23 (2).

> 📝 **2026-12-23 — A record whose stored rule set this release does not hold is refused and named, never read as newborn: patient pages show a notice, an admin's edit keeps the stored set, `PAED_ENABLED` (closed unless exactly `true`) guards every set but newborn, and editor-run functions park and unpark those rows before a deeper rollback; branch `claude/paed-floor-2a`, PR #352, live in release #353 and backend `@83`.** No NICU or SCN screen, figure or printed order moves, `CONSTANTS_VERSION` stays; no second set exists yet. `CHANGELOG.md` 2026-12-23.

> 📝 **2026-12-20 (1) — Growth velocity is graded only with time between its two measurements: weight at least 5 days apart (else "shortSpan", no figure, no alert, unless the weight is back below birth weight: then a critical alert, except up to DOL 14 after a rise by DOL 7), length and head at least 7 days (else the readout says so); length faster than 1.3 cm/wk is amber with "ลองวัดซ้ำ", not red (head stays red); branch `fix/growth-velocity-span`, goes live with a release (`CHANGELOG.md` 2026-12-20 (1)).**

> 📝 **2026-12-19 — A No TPN order prints its short sheet ("TPN stopped today") only on the day TPN stopped or when it cancels a same-day TPN order; oral orders alone no longer print and get the ward list's "No TPN — ไม่ต้องพิมพ์" tag (Pp, 2026-12-19); branch `claude/no-tpn-print-two-cases`, live with the release after it.** Frontend only; no printed figure moves, `CONSTANTS_VERSION` stays. BACKLOG records Pp's other answers of the same day. `CHANGELOG.md` 2026-12-19.

> 📝 **2026-12-18 (8) — A sign-in lasts 3 days on the same device (no idle logout, session kept in `localStorage`) and one account has one active device: a later sign-in signs the old device out with "บัญชีนี้เข้าสู่ระบบจากอุปกรณ์อื่นแล้ว"; replaces the 12 h cap and 30-minute idle logout of 2026-09-17; branch `feat/login-3day-single-device`, Pp confirmed the shared-PC trade-off 2026-12-19; KCMH IT review text not yet checked; needs a backend `clasp deploy` and the cleanup trigger at release (`CHANGELOG.md` 2026-12-18 (8)).**

> 📝 **2026-12-18 (6) — Off GitHub, `run_checks --level ci` runs up to three harnesses at once in the sources and compiled passes (`--jobs`, `--jobs 1` for one at a time), the sources pass keeps Babel's output between processes, and calc-compare takes its two snapshots side by side; branch `claude/check-run-speed-2a3554`.** Test tooling only: the same checks run plus one new one, `babel-cache` (sources pass); CI's workflow is unchanged and the cache is off there; nothing either host serves changes. `CHANGELOG.md` 2026-12-18 (6).

> 📝 **2026-12-18 (5) — A Next-by-Next card on the Calculator, the ward's Print order list and Print ทั้งหมด walks a phone user to the ward's HP printer over Wi-Fi Direct (scan the QR on the printer with the camera, then the phone's own print sheet, Paper size A4); branch `claude/print-wifi-direct`, live with the release after it.** Frontend only; no figure, limit or printed-order code moves and `CONSTANTS_VERSION` is unchanged. The printer's password is not in the repo: the QR is made from the ward's sticker by a launcher in Pp's private folder. Not tried on a real printer yet.

> 📝 **2026-12-18 (6) — Drain content is a required box only for an infant who has had a drain entered; for one who has, a small tick "ไม่มี drain วันนี้" answers a day without one (saved as `calcInput.noDrain`, I/O, no new ฉบับ); the Remaining box sits under Step 6, above the alerts; branch `claude/order-screen-1218b`, live with the release after it.** Frontend plus a two-line backend change (`IO_FREE_CALC_KEYS`, `_ioOnlyEntryFrom`) that needs a `clasp deploy` to keep ฉบับ steady; no figure moves.

> 📝 **2026-12-18 (4) — The Calculator's amber alert lines are gone or red, and two pairs of red lines that said one problem twice (lipid dose with lipid rate, K⁺ dose with K⁺ in the bag) are one line each: the "off target" lines that repeated an amber tile, and the K⁺ concentration, lipid-rate, vitamin D and Ca–phosphate cautions, are removed (tiles keep their amber); Amino acid not ordered, MEN above trophic volume, No TPN feeds well below the plan and Heparin above 1 U/mL are red and take a reason at Submit; PR #340, live with the release after it.** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. The ward Alerts page and TPN ทั้งหอ are unchanged. `CHANGELOG.md` 2026-12-18 (4).

> 📝 **2026-12-18 (3) — `PRD.md` § 1 tells the problem the way the ward's QI work does (one TPN order written in two places, the paper order and HIS, by two people), and § 2 lists the TPN room's pharmacists and TPN team as users of the printed order (`role: "pharmacy"`); § 1 also describes how the signed order reaches the TPN room by fax and how the room checks HN, AN and the revision; PR #337, merged into `main` on Praew's instruction.** Docs only; no served file, figure or rule changes, `CONSTANTS_VERSION` stays. No ward figures in the repo. `CHANGELOG.md` 2026-12-18 (3).

> 📝 **2026-12-18 (2) — Questions Q4 (Vitalipid N Infant in SMOF 20 %) and Q16 (osmolarity factors 1.4 Ca, 1 Mg) are answered in the clinical-rules skill, with their sources, and new Q29 is answered too (the Australian Vitalipid N label doses 1 mL/kg/d; Pp keeps NeoFeed's 4); branch `claude/wizardly-leavitt-375919`.** Skill text only; no rule, figure or code moves, `CONSTANTS_VERSION` stays, nothing to deploy. `CHANGELOG.md` 2026-12-18 (2).

> 📝 **2026-12-18 — `FENTON_WEIGHT` equals the official Fenton 2025 v2 size-at-birth cutoff table in all 168 p3/p10/p90/p97 cells, 22–42 wk (37 cells moved 1–4 g); branch `claude/fenton2025-v2-cutoffs-d38d69`, live with the release after it.** Frontend only; the Growth tab's size-at-birth curves move by at most 4 g, nothing printed, saved or dosed moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-18.

> 📝 **2026-12-12 — `QI_SubmitTimes` gains six count columns after `updated_at` (21 wide): admission-day orders timed and after the cut-off, the last Submit without them, and why a Submit crosses midnight (`next_day_revised`, `next_day_late`, `prev_day`); branch `claude/qi-submit-admit-midnight`, live once Pp runs `clasp push` and then `qiSubmitTimesRefresh` once.** Backend only, editor-run; no figure that is saved, printed or dosed moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-12.

> 📝 **2026-12-04 — On a phone the infant's card at the top of a patient page starts collapsed to one line (name, bed, DOL, weight, PMA) and expands on a tap; branch `ccr-da111d3f-4jllqm`, live with the release after it.** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-04 (2).

> 📝 **2026-12-04 — Ward screens, from Pp's two screenshots: TPN ทั้งหอ and the Alerts page raise no low-GIR flag while the order's counted feed is more than half its prescribed fluid; TPN ทั้งหอ says "flag", not "ธง"; on the admin page every census number and top tile opens the list of infants behind it (Critical and Caution with their findings), and a tap on a row opens the infant; branch `ccr-a79835bd-2hz405`, live with the release after it.** Frontend only; no figure that is saved, printed or dosed moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-04.

> 📝 **2026-12-03 — 52 files no test reads are out of this repo (Pp's private folder; `REFERENCE.md` § Architecture and file inventory), neither host publishes the `.jsx` sources, and GitHub Pages publishes only the move to Cloudflare; branch `claude/trim-public-files`, live on the hosts with the release after it.** No served app file, figure or rule changes; `CONSTANTS_VERSION` stays. Until that release `node tools/verify-release.mjs` from `main` fails on the files it now expects to be gone, and on nothing else. `CHANGELOG.md` 2026-12-03.

> 📝 **2026-12-01 (7) — The doctor's TPN order has a dashed 62 × 21 mm box under the name for the HN/AN sticker ("เขียนหรือติดสติกเกอร์"), age and ward where AN was, Peripheral and Central on separate lines, "Factor" after Bag osm and "(GIR … mg/kg/min)" after D50W, "10% MgSO₄" with the mL alone, "K⁺ in bag N mEq/L (KCl + K₂HPO₄)" after KCl, and only five red alerts still ask for a tick before Print (Osmolarity, K⁺ concentration, Lipid rate, TPN weight far from automatic, Glycophos unit): NPE:AA asks for nothing, and nine others ask a reason at Submit only; PR #325, live via release #326 (`release-2026-12-01-pr326`, `5f2d882`; `verify-release` 0 failures on both hosts).** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. The box makes the header about 4.4 mm taller; tighter gaps between the front's blocks pay for it (fullest order 278.3 mm here). The growth chart sheet has the same sticker box. `CHANGELOG.md` 2026-12-01 (7) to (10).

> 📝 **2026-12-01 (5) — The worksheet prints the infant's details (name, ward, AN, date, ID, bw, Factor, DOL) regular, and Prepare vol., the stocks and SWI bold with their "ml"; Glycophos and KCl are indented as on the mock-up; PR #323, live via release #324 (`release-2026-12-01-pr324`).** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-01 (5) and (6).

> 📝 **2026-12-01 (2) — The TPN room's worksheet follows the TPN unit's mock-up: "D50W" and "Ca gluconate", 14 pt bold, the date on the head line, "Prepare vol." first, no tick boxes, SWI and the trace elements in a right column; PR #322, live via release #324 (`release-2026-12-01-pr324`).** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. A worksheet that would overflow its 85 mm (twelve or more stocks on the left, or a long name) prints the left column at 12 pt, then 10.5 pt, before the page refuses it. `CHANGELOG.md` 2026-12-01 (2).

> 📝 **2026-12-01 — `REVIEW.md`: the rules a reviewer checks a NeoFeed diff against, each with an ID and a severity (`block` or `advise`), written for a reviewer from the other model family (VH-13); PR #321, merged 2026-12-01.** Docs only; nothing is served or deployed, and no job runs a cross-family reviewer yet. `CHANGELOG.md` 2026-12-01.

> 📝 **2026-11-29 (2) — The weekly length and HC are asked on Monday, not Sunday: the growth page opens first on Monday, and Monday's TPN order is held until the infant has a length and an HC from the last 6 days (Sunday's after-round values count) or a reason. A Sunday order is no longer held. PR #319, live via release #320 (`release-2026-11-29-pr320`).** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-11-29 (2).

> 📝 **2026-11-29 — Every other yes/no in NeoFeed (delete an order, an I/O row or a session, Expired, a deleted Previous bed, Back on a form, a taken bed, the quick calc's Copy) asks on the page when the phone's browser shows no dialog. PR #318, live via release #320 (`release-2026-11-29-pr320`).** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-11-29.

> 📝 **2026-11-28 (4) — No browser dialog stands between a tap and a TPN order: Print prints inside the tap when the release read is fresh, a throw in Save frees Submit and says so, a save conflict shows a toast near Submit, a look-alike infant is confirmed by a button in the modal, and in-app browsers (LINE, Facebook, Instagram) get a banner with a way out. Live: release #317.** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-11-28 (4) and (5).

> 📝 **2026-11-28 — On iPhone Safari, a Submit with a red line that needs a reason (e.g. "TPN calc. weight far from automatic") showed only "ต้องระบุเหตุผลก่อน" and never opened the reason box, and on the ward's iPhone no `window.prompt` opened at all: a box above Submit now takes the critical-value reason (and Sunday's growth reason), and the prompt, when still used, comes before the release read. Live: release #315, tag `release-2026-11-28-pr315`.** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. Until it is live, Submit such an order from a PC. `CHANGELOG.md` 2026-11-28 and 2026-11-28 (2).

> 📝 **2026-11-27 — The MyBreastmilk push: a time trigger sends MyBM, twice a day, each linked infant's weights and the feeds of the current order, signed, with no sessionId, name or DOB; off until the Script Property `MYBM_PUSH_ENABLED` is `true`: PR #313, merged into `main` on Praew's instruction.** Backend only, no figure moves, `CONSTANTS_VERSION` stays. Switching it on is Pp's, after the DPO's paper and the steps in `REFERENCE.md` § MyBreastmilk push. `CHANGELOG.md` 2026-11-27.

> 📝 **2026-11-25 — The rule set (paediatric-wards group 3, newborn branch only): `ruleSetFor` chooses a patient's rules by age at admission, never by bed or ward, and only the newborn set exists, so every patient is on it; the Calculator's bands, the amino-acid list and the Sunday growth gate read it, the dead-space default reads the ward table, `OLDER_CHILD_WARDS` is gone, and the backend stores the set in Patient_Registry V and refuses an order whose set differs: PR #312, merged 2026-11-25; its frontend is live via release #315, its backend is not deployed (ward `@80`, which checks no rule set).** A new registration needs a date of birth no later than admission. No figure moves; `CONSTANTS_VERSION` stays. Needs a backend deploy on Pp's go-ahead (no migration; REFERENCE.md § Backend). `CHANGELOG.md` 2026-11-25.

> 📝 **2026-11-22 — Sunday's length and HC hold the TPN order: on a Sunday in Bangkok the order dated that day cannot be Submitted or printed until the infant has a length and an HC from the last 6 days, or the doctor gives a reason it cannot be measured (`calcInput.growthSkip`, not printed): PR #304, merged into `main` on Praew's instruction, live via release #305 (`release-2026-11-22-pr305`).** Frontend only, no backend deploy (backend stays `@79`); `CONSTANTS_VERSION` stays `2026-11-20.1`. `CHANGELOG.md` 2026-11-22 (2).

> 📝 **2026-11-22 — One ward table: the wards and beds live in `WARDS` in `data.js`, and the backend and the TPN room page hold generated copies that a blocking check compares (paediatric-wards group 1; no ward added): PR #302, merged into `main` on Praew's instruction, live via release #303 (`release-2026-11-22-pr303`, `dc75721`) with backend `@79`.** Verification is in the comment on #303. NICU, SCN and ทดสอบระบบ read as on `main` `c5b9050` on every screen (`verify-newborn-unmoved-wards.cjs`, dev local), and `calc-compare` finds no difference; `CONSTANTS_VERSION` stays `2026-11-20.1`. `gas-backend.gs` changes too, with the same answers for every bed (`verify-ward-table.cjs` § 2), so its deploy can come before or after the frontend's. `CHANGELOG.md` 2026-11-22.

> 📝 **2026-11-21 — A guideline watch: the skill `neofeed-guideline-watch` checks each cited guideline and label for a newer edition and audits the code the ward is running against its sources; its first run is in `audits/2026-11-21.md`: PR #300, merged into `main` on Praew's instruction.** Production confirmed on 2026-11-21: both hosts serve `release` `373eca8` (`tools/verify-release.mjs`, 0 failures), the rule file matches it (69 rules), and the ward's backend deployment is `@78`, identical to `gas-backend.gs` at `release`. One new question for Pp, Q28 (enteral phosphorus 70 against the source's 68 mg/kg/d); answered 2026-11-22: it stays at 70. No dose file changed. `CHANGELOG.md` 2026-11-21 (2).

> 📝 **2026-11-21 — Phase 2 is written down, not built: `openspec/changes/paediatric-wards/` plans the other children's wards on the ward page, ward-scoped access, a rule set chosen by age, and PN contexts for cholestasis and short bowel; four guideline tables for 1 month to 18 years sit beside it, every row read twice: PR #299, merged into `main` on Praew's instruction.** A plan only: no app code, no dose, nothing to release. Groups 1–3 can start; groups 4–6 wait for Pp's gates in `tasks.md` § 0. `CHANGELOG.md` 2026-11-21.

## Release-branch deploy gate

🟢 **CLOSED 2026-09-12 — both hosts.** Closes the exact gap `AI_SDLC.md` § 5 named — a push to `main` used
to be an unreviewed production deploy on both hosts, backwards from the backend's explicit-
confirmation-before-`clasp deploy` model, and the frontend is where the printed dose is drawn.

🟢 **2026-10-28 — a release PR carries its numbers and its rollback target (NF-05, PR #179).** A
`main → release` PR starts from `.github/PULL_REQUEST_TEMPLATE/release.md`: a release that changes a
calculation shows at least three dev-local cases per changed calculation, before and after, and every
release names the tag and backend version it rolls back to (`REFERENCE.md` § Before and after, and
rolling back). Pp dropped the 48 h pilot the same day, so there is no `pilot` branch, pilot deployment
or extra check. The gate itself is unchanged. Merged into `main` on Pp's instruction, 2026-10-28, with
#174 and #176.

**Done:**
- `release` branch created from `main`'s tip (`89f9ce2`).
- Branch protection on `release`: 1 required approving review (**0 since 2026-09-18**, next
  bullet), stale reviews dismissed on new pushes, `enforce_admins` on (applies to Praew's own pushes
  too, not just an agent's), force-push and deletion blocked. Deploying now means a PR from `main` →
  `release` that passes `harnesses` before merge.
  ⚠️ **Corrected 2026-09-11:** this line used to say "self-approval is expected and fine" — GitHub
  never lets a PR's author approve it, so until 2026-09-18 every `release` PR needed the **other**
  admin (`tasamew`). See `REFERENCE.md` § Frontend.
- 🟡 **2026-09-18 — approval requirement removed, Praew's decision** (so she can merge `release` PRs
  herself). `required_approving_review_count` 1 → 0 via `gh api -X PATCH
  repos/valhalla-health/neofeed/branches/release/protection/required_pull_request_reviews`; a fresh
  read afterwards confirmed a PR is still required, `harnesses` is still required, `enforce_admins`
  is still on, and force-push and deletion are still blocked. **What this gives up:** GitHub cannot
  tell Praew from an agent using her login, so once `harnesses` is green nothing *technical* stops
  anyone with write access — Praew, `tasamew` or an agent — from merging into `release`. Agents still
  merge only on Praew's explicit go-ahead; that is now a rule, not a lock. To restore the second
  reviewer, run the same call with `-F required_approving_review_count=1`. Recorded in PR #78,
  merged into `main` on Praew's instruction.
- **2026-09-11 (3), live now:** the `harnesses` check (`.github/workflows/test.yml`, every
  `verify-*.cjs` + shell identity) is a **required status check on `release`** — verified via
  `gh api` (`app_id 15368`, GitHub Actions). The workflow file itself lands on `main` with PR #59;
  it already runs on that PR's branch, green.
- **2026-09-18 — a flake in `harnesses` fixed (PR #79, test-only, merged into `main` on Praew's instruction, nothing deployed):**
  `verify-review-0917-backend-sync.cjs` § A2 "…with a fresh ts" could fail on unchanged code, and did
  on PR #76's first run (35302157754). The sandbox's `withNow()` pinned `Date.now()` but not the
  argument-less `new Date()` that stamps `ts`, so the assertion needed the real clock to tick between
  two syncs. It now pins both; see `CHANGELOG.md` 2026-09-18 (4).
- GitHub Pages repointed to serve from `release` (`gh api PUT .../pages`, verified: fresh build
  `status: built`, no error, `index.html` still `200` against the live URL).

- **Cloudflare Workers Builds' production branch is now `release`** — changed by Praew in the
  dashboard (Workers & Pages → neofeed → Settings → Build), which is the only place it can be
  changed: no `wrangler` subcommand or public API covers it.

**Verified by the real thing, not by inspection (2026-09-12):** merging PR #59 into `main`
(`891ed2b`) ran a Workers build that reported success **and production did not change** — the live
`data.js` stayed byte-identical to the pre-merge commit (73,033 bytes vs the merged 74,204). That is
exactly the check this section used to ask for: *"push something harmless to `main` only, confirm
Cloudflare does not pick it up."* The other half — *"confirm merging to `release` does"* — is
since satisfied too: merging PR #60 into `release` deployed **both** hosts (a Cloudflare build and a
GitHub Pages deployment on the same commit, both green, both serving the new files). Both directions
of the gate are now demonstrated rather than assumed.

⚠️ **Consequence, and it is the point:** `main` is no longer a deploy of any kind. **Nothing reaches
staff until a `main` → `release` PR passes `harnesses` and is merged.** Until 2026-09-18 it also
needed `tasamew`'s approval, because GitHub forbids self-approval; since then Praew merges it
herself. A merge to `main` that "did nothing" is the gate working.

**Since 2026-09-22 that merge announces itself.** Whoever makes it opens the `main` → `release` PR in the
same session and says "not live yet" in the chat (`REFERENCE.md` § Frontend). PR #87 had sat merged but
unreleased while Praew opened the old app and asked why nothing had changed.

**Rollback:** revert the branch-protection settings and the Pages source via the same `gh api`
calls with the previous values (`branch: main`), or just keep pushing to `main` and drop `release`
— nothing about `main`'s own history or the backend changed.

**2026-09-10 — frontend-only, no backend involved.** Mg's Step 3 row, the printed order form, and
the delivered-dose cross-check now also show mg/kg/d next to the existing mEq/kg/d (display only —
the input, presets and compounding math are unchanged, still mEq-based). `git push` deploys this to
both hosts automatically. Cache-bust: `data.js?v=mg-mgkg-0910`, `calculator.jsx?v=mg-mgkg-0910`,
both HTML shells confirmed byte-identical. See `CHANGELOG.md` 2026-09-10.

2026-09-05 landed a merge of two branches that had diverged without knowing about each other:
Praew's own `ae912c7` (phosphorus target correction, Peditrace dose correction, a session-id
duplicate-entry guard + lock on `logDailyNutrition`, `registerPatient`'s `isNew` flag, and a
previous-log-entry baseline for the day's form) plus PR #55's fixes (`SaltRow` negative-dose
rejection, an `updateWeights` lock, and the night-shift UTC date-fallback bug) — see `CHANGELOG.md`
2026-09-05 for the merge itself, including one real regression the merge introduced and fixed
before it landed (the lock in `logDailyNutrition` had stopped wrapping its own input-validation
throw). A Fenton `FENTON_WEIGHT` data correction (GA 36-41) rode along in the same push.

**`git push` (25bd5a5) deployed the frontend automatically** (`data.js`, `calculator.jsx`, both HTML
shells → Cloudflare Workers + GitHub Pages). **The backend half needed its own step**, confirmed
with Praew first per `CLAUDE.md` (this batch also includes a *behavior change*, not just additive
fixes: Staff role validation now fails closed — a blank/misspelled role that used to be silently
treated as `doctor` is now rejected with a Thai "ยังไม่ได้กำหนดสิทธิ์" error. Praew confirmed all
current Staff rows already carry a valid `admin`/`doctor`/`nurse` role, so this was deployed without
a row-by-row check). Shipped via `clasp push` + `clasp deploy --deploymentId AKfycbz8Nt...` to `@51`.
**Verified, not assumed:** `clasp list-deployments` shows `AKfycbz8Nt...` at `@51`; a fresh
`clasp pull` into a clean scratch dir diffed byte-identical against `gas-backend.gs`; both live
hosts' HTML confirmed serving `data.js?v=fenton-weight-v2-0905` and
`calculator.jsx?v=saltrow-negdose-0905`. The session-id duplicate-guard, both new locks
(`updateWeights`/`logDailyNutrition`), the night-shift date fix, and the fail-closed role check are
now live and protecting production. The two `BACKLOG.md` lines these close (`SaltRow` negative
doses, `updateWeights` lock) can now be marked done.

`@50` is the first clean (non-TEMP-DEBUG) backend deployment since `@47`, and it carries three
things that had been sitting undeployed:

1. **The TEMP-DEBUG revert.** `@48`/`@49` carried login-kickback instrumentation —
   `verifyToken`/`createSession` tracing, a `Debug_Log` sheet writer and `getDebugLogText()`. All of
   it is gone; `verifyToken` and `createSession` are byte-identical to `c0bc74f`, their last
   pre-instrumentation state.
2. **The server-side plausibility guard** (`0004d5c`, committed 2026-08-25) — which had **never been
   deployed at all**. Until `@50`, nothing live stopped an out-of-range value reaching
   `Patient_Registry`/`Daily_Log` via a direct POST.
3. **The provenance columns** — `constantsVersion`/`appVersion` into `Daily_Log` AF–AG.

✅ **The `Debug_Log` sheet tab was deleted by Praew on 2026-08-26**, and it cannot come back:
`_debugLog()` was the only thing that recreated it (`if (!sh) ss.insertSheet("Debug_Log")`), and the
deployed `@50` source contains zero occurrences of it. Its rows held timestamps, staff email
addresses and 6-character session-token tails — no patient data, but personal data, so no copy was
retained.

| | |
|---|---|
| Frontend — primary | Cloudflare Workers static assets → `neofeed.valhalla-health.workers.dev`. Live and verified 2026-08-23 |
| Frontend — legacy | GitHub Pages → `valhalla-health.github.io/neofeed/`. Still live, and still where NICU staff home-screen installs point |
| Frontend deploy | **Merging into `release` deploys both** (since 2026-09-12). Cloudflare Workers Builds' production branch is `release`; GitHub Pages serves `release`. A push or merge to `main` deploys **nothing** — it only runs a preview build. See § Release-branch deploy gate |
| Backend | GAS deployment `AKfycbz8Nt…` at **`@56`** = `gas-backend.gs` at `7efbb3b` (PR #84, with #86 folded in), live since 2026-09-22 16:34:59 ICT. Previous: `@55` (PR #73, the 2026-09-17 review, cut 2026-09-18 08:42 ICT) |
| Clasp mirror | `~/nicu-tools/neofeed/รหัส.js` committed as `9027d7e` at the `@56` deploy, copied from `7efbb3b:gas-backend.gs` with `git show` (LF); `clasp pull --versionNumber 56` was byte-identical to that file. See "How the 2026-09-22 backend deploy was verified". Not re-checked since |
| Deploy identity | Backend: `peeraporn.po@chula.ac.th` via `clasp` (`executeAs: USER_DEPLOYING`, so a different account switches the live app's identity) — confirmed via `clasp show-authorized-user` before deploying, not assumed. Frontend hosting: Cloudflare account `praew.tvl@gmail.com` — **a different identity from the backend**, unsettled on purpose |
| Migrations | 🟡 **`Daily_Log` AH–AL: no action required, one cosmetic step outstanding** — same shape as AF/AG. Both write paths widen the grid on demand, so the columns appear on the first save/publish — no manual migration needed. `applyLogHeaderColumns()` would add the header *labels*, which are cosmetic (the columns are read and written by index). It runs as the signed-in user from the editor and may raise an OAuth consent, **so it is Praew's to run, not an agent's** |
| Cache-bust | Since 2026-09-18 (`dfeb15b`) every `?v=` token is a **content hash** written by `tools/build.mjs`. Live (`31a4226`): `boot.js?v=f48894ce64`, `data.js?v=58afe2bc87`, and in `compiled/` `icons.js?v=5464aa237e`, `calculator.js?v=6f6abad0a9`, `fenton.js?v=c91a2f185b`, `registry.js?v=35cab6c51d`, `log.js?v=64bbb28f8d`, `app.js?v=b6665f4660`. So a row saved on this frontend stamps `appVersion` (column AG) `b=f48894ce64;d=58afe2bc87;i=5464aa237e;c=6f6abad0a9;f=c91a2f185b;r=35cab6c51d;l=64bbb28f8d;a=b6665f4660`. The `vendor/` React files carry their version in the file name instead. `tools/verify-release.mjs` checks every token against its served file on both hosts |

## GitHub repository security settings

🟢 **2026-09-11 (3):** secret scanning and push protection **enabled** (they were off on this public
repo, which already had one leaked-identifier incident — see `BACKLOG.md` § Standing guardrails);
wiki disabled (unused). Verified via `gh api repos/valhalla-health/neofeed`.

## What Cloudflare does not serve

`.assetsignore` restricts Cloudflare to the 18 files the app actually loads. Verified
cache-busted on 2026-08-23: `gas-backend.gs`, `gas-backend.gs.js`, `SECURITY_CHECKLIST.md`,
`CODE_REVIEW_*.md`, `HANDOFF.md`, `PRD.md`, `STATUS.md`, `NeoFeed.html`, `test/`, `docs/`,
`graphify-out/` and `.git/` all return **404** there. `.gitleaks.toml` was missed from this list
until 2026-09-11 (`5cc98e1`) — confirmed serving `200` before that fix, `404` after (Cloudflare
redeployed, checked against the live URL, not `wrangler dev`). No real secrets were in it (rules
and a description of the already-known Spreadsheet-ID incident, not credential values), but it's
the same "internal tooling, not public" category as everything else here.

🟢 **GitHub Pages closed 2026-09-11 (`5bfdb70`), without retiring Pages or going private.**
Legacy Pages runs Jekyll (no `.nojekyll`), which was never told what to exclude. Added
`_config.yml` with an `exclude:` list mirroring `.assetsignore`'s allow-list exactly
(`*.md`, `gas-backend.gs`, `docs/`, `test/`, `NeoFeed.html`, `wrangler.jsonc`; dotfiles were
already skipped by Jekyll's own default). Verified against the live URL after the Pages rebuild
completed (`gh api .../pages/builds/latest` → `status: built`, no error): `gas-backend.gs`,
`SECURITY_CHECKLIST.md`, both `CODE_REVIEW_*.md` files, `HANDOFF.md`, `PRD.md`, `STATUS.md`,
`BACKLOG.md`, `REFERENCE.md`, `AI_SDLC.md`, `NeoFeed.html`, `wrangler.jsonc` and everything under
`docs/` and `test/` now all return **404**. The app itself still loads correctly — `index.html`,
`data.js`, `manifest.json`, `moved.html` and all six `.jsx` modules still return `200`, confirmed
same session. This closes the `BACKLOG.md` § Now item's file-exposure half; the app-entry-point
half was already closed by the redirect stub below.

## Response headers (Cloudflare only)

🟢 **2026-09-18 (`dfeb15b`): `script-src` is now `'self' https://accounts.google.com`** — no
`'unsafe-inline'`, no `'unsafe-eval'`, no unpkg — checked in the header Cloudflare serves. The build
step removed the reason for all three. Where the older paragraphs below say `script-src` still
carries them, they describe the policy before this release.

🟢 **Live on Cloudflare since `30dbff7`, pushed and verified 2026-08-23.** `_headers` adds a CSP
plus `X-Frame-Options`, `Referrer-Policy`, `X-Content-Type-Options`, `Cross-Origin-Opener-Policy`,
`Permissions-Policy` and HSTS. It applies **to Cloudflare only** — GitHub Pages has no `_headers`
support, so the legacy host stays unprotected regardless. `/_headers` itself 404s on Cloudflare
(confirmed both pre-push via `wrangler dev` and post-push against the live URL), so it needs no
`.assetsignore` entry.

Confirmed via a fresh cache-busted request against `neofeed.valhalla-health.workers.dev` after the
push: all seven headers present, exact values as written. The CSP was built from a static audit of
every external origin the app's own files reference — `unpkg.com`, `accounts.google.com`,
`fonts.googleapis.com`, `fonts.gstatic.com`, `script.google.com`, `*.googleusercontent.com`, one
`data:` SVG in `tweaks-panel.jsx`. `script-src` still carries `'unsafe-inline' 'unsafe-eval'`,
unavoidable without a build step since `@babel/standalone` compiles the `.jsx` modules
client-side.

🟡 **Exercised in a real browser 2026-09-11 — one violation found:** loading the live login page
logged *"Loading the stylesheet 'https://accounts.google.com/gsi/style' violates … style-src"*.
The Sign-In button still renders (it lives in Google's iframe), so nothing is broken for staff;
the fix (add that URL to `style-src`) is in PR #59, **not yet live**. The paragraph below is the
pre-2026-09-11 note, kept for history.

~~Gap not yet closed~~ — the CSP has been confirmed served correctly, but not yet exercised
against a real page load with the browser console open — Claude in Chrome was unreachable both
when this was written and when it was verified live. No CSP violation has actually been observed
or ruled out in a real browser. Low risk (the CSP was derived from an exhaustive static audit, and
`_headers` alone reverts in one commit with no backend involvement), but load the live app once
with dev tools open before treating this as fully closed.

`wrangler.jsonc` was served on Cloudflare until `.assetsignore` listed it on 2026-12-03 (the note here said it
could not be hidden). It holds no secrets.

## What has been exercised by a real human

**Real login + real save on `@55`: reported working by Praew on 2026-09-18**, with the live
`sync-poll-0916` client, minutes after the switch. It is the first human use of the 2026-09-17
backend (auth hardening, column guard, row re-check, sync cache). Which save path it exercised was
not recorded.

**Real login: reported working by Praew on 2026-08-23**, on the Cloudflare host, after
`https://neofeed.valhalla-health.workers.dev` was added as an Authorized JavaScript origin on
OAuth client `750019806043-imunne8n…`. That exercised GIS → `verifyToken` → Sheet end to end,
outside a stub — **against `@47`**. `verifyToken` is byte-identical again at `@50`, so that
evidence still applies to the auth path.

**Never exercised by a human, at any version:** a real Delete; a real save landing in `Daily_Log`
AF–AG; `CacheService` eviction; `LockService` contention. The harnesses model none of the last two.
The `@47` verification steps themselves are not repeated here — `CHANGELOG.md` holds them, and this
file's job is what is live now, not how a superseded version got there.

## GitHub Pages retirement

🟢 **Live since `30dbff7`, pushed 2026-08-23 — this is the real staff cutover, already in effect.**
Partial progress on the `BACKLOG.md` § Now item about `gas-backend.gs` and the `CODE_REVIEW_*.md`
files being publicly served from `valhalla-health.github.io/neofeed/` — this closes the *app*
exposure, not the *file* exposure. See below for what's still open.

**Mechanism:** a hostname guard, first script in `<head>` of both `index.html` and `NeoFeed.html`
(kept byte-identical, per `NeoFeed/CLAUDE.md`) — `if (location.hostname ===
"valhalla-health.github.io") location.replace("moved.html")`. `moved.html`: a self-contained Thai
"moved" page (no external font/CDN dependency) with a button to
`neofeed.valhalla-health.workers.dev`.

**Since 2026-09-18 (`dfeb15b`) the guard lives in `boot.js`**, still the first script in `<head>`,
because the shells may no longer carry inline script. It now also strips a trailing dot from the
hostname and clears old `neofeed_*` storage on that shared origin before redirecting (`CHANGELOG.md`
2026-09-17 § 4). `boot.js` is served byte-identical on GitHub Pages; the redirect itself has not been
watched in a browser since the move.

**Verified against the real URLs after the push**, not just `wrangler dev`: `valhalla-health.
github.io/neofeed/` now serves the guard script (confirmed present in the HTML via `curl`);
`moved.html` there returns `200` with the correct button target; `neofeed.valhalla-health.
workers.dev` is untouched — guard present in the HTML but inert there, real app still loads,
headers still correct.

✅ **Observed in a real browser 2026-09-11:** opening `valhalla-health.github.io/neofeed/` landed on
the Thai "NeoFeed ย้ายที่อยู่แล้ว" page with the button to the Cloudflare host. The paragraph below is
the pre-2026-09-11 note, kept for history.

~~Still not closed~~ — `curl` confirms the guard *script is served*, not that it *executes and
redirects* — `curl` doesn't run JavaScript. Nobody has opened `valhalla-health.github.io/neofeed/`
in an actual browser since this shipped and watched it bounce to `moved.html`. The logic was
checked in Node (string-match doesn't false-positive on lookalikes) and the mechanism is placed
correctly (first script in `<head>`, before any resource fetch), but that is inference, not
observation. Do this check in a real browser before telling staff it's live.

**File exposure closed separately, 2026-09-11 (`5bfdb70`):** the guard above protects the app
entry point (`/`), not arbitrary file paths — `gas-backend.gs`, `SECURITY_CHECKLIST.md` and both
`CODE_REVIEW_*.md` files stayed fetchable after this push, `200`, until the `_config.yml` Jekyll
exclude shipped. See "What Cloudflare does not serve" above for the full verification. The
staff-announcement → 2-week-window → repo-private sequence originally planned for this is no
longer required to close the item; going private remains a separate, larger decision Praew can
still make later for other reasons, but is not blocking on this exposure anymore.

**Rollback:** revert `30dbff7`. No backend involvement.

---

**This file has exactly one job: what is live right now.** Updating it is part of the definition of
done for a deploy — same commit, not "later". It went stale twice when it lived inside `HANDOFF.md`,
and `NeoFeed/CLAUDE.md` was found on 2026-08-21 still claiming `@45`, four days out of date, which
is why that file no longer restates a version at all. Anything that is not current deployment state
belongs in `BACKLOG.md`, `PRD.md`, `AI_SDLC.md`, `REFERENCE.md` or `CHANGELOG.md`.
