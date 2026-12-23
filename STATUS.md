# NeoFeed — Status

> ✅ **2026-12-23 (3) — Backend `@83` is the ward deployment (from `main` at `cadeca7`, PR #352), and release #353 is live on both hosts (`release-2026-12-23-pr353`, `1d7c1a2`).** Checked after the switch: `tools/check-deployments.mjs` reads production at `@83`, `verify-release.mjs` had 0 failures. `PAED_ENABLED` is unset, so every infant stays on the newborn set. Not tried: a signed-in order on `@83`. Rollback: `@82`. Deploy with `clasp --user chula` (`REFERENCE.md`). Open: the `purgeSessionRecords` trigger (`BACKLOG.md`). `CHANGELOG.md` 2026-12-23 (3).

> 📝 **2026-12-23 (4) — Step 3's amino-acid field and the copied order text read "10% Amino acid" instead of the trade name Aminoven; the printed order, the TPN room's page and Center Point keep the product name; branch `claude/vibrant-knuth-m2gd74`, live with the release after it.** Frontend only; no figure moves, `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-12-23 (4).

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

> ✅ **2026-11-24 — Ward-scoped access (paediatric-wards group 2): a doctor or nurse reads and changes only the infants of the wards their Staff row holds, enforced in `gas-backend.gs`; an admin sets each account's wards on the Admin page: PR #310, merged into `main` on Praew's instruction; live.** Backend `@80` after the migration in REFERENCE.md § Backend; frontend released in PR #311 (`release` `cbc8339`, `verify-release` 0 failures on both hosts). Pp signed in on `@80` at 08:05 ICT 2026-11-25 and saw every infant ("เห็นครบ"). No figure moved; `CONSTANTS_VERSION` stayed. `CHANGELOG.md` 2026-11-24 (4) and (5).

> ✅ **2026-11-24 — A day ticked "No TPN" with Other IV above 0 no longer asks why the feeds are under 80 mL/kg/d, and no longer warns "ลืมสั่ง TPN หรือเปล่า?" (Pp: "เค้ายังกินไม่ได้ ไม่ต้อง alarm"); a blue line names the Other IV instead, and the ward list asks for such an infant every day: PR #307; live since release PR #309 (`7c732d3`, `verify-release` 0 failures).** Frontend only; `CONSTANTS_VERSION` stays. `CHANGELOG.md` 2026-11-24 (2).

> ✅ **2026-11-24 — Step 2 offers donor breast milk (pooled, pasteurised; Mansen 2026 Table 1: true protein 0.8 g, 59 kcal per 100 mL): PR #308, merged into `main` on Praew's instruction; live since release PR #309 (`7c732d3`, tag `release-2026-11-24-pr309`, `verify-release` 0 failures).** Frontend only; `CONSTANTS_VERSION` 2026-11-24.2; Center Point's label map gains `DONOR_BM` in its PR #41, with #306's labels. `CHANGELOG.md` 2026-11-24 (3).

> ✅ **2026-11-24 — Step 2 offers Nutramigen LGG (20 kcal/oz) and Hi-Q Pepti Gastro (20, 22, 24, 27) from the Chula handbook, Tables 13 and 14, and lactose-free formula at 20, 22, 24, 26, 27, 30, 35 and 40 kcal/oz: PR #306, merged into `main` on Praew's instruction; live since release PR #309 (`7c732d3`).** Frontend only; `CONSTANTS_VERSION` 2026-11-20.1 → 2026-11-24.1; Center Point's label map: its PR #41. `CHANGELOG.md` 2026-11-24.

> 📝 **2026-11-22 — Sunday's length and HC hold the TPN order: on a Sunday in Bangkok the order dated that day cannot be Submitted or printed until the infant has a length and an HC from the last 6 days, or the doctor gives a reason it cannot be measured (`calcInput.growthSkip`, not printed): PR #304, merged into `main` on Praew's instruction, live via release #305 (`release-2026-11-22-pr305`).** Frontend only, no backend deploy (backend stays `@79`); `CONSTANTS_VERSION` stays `2026-11-20.1`. `CHANGELOG.md` 2026-11-22 (2).

> 📝 **2026-11-22 — One ward table: the wards and beds live in `WARDS` in `data.js`, and the backend and the TPN room page hold generated copies that a blocking check compares (paediatric-wards group 1; no ward added): PR #302, merged into `main` on Praew's instruction, live via release #303 (`release-2026-11-22-pr303`, `dc75721`) with backend `@79`.** Verification is in the comment on #303. NICU, SCN and ทดสอบระบบ read as on `main` `c5b9050` on every screen (`verify-newborn-unmoved-wards.cjs`, dev local), and `calc-compare` finds no difference; `CONSTANTS_VERSION` stays `2026-11-20.1`. `gas-backend.gs` changes too, with the same answers for every bed (`verify-ward-table.cjs` § 2), so its deploy can come before or after the frontend's. `CHANGELOG.md` 2026-11-22.

> 📝 **2026-11-21 — A guideline watch: the skill `neofeed-guideline-watch` checks each cited guideline and label for a newer edition and audits the code the ward is running against its sources; its first run is in `audits/2026-11-21.md`: PR #300, merged into `main` on Praew's instruction.** Production confirmed on 2026-11-21: both hosts serve `release` `373eca8` (`tools/verify-release.mjs`, 0 failures), the rule file matches it (69 rules), and the ward's backend deployment is `@78`, identical to `gas-backend.gs` at `release`. One new question for Pp, Q28 (enteral phosphorus 70 against the source's 68 mg/kg/d); answered 2026-11-22: it stays at 70. No dose file changed. `CHANGELOG.md` 2026-11-21 (2).
>
> 📝 **2026-11-21 — Phase 2 is written down, not built: `openspec/changes/paediatric-wards/` plans the other children's wards on the ward page, ward-scoped access, a rule set chosen by age, and PN contexts for cholestasis and short bowel; four guideline tables for 1 month to 18 years sit beside it, every row read twice: PR #299, merged into `main` on Praew's instruction.** A plan only: no app code, no dose, nothing to release. Groups 1–3 can start; groups 4–6 wait for Pp's gates in `tasks.md` § 0. `CHANGELOG.md` 2026-11-21.
>
> ✅ **2026-11-20 — The backend cuts a patient's name to two letters of each part ("สม จด"), as the registration form has since 2026-09-25: PR #297, merged into `main` on Praew's instruction; live in backend `@78`.** Seen on 2026-11-21: `clasp list-deployments` shows the ward's deployment at `@78` ("main 2c54f26, PR #297"), and `clasp pull --versionNumber 78` equals `gas-backend.gs` at `main`. This line said "backend deploy needed" until then; who deployed and when is not recorded here. (`CHANGELOG.md` 2026-11-20 (3)).
>
> ✅ **2026-11-20 — Pp's answers to Q5, Q7, Q12–Q15 and Q18 (Na and K from DOL 8 by Jochum Table 3, the term row from PMA 37 weeks above 1,500 g, fluid by Fanaroff Table 96.1 with the default plan at the band's lower end, Ca:P 1.0–1.3 on the TPN bag on DOL 1–7, DOL-1 lipid 1.0–2.0 g/kg/d, one feed at most 8 a day): PR #296, merged into `main` on Praew's instruction; live via release #298 (`373eca8`).** Seen on 2026-11-21: `release` equals `main`, and `tools/verify-release.mjs` passes on both hosts at `373eca8`. `CONSTANTS_VERSION` is `2026-11-20.1`: every order saved before it is held for a re-Submit before it reprints (`CHANGELOG.md` 2026-11-20 (2)).
>
> ✅ **2026-11-20 — The code review's six HIGH findings are live: a re-dosed order asks the critical reason again; Print holds on a tab behind the release and on an order revised or deleted on another device; deletePatient's second yes counts every submitted order; a nurse or doctor writes only to records on the ward's list; a value exactly at a limit (GIR 12, protein 4.5, energy 160, zinc 5) is no longer critical: PR #294, frontend via release #295 (`release-2026-11-20-pr295`, `c135539`; `verify-release` 0 failures on both hosts), then backend `@77` (H4, H5) on Pp's word ("deploy backend").** `@77` was cut from `main` `8f52e92`, and `clasp pull --versionNumber 77` equals it; `check-deployments` showed exactly two before and after. `CONSTANTS_VERSION` stays `2026-11-18.1` (Pp: "คงไว้"), so no saved order is held by this release. Rollback: backend `clasp update-deployment -V 76 AKfycbz8…` first, then the frontend to `release-2026-11-19-pr293` (`1755f16`) (records on #294 and #295; `CHANGELOG.md` 2026-11-19 (2)).
>
> ✅ **2026-11-19 — Pp's answers to seven clinical-rules questions (PR #291: IV lipid counts 10 kcal/g, the GIR amber floor is 2.5 for every infant, a Ca:P of exactly 1.7 is in range, the 0.13 g/kg/h lipid amber is gone, enteral targets start at 120 mL/kg/d or 75 % of enteral needs, a whole-mL lipid tap above 4.0 g/kg/d rounds down) and the TPN unit's sticker requests (PR #292: SCN prints `9B1(SCN)`, zero-mL stocks leave the worksheet, the AN and NeoFeed ID on every part, "K⁺ in bag N mEq/L" on the order's front) are live via release #293 (`release-2026-11-19-pr293`, `1755f16`; `verify-release` 0 failures on both hosts), then backend `@76`.** `CONSTANTS_VERSION` `2026-11-16.1` → `2026-11-18.1`: every order saved before 19 Nov is held for a re-Submit before it reprints, and `@76`'s `MIN_SUBMIT_CONSTANTS_VERSION` asks a tab still on the old constants to reload before Submit. `@76` also carries #286's `QI_SubmitTimes` code. Rollback: backend `-V 75` first, then the frontend to `release-2026-11-18-pr289` (`2b45c7e`) (record on #293; `CHANGELOG.md` 2026-11-18 (6), 2026-11-19 (1)).
>
> ✅ **2026-11-18 — Sheet backup switched on, on Pp's word ("ทำตอนนี้เลย"): PR #267's code in backend `@75`, set up from the editor as `peeraporn.po@chula.ac.th`. `setupSheetBackups` made the 14 books (lock held 19 s); the first `sheetRestoreDrill` copied 7 tabs, 7598 rows, 0 differing cells, `restorable: true` (lock held 25 s); trigger `backupSheetNightly`, day timer 2am to 3am, failure mail immediately; `sheetBackupStatus` at 06:32 ICT: `ok true`, 1 good backup.** Until this morning no backup had ever run: the project had no trigger at all. Still open: the real-restore rehearsal, the DPO's retention answer and the same-account risk (`BACKLOG.md`; `REFERENCE.md` § Sheet backup and restore drill; `CHANGELOG.md` 2026-11-18 (7)).
>
> ✅ **2026-11-18 — QI: a `QI_SubmitTimes` tab, rebuilt every night from `Daily_Log`, gives each day's first, last and median TPN Submit for the whole unit and each ward, orders after the 14:00 cut-off, revised and after midnight; no patient field, editor and trigger only: PR #286, merged into `main` on Praew's instruction, set up on Pp's word ("ช่วยทำ clasp push กับตั้ง trigger ให้หน่อย").** Backend only, not reachable from the web app. `clasp push` at 06:14 ICT as `peeraporn.po@chula.ac.th` from `main` at `d8eac99`: HEAD was `@75`'s source (`e1d99cd`), so the push added this tab's code alone, and the ward deployment stayed `@75` (the code reached the ward deployment in `@76`, 2026-11-19). First Run ▸ `qiSubmitTimesRefresh` at 06:18: 57 rows (30 Oct to 17 Nov), 212 submitted TPN orders. Trigger `qiSubmitTimesNightly`, day timer 1am to 2am, failure mail immediately. Release #289 carried it but serves none of it. Check the first nightly run in Executions on 2026-11-19 (`REFERENCE.md` § QI: submit times; `CHANGELOG.md` 2026-11-18 (3), (4), (7)).
>
> ✅ **2026-11-15, fixed 2026-11-18 — "TPN ทั้งหอ": one page per ward lists the Active infants on TPN or off it for at most 14 days, with the latest order's AA, lipid, GIR and EN, its Submit time and care flags (AA and lipid in preterm infants, a No TPN order counted as AA 0; GIR; PN still ordered at NICE's EN line; No TPN); no QI figure: PR #285, live via release #289 (`release-2026-11-18-pr289`, `2b45c7e`; `verify-release` 0 failures on both hosts, comment on #289).** Frontend only; nothing printed or dosed moves, `CONSTANTS_VERSION` stays `2026-11-16.1`; `calc-compare` from release #288 to #289's tree: no difference in 18673 figures. Backend unchanged, ward `@75`. Rollback: the frontend to `release-2026-11-18-pr288` (`35cfafc`) (`CHANGELOG.md` 2026-11-15 (3), 2026-11-18 (1), (2), (5)).
>
> ✅ **2026-11-17 — A second maintainer's setup: `docs/MAINTAINER_SETUP.md` (Thai, Windows and Mac) and `tools/maintainer-doctor.mjs`, a read-only check of their computer: PR #287, merged into `main` on Praew's instruction, in release #289 (`2b45c7e`).** Nothing either host serves changes (`CHANGELOG.md` 2026-11-17 (11)).
>
> ✅ **2026-11-17 — The ward list tags "ต้อง Submit ใหม่" on today's or tomorrow's order that the Print gate holds after a release moved its figures; the Print order list says why, opens the order and leaves it out of Print ทั้งหมด; Active's chip has its own green, apart from ✓ LOGGED (Pp, from a render: "ใช้แบบนี้"): PR #284, live via release #288 (`release-2026-11-18-pr288`, `35cfafc`; `verify-release` 0 failures on both hosts, comment on #288).** Frontend only; no figure, rule or backend line moves, `CONSTANTS_VERSION` stays `2026-11-16.1` (`CHANGELOG.md` 2026-11-17 (10)). Backend unchanged, ward `@75`. Rollback: the frontend to `release-2026-11-17-pr283` (`198faf7`).
>
> ✅ **2026-11-17 — The TPN room's names page: "รายชื่อทั้งหมด" lists every infant in the name file, searchable, each name and AN editable, an infant with no order on the chosen date included (Pp, from a render: "ใช้แบบนี้"): PR #282, live via release #283 (`release-2026-11-17-pr283`, `198faf7`; `verify-release` 0 failures on both hosts, comment on #283).** Frontend only, the TPN room's page alone; reads the open name file only, no request, no figure or rule changes (`CHANGELOG.md` 2026-11-17 (4)).
>
> ✅ **2026-11-17 — The TPN room's PN label prints the AN on its own line under the name, centred, no further right than the label's other lines (Pp, from a render: "ใช้แบบนี้"): PR #281, live via release #283 (`release-2026-11-17-pr283`, `198faf7`; `verify-release` 0 failures on both hosts, comment on #283).** Frontend only, the TPN room's page alone; no figure or rule changes (`CHANGELOG.md` 2026-11-17 (3)).
>
> ✅ **2026-11-17 — A tab left open across a release: the calculator reads the served release when the form opens and warns before anyone types; on another release Submit sends nothing and asks for a reload (typed work kept as a draft); the TPN room judges each order against the served release (the doctor reloads NeoFeed and submits an order off it, the room reloads a page behind it) and shows a reload banner when its own page is behind: PR #280, live via release #283 (`release-2026-11-17-pr283`, `198faf7`; `verify-release` 0 failures on both hosts, comment on #283).** Frontend only; no figure, dose or backend line moves, `CONSTANTS_VERSION` stays `2026-11-16.1`. Why: on 2026-11-17 an order took three Submits to reach the room (`CHANGELOG.md` 2026-11-17 (1) and (2)).
>
> ✅ **2026-11-16 — The TPN unit's answers: a bag with dead space prepares delivered + dead space rounded up to the next 10 mL above (48 + 30 → 80); D50W, amino acid and SWFI are whole mL; the TPN room's stickers are the unit's sizes (worksheet 150 × 85 mm, PN label 200 × 80 mm) with its three PN lines, so the trial mark goes; the printed order is up to 115 % with larger figures, shrunk a step at a time to one A4 page: PR #278, live via release #279 (`release-2026-11-16-pr279`, `63e4226`; `verify-release` 0 failures on both hosts, run 2026-11-17, and its run against `release-2026-11-16-pr276` failed on exactly #278's files).** Frontend only. Rollback target: `release-2026-11-16-pr276` (`dcd2c84`). `CONSTANTS_VERSION` `2026-11-15.1` → `2026-11-16.1`: every saved bag prints, and the TPN room prints its stickers, only after a doctor submits it again. Pp checked the sticker PDF against the room's paper ("ตรงแล้ว"); the release does not wait for tasks 0.1 and 0.2 (Pp: "release ได้เลย") (`CHANGELOG.md` 2026-11-16 (13)).
>
> ✅ **2026-11-16 — CI runs the harnesses in seven parallel jobs (`pre`, three `sources` shards, three `compiled` shards) under one required `harnesses` job; a PR's older run stops on a newer push; no run on a push to `release`; `verify-calc-compare.cjs` runs in the sources pass only: PR #277, merged into `main` on Praew's instruction.** CI only: nothing either host serves changes, so no release is needed for it to work; a PR's run uses the workflow of its merge with `main`, and every check still runs (calc-compare once, as it never loads `compiled/`). This PR's first run took 6.1 min, against 33.7 for one job (`CHANGELOG.md` 2026-11-16 (6) to (12)).
>
> ✅ **2026-11-16 — A length or head circumference on DOL 1 is read as a size at birth, on Fenton's Birth size evaluation (`FENTON_LENGTH_BIRTH_LMS`, `FENTON_HC_BIRTH_LMS`, solved from fentongrowth.ca), from 35.0 weeks: PR #272, live via release #276 (`release-2026-11-16-pr276`, `dcd2c84`; `verify-release` 0 failures on both hosts, comment on #276).** Frontend only. Before 35.0 the two curves agree. From 39 weeks they part by more than a centile point: a boy born at 41+0 with a 35.9 cm head reads the 69th, not the 50th. From 41+5 to 42+0 the reading holds the 41 4/7 row (Pp: "ใช้แถว 41+4 ต่อ"). Nothing printed or saved moves; `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-16 (5)).
> ✅ **2026-11-16 — The front sheet's heparin line prints the mL of heparin the bag takes, and the amino-acid choices drop "(0-1 yr.)" and "(>1 Yr.)": PR #274, live via release #276 (`release-2026-11-16-pr276`, `dcd2c84`).** Frontend only; no dose or limit moves, `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-16 (5)).
>
> ✅ **2026-11-16 — The TPN room's page prints before the unit gives the PN label's three fixed lines: the whole sheet prints as a trial ("ทดลองพิมพ์ ห้ามใช้จริง" across the worksheet, the PN label and the bag sticker; a placeholder in each blank PN line) (Pp: "ให้เขาปริ้นได้ก่อน"): PR #273, live via release #275 (`663b49f`), merged into `release` at 18:04 ICT on Praew's go-ahead.**
> Frontend only, the TPN room's page alone; no figure or rule changes (`CHANGELOG.md` 2026-11-16 (3)). 0.3 i stays open. GitHub Pages deployed `663b49f`. The tag `release-2026-11-16-pr275` is now on the remote (on `663b49f`). `verify-release` never ran on `663b49f` itself; release #276, which carries it, passed on both hosts. Rollback target: `release-2026-11-16-pr271` (`4794318`).
>
> ✅ **2026-11-16 — On a Sunday (Bangkok), opening a patient goes to the growth page until that day has a length and a head circumference (doctors and nurses; "ไว้ทีหลัง" puts it off until the patient is opened again); a "พิมพ์กราฟ" button prints weight, length and HC with the order's patient block: PR #270, live via release #271 (`release-2026-11-16-pr271`, `4794318`; verification on #271).** Frontend only; it sits on top of the Fenton length and HC PR. No figure, table or `CONSTANTS_VERSION` moves. The print is one chart to an A4 page, the patient block on each. Still for Pp: the banner's wording and a page from the ward's printer (`CHANGELOG.md` 2026-11-16 (2)).
>
> ✅ **2026-11-15 — The front sheet prints the bag's osmolarity in small type on the Total Volume line ("Bag osm N mOsm/L", rounded as the Osmolarity tile and its alert): PR #265, live via release #271 (`release-2026-11-16-pr271`, `4794318`).** Frontend only; no dose or limit moves; `CONSTANTS_VERSION` stays `2026-11-15.1` (Pp, 2026-11-16: "คงไว้") (`CHANGELOG.md` 2026-11-15 (3)).
>
> ✅ **2026-11-16 — Length and head circumference are drawn and read on Fenton's own growth-monitoring curve (`FENTON_LENGTH_GROWTH_LMS`, `FENTON_HC_GROWTH_LMS`, solved from fentongrowth.ca); the unverified rows and their on-chart note are gone: PR #269, live via release #271 (`release-2026-11-16-pr271`, `4794318`).** Frontend only. The old 50th was right at its rows to 38.5 weeks; past that length read too high and head too low (at 42 weeks the old head "50th" is the 26th centile for boys). A DOL-1 length or head from 36 weeks: the PR above. Nothing printed or saved moves; `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-16).
>
> ✅ **2026-11-15 — Sheet backup: 14 rotating backup spreadsheets, a nightly copy and a restore drill, all in the backend: PR #267, backend `@75` live (deployed from `main` at `e1d99cd`; verification on #267), in release #268 (`release-2026-11-16-pr268`, `00eb15d`).** Backend only; no new scope, no doPost action, no figure. **Switched on 2026-11-18** (top line); until then no backup ran, as it waited for Pp's four steps in the editor (`REFERENCE.md` § Sheet backup and restore drill): `setupSheetBackups`, `sheetRestoreDrill`, the nightly trigger, and `sheetBackupStatus` the next morning. Rollback: `clasp update-deployment AKfycbz8… -V 74` (`CHANGELOG.md` 2026-11-15 (5)).
>
> ✅ **2026-11-15 — Every whole number a person reads is rounded by `displayNum`: the peripheral osmolarity alert, Step 3's Osm chip, the energy card, the printed sheet (`f0`) and the oral supplement figures read the same number as the tile and the sticker at a .5 tie (899.5 reads 900 in the red line, not 899); `tools/ci_bans.js` `raw-round-display`: PR #266, live via release #268 (`release-2026-11-16-pr268`, `00eb15d`; verification on #268).** Frontend only. `CONSTANTS_VERSION` `2026-11-15.1`: the front sheet's Ca gluconate mg and oral vitamin D / Ca / PO₄ per day move by 1 at a tie, so every order saved on `2026-11-11.1` prints only after it is saved again, and the TPN room's sticker page refuses it until a doctor submits it again (`CHANGELOG.md` 2026-11-15 (4)).
>
> ✅ **2026-11-15 — "I/O ใช้น้ำหนักคำนวณ TPN": a tick on the Calculator's Intake/Output card divides I/O per kg by the TPN calc. weight; the nurses' I/O card follows a ticked order; a doctor's I/O-only save keeps the order's ฉบับ: PR #263, live via release #264 (`release-2026-11-15-pr264`, `d364411`), backend `@74` deployed first; verified from Pp's PC (comment on #264).** Not yet proven on the live Sheet: a doctor's I/O-only save keeps ฉบับ 1. Nothing printed moves (`CHANGELOG.md` 2026-11-15 (2)).
>
> ✅ **2026-11-15 — A doctor can Delete session (a patient registered by mistake), not only an admin; the ward's deleted name no longer stays in "อื่นๆ": PR #262, live via release #264 (`release-2026-11-15-pr264`, `d364411`), backend `@73` then `@74` deployed first; verified from Pp's PC (comment on #264).** Frontend rollback: `a8e4058` (`release-2026-11-14-pr261`); backend `clasp update-deployment AKfycbz8… -V 72` (`CHANGELOG.md` 2026-11-15).
>
> ✅ **2026-11-14 — The TPN room's page lists orders by ward (NICU with its iso rooms, then SCN), each with its own Submit and draft counts; "ผู้ป่วยในหน่วย" is gone: PR #259, live via release #261 (`release-2026-11-14-pr261`).**
> Frontend only, the TPN room's page alone; no figure or rule changes (`CHANGELOG.md` 2026-11-14 (7)).
>
> ✅ **2026-11-14 — One red line for GIR and the dextrose ceiling ("Dextrose over KCMH max" is part of "GIR critically high", which names both figures): PR #254, live via release #261 (`release-2026-11-14-pr261`).** Frontend only; no dose or limit moved, `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-14).
>
> ✅ **2026-11-14 — The อื่นๆ tile becomes ทดสอบระบบ: a patient registered with no bed is a TEST patient kept in this browser, never sent to the backend; the server's no-bed records go read-only until given a bed; a test order never prints: PR #258, live via release #260 (`release-2026-11-14-pr260`).** Frontend only (`CHANGELOG.md` 2026-11-14 (5)).
>
> ✅ **2026-11-14 — A No TPN infant is asked for an entry every 3 days (every day while its feeds are below the bar, or with a draft started today); the ward strip reads Active, Needs entry, Draft, Logged today: PR #256, live via release #257 (`release-2026-11-14-pr257`, `ebb7c8c`; verification on #257).** Frontend only; no dose or printed figure moved, `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-14 to 2026-11-14 (4)). Two decisions wait for Pp in `BACKLOG.md`: which No TPN short sheets still print, and a readmission inside the 3 days.
>
> ✅ **2026-11-14 — The TPN room's page signs in with Google too (gmail and Chula accounts, which have no NeoFeed password), beside email and password: PR #255, live via release #257 (`release-2026-11-14-pr257`, `ebb7c8c`; verification on #257).**
> Frontend only; the backend's Google path is unchanged. Google sign-in is a redirect, with no Google script on the page. Before the release Pp added `https://neofeed.valhalla-health.workers.dev/tpn-room` to the OAuth client's Authorized redirect URIs (`CHANGELOG.md` 2026-11-14).
>
> ✅ **2026-11-12 — A tick per red alert before Print, the ticks printed in the red box: PR #251, live since release #253 (`e560d75`, `release-2026-11-12-pr253`); verified from Pp's PC on 2026-11-13 (comment on #253).** `tools/calc-compare.cjs` now ticks the red alerts before reading the sheet. Frontend only; no figure moved, `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-12 (2)).
>
> ✅ **2026-11-12 — "Previous beds" lines are deleted in Edit (doctor and admin only, Save confirms again); an admin deletes an ID with a submitted order after a second yes: PR #249, live since release #250 (`35198d2`), backend `@72` deployed first from `main` at `150df83`; verified from Pp's PC (comment on #250).**
> Backend rollback: `clasp update-deployment AKfycbz8Nt… -V 71` (`CHANGELOG.md` 2026-11-12).
>
> ✅ **2026-11-12 — Backend `@71` live: deleting a wrong Previous beds line (#247, #248).** Deployed with `clasp` from a clean `main` at `23ac4fd` on Pp's go-ahead, the first deploy from this repo; the pulled script matched `main`. Verification on #248. Rollback: `clasp update-deployment AKfycbz8Nt… -V 70`.
>
> ✅ **2026-11-11 — Preterm formulas at 20/22/24/26/27 kcal/oz, PF = Enfalac Premature, FBM with PF 22/24/27 (milk room chart), FBM with HMF hidden (BM 20, Infatrini 30 locked); "ลบ" a wrong bed in Previous beds: PR #247, live via release #248 (`release-2026-11-11-pr248`).** `CONSTANTS_VERSION` 2026-11-11.1; a saved PF 20 order prints new figures. The bed delete's backend went out as `@71` on 2026-11-12 (`CHANGELOG.md` 2026-11-11).
>
> ✅ **2026-11-11 — `clasp` pushes the backend from this repo; the `~/nicu-tools/neofeed` mirror is retired (Pp's decision): PR #245, merged into `main` on Praew's instruction, in release #246 (`release-2026-11-11-pr246`); in use since backend `@71` (2026-11-12), the first deploy from the repo.** No code change (`REFERENCE.md` § Backend (GAS)).
>
> ✅ **2026-11-11 — Backend `@70` live: `GOOGLE_HD_ENFORCE` on, a Google sign-in on a Workspace domain needs the matching `hd`: PR #243, merged into `main` on Praew's instruction, deployed with `clasp` on her go-ahead (verification on #243).**
> Pp checked every `hd_seen_<domain>` read "yes" first. `hd_seen_*` stops updating while the flag is on. Rollback: `clasp update-deployment AKfycbz8Nt… -V 69`.
>
> ✅ **2026-11-10 — The Reference page, the lipid hours, "MEF 12–24" and Full EN read `data.js`; P:E shows from 100 mL/kg/d itself: PR #241, live via release #242 (`release-2026-11-11-pr242`).**
> Frontend only. The Reference page drops its trailing zeros; P:E at exactly 100 mL/kg/d is new (Pp's call); no dose moved, `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-10 (5)).
>
> ✅ **2026-11-10 — Limits written out on the Calculator read `data.js` (GIR line, "<900 mOsm/L" on the printed form
> and Copy, NPE:AA 20, "Central only!" at 12.5 %, heparin, vitamin D, No TPN, salt strengths): PR #240, live via release #242 (`release-2026-11-11-pr242`).**
> Frontend only. No value or printed figure moved (the oral P hint now reads its graded ~70); `CONSTANTS_VERSION` stays (`CHANGELOG.md` 2026-11-10 (4)).
>
> ✅ **2026-11-10 — Full EN never counts a MEN feed on a saved order (the Daily log's target bands and the patient page's targets): PR #239, frontend only, live via release #236 (`release-2026-11-10-pr236`).** (`CHANGELOG.md` 2026-11-10 (3)).
>
> ✅ **2026-11-10 — Lipid rate critical only when over the ceiling as ordered too; above 0.20 at the pump critical always; the TPN line says how much more a rounded-up rate gives: PR #237, live via release #236 (`release-2026-11-10-pr236`).** (`CHANGELOG.md` 2026-11-10).
>
> **Backend was `@69` from 2026-11-08** (now `@77`, the top line), with #231 and #232 (`clasp list-deployments`; mirror commit `d4a90a1`). The lines below that say that deploy is to come are older. Pp ran `setupQiExportKey()` from the editor on 2026-11-09.
>
> ✅ **2026-11-08 — A release compares old and new on made-up orders (NF-42): `tools/calc-compare.cjs`: PR #235, merged into `main` on Praew's instruction; in use.** The release
> PR carries its report. Nothing reaches the ward: no frontend or backend file moved (`REFERENCE.md` § Before and after).
>
> ✅ **2026-11-08 — "No TPN" tag on the ward list: PR #234, frontend only, live via release #236 (`release-2026-11-10-pr236`).**
>
> ✅ **2026-11-08 — One list of checks, one runner (NF-32): `tools/checks.json`, `tools/run_checks.js`: PR #233, merged into `main` on Praew's instruction; in use.** CI and both
> hooks call the runner, which reports per dimension. Nothing reaches the ward: no frontend or backend file moved. The
> pre-commit hook needs `node tools/run_checks.js --install-hooks` once per clone (`CHANGELOG.md` 2026-11-08).
>
> ✅ **2026-11-07 — Stakeholder walk fixes (only a doctor submits a doctor's order, a nurse saves I/O only; a held
> order lists each changed figure, old → new; Quick calc opens with no route): PR #232, backend `@69` (2026-11-08), frontend live via release #236 (`release-2026-11-10-pr236`).**
> Frontend **and backend**: the backend refuses a nurse's Submit and names who submitted on the TPN room's page, so it
> deploys **first** (`CHANGELOG.md` 2026-11-07 (3)). No dose constant moved; `CONSTANTS_VERSION` stays `2026-11-06.1`.
> Recorded here by its own PR.
>
> ✅ **2026-11-07 — QI export inside Apps Script (`setupQiExportKey`, `exportQi`, `lookupResearchId`): PR #231, merged
> into `main` (`ed28e22`); live in backend `@69` (2026-11-08), and Pp ran `setupQiExportKey()` on 2026-11-09.** Backend
> only, editor-run, no `doPost` action and no new scope. The first `exportQi()` adds a `QI_Export` tab. Before a real export: Pp and the DPO settle its lawful basis (`BACKLOG.md`).
> Recorded here by its own PR.
>
> ✅ **2026-11-06 — Calculator ward feedback (Glycophos by P with a wrong-unit guard, no Factor or stock mL on
> screen, Dextrose, amino-acid and lipid chips on one line): PR #226, merged 2026-11-07, live via release #236 (`release-2026-11-10-pr236`).** Frontend only; no backend change; two new
> alert thresholds, no dose constant moved. Recorded here by its own PR.
>
> ✅ **2026-11-06 — the lipid pump (#227): merged into `main` (`4e71a25`); live via release #236 (`release-2026-11-10-pr236`).** A tap on Lipid volume rounds the syringe to the nearest
> whole mL/day and sets the dose from it; both pumps show 0.1 mL/hr and the hours they run, and lipid g/kg/h is over
> those hours. The printed lipid line changes on every order with lipid, so `CONSTANTS_VERSION` moves to `2026-11-06.1`:
> once released, an order saved before it prints only after it is saved again.
>
> ✅ **2026-11-06 — Step 2's milk list (#223): merged into `main` 2026-11-07 03:36 ICT on Praew's instruction; live via release #230 (`release-2026-11-07-pr230`).** "FBM 24 ↔
> Infatrini 30 (alternating)" leaves the Feed type list (two feeds do it; orders saved on it still compute) and
> "LF — HiQ LF" reads "HiQ LF". No figure moves. It goes out with the next release PR.
>
> ✅ **2026-11-07, 02:52 ICT — frontend `release` = `f3a7771` (PR #225), on Pp's go-ahead** ("ถ้า CI ผ่านแล้ว merge
> และ deploy เลย"; "1. Ok" for #222; "2. Wait" for #228). Released #224 (Print ทั้งหมด is one print job; the sheet's
> "แพทย์" is a blank line to sign, and the saver's name prints nowhere on paper), #222 (no Calculator button inside a
> ward; แสดงทั้งหมด on the filter's line) and #228 (no Print order button on the calculator while the run collects; a
> review found a tap there printed that sheet twice). `node tools/verify-release.mjs f3a7771 --wait`: 0 failures,
> 87 passes on both hosts (comment on #225). Tag `release-2026-11-07-pr225` pushed. Backend unchanged at `@68`;
> `CONSTANTS_VERSION` unchanged. ⚠️ The TPN team still has to be told about the blank "แพทย์" line. ⚠️ Not yet printed
> on a ward printer or from a phone's print dialog. Rollback: the frontend to `release-2026-11-06-pr221` (`96f393e`).
> Recorded here by PR #223.
>
> ✅ **2026-11-06, 23:35 ICT — frontend `release` = `96f393e` (PR #221), on Pp's word** ("release ก่อน ให้เค้าเห็นภาพ
> และทดลองใช้"). Released #218's frontend half (the Indication for PN dropdown and Liver/Renal Dysfunction ticks,
> reading the columns backend `@68` added), #219 (the TPN room's page, `tpn-room.html`) and #220 (CI pins
> `jsdom@30`; nothing served). `node tools/verify-release.mjs 96f393e --wait`: 0 failures, 87 passes on both
> hosts (comment on #221). `/tpn-room.html` and `/tpn-room-check.html` now answer on Cloudflare. Tag
> `release-2026-11-06-pr221` pushed. ⚠️ #221's comment gives the backend as `@67`; this page has had `@68` since
> #218's backend-first deploy, and `clasp list-deployments` settles which. **Not proven yet:** no one has signed
> in to the live page, the TPN room's PC has not run `tpn-room-check.html` (tasks.md 0.1), and the page refuses
> to print until `PN_FIXED` holds the unit's three PN label lines (0.3 i). Pp still checks the sample PDF against a
> real sheet; IT and the DPO still have to hear about the local name file, whose retention and erasure need a rule
> (0.2, 2.8a). Make the pharmacy account after that (`REFERENCE.md` § The TPN room). Rollback: the frontend to
> `release-2026-11-05-pr217` (`a541271`). Recorded here by PR #222, the next PR on the repo.
>
> ✅ **2026-11-05 — frontend `release` = `a541271` (PR #217), with backend `@68`.** PR #217 released #216 (a
> line telling the doctor to phone the TPN room when changing a submitted order). `node tools/verify-release.mjs
> --wait` passed both hosts (0 failures, 61 passes, comment on #217). Tag `release-2026-11-05-pr217` pushed.
> #210 (locked No TPN order's Submit), #212 (TPN-room sticker figures PR A) and #213 (printed order one A4 page)
> went live with PR #214 on 2026-11-03; their ⏳ entries are gone.
> **Backend `@68`** (PR #218, backend-first, on Pp's go-ahead): `Patient_Registry` gains columns S–U —
> `pnIndication`, `liverDysfunction`, `renalDysfunction` — for the Indication for PN dropdown and the Liver/Renal
> Dysfunction ticks next to Diagnosis. Additive only; nothing reads them until #218's frontend half merges and
> releases. `clasp deploy` verified: `clasp pull --versionNumber 68` is byte-identical to the committed
> `gas-backend.gs`, and a no-credential `ping` answered. ⚠️ No ward device has tried this release. Rollback: the
> frontend to `release-2026-11-03-pr214` (`42fa2bc`); the backend `clasp update-deployment AKfycbz8Nt… -V 67`
> first. Recorded here by PR #218, the next PR on the repo.
>
> ✅ **2026-11-03, by 09:30 ICT — backend: only the ward's deployment and `@HEAD` remain.** On Pp's word, the 24
> old deployments (`@2`–`@25`) were removed after each version's code was read. `clasp list-deployments` went
> from 26 to 2 and held over five reads, every old URL answers 404, and `AKfycbz8…` still answers `ping` at `@66`
> with its URL unchanged (no login tried). No code or version changed. A backend release now starts with
> `node tools/check-deployments.mjs` (`REFERENCE.md` § Backend (GAS)). #215 adds it: merged into `main` on Praew's instruction.
> `tools/` is not served, so it needs no release.
>
> ✅ **2026-11-03, 17:43 ICT — frontend `release` = `42fa2bc` (PR #214), with backend `@67`, backend first.** Released
> #210 (a locked No TPN order's Submit), #213 (the doctor's sheet on one A4 page) and #212 (TPN-room stickers, PR A:
> the `pharmacy` role, `Daily_Log` AM, `pharmacyOrders`, the calculator's `printJson`). `node tools/verify-release.mjs
> --wait` passed on both hosts (61 passes, comment on #214), and the tag `release-2026-11-03-pr214` is pushed. The
> TPN unit confirmed the four PROVISIONAL figures on 2026-11-03 (tasks.md 0.3 a–d). **Not checked yet:** no ward device
> has been seen on it, the first new bag order on the real Sheet (AM starts `{"v":1`, `calcInput.printJsonV` is 1), and
> the fullest sheet on a ward printer, signed with a real pen. Still open: 0.3 e as written, 0.3 m, and Pp's sign-off on
> the figure table (1.1). Rollback: the frontend first, to `release-2026-11-01-pr209` (`729910f`), then the backend, to `@66`.
>
> ✅ **2026-11-01, 15:53 ICT — frontend `release` = `729910f` (PR #209), with backend `@66`.** PR #209 released
> #206 (Step 3's "No TPN" tick and short sheet) and #207 (one "Bag cannot be made" stop). `node
> tools/verify-release.mjs --wait` passed on both hosts against `729910f` (0 failures, 61 passes, comment on
> #209), which also covers #204 and #208, whose own runs did not happen. The tags
> `release-2026-10-31-pr204`, `release-2026-11-01-pr208` and `release-2026-11-01-pr209` are pushed.
> `CONSTANTS_VERSION` unchanged (`2026-10-28.1`), no backend change; `@66` comes from the record below, not a
> `clasp` check. No ward device has been seen on this release, and the notices to doctors and pharmacy are
> still to go out (comment on #209). Rollback: the frontend to `release-2026-11-01-pr208` (`ecf3343`).
> Recorded here by the TPN-room stickers PR, the next on the repo.
>
> ⚠️ **2026-10-31, 07:00 ICT — frontend `release` = `caecf04` (PR #204), with backend `@66`: merged, not
> yet verified.** PR #204 released #203 (the Dashboard's Trend graph joins its days with straight lines) and
> #202 (`sheetHealthReport` in `gas-backend.gs`, which the ward deployment does not run), merged on Pp's
> go-ahead ("Release"). `release`'s tree (`207d4f9`) is byte-identical to `main` `5a8bfe1`'s, the tree CI ran
> and dev local walked (comment on #204). GitHub Pages built `caecf04` (#250, success). ⚠️ **`node
> tools/verify-release.mjs --wait` has not run:** the cloud sessions' network policy refuses both hosts
> (2026-10-31, and again 2026-11-01), so nothing yet proves what either host serves, and no one has seen
> Cloudflare's production build. ⚠️ **The tag `release-2026-10-31-pr204` is not pushed:** the cloud git proxy
> refused it, and it is not on GitHub (checked 2026-11-01). Both are for Pp's PC; the commands are in the
> comment on #204. `CONSTANTS_VERSION` unchanged (`2026-10-28.1`), no backend change. Rollback: the frontend
> to `release-2026-10-29-pr201` (`8181b7e`). Recorded here by PR #205, the next PR on the repo.
>
> ✅ **2026-10-29, 18:34 ICT — frontend `release` = `8181b7e` (PR #201), with backend `@66`.** PR #201
> released #200 (the nutrition team's meeting of 2026-10-28), #177 (NF-12), #178 (NF-02) and #199, merged at
> 15:24 ICT. **`CONSTANTS_VERSION` is `2026-10-28.1`.** The tag `release-2026-10-29-pr201` is pushed. GitHub
> Pages served it at once; Cloudflare refused every deploy with code 10013 during its partial outage (three
> tries, the last on #198's tree too), and at 17:07 ICT `npx wrangler@4 deploy` of `8181b7e` went through.
> `node tools/verify-release.mjs --wait` then passed on both hosts (0 failures, 61 passes). Then the backend,
> `@65` → `@66`, carrying `8181b7e`'s whole `gas-backend.gs`: #190's status reading, #178's `Usage_Log`, and
> #200's revision, delete and stale-tab rules. Pp ran `sheetHealthReport` on the script's HEAD at 18:27
> (`statusNotCanonical: 0`, Patient_Registry schema ok, 2.1 % of the cell limit); `clasp pull
> --versionNumber 66` is byte-identical to `8181b7e`'s `gas-backend.gs`, and the three no-credential probes
> answered as they should. Mirror commit `b08e4cd`. Rollback: `clasp update-deployment AKfycbz8Nt… -V 65`
> first, then the frontend to `release-2026-10-28-pr198` (`ac1b15b`). ⚠️ The same report found **one
> Patient_Registry record that fails `_validateMeasureArray`**, so a ward edit of that infant may be refused
> (`BACKLOG.md` § What `sheetHealthReport()` found). ⚠️ Pharmacy and the ward have not been told: Mg in mg,
> Vitalipid whole mL, only the front prints, a revision is marked, reload every open NeoFeed tab. All from
> the comments on #201. Recorded here by PR #202, the next PR on the repo.
>
> ✅ **2026-10-28, 20:35 ICT — frontend `release` = `ac1b15b` (PR #198), with backend `@65`.** PR #198
> released #175: a TPN bag whose stocks exceed its volume cannot be ordered, and the backend and Center
> Point refuse a stopped order. `release`'s tree is `main` `3359a58`'s, the tree walked on dev local (comment
> on #198). `node tools/verify-release.mjs --wait` passed on both hosts (0 failures, 61 passes), and both
> serve `compiled/calculator.js?v=dda362809e`. The tag `release-2026-10-28-pr198` is pushed. Then the
> backend, as `peeraporn.po@chula.ac.th`: the mirror `clasp push`ed from #175's head `2bdfb2f`, version 65,
> and `clasp update-deployment AKfycbz8Nt… -V 65`; `clasp pull --versionNumber 65` is byte-equal to
> `2bdfb2f`'s `gas-backend.gs`, and the three no-credential probes answered as they should (13:47 UTC). Mirror
> commit `7332d79`. **`@65` does not carry #190's backend half** (below): Pp, 2026-10-28, "ก. แยกเป็น @66",
> once `@65` has run normally for one day. Rollback: `clasp update-deployment AKfycbz8Nt… -V 64` first, then
> the frontend to `acb009f`. ⚠️ Doctors have not yet been told that "Bag cannot be compounded" no longer
> takes a reason, or that a tab opened before 20:35 ICT is refused once on Submit; no ward device has tried
> this release yet. All from the comment on #198. Recorded here by PR #177, the next PR on the repo.
>
> ✅ **2026-10-28, 19:21 ICT — frontend `release` = `acb009f` (PR #197), with backend `@64`.** PR #197
> released #190's frontend half (Edit session asks for a status when the stored one is not one of the four),
> with #192 and #179, which serve nothing. `release`'s tree is `main` `9b1a3f0`'s, walked on dev local
> (comment on #197). Its own `verify-release` and tag were left for Pp's PC; the tag
> `release-2026-10-28-pr197` is not on GitHub (checked 2026-10-28, 22:44 ICT), and `verify-release` on #198's
> `ac1b15b`, whose tree contains this one, passed. Recorded here by PR #177.
>
> ✅ **2026-10-28, 17:39 ICT — frontend `release` = `56dd063` (PR #195), with backend `@64`.** PR #195
> released #188: on a phone, opening the ward list's archive scrolls it to the top of the list, so an
> archived card's status chip and Edit are no longer under the Calculator button and the bottom nav.
> `release`'s tree is `main` `01dbefb`'s, the tree walked on dev local (comment on #195). `node
> tools/verify-release.mjs --wait`, run from Pp's PC at 17:50 ICT, passed on both hosts (0 failures, 61
> passes), and both serve #188's new `compiled/registry.js` token. The tag `release-2026-10-28-pr195` is
> pushed (comment on #195). `CONSTANTS_VERSION` unchanged, no backend change. ⚠️ No one has brought an
> infant back from the archive on a ward phone yet. Recorded here by PR #179, the next PR on the repo.
>
> ✅ **2026-10-28, 17:09 ICT — frontend `release` = `4f29242` (PR #194), with backend `@64`.** PR #194
> released #191: a help request can carry its picture on the Workers host (a `data:` URL, which `_headers`
> allows, where the `blob:` URL was refused). `release`'s tree is `main` `da53afa`'s, the tree that ran on
> dev local (#194's description). `node tools/verify-release.mjs --wait`, run from Pp's PC at 17:34 ICT,
> passed on both hosts (0 failures, 61 passes), and both serve #191's new `compiled/app.js` token. The tag
> `release-2026-10-28-pr194` was pushed at 17:34 ICT: an earlier push from Pp's PC had not reached GitHub
> (comments on #194). `CONSTANTS_VERSION` and `_headers` unchanged, no backend change. ⚠️ No picture has
> been sent from a real iPhone or Android phone yet. Recorded here by PR #179, the next PR on the repo.
>
> ✅ **2026-10-28, 14:43 ICT — frontend `release` = `c251bc5` (PR #186), with backend `@64`.** PR #186
> released #183: the ward list's status chip changes the status, the bed chip is the ⇄ button, and Expired
> asks first, naming the infant and the bed. `release`'s tree is `main` `17ed80c`'s, the tree that ran on
> dev local (#186's description); `harnesses` was green on it twice before the merge. `node
> tools/verify-release.mjs --wait`, run from Pp's PC at 14:45 ICT, passed on both hosts (0 failures, 61
> passes), and both serve #183's new `?v=` tokens for `app.js` and `registry.js`. The tag
> `release-2026-10-28-pr186` is pushed (comment on #186). `CONSTANTS_VERSION` unchanged, no backend
> change. ⚠️ No one has changed a status from the chip on a ward phone yet. Recorded here by PR #176, the
> next PR on the repo.
>
> ✅ **2026-10-28, 13:58 ICT — frontend `release` = `a6b5edd` (PR #184), with backend `@64`.** PR #184
> released #182 and #185 (two feeds in Step 2; 6 + 2 and any other regular schedule allowed), #181 (Print
> ทั้งหมด / Print ที่เลือก on a ward's print list), #180 (no Copy Order on a patient's order) and #173 (nothing
> of it is served). `release`'s tree is byte-identical to `main` `eeea423`; `harnesses` was green on it
> before the merge, and the tree ran on dev local (#184's description). Cloudflare's production build and
> the GitHub Pages build and deploy of `a6b5edd` succeeded. `CONSTANTS_VERSION` stays `2026-10-27.2`, by
> Pp's decision. ⚠️ Left for Pp on her PC: `node tools/verify-release.mjs --wait` (this session's network
> reaches neither host) and the tag `release-2026-10-28-pr184` (tag push refused); the commands are in
> #184's record comment. Recorded here by PR #183, the next PR on the repo. **Both done from Pp's PC at
> 14:01 ICT** (comment on #184): `verify-release --wait` passed on both hosts (0 failures, 61 passes), both
> serve the new `?v=` tokens of `app.js`, `calculator.js` and `registry.js`, and the tag is pushed.
> Recorded here by PR #174.
>
> ✅ **2026-10-27, 22:37 ICT — frontend `release` = `342123d` (PR #172), with backend `@64`.**
> PR #172 released #168, #169, #170 and #171: a bag's route is pressed, a discharged infant comes back
> from a phone, the TPN team's and nutrition unit's answers of 2026-10-25, every stock mL to one decimal.
> **`CONSTANTS_VERSION` is `2026-10-27.2`**, so every order saved before it is held from Print and Copy
> until a doctor saves it again. ⚠️ #172 left no post-release record: no `verify-release` result, no
> dev-local note and no tag on the PR. Recorded here by PR #182, the next PR on the repo, from the merge
> commit alone. On `342123d`, Cloudflare's Workers Builds and the GitHub Pages build and deploy jobs all
> passed (read from the GitHub API on 2026-10-28 by PR #183's session). The tag `release-2026-10-27-pr172`
> is pushed (seen 2026-10-28, 07:00 UTC); the served bytes are still unchecked. **Checked 2026-10-28,
> 12:30 ICT**, while `release` was still `342123d`: `verify-release` passed on both hosts (0 failures,
> 61 passes; comment on #172). The tag was pushed from Pp's PC by the same session. Recorded here by
> PR #174.
>
> ✅ **2026-10-21, 10:03 ICT — frontend `release` = `08c298d` on both hosts, with backend `@64`.**
> PR #167 released #159: `EN_DB` from the Chula Pediatric Nutrition Handbook pages (Tables 5, 7 and 16;
> Enfamil HMF from p. 10) and WHO 2006 Box 1.3.1 for breast milk. **`CONSTANTS_VERSION` is `2026-10-17.1`**,
> so every saved order is held from Print and Copy until a doctor saves it again. Before the merge the tree
> ran on dev local (comment on #167). `node tools/verify-release.mjs 08c298d --wait` passed on both hosts
> (0 failures, 61 passes) once they stopped serving the previous release. The tag
> `release-2026-10-21-pr167` is pushed. No backend change. ⚠️ Still open on #167 at release: telling the
> ward and pharmacy, a second clinician's sign-off of the new figures, and a doctor re-saving a BM + HMF
> order on the ward. Recorded here by PR #168, the next PR on the repo.
>
> ✅ **2026-10-21, 08:52 ICT — frontend `release` = `4367e50` on both hosts, with backend `@64`.**
> PR #166 released #160: an order saved before 2026-09-18 carries no `CONSTANTS_VERSION` stamp, and Print
> and Copy now hold it until a doctor saves it again. Before the merge the tree ran on dev local with a
> made-up unstamped order: held, then printed after Submit (comment on #166). `node tools/verify-release.mjs
> 4367e50 --wait` passed on both hosts (0 failures, 61 passes); against the previous release it fails on
> exactly the two files #160 changed. The tag `release-2026-10-21-pr166` is pushed. `CONSTANTS_VERSION`
> unchanged at `2026-10-11.1`, no backend change. ⚠️ No one on the ward has reopened an order from before
> 18 Sep yet. Recorded here by PR #159, the next PR on the repo.
>
> ✅ **2026-10-20, 16:30 ICT — frontend `release` = `b27de55` on both hosts, with backend `@64`.**
> PR #165 released #164: no "LBW" under a birth weight of 2500 g or more. Before the merge the tree ran on
> dev local (comment on #165). `node tools/verify-release.mjs b27de55 --wait` passed on both hosts
> (0 failures, 61 passes), and both shells load the new `compiled/app.js` token. The tag
> `release-2026-10-20-pr165` is pushed. `CONSTANTS_VERSION` unchanged, no backend change. ⚠️ No one has
> looked at a term infant's header on a ward phone or PC yet. Recorded here by PR #160, the next PR on the
> repo.
>
> ✅ **2026-10-19, 21:46 ICT — frontend `release` = `456e467` on both hosts, with backend `@64`.**
> PR #163 released #158 and #161: the Fenton rows drawn at GA + 0.5, DOL 1 read at exact GA, and weight from
> 36.5 weeks on Fenton's growth-monitoring curve. #162 rode along and changed no served file. Before the
> merge the tree ran on dev local (comment on #163). `node tools/verify-release.mjs 456e467 --wait` passed
> on both hosts (0 failures, 61 passes) once the deploy landed. The tag `release-2026-10-19-pr163` is pushed.
> `CONSTANTS_VERSION` unchanged, no backend change. ⚠️ No one has opened the Growth tab of a term-age infant
> on a ward phone or PC yet. Recorded here by PR #164, the next PR on the repo.
>
> ✅ **2026-10-13, 09:59 ICT — frontend `release` = `3249406` on both hosts, with backend `@64`.**
> PR #157 released #156: Back asks before it closes a form, and Back after Back stays in the app.
> Before the merge the tree ran on dev local (`tools/dev-local.mjs`), the first release with that as a
> set step. `node tools/verify-release.mjs 3249406 --wait` passed on both hosts (0 failures, 61 passes,
> and both hosts serve the new `?v=` tokens). The tag `release-2026-10-13-pr157` is pushed (comment on
> #157). No ward phone has tried Back since #154. Recorded here by PR #158, the next PR on the repo.
>
> ✅ **2026-10-12, 11:27 ICT — frontend `release` = `266a08d` on both hosts, with backend `@64`.**
> PR #155 released #154, #153 and #152: the Active, Logged today and Needs entry tiles filter the ward
> list; each ward has a Print order button on the gate; the phone's Back steps back inside the app; NF-17,
> the printed TPN bag adds up and WFI comes from the printed prepared volume. **`CONSTANTS_VERSION` is
> `2026-10-11.1`**, so every order saved before it is saved again before it prints, including one opened
> from the print list. Before the merge, Pp had the tree run on a local dev server with the real
> `gas-backend.gs` in its sandbox. `node tools/verify-release.mjs 266a08d` passed on both hosts (0 failures,
> 61 passes, and the previous release's `?v=` tokens are gone). The tag `release-2026-10-12-pr155` is
> pushed (comment on #155). ⚠️ **In this release a second Back in a row, with no tap between, can leave
> NeoFeed** without the "กด Back อีกครั้ง" prompt (Chromium, dev-local run; `CHANGELOG.md` 2026-10-12 (3)).
> No one has tried the print list or Back on a ward phone yet.
>
> ✅ **2026-10-11, 19:38 ICT — frontend `release` = `ddadf79` on both hosts, with backend `@64`.**
> PR #151 released #150: on a peripheral line the K⁺ limit is the maximum alone ("max 60"), not a red tier
> that cannot be reached. `node tools/verify-release.mjs ddadf79` passed on both hosts (0 failures, 61
> passes). The tag `release-2026-10-11-pr151` is pushed (comment on #151).
>
> ✅ **2026-10-11, 17:35 ICT — frontend `release` = `8fa5d2b` on both hosts, with backend `@64`.**
> PR #148 released #147 and #149: severity as a word and a shape, no colour emoji, and no *In range* chip on
> a tile that is fine. #146 and #134 rode along and changed no served file. `node tools/verify-release.mjs
> 8fa5d2b` passed on both hosts (0 failures, 61 passes; comment on #148). The tag `release-2026-10-11-pr148`
> is pushed. ⚠️ **No one has looked at the new tiles on a phone or a ward PC yet**, and `curl` runs no
> JavaScript.
>
> ✅ **2026-10-09, 19:30–19:31 ICT — backend `@64`, then frontend `release` = `1fce931` on both hosts.**
> PR #145 released #144: a help button beside the login name, and one cropped picture. `@64` is
> `gas-backend.gs` at `c47d6ea`, byte for byte. `node tools/verify-release.mjs 1fce931` passed on both
> hosts (0 failures, 61 passes). The tag `release-2026-10-09-pr145` is pushed (comment on #145).
>
> ✅ **2026-10-09, 18:01–18:03 ICT — frontend `release` = `679e9db` on both hosts, with backend `@63`.**
> PR #143 released #142: on an iPhone every text field is 16 px, so a tap on the patient search no longer
> zooms the page and pushes the avatar, and the help menu behind it, off screen. Shells only (CSS).
> `node tools/verify-release.mjs 679e9db` passed on both hosts (0 failures, 61 passes). The tag
> `release-2026-10-09-pr143` is pushed (comment on #143).
>
> ✅ **2026-10-08, 21:38–22:42 ICT — backend `@63`, then frontend `release` = `6bb00d8` on both hosts.**
> PR #140 released #139: the TPN calc. weight has bounds (200–8,000 g, critical beyond 20 %). `@63` is
> `gas-backend.gs` at `fbb19f4`, byte for byte. `node tools/verify-release.mjs 6bb00d8` passed on both hosts
> (0 failures, 61 passes). The tag `release-2026-10-08-pr140` is pushed (comment on #140).
>
> ✅ **2026-10-08, 20:45–20:47 ICT — frontend `release` = `ff5aa43` on both hosts, with backend `@62`.**
> PR #138 released #137: the peripheral K⁺ maximum is 60 mEq/L, and `CONSTANTS_VERSION` is `2026-10-08.1`,
> so every order saved before it is saved again before it prints. `node tools/verify-release.mjs ff5aa43`
> passed on both hosts (0 failures, 61 passes). The tag `release-2026-10-08-pr138` is pushed (comment on #138).
>
> ✅ **2026-10-06, 15:49–16:02 ICT — backend `@62`, then frontend `release` = `62b6dec` on both hosts.**
> PR #136 released #135: help requests from the user menu. `@62` is `gas-backend.gs` at `f055360`, byte for
> byte. `node tools/verify-release.mjs 62b6dec` passed on both hosts (0 failures, 61 passes). The tag
> `release-2026-10-06-pr136` is pushed (comment on #136).
>
> ✅ **2026-10-01, 11:17 ICT — frontend `release` = `a127baf` on both hosts, with backend `@61`.**
> PR #133 released #131: the search reads "เตียง / ชื่อ / นามสกุล", and the All entries table is one line
> per row. `node tools/verify-release.mjs a127baf` passed on both hosts (0 failures, 61 passes). The tag
> `release-2026-10-01-pr133` is pushed (comment on #133).
>
> ✅ **2026-09-28, 21:33–21:38 ICT — frontend `release` = `3ae2e18` on both hosts, with backend `@61`.**
> PR #130 released #129: the TPN team's meeting, K⁺ by route with a 200 maximum, the lipid rate ceiling,
> `CONSTANTS_VERSION` `2026-09-28.1`. `node tools/verify-release.mjs 3ae2e18` passed on both hosts (0
> failures, 61 passes). The tag `release-2026-09-28-pr130` is pushed (comment on #130). #130 was the one
> squash merge on `release`; squash and rebase merging are off since 2026-10-04 (`REFERENCE.md` §
> Deploying, and rolling back).
>
> ✅ **2026-09-27, 21:43–21:44 ICT — backend `@61`, then frontend `release` = `ec6ff6e` on both hosts.**
> PR #128 released #127: Admit date corrections again, `NF-` ids, the look-alike question. `@61` is
> `gas-backend.gs` at `6269b88`, byte for byte. `node tools/verify-release.mjs ec6ff6e` passed on both
> hosts (0 failures, 61 passes). The tag `release-2026-09-27-pr128` is pushed (comment on #128).
>
> ✅ **2026-09-27, 20:35 ICT — frontend `release` = `3453ba8` on both hosts, with backend `@60`.**
> PR #126 released #125: the parked chip no longer covers the name, and eight more bed-move bugs.
> `node tools/verify-release.mjs 3453ba8` passed on both hosts: 0 failures, 31 checks on Cloudflare and
> 30 on GitHub Pages. The tag `release-2026-09-27-pr126` is pushed (comment on #126).
>
> ✅ **2026-09-27, 15:57 ICT — frontend `release` = `10a4272` on both hosts, with backend `@60`.**
> PR #124 released #123: every phone swept, ชื่อ + นามสกุล, and a ward search that finds people.
> `node tools/verify-release.mjs 10a4272` passed on both hosts: 0 failures, 31 checks on Cloudflare and
> 30 on GitHub Pages. The tag `release-2026-09-27-pr124` is pushed (comment on #124).
>
> ✅ **2026-09-25, 14:50 ICT — frontend `release` = `8e605fb` on both hosts, with backend `@60`.**
> PR #122 released #121, a harness fix and docs. No served file changed, so both hosts still serve
> `e05a78d`'s bytes. `node tools/verify-release.mjs 8e605fb` passed on both hosts (0 failures, 61
> passes), and the tag `release-2026-09-25-pr122` is pushed (comment on #122).
>
> ✅ **2026-09-25, 12:02–12:11 ICT — backend `@60`, with frontend `release` = `e05a78d` on both hosts.**
> #119's backend, login-speed fixes 1–4, went live as `@60` at 12:11:30 ICT: `gas-backend.gs` at
> `67ed949`, byte for byte, and all nine backend harnesses passed against the pulled `@60` (comment on
> #119). `node tools/verify-release.mjs e05a78d` passed on both hosts (0 failures, 61 passes), and the tag
> `release-2026-09-24-pr120` is pushed (comment on #120). ⚠️ **No one has signed in on `@60` yet.**
>
> 🟡 **2026-09-24, 23:58 ICT — frontend `release` = `e05a78d` on both hosts, with backend `@59`.**
> PR #120 released #118 and #119: the Weight chip first, no growth velocity until a weight is above
> birth weight, and the login-speed frontend. GitHub Pages and Cloudflare both deployed it, but ⚠️ **no
> one has run `node tools/verify-release.mjs e05a78d` yet**: the cloud session that merged it cannot reach
> either host. ⚠️ **#119's backend is not deployed**, so a sign-in still takes two round trips.
> ⚠️ **Some growth alarms are quieter** (`CHANGELOG.md` 2026-09-24 (10)).
>
> ✅ **2026-09-24, 21:17–21:27 ICT — backend `@59`, then frontend `release` = `79f04ba` on both hosts.**
> PR #117 released #116, the PDPA erased-dob fix, and #115 (docs). `@59` is `gas-backend.gs` at
> `3bb6288`, byte for byte. `node tools/verify-release.mjs 79f04ba` passed on both hosts (0 failures,
> 61 passes; comment on #117).
>
> ✅ **2026-09-24, 20:24 ICT — frontend `release` = `971c370` on both hosts, with backend `@58`.**
> PR #114 released #113: one weight and one day of life per infant on every screen, and Center Point's
> DOL from the birth date. Frontend only, no `clasp` step, `CONSTANTS_VERSION` unchanged.
> `node tools/verify-release.mjs 971c370` passed on both hosts (0 failures, 61 passes; comment on #114).
> ⚠️ **A new order may start from a different weight than before** (the strip's), and no one has used
> this release at a bedside yet.
>
> ✅ **2026-09-24, 17:56–17:59 ICT — frontend `release` = `b7bd722` on both hosts, with backend `@58`.**
> PR #112 released #111: alarm fatigue, the admin census, the mobile bed button, and the nurse form, which
> is **switched off** (`NURSING_LOG_ENABLED` is unset, so `@58` behaves as `@57` and nurses still save
> orders). `node tools/verify-release.mjs b7bd722` passed on both hosts (0 failures, 61 passes; comment on
> #112). ⚠️ No one has used this pairing at a bedside yet.
>
> ✅ **2026-09-24, 14:17–14:24 ICT — backend `@57`, then frontend `release` = `77ed485` on both hosts.**
> PR #110 released three PRs: #107, the pre-meeting review's frontend fixes, including the outborn DOL/dob
> blocker; #108, the backend batch; and #109, the clinical decisions. `@57` is `gas-backend.gs` at
> `68e302f`, byte for byte. `verify-release.mjs 77ed485` passed on both hosts (0 failures, 61 passes;
> comments on #110).
>
> ✅ **2026-09-22, 23:02 ICT — frontend `release` = `31a4226` on both hosts, with backend `@56`.** PR #92
> released #91: the KCMH TPN team's feedback, a two-sheet order form and no trailing zeros. At 23:08 ICT
> `node tools/verify-release.mjs 31a4226` passed on both hosts (0 failures, 59 passes; comment on #92).
> ⚠️ **It changes the pharmacy form**, and pharmacy and the TPN team have not been told (`BACKLOG.md`
> § Now). ⚠️ No one has used it at a bedside or printed the two-sheet form on the ward printer yet.
>
> ✅ **2026-09-22, 21:16 ICT — frontend `release` = `edbd11f` on both hosts, with backend `@56`.** Two
> frontend releases today. **PR #85** (17:39 ICT, `066528d`) shipped eight PRs: the Calculator button
> (#82), the new palette, login screen and two-tone N (#81, #83), the reprint hold (#76), #84's backend
> source (already live as `@56`), and #78–#80 (docs and a test fix). **PR #88** (21:15 ICT, on Praew's
> instruction) shipped #87 on top: a green accent on a neutral ground, the wordmark in the topbar, the
> Calculator button on the Dashboard only, and no sideways drag on a phone. On both hosts every file
> the app loads is byte-identical to `edbd11f`. ⚠️ **The app icon changed**, and ⚠️ **no one has opened
> either release on a phone yet**: a desktop Chromium at 390×844 rendered the login screen with nothing
> to drag sideways, but did not sign in. See "How the 2026-09-22 frontend releases were verified".
>
> ✅ **2026-09-22, 16:34 ICT — backend `@56`, with frontend `release` = `96afcd0` on both hosts.** `@56`
> is PR #84, with #86 folded in. Every Chula Google Workspace domain signs in with Google and gets no
> NeoFeed password, and a forced password change is served at once. It was checked live without
> credentials, and Praew's sign-in rule was run against the deployed code, but ⚠️ **no one has signed in
> on `@56` yet**. See "How the 2026-09-22 backend deploy was verified".
>
> ✅ **2026-09-18, 11:17 ICT — frontend `release` = `96afcd0` on both hosts, with backend `@55`.** Two
> frontend deploys today: the 2026-09-17 review (PR #74, 09:10 ICT), then the ward requests plus
> Soluvit/Peditrace × Factor (PR #77, 11:17 ICT). On both hosts the shell and every script it loads
> are byte-identical to `release`. ⚠️ **#77 changed the pharmacy form**: every new NICU/SCN order
> starts with 30 mL dead space, and Soluvit and Peditrace are now × Factor. `BACKLOG.md` asked for
> pharmacy to be told before it shipped, and nothing records that it was. ⚠️ **No one has reported
> using either frontend yet**, and `curl` runs no JavaScript. Next: pharmacy, then the bedside session
> (`BACKLOG.md` § Now).

**Updated 2026-11-01** · ⚠️ **Frontend `release` = `ecf3343` (PR #208, 2026-11-01), with backend `@66`
unchanged; #208's verification is not recorded here yet, and the banner above still describes #204.** #208
released #205; #204 released #203 and #202. Before it, #201 released #200, #177, #178 and
#199, and `@66` carries #190's backend half with them (marked below). Caught up with #201 by PR #202,
with #204 by PR #205, and with #206's merge and #208's release by PR #207.
- ⏳ **PR #202, `sheetHealthReport` names each measurement cell to fix, by row and column, and counts the
  cells of M–P that are not JSON: merged into `main` on Pp's instruction ("merge ตอน CI ผ่าน"), and in
  `release` since #204; not in the script's HEAD until `clasp push`.** Only the Apps Script editor runs that function, so there is nothing
  to release and no `clasp update-deployment` to make: `clasp push` puts it in the script's HEAD, where Pp
  runs the report. No value, name or sessionId in its output. `CHANGELOG.md`
  2026-10-30.
- ✅ **PR #203, the Dashboard's Trend graph joins its days with straight lines, and an order dated before
  the admission day is drawn on the chart: released by PR #204 (`caecf04`, 2026-10-31), ⚠️ not yet verified
  on either host (banner). On Pp's report of 2026-10-30 ("ทําไมกราฟมันถึงโค้งไปโค้งมา").** The line was a Catmull-Rom curve that, with days unevenly spaced, ran
  past the newest dot, off the axis, and looped back. Frontend only (`log.jsx`), no `clasp` step, no
  calculation or printed figure. The Fenton chart was checked and is unchanged. Vera: NO BLOCK (outside
  her scope). `CHANGELOG.md` 2026-10-30 (3).
- ⏳ **PR #205, the Save card's "changes from the previous order" is a table (รายการ · เดิม · ใหม่ · หน่วย),
  with room either side of the arrow: merged into `main` on Pp's instruction ("merge แล้ว ทำ release PR
  ได้เลย"), and in `release` since PR #208 (`ecf3343`, 2026-11-01); ⚠️ its verification is not recorded
  here yet.** On Pp's request of 2026-11-01 ("ทำเป็นตาราง
  ให้อ่านง่ายขึ้น"). On screen only (`calculator.jsx`): the same changes, written the same way, with the old
  value, new value and unit each in a column. The printed form's one-line list is unchanged. No calculation,
  figure or saved field, no `clasp` step. Vera: NO BLOCK twice (one 🟡 on the first run, this line).
  `CHANGELOG.md` 2026-11-01.
- ⏳ **PR #206, Step 3's "No TPN" tick and the check that the feeds alone are enough: merged into `main`
  on Pp's instruction ("merge #206 กับ #207 เข้า main ได้เลย"); not released until its `main → release` PR
  merges.** On Pp's request of 2026-11-01 ("มุมติ๊กขวาบน ช่อง tpn ว่า ไม่มี tpn"). The tick clears the bag and skips
  Step 3, and saves as `calcInput.noTpn`. An order with no TPN cannot be submitted until it is ticked
  (`CR-NO-TPN-TICK`), so every feeds-only order needs the tick. With it on, a counted feed below 80 mL/kg/d,
  or below the day's fluid requirement where that is lower, is critical and asks a reason that prints
  (`CR-NO-TPN-EN`); more than 20 below the fluid plan is amber (`CR-NO-TPN-PLAN`). An NPO day now needs
  the tick and a reason. **A No TPN order prints no TPN order** (Pp): only a short sheet, for its oral orders,
  on the day TPN stopped, or as a same-day revision of a TPN order; it says only "No TPN today" or, those
  two days, "TPN stopped today" (oral orders alone stopped printing on 2026-12-19, entry above); otherwise nothing, and the ward's Print order list marks it "No
  TPN — ไม่ต้องพิมพ์" and leaves it out of Print ทั้งหมด. This changes the printed order. No calculation, figure on a printed TPN
  order, or `CONSTANTS_VERSION` moves; no `clasp` step. ⚠️ The ward should hear of the new tick before
  release, and pharmacy that a No TPN day prints at most a short sheet. Q20 answered by Pp: the lower of 80 and the day's
  requirement, 80 itself enough. `CHANGELOG.md` 2026-11-01 (2).
- ⏳ **PR #207, the 1,250 mL bottle and the over-full bag are one stop on screen, "Bag cannot be made
  (ใส่ถุงไม่ได้)": in review (draft), on Pp's request of 2026-11-01.** One alert and one red line under Submit,
  naming whichever limit holds. Both rules, what blocks, and the stop IDs are unchanged; every other stop
  is as it was. No calculation, printed figure or `CONSTANTS_VERSION`; no `clasp` step. ⚠️ When it is
  released, the ward hears the new name: "Bag cannot be compounded" (still owed to them, banner of
  2026-10-28) is shown as "Bag cannot be made (ใส่ถุงไม่ได้)" and covers the 1,250 mL bottle too (Vera).
  `CHANGELOG.md` 2026-11-01 (3).
- ⏳ **The whole-app hardening PR (#211), five findings of the attack pass of 2026-10-30: merged into `main` on Praew's
  instruction, not live.** Backend only: live only after `clasp push` and `clasp update-deployment`, on Pp's go-ahead, with no
  `main → release` step of its own. A login flood should stop at 61 `Audit_Log` rows an hour (`CHANGELOG.md` has the worst case), and a replayed Google
  token asks Google once; size caps on `calcInput` and the registry's text; a new sessionId must be `NF-` and six digits. The
  account lock stays, written into `REFERENCE.md`. ⚠️ **The possible-duplicate question no longer names an infant
  outside the caller's sync: this reverses Pp's own 2026-09-27 "every row", and she accepted that on 2026-11-03.** No calculation,
  figure or `CONSTANTS_VERSION`. `CHANGELOG.md` 2026-11-02.

**Updated 2026-10-28** · ✅ **Backend `@65` and frontend `release` = `ac1b15b` (PR #198) are live, and
both are verified.** #198 released #175 at 20:35 ICT and the backend went `@64` → `@65` after it; #197
released #190's frontend half, #192 and #179 at 19:21 ICT; #195 released #188 at 17:39 ICT; #194 released
#191 at 17:09 ICT; #186 released #183 at 14:43 ICT; #184 released #182, #185, #181, #180 and #173 at 13:58
ICT (banners). Caught up with #184 by PR #183, with #186 by PR #176, with #194 and #195 by PR #179, and with
#197 and #198 by PR #177.
- ✅ **PR #190, the backend reads a patient status as the client does (the PR that adds
  `test/verify-status-read-1028.cjs`), on Pp's instruction ("แก้ backend ให้อ่าน status แบบเดียวกับ client"):
  live.** Edit session's "เลือก Status" half was released by #197; the `gas-backend.gs` half went out in `@66`
  on 2026-10-29 (top banner), not on its own as first planned: Pp lifted the one-day wait on 2026-10-29
  (`CHANGELOG.md` 2026-10-29 (3)). `sheetHealthReport` showed `statusNotCanonical: 0` before the switch, so
  no row changed what the ward sees. A save that keeps an unknown status ("Expird") is refused in Thai
  instead of written as Active. `CONSTANTS_VERSION` unchanged. `CHANGELOG.md` 2026-10-28 (10).
- ✅ **PR #191, a help request can carry its picture on the Workers host: live, released by #194 (banner
  above) on Pp's instruction ("merge เข้า release ได้เลย after CI passed", 2026-10-28).** The form opened the picked file as a `blob:` URL, and
  `_headers`' `img-src` does not allow `blob:`. So no browser on the Workers host could attach a picture:
  Pp's iPhone, and Android and desktop the same. It now opens a `data:` URL. Frontend only (`app.jsx`),
  no `clasp` step. `CONSTANTS_VERSION` and `_headers` are unchanged. Vera: NO BLOCK. ⚠️ Not yet tried
  from a real iPhone or Android phone. `CHANGELOG.md` 2026-10-28 (7).
- ✅ **PR #183, the ward list's status chip changes the status and its bed chip is the ⇄ button; Expired
  asks first: live, released by #186 (banner above) on Pp's instruction ("1+2": yes to the Expired
  question, and to merge and deploy).**
  Frontend only, no `clasp` step. `CONSTANTS_VERSION` unchanged; no calculation or printed figure changes.
  A status change saves where Edit session saves it (`registerPatient`, `status` + `statusDate` only).
  Vera: NO BLOCK three times. `CHANGELOG.md` 2026-10-28 (5).
- ✅ **PR #188, on a phone the archive opens out from under the Calculator button: live, released by #195
  (banner above) on Pp's instruction ("Merge and deploy", 2026-10-28).** Pp could bring an infant back from a PC and not from a phone: once the archive was opened, the
  first archived card's status chip was under the Calculator button and its Edit under the bottom nav, and
  a tap on the chip opened the quick calc. Opening the archive now scrolls it to the top of the list.
  Frontend only, no `clasp` step, no figure. `CHANGELOG.md` 2026-10-28 (8).
- ✅ **PR #182, Step 2's two feeds: live, released by #184 (banner above) on Pp's instruction ("Merge and
  deploy", 2026-10-28)**, with #173 riding along (nothing of #173 is served). Each feed is a milk, then its kcal/oz, a volume and feeds a day;
  two feeds are summed into every figure, and together must fill a regular schedule (8 = q3h, 6 = q4h)
  of at most 8 a day; 6 + 2 is allowed (Pp, after the merge into `main`; follow-up PR from the same
  branch, released with it; `CHANGELOG.md` 2026-10-28 (4)). Frontend only, no `clasp` step. **`CONSTANTS_VERSION` stays `2026-10-27.2`, by Pp's
  decision**: after a revert, or on a ward tab loaded before the release, a two-feed order shows and
  prints feed 1 only, unheld. No second clinician has checked the two-feed figures. Open for Pp: Q18
  (one feed above 8 a day). NF-17's two-feed check: PR #189, merged (below). Vera: NO BLOCK three times.
  `CHANGELOG.md` 2026-10-28.
- ✅ **PR #181, Print ทั้งหมด / Print ที่เลือก with a tick per infant on a ward's Print order list, and no
  Calculator button there: live, released by #184 with #182 (banner above), on Pp's instruction ("Merge
  and deploy", 2026-10-28).** Frontend only (`app.jsx`,
  `registry.jsx`, both shells), no `clasp` step, `CONSTANTS_VERSION` unchanged, and the printed sheet is
  the same: each ticked order opens one at a time through the existing Print gate, the next only on a tap
  of ถัดไป. Vera: NO BLOCK twice. ⚠️ Not yet tried on a ward phone or iPad: that ถัดไป cannot be reached
  while a print sheet is still open. `CHANGELOG.md` 2026-10-28 (2).
- ✅ **PR #180, no Copy Order on a patient's order: live, released by #184 (banner above), on Pp's
  instruction ("If CI passed, merge and deploy", 2026-10-28).** Frontend only, no `clasp` step, `CONSTANTS_VERSION` unchanged. A patient's
  order leaves NeoFeed only as the printed form; the quick calc keeps "คัดลอกผลคำนวณ" (Pp: "Quick calc
  ให้ยังมีคัดลอกผล"). Pp on HIS and LINE: "ไม่มีใครวาง order ลง HIS หรือ LINE". ⚠️ Still open: whether the
  Thai ward manual names Copy Order. Vera: NO BLOCK.
  `CHANGELOG.md` 2026-10-28 (3).
- ✅ **PR #175, a bag whose stocks exceed its volume cannot be ordered (Q2 of the clinical-rules skill), and the
  backend and Center Point refuse a stopped order: live, released by #198 and then the backend `@64` →
  `@65` (banner above), on Pp's instruction ("merge and deploy", 2026-10-28).** Frontend and backend, `CONSTANTS_VERSION` unchanged, and #174 rides
  along in the release (it serves no file). **Release the frontend first, then `clasp deploy`:** the backend refuses a
  submitted row that comes with no stop list, so deployed first it would refuse every Submit
  (`REFERENCE.md` § Backend), and to roll the frontend back past it, roll the backend back first.
  Once it is live, a tab opened before the release is refused once with
  "แอปในแท็บนี้เป็นรุ่นเก่า รีเฟรชหน้าแล้วบันทึกใหม่"; a draft still saves. Before the release, doctors hear that
  a negative WFI now blocks Submit ("Bag cannot be compounded" no longer takes a reason), and that a saved
  order with a negative WFI no longer prints until it is fixed and saved again. Center Point's half is
  NICU-Center-Point PR #39. `CHANGELOG.md` 2026-10-28 (11) and (12).
- ✅ **PR #177, NF-12, the breast milk the Calculator assumes and each result's working: merged into `main`
  on Pp's instruction (she answered "ก" to "merge NF-12 (#177) and NF-02 (#178)?", 2026-10-28, after
  release #198); live, released by #201 (top banner).** Frontend only, no `clasp` step,
  `CONSTANTS_VERSION` unchanged; nothing printed moves. Step 2 names the breast milk assumed per 100 mL and
  what HMF adds, with their sources; Step 3 gets four closed "ที่มาของตัวเลข" buttons (GIR, Osmolarity,
  Energy, Protein). With `main` merged in, both read the feeds given, one line per feed (#182's two feeds),
  and a day with no feed names no milk. Vera: NO BLOCK before and after the merge. Open for Pp: whether the print carries
  the assumption line, which HMF the ward uses, and the warning's wording. `CHANGELOG.md` 2026-10-28.
- ✅ **PR #199, Step 2 no longer shows a developer comment as text: merged into `main` on Pp's instruction
  (she chose it for the release of 2026-10-29); live, released by #201 (top banner).** From
  release #184 to #201 every ward device showed "// The same three columns as the Volume / Frequency row
  below…" under "Step 2 · Enteral feeding", once per feed picker: #182 wrote a `//` comment between JSX
  children. It is a `{/* … */}` comment now. Frontend only; no `clasp` step, no figure moves,
  `CONSTANTS_VERSION` unchanged. `tools/ci_bans.js`
  `jsx-comment-text` fails CI on the next one. Vera: NO BLOCK. `CHANGELOG.md` 2026-10-28 (14).
- ✅ **PR #200, the nutrition team's meeting of 2026-10-28, after Vera's four reviews: merged into `main` on
  Pp's instruction (she chose it for the release of 2026-10-29); live, released by #201 and then backend
  `@66` in the same sitting (top banner).** `CONSTANTS_VERSION` 2026-10-28.1. Submit saves and locks the
  order, an edit is a revision printed "Revision · ฉบับที่ N", only the doctor's sheet prints, Vitalipid is
  rounded down with a 1 mL floor, Mg is typed in mg/kg/d (below 1 is critical), PED AMINE is named, an old
  submitted order is revised and an admin can delete a submitted order. `@66` refuses a Submit computed on a
  version older than 2026-10-28.1 (`MIN_SUBMIT_CONSTANTS_VERSION`), so a tab opened before the release must
  be reloaded. ⚠️ Pharmacy and the ward have not been told yet (`BACKLOG.md` § Now). ⚠️ No second clinician
  has reviewed it; the ward starts on 16 Nov. `CHANGELOG.md` 2026-10-28 (13), (14) and 2026-10-29 (1)–(4).
- ✅ **PR #178, NF-02: a `Usage_Log` tab, one row per completed calculation, counted per ward per week,
  and a Usage chart on the Admin page: merged into `main` on Pp's instruction (she answered "ก" to "merge
  NF-12 (#177) and NF-02 (#178)?", 2026-10-28, after release #198); live, released by #201 and then
  backend `@66` (top banner).** `CONSTANTS_VERSION` unchanged. Its backend went out in `@66` with #190's
  and #200's, not as a later `@67` as first planned (`CHANGELOG.md` 2026-10-29 (4)); no new scope, no
  Script Property. `getSheetUsage` makes the `Usage_Log` tab on the first completed calculation, and until
  then the card reads ยังไม่มีข้อมูล. No patient field in the row or the chart's reply. NF-31, per-user counts: not built; M1's `getUsageMetrics()` gives weekly
  users instead (Pp, 2026-10-28, `BACKLOG.md`). `CHANGELOG.md` 2026-10-28 (NF-02) and (NF-02, Admin chart).

**Updated 2026-10-27** · ✅ **Backend `@64` and frontend `release` = `08c298d` are live, and both are
verified.** Caught up with #167 by PR #168, the next PR on the repo, as #167 asked. *(#168–#171 below
went live with #172 on 2026-10-27; #173 goes with #182.)*
- ⏳ **PR #174, NF-08: `tools/ci_bans.js` fails CI on a patient identifier, a raw sheet cell or a
  secret in a log: merged into `main` on Pp's instruction** (2026-10-28: #174, #176 and #179 into `main`
  after release #184, no release of their own). CI and docs only: neither host serves `.github/`,
  `test/`, `tools/` or `*.md`, so no served file changes and nothing to release. Its three log rules pass
  on `main` with #180–#185 merged in. `CHANGELOG.md` 2026-10-28.
- ⏳ **PR #176, NF-28: every reference cell in `data.js` is checked in `harnesses` before a release:
  merged into `main` on Pp's instruction** (the same answer as #174). Tools, tests and docs only, so no
  served file changes and nothing to release. With #182 merged in, the check failed on #182's new
  `EN_FEEDS_PER_DAY_MAX` (no unit) and its `D.EN_PRODUCTS` dropdown, as built to; both are fixed in the
  PR. Its 38 proposed ranges in `tools/reference-tabs.json` wait for Pp. `CHANGELOG.md` 2026-10-28.
- ✅ **PR #189, NF-17 for two feeds: `verify-calc-sum.cjs` § 3 checks that two feeds add up from each
  alone, saved, shown and printed, and follow a typed change: merged into `main` by Pp on 2026-10-28 at
  16:15 ICT (`edf2a92`).** Test and docs only: neither host serves `test/` or `*.md`, so nothing to
  release, and `harnesses` runs it on every PR from now on. It also repairs negative control 1, which
  `main` had broken. `CHANGELOG.md` 2026-10-28 (6). Recorded here by the next PR on the repo, not by its
  own: #193, which only recorded this merge, was closed unmerged on Pp's instruction.
- ⏳ **PR #179, NF-05: a release PR starts from `.github/PULL_REQUEST_TEMPLATE/release.md`, with
  before-and-after numbers and the rollback steps: merged into `main` on Pp's instruction** (the same
  answer as #174). Docs and a PR template only, so nothing to release. The next release PR is opened with
  `--template release.md`. Its question on the 25 old backend deployments waits for Pp (`BACKLOG.md` §
  Now). `CHANGELOG.md` 2026-10-28.
- ✅ **PR #196, one piece of work, one PR: `AGENTS.md` states Pp's rule that no PR only records another
  PR (its merge, a release, a tag), and `REFERENCE.md` § Deploying extends its deploy rule to merges:
  merged into `main` on 2026-10-29 at 06:36 ICT (`432a603`).** Docs only, so nothing to release; recorded
  here by PR #177, the next PR on the repo. It also carries #189's ✅ above, as the
  rule asks. `CHANGELOG.md` 2026-10-28 (13).
- ✅ **PR #173, Pp's clinical-rules skill (NF-04): released by #184 (nothing of it is served); merged into
  `main` on Pp's instruction (she answered
  "ก" to "merge #173 เมื่อ CI ผ่าน").** Nothing in it reaches the ward: a skill under `.claude/skills/`,
  one harness and docs, and neither host serves `.claude/` or `test/`. `CONSTANTS_VERSION` unchanged.
  Agents load `neofeed-clinical-rules` before touching calculation code, and
  `test/verify-clinical-rules.cjs` (607 checks) runs its cases in CI. Its 17 clinical questions stay open
  for Pp. Vera: NO BLOCK. `CHANGELOG.md` 2026-10-27 (5).
- ✅ (live since #172) **PR #171, every stock mL to one decimal and a stop at 0 mL: merged into `main` on Pp's instruction
  ("merge PR #171 เข้า main หลัง CI ผ่าน ยังไม่ต้อง release"); not live until a `main → release` PR.**
  Frontend only, no `clasp` step. **`CONSTANTS_VERSION` `2026-10-27.2`**; released with #170, one re-save covers both. Before its
  release, pharmacy hears that K₂HPO₄, MgSO₄, ZnSO₄ and heparin print to 0.1 mL (MgSO₄ 0.53 → 0.5), and
  doctors that an additive under 0.05 mL now blocks Submit ("Stock rounds to 0 mL"). MgSO₄ is always
  10%: a row saved as 50% now prints the 10% mL. Vera: NO BLOCK four times. `CHANGELOG.md`
  2026-10-27 (4).
- ✅ (live since #172) **PR #170, the nutrition unit's and TPN team's answers of 2026-10-25: merged into `main` on Pp's
  instruction ("merge PR #170 เข้า main ได้เลย ยังไม่ต้อง release"); not live until a `main → release`
  PR.** Frontend only, no `clasp` step. **`CONSTANTS_VERSION` is `2026-10-27.1`**, so every saved order
  is saved again before it prints. Before its release: Center Point's copy of `tpn-document.mjs` gets the
  two new feed labels, the ZnSO₄ stock label is photographed, and pharmacy hears that the back sheet
  prints ZnSO₄ mL and the front sheet new Normal Requirement bands (`BACKLOG.md` § Now). Vera: NO BLOCK
  twice. `CHANGELOG.md` 2026-10-27, (2) and (3).
- ✅ (live since #172) **PR #169, bringing a discharged infant back from a phone: merged into `main` on 2026-10-22; not
  live until a `main → release` PR.** Recorded here by #170, the next PR on the repo.
- ✅ (live since #172) **PR #168, a caution for a bag without amino acid or MgSO₄, and a bag's route is pressed, never
  assumed: merged into `main` on Pp's instruction ("merge PR #168 เข้า main เมื่อ CI ผ่าน"); not live
  until a `main → release` PR.** Frontend only, no `clasp` step. `CONSTANTS_VERSION` unchanged; a no-bag
  order, reprinted, ticks neither route box. The ward should hear before the release that a bag's route
  now has to be pressed. Vera: NO BLOCK twice. `CHANGELOG.md` 2026-10-21.
- ✅ **PR #159, `EN_DB` from the Chula handbook pages, not the AI extraction: live, released by #167 on
  Pp's instruction ("Release 159 เลย"; banner above), after she chose the book as the source, Chula p. 10
  for the HMF and PF 20 kept as it was.** Frontend only, no `clasp` step. **`CONSTANTS_VERSION`
  `2026-10-11.1` → `2026-10-17.1`**: printed EN figures move for every formula feed and for BM + HMF, so
  every saved order has to be saved again before it prints. No second clinician has signed off yet.
  `CHANGELOG.md` 2026-10-17 (6), 2026-10-20 (2) and (3).
- ✅ **PR #160, an order saved before 2026-09-18 prints and copies only after it is saved again:
  live, released by #166 on Pp's instruction ("Release 160"; banner above).** Frontend only, no `clasp` step. `CONSTANTS_VERSION` stays `2026-10-11.1`, Pp's
  answer to the PR's question. `CHANGELOG.md` 2026-10-17 (5) and 2026-10-20.
- ✅ **PR #164, no "LBW" under a birth weight of 2500 g or more: live, released by #165 on Pp's
  instruction (banner above).** Frontend only, no `clasp` step.
  `CONSTANTS_VERSION` unchanged; the session header is hidden in print. `CHANGELOG.md` 2026-10-19 (4).
- ✅ **PR #162, NF-19: `tools/ci_bans.js` fails CI on a raw `toFixed(n)` (the trailing-zero rule):
  merged into `main` on Pp's instruction ("merge PR #162 เข้า main ได้เลย").** CI and docs only: neither host
  serves `.github/`, `test/`, `tools/` or `*.md` (`.assetsignore`, `_config.yml`), so no served file changes;
  release #163 carried it.
- ✅ **PR #161, weight from 36.5 weeks drawn and read on Fenton's growth-monitoring curve
  (`FENTON_WEIGHT_GROWTH_LMS`, solved from fentongrowth.ca), a lone DOL-1 weight on the size-at-birth
  rows: live, released by #163 on Pp's instruction ("release #163 ตามขั้นตอน: dev local, รอ harnesses ผ่าน,
  merge, verify-release ทั้งสอง host แล้ว tag").** Frontend only, no `clasp` step. `CONSTANTS_VERSION`
  unchanged. `CHANGELOG.md` 2026-10-19 (2).
- ✅ **PR #158, the Fenton rows drawn at GA + 0.5, DOL 1 read at exact GA, the readout's ordinals, and
  Length and HC saying they are not verified: live, released by #163 (banner above).** Frontend only, no
  `clasp` step. `CONSTANTS_VERSION` unchanged: no Fenton figure is printed or saved. `CHANGELOG.md`
  2026-10-17 (1)–(4) and 2026-10-19.
- ✅ **PR #156, Back asks before it closes a form, Back after Back stays in the app, and dev local before
  every release: live, released by #157 on Pp's instruction ("merge แล้ว deploy").** Frontend only, no
  `clasp` step. `CONSTANTS_VERSION` unchanged.
- ✅ **PR #154, the stats tiles filter the list, Print order per ward on the gate, and Back inside the app:
  live, released by #155 on Pp's instruction ("merge ตอนนี้", after a local dev run).** Frontend only.
  `CHANGELOG.md` 2026-10-12 (1) and (2). ⚠️ In this release a second Back in a row, with no tap between,
  can leave the app (banner above).
- ✅ **PR #153, NF-17: the printed bag adds up, and WFI comes from the printed prepared volume: live,
  released by #155.** `CONSTANTS_VERSION` `2026-10-11.1`: orders saved before 11:27 ICT on 2026-10-12 are
  saved again before they print (`CHANGELOG.md` 2026-10-11 (8)).
- ✅ **PR #152, product documents out of the public repo: released by #155.** Docs only, no served file.
- ✅ **PR #150, peripheral K⁺: the maximum alone: live, released by #151 on 2026-10-11 at 19:38 ICT.**
  Merged into `main` on Pp's instruction ("merge #150 แล้วลบ worktree เก่าเลย"). Pp, on PR #137: "ให้เหลือแค่ max 60",
  and 2026-10-11: "> 60 peripheral จะสั่งไม่ได้" (`CHANGELOG.md` 2026-10-11 (6)). Where red is the maximum
  (peripheral), the tile line, the caution, the form, the back sheet and Copy order say "max 60" and nothing
  about confirming above it; central is unchanged. Frontend only, no `clasp` step. `CONSTANTS_VERSION`
  unchanged: no limit moved. ⚠️ **It changes what the printed form says**; forms already on the ward keep the
  old wording until reprinted, with the same numbers.
- ✅ **PR #134, the agent's environment: merged into `main` on Pp's instruction ("fix and merge"), and
  released with #148.** No served file changes, so nothing was deployed by it. Merge
  commits only, the browser sections in CI, LF checkouts, `AGENTS.md` and Vera, the pre-PR review
  (`CHANGELOG.md` 2026-10-11 (4) and (5)). `AGENTS.md` now points at OpenSpec too (#146).
- ✅ **PR #146, OpenSpec: merged into `main` on Pp's instruction ("merge PR146 เลย"), and released with
  #148.** No served file changes, so nothing was deployed by it. Pp, 2026-10-11:
  "ลองติดตั้งใน NeoFeed เลย" (`CHANGELOG.md` 2026-10-11 (3)). Adds `openspec/` and the `/opsx:*` commands
  and skills for Claude Code and Codex. `.assetsignore` and `_config.yml` keep `openspec/` and `.agents/`
  off both hosts, and `verify-build-shells.cjs` 5.7–5.8 pin that. `CONSTANTS_VERSION` unchanged.
- ✅ **PR #149, a tile that is fine says nothing: live, released by #148 with #147 on Pp's instruction ("merge
  แล้ว deploy", with "แก้ก่อนปล่อย" for this fix).** Frontend only. Pp, 2026-10-11, once she saw where the words
  appear: "ไม่แสดง In range ตอนปกติ" (`CHANGELOG.md` 2026-10-11 (2)). `CONSTANTS_VERSION` unchanged.
  - *In range* and *OK* are gone: an ok tile has no chip, and an ok stat in the registry has no tick.
- ✅ **PR #147, severity as a word and a shape, and no colour emoji on any screen: live, released by #148
  on Pp's instruction ("merge แล้ว deploy").** Frontend only, no `clasp` step. Pp, 2026-10-11, after a
  Hallmark audit of the live app: "แก้ตามภาพนี้ทั้งหมด"
  and "จัดการ emoji ในทุกหน้าเลย" (`CHANGELOG.md` 2026-10-11). `CONSTANTS_VERSION` unchanged.
  - A calculator tile that is off its range says so with a shape and a word beside its label (*Low*,
    *High*, *Caution*, *Critical low*, *Critical high*); a tile that is fine says nothing (PR #149, above).
    The side stripe is gone; the hues and the meter are not. The registry's *Logged today* and *Needs
    entry* get a triangle or an octagon when they are off.
  - ⚠️ **The words are inferred from the meter's zones, not given by a clinician.** They are the strings in
    `statusWord` (`calculator.jsx`): confirm them or change them there.
  - No colour emoji is drawn as an icon on any screen any more; ✓ / ⚠ prefixes on toasts and ☐ ☑ on the
    printed form are plain text and stay.
  - ⚠️ Not checked yet: the chip on a real tablet and a phone at the bedside. `verify-release.mjs 8fa5d2b`
    proves the served bytes, not how it looks (comment on #148).
- ✅ **PR #144 is live**, released by PR #145 on Pp's instruction ("merge แล้ว deploy") on 2026-10-09 at
  19:30 ICT: `release` = `1fce931`, whose tree is `main` at `c47d6ea`, with backend `@64` (`clasp`, no new
  scope) first. `verify-release.mjs 1fce931` passed on both hosts (comment on #145). Pp,
  2026-10-09: "ให้ปุ่ม help button อยู่บนขวา ใกล้ชื่อ login" and "ให้แนบรูปที่ครอปไว้ ได้ด้วย"
  (`CHANGELOG.md` 2026-10-09 (2)). `CONSTANTS_VERSION` unchanged.
  - The topbar's help button opens the same form as the menu item: ขอความช่วยเหลือ on a wide screen,
    ช่วยเหลือ on a phone, the icon alone from 310 to 359 px, the menu item only below that.
  - One picture, redrawn by the app as a JPEG of at most 1600 px with no EXIF, mailed as an attachment.
    The backend refuses anything that is not a JPEG by its first bytes, or is over 1.5 MB.
  - ⚠️ A screenshot can show a patient. The form asks for names, beds and HN to be cropped out and shows
    the picture before it goes; nothing enforces it. DPO note pending (`BACKLOG.md`).
  - ⚠️ An old frontend against `@64` is unchanged; this frontend against `@63` would mail the request
    without its picture, so the backend goes first.
  - ⚠️ **Not checked yet:** a real request with a picture, sent from a phone, arriving at
    praew.tvl@gmail.com; a real iPhone.
- ✅ **PR #142 is live**, released by PR #143 on Pp's instruction ("deploy เลย") on 2026-10-09 at 18:01 ICT:
  `release` = `679e9db`, whose tree is `main` at `d59e156`. Shells only
  (CSS), no `clasp` step, `CONSTANTS_VERSION` unchanged (`CHANGELOG.md` 2026-10-09). Pp, from an iPhone:
  "หน้าล้นใน iphone 18 และยังไม่เห็นปุ่ม ขอความช่วยเหลือที่ให้ส่ง email".
  - The topbar's patient search was 14 px, so iOS zoomed the page in on a tap and stayed zoomed. That cut the
    sheet off at the right and left the avatar, and the help menu behind it, off screen. Now every text field
    is 16 px on a phone and on any touch screen, and the avatar is a 44 px target.
  - A dialog never runs past the screen: on a sideways phone, the help form's ส่ง was below the edge.
  - ⚠️ Not checked on a real iPhone yet. A phone still zoomed in from before needs one pinch out.
- ✅ **PR #139 is live**, released by PR #140 on Pp's instruction ("merge แล้ว deploy") on 2026-10-08:
  backend `@63` at 21:38 ICT, then `release` = `6bb00d8` at 22:31 ICT. Frontend and backend, in either order
  (`CHANGELOG.md` 2026-10-08 (2)). From an outside review of `62b6dec` that saved a 900 g infant's order
  dosed at 8,500 g. Pp decided the threshold in chat.
  - **TPN calc. weight outside 200–8,000 g:** no Submit, no draft, and the backend refuses it.
  - **A typed weight more than 20 % from the automatic one** is a critical alert, ordered only with a typed
    reason, which prints. `CONSTANTS_VERSION` stays `2026-10-08.1`: no dose moves.
  - ⚠️ A saved order with a typed weight more than 20 % away and no reason on file needs a re-save with a
    reason before it prints. #138's version bump already asks every older order for one re-save.
- ✅ **PR #137 is live**, released by PR #138 on Pp's instruction on 2026-10-08 at 20:45 ICT: `release` =
  `ff5aa43`, whose tree is `main` at `453108a`. The peripheral K⁺ maximum is 60 mEq/L; above it the order
  cannot be saved or printed (a draft can). Central is unchanged. **`CONSTANTS_VERSION` `2026-09-28.1` →
  `2026-10-08.1`**, so an order saved before 20:45 ICT prints again only after it is saved again.
  `verify-release.mjs ff5aa43` passed on both hosts (comment on #138).
  - ⚠️ Pharmacy and the TPN team hear about it now, after the release (`BACKLOG.md` § Now).
- ✅ **PR #135 is live**, released by PR #136 on 2026-10-06: backend `@62` at 15:49 ICT, then `release` =
  `62b6dec` at 16:01 ICT. User menu → 💬 ขอความช่วยเหลือ mails a category and a detail to
  valhalla.team.th@gmail.com, which forwards it to praew.tvl@gmail.com. Never the patient.
  - ⚠️ **Not checked yet:** a real request from the app arriving at praew.tvl@gmail.com.
- ✅ **PR #131 is live**, released by PR #133 on 2026-10-01 at 11:17 ICT: `release` = `a127baf`, whose
  tree is `main` at `2c109ab`, and `main` is an ancestor of `release` again. Frontend only: the search
  wording and a one-line All entries table (`CHANGELOG.md` 2026-10-01). `verify-release.mjs a127baf`
  passed on both hosts (comment on #133). ⚠️ Not checked yet: a real phone on this release.
- ✅ **PR #129 is live**, released by PR #130 on Pp's instruction ("เมื่อ review PR129 เสร็จ ให้ merge and
  deploy เลย") at 21:33 ICT: `release` = `3ae2e18`, a squash merge whose tree is `main` at `0fe760d`.
  `verify-release.mjs 3ae2e18` passed on both hosts, and post-merge CI on `release` passed (run
  36436856668; comment on #130). Frontend only: no `clasp` step.
  **`CONSTANTS_VERSION` `2026-09-18.1` → `2026-09-28.1`** (the K⁺ limit prints on the form), so an order
  saved before the release prints again only after it is saved again (`CHANGELOG.md` 2026-09-28).
  ⚠️ **It changes what the ward and pharmacy see:**
  - K⁺ in the bag by route: peripheral amber > 40, critical > 60 mEq/L; central amber > 60, critical
    > 120. **Above 200 on either line the order cannot be saved or printed**, the first limit no reason
    clears (peripheral added in review, Pp: "max 200 ทั้งสองสาย"). No upper osmolarity limit on a
    central line.
  - Lipid rate: g/kg/h to 2 decimals, amber > 0.13, critical > 0.17; lipid hours typed, 1–24.
  - Dead-space chips 30 / 50 / 100; no WFI in Step 2 (the form and the copied order keep it).
  - "20% lipid", "สารน้ำเกินแผน", the dextrose hint in g/kg/d, no grams on the amino-acid row, P per
    mL in the phosphate notes, feeds grouped preterm / post-discharge / high-energy (Pre Nan listed).
  - The form: no Nutritional Status row, and "แพทย์" with the name only.
  - ⚠️ Pharmacy and the TPN team should hear about the re-save and the K⁺ maximum at release
    (`BACKLOG.md` § Now).
- ✅ **PR #127 is live**: backend `@61` at 21:43 ICT, then released by PR #128 at 21:44 ICT on Pp's
  instruction ("clasp แล้ว merge #128 เลย"): `release` = `ec6ff6e`, whose tree is `main` at `6269b88`.
  `@61` is `gas-backend.gs` at `6269b88`, byte for byte (mirror commit `17900ce`), and all 12 backend
  harnesses passed against the file pulled back from version 61. `verify-release.mjs ec6ff6e` passed on
  both hosts (0 failures, 61 passes); post-merge CI on `release` passed (run 36327041317). Comment on
  #128. Backend + frontend, from the 2026-09-27 audit,
  on Pp's decisions that day (`CHANGELOG.md` 2026-09-27 (2)):
  - Admit date and DOL แรกรับ can be corrected again. It had been refused since release #106.
  - A new infant's id is `NF-` and six random digits. A taken id is drawn again, and the server asks
    when an infant on file has the same BW and date of birth.
  - A name with one consonant keeps its vowels (ฤดี → ฤด).
  - One source for each kind of data it touches: the name, dob from admission, "on the unit", "bed taken",
    the look-alike question (the server only).
  - **Order: `clasp` first, then release the frontend straight after.** A new frontend on `@60` would
    register the same baby twice with no question.
  - ⚠️ **It changes what the ward sees:** a new infant's NeoFeed ID (Edit, the order form, Copy Order's
    LINE text) reads `NF-` and six digits, and registering a look-alike asks first. The Thai manual
    has both since its Version 6 (2026-09-27).
  - ⚠️ **Not checked yet:** registering and correcting an Admit date at a bedside, and a real phone.
- ✅ **PR #125 is live**, released by PR #126 on Pp's instruction ("merge PR 125 แล้ว deploy") at 20:35
  ICT: `release` = `3453ba8`, whose tree is `main` at `e751f52`. Post-merge CI on `release` passed (run
  36322940298), and `verify-release.mjs 3453ba8` passed on both hosts (comment on #126). Frontend only:
  no `clasp` step (the backend
  already accepts the new `at` on a bed hop), and `CONSTANTS_VERSION` stays `2026-09-18.1`. Nothing moves
  a dose. It fixes nine bed-move bugs (`CHANGELOG.md` 2026-09-27). ⚠️ **It changes what the ward sees:**
  - a parked infant's bed cell on desktop: a "รอเตียง" chip with "จาก NICU 7" under it;
  - choosing a taken bed in ⇄ says how to swap, and the next-free shortcut offers a real free bed;
  - a bed changed in Edit now appears in "Previous beds";
  - Switch patient lists the unit first, with infants who have left dimmed at the end;
  - each patient save is followed by one sync.
  - ⚠️ **Re-shoot any manual screenshot that shows a parked infant.**
- ✅ **PR #123 is live**, released by PR #124 on Pp's instruction ("จัดการ PR 123-124 ด้วย deploy แล้วขึ้น
  live") at 15:57 ICT: `release` = `10a4272`, whose tree is `main` at `f675420`. Frontend only: no `clasp`
  step, and `CONSTANTS_VERSION` stays `2026-09-18.1`. Post-merge CI on `release` passed (run
  36307823970). Nothing moves a dose, but it changes what the ward types and sees
  (`CHANGELOG.md` 2026-09-25 (2)–(5)):
  - no calculator step is cut off on a phone (Step 3 lost its last 143 px on a 360 px Android), plus six
    more clipping or sideways-drag fixes, among them signing in on a phone held sideways;
  - registration takes ชื่อ + นามสกุล, the first two letters of each (ทองดี → ทอ), stored as "รย ทอ". A
    foreign infant takes English letters, and a name from before stays as it is;
  - the ward list searches the open ward only, and a miss offers the ward that has a match.
  - ⚠️ **Checked in Chromium only:** nobody has looked at it on a real iPhone (`BACKLOG.md` § Next).
  - ⚠️ **The stored name now holds four letters, not two**, and it prints on the order form. The DPO
    note is for later (`BACKLOG.md` § Next).
  - ⚠️ **The server's duplicate-id message still says "แก้ชื่อย่อ"**, a box that no longer exists.
    Rewording it needs a `clasp` deploy (`BACKLOG.md` § Next).
- ✅ **PR #121 is live**, released by PR #122 on Pp's instruction ("merge แล้ว deploy") at 14:50:51 ICT:
  `release` = `8e605fb`, whose tree is `main` at `55d56ba`. It is test and docs only, so no served file
  changed: `verify-nursing-backend.cjs` now builds "two days ahead" and the backend's tomorrow from one
  instant (`CHANGELOG.md` 2026-09-25 (1)). `node tools/verify-release.mjs 8e605fb` passed on both hosts
  at 15:05 ICT (61 passes, 0 failures), and its negative control failed on exactly the files expected.
  The tag `release-2026-09-25-pr122` is pushed (comment on #122).
- ✅ **PRs #118 and #119 are live.** The frontend was released by PR #120 on Pp's instruction ("merge
  ทั้งสอง PR แล้ว deploy") at 16:58:39 UTC / 23:58 ICT: `release` = `e05a78d`, whose tree is `main` at
  `67ed949`. #119's backend followed as `@60` on 2026-09-25, 12:11:30 ICT.
  - **#118, frontend only:** the Weight chip first, and no growth velocity until a weight is above
    birth weight. It makes some alarms quieter, all listed in `CHANGELOG.md` 2026-09-24 (10).
  - **#119, backend + frontend:** login-speed fixes 1–4 (`CHANGELOG.md` 2026-09-24 (11)).
  - **Deployed:** on `e05a78d`, GitHub Pages `build`/`deploy`/`report-build-status` and Cloudflare
    `Workers Builds: neofeed` succeeded.
  - ✅ **Verified from Pp's PC, 2026-09-25, 12:03 ICT:** `node tools/verify-release.mjs e05a78d` → 61
    passes, 0 failures on both hosts. As a negative control, `verify-release.mjs 79f04ba` failed on
    exactly the five served files that changed, on each host (10 failures). The tag
    `release-2026-09-24-pr120` is pushed (comment on #120). The cloud session that merged #120 could
    reach neither host (403) and could not push the tag.
  - **The post-merge `harnesses` run on `e05a78d` failed at 00:00:00.229 ICT**, because one harness
    crossed Bangkok midnight; the app was not at fault (`CHANGELOG.md` 2026-09-25 (1)).
    The one re-run passed at 00:13 ICT (run 36031082609, attempt 2). The harness fix is #121.
  - ✅ **Backend `@60`, live since 2026-09-25, 12:11:30 ICT**, deployed with `clasp` from Pp's PC on her
    instruction. It is `gas-backend.gs` at `67ed949`, byte for byte (+130/−13 on `@59`'s source; mirror
    commit `a5afe15`, pushed). All nine backend harnesses passed against the file pulled back from
    version 60 (561 checks), and a credential-free smoke test answered the same before and after
    (comment on #119). The new backend gives an old frontend the old reply, so either half can roll
    back alone.
- ✅ **PR #116 is live**, the PDPA erased-dob fix: backend `@59` from 21:17:37 ICT, then its frontend in
  PR #117 at 21:19 ICT (`release` = `79f04ba`; `verify-release.mjs` passed on both hosts, 0 failures —
  comment on #117). From about 14:22 ICT until `@59`, a growth-chart or nurse-form weight save on a
  PDPA-erased record wrote its date of birth back: `@57`/`@58`'s `updateWeights` fills an empty dob cell
  (F2, #108), and the erasure had emptied it (`CHANGELOG.md` 2026-09-24 (9)). Whether any erased row
  was refilled can only be read from the live Sheet (`BACKLOG.md` § Now).
- **Frontend:** PR #128 (`main` → `release`), merged on Pp's instruction on 2026-09-27 at 21:44 ICT:
  `release` = `ec6ff6e`, `main` at `6269b88` (#127). Its served bytes were verified on both hosts (0
  failures; comment on #128). Before it, PR #126, merged on 2026-09-27 at 20:35 ICT: `release` =
  `3453ba8`, `main` at `e751f52` (#125), verified on both hosts (comment on #126). Before that, PR #124, merged on 2026-09-27 at 15:57 ICT: `release` =
  `10a4272`, `main` at `f675420` (#123), also verified on both hosts (comment on #124). Before that, PR #122 (`main` → `release`), merged on 2026-09-25 at 14:50:51
  ICT: `release` = `8e605fb`, `main` at `55d56ba`. It changed no served file, so that app was still what
  PR #120 released on 2026-09-24 at 16:58:39 UTC / 23:58 ICT: #118 and #119, `main` at `67ed949`.
  `CONSTANTS_VERSION` is still `2026-09-18.1`. Both releases' served bytes were verified on both hosts
  (61 passes, 0 failures; comments on #122 and #120). Before them,
  PR #117 released #116 and #115 as `79f04ba` at 21:19 ICT, and PR #114 released #113 as `971c370` at
  20:24 ICT; both were verified on both hosts (comments on #117 and #114).
- **Backend:** `@61` since 2026-09-27, 21:43 ICT: #127's Admit-date, id and look-alike fixes, deployed
  with `clasp` on Pp's instruction. It is `gas-backend.gs` at `6269b88`, byte for byte (mirror commit
  `17900ce`). Rollback: `clasp update-deployment -V 60 …`. `@60`, live from 2026-09-25, 12:11:30 ICT,
  was #119's login speed (`67ed949`, mirror `a5afe15`); `@59`, from 2026-09-24, 21:17:37 ICT, carried
  #116's PDPA fix. Roll the frontend back before the backend: #127's frontend on `@60` would register
  the same baby twice with no question.
- ⚠️ **Not yet exercised by a person:** a sign-in on `@60`, whose reply now carries the first sync; a
  bedside order, a Chula Google sign-in, or a phone bed move on `@60` + `e05a78d`; a new order started
  from the single-source weight; the Growth tab's "Weight below birth weight" line; and a weight save on
  a PDPA-erased record.
- ⏸ **The nurse form waits for D7**, the DPO's sign-off (`BACKLOG.md` § Next). Only then set
  `NURSING_LOG_ENABLED`.
- ✅ **PR #113 is live**, one source for weight and day of life (and Center Point's DOL): merged into
  `main` on Praew's instruction ("merge แล้ว deploy") and released by PR #114 at 20:24 ICT (`release` =
  `971c370`; `verify-release.mjs` passed on both hosts, 0 failures — comment on #114). Frontend only, no
  `clasp` step, `CONSTANTS_VERSION` unchanged (`CHANGELOG.md` 2026-09-24 (8)).
  ⚠️ **It changes what the ward sees:**
  - the patient strip no longer shows a weight while it is typed;
  - a new order starts from the strip's weight;
  - the Calculator header names another day's order by date;
  - the Edit modal refuses an admission correction that would move a measurement onto the day of birth.
  - CP's calculator page asks for the birth date instead of a DOL.
- ✅ **PR #115 (docs only) rode PR #117 to `release`**: `REFERENCE.md` § Backend step 5, commit the clasp
  mirror and push it. `@59`'s deploy followed it (mirror `aadfe68` pushed, comment on #117).

**Previous (2026-09-22, 23:02 ICT – 2026-09-24, 14:17 ICT):** backend `@56`, and frontend releases from
`31a4226` onward, which the bullets below record as they were written.
- **Frontend:** PR #92 (`main` → `release`), merged on Praew's instruction ("merge แล้ว deploy") at
  16:02:49 UTC / 23:02 ICT: #91 (`CHANGELOG.md` 2026-09-22 (4)), whose `main` tree `c6e32b9` is exactly
  what `release` now holds. `CONSTANTS_VERSION` is still `2026-09-18.1`. Served bytes verified on both
  hosts at 23:08 ICT — see "How the 2026-09-22 frontend releases were verified".
- **Backend:** `@56` since 2026-09-22, 16:34:59 ICT: PR #84 (with #86 folded in), deployed with `clasp`
  on Praew's instruction. Every Chula Google Workspace domain (`chula.ac.th`, `student.chula.ac.th`,
  `md.chula.ac.th`, `docchula.com`, `chulahospital.org`) signs in with Google and is given no NeoFeed
  password. The temp-password gate follows how a session signed in, not its domain. Every write to a
  Staff row's password columns drops `verifyToken`'s 60 s cached copy of it, so a forced password change
  is served at once. `@56` is `gas-backend.gs` at `7efbb3b`, byte for byte (`CHANGELOG.md`, both
  2026-09-22 backend entries).
- ⚠️ **Not yet exercised by a person:** a Chula Google sign-in on `@56`, and a forced password change
  followed at once by a request. Also any frontend since 2026-09-18, today's two included. The
  frontends' provenance stamps, in `Daily_Log` columns AF–AG and in every printed order's footer, can
  show them in use without a bedside session — see those sections.
- ✅ **PR #91 is live**, released by PR #92 at 23:02 ICT. It carries the KCMH TPN team's feedback, a
  two-sheet order form and no trailing zeros (`CHANGELOG.md` 2026-09-22 (4)); its post-release check is
  the comment on #92.
  - What changes: ZnSO₄ with a 5 mg/day stop, a K⁺-in-bag tile, lipid in g/kg/h, Glycophos mL, and the
    saver's name on the form.
  - It is frontend only, with no `clasp` step, and `CONSTANTS_VERSION` stays `2026-09-18.1`.
  - ⚠️ **It changes the pharmacy form.** The front is the KCMH paper layout and the back is the
    compounding detail. Pharmacy and the TPN team still need telling (`BACKLOG.md` § Now).
- ✅ **PR #93 is live**, released by PR #94 (2026-09-22): the quick-calc button on the Ward page, range
  bars with green / yellow / red zones, a pale-blue card frame and a smaller N in the Android icon
  (`CHANGELOG.md` 2026-09-22 (5)). ⚠️ The Android icon reaches a phone only on a reinstall.
- ✅ **PRs #95, #96 and #97 are live**, released by PR #98 (2026-09-23, `release` = `859f867`;
  `verify-release.mjs` passed on both hosts, 0 failures — comment on #98). #95 is the calculator harnesses and the
  Munti-vim vitamin D fix. #96 is the 2026-09-23 safety fixes, which include daily order weights on the
  Fenton chart (`weightSeries`). #97 gives both charts a white background, makes the Energy line blue and
  pales the card range bars (`CHANGELOG.md` 2026-09-23, (b), (c)). Frontend only, no `clasp` step,
  `CONSTANTS_VERSION` unchanged. Its post-release check is a comment on that release PR, and this banner
  catches up in the next PR on the repo.
- ✅ **PR #99 is live**, released by PR #100 (2026-09-23, `release` = `788902c`; `verify-release.mjs`
  passed on both hosts, 0 failures — comment on #100): the Osm pill, the Ca:P total row and the card frame
  (`CHANGELOG.md` 2026-09-23 (d)).
- ⏳ **PRs #101, #102 and #103: merged into `main` on Praew's instruction ("merge ทั้ง 3 PR แล้ว deploy"),
  and released straight after in one `main` → `release` PR.** #101: MgSO₄ 10% only, and Energy red above
  160 kcal/kg/d. #102: "พักไว้ก่อน" parks a patient mid-move, so a bed swap can be saved. #103: Save draft,
  and the save button becomes **Submit**; a draft cannot print (`CHANGELOG.md` 2026-09-23 (e), (f), (g)).
  Frontend only, no `clasp` step, `CONSTANTS_VERSION` unchanged. ⚠️ **#101 and #103 change the pharmacy
  form and the ward's save button** — the ward, pharmacy and the TPN team need telling. Its post-release
  check is a comment on that release PR, and this banner catches up in the next PR on the repo.

- ⏳ **PR #105, the new logo: merged into `main` on Praew's instruction ("merge แล้ว deploy"), and
  released straight after in one `main` → `release` PR** (`CHANGELOG.md` 2026-09-23 (h)). The N as a
  swaddled baby, a bottle and a drop in "Feed", every letter's corners rounded, the lockup on the login
  screen with "by Valhalla Health · © 2026" at its foot, the word in the topbar, and a new app icon on
  the same Porcelain Mist ground. Frontend only, no `clasp` step, `CONSTANTS_VERSION` unchanged.
  ⚠️ **The app icon changes**; a phone shows it only after a reinstall. Its post-release check is a
  comment on that release PR, and this banner catches up in the next PR on the repo.

**Previous (2026-09-22, 21:15–23:02 ICT):** backend `@56` + frontend `release` = `edbd11f`, PR #88.

**Previous (2026-09-22, 17:39–21:15 ICT):** backend `@56` + frontend `release` = `066528d`, PR #85.
No post-release check was recorded for it; the 21:16 ICT check of `edbd11f` covers every file it
shipped, as served now.

**Previous (2026-09-22, 16:34–17:39 ICT):** backend `@56` + frontend `release` = `96afcd0`.

**Previous (2026-09-18, 11:17 ICT – 2026-09-22, 16:34 ICT):** backend `@55` + frontend `release` =
`96afcd0`, the state the 2026-09-18 banner above describes. Under `@55`, rows on `student.chula.ac.th`,
`md.chula.ac.th`, `docchula.com` and `chulahospital.org` were given a temp password, and a Google sign-in
on such a row was stuck on the forced change. A successful forced password change was refused for up to a
minute afterwards.

**Previous (2026-09-18, 09:10–11:17 ICT):** backend `@55` + frontend `release` = `dfeb15b` — the
review's frontend (PR #74), approved and merged by `tasamew` at 02:10:44 UTC / 09:10 ICT: the `.jsx`
modules precompiled into `compiled/`, React self-hosted in `vendor/`, `?v=` tokens that are content
hashes, and a CSP with no inline script and no eval. Served bytes verified on both hosts at 09:54 ICT
— see "How the 2026-09-18 frontend deploy was verified".

**Previous (2026-09-18, 08:42–09:10 ICT):** backend `@55` + frontend `?v=sync-poll-0916` — the
review's backend half, shipped first.
- **Backend:** `@55` = `gas-backend.gs` at `7049f60` (PR #73), deployed with `clasp` at 08:42 ICT on
  Praew's go-ahead, after `sheetHealthReport()` passed on its second run — see "How the 2026-09-18
  backend deploy was verified".
- **Frontend:** unchanged since 2026-09-16 (`release` = `098bd37`).
- ✅ **Real login + save on `@55`:** reported working by Praew on 2026-09-18, minutes after the
  switch, with the live `sync-poll-0916` client.

**Previous (2026-09-16):** backend `@54` + frontend `?v=sync-poll-0916` — the sync-screen release
(#70 → #71).
- **Frontend:** `release` = `098bd37`, merged by `tasamew` at 10:29 UTC / 17:29 ICT on 2026-09-16.
  `data.js` and `app.jsx` move to `?v=sync-poll-0916`; `calculator.jsx` stays `ward-gate-0915`
  (its content changed, but only Center-Point-gated code — see below).
- **Backend:** **unchanged, still `@54`.** `gas-backend.gs` is byte-identical across this deploy,
  so no `clasp` step was run and none was needed.
- ✅ **Served bytes verified on both hosts** at 10:47 UTC / 17:47 ICT — `index.html`, `app.jsx`,
  `data.js` and `calculator.jsx` fetched live are byte-identical to `origin/release`, and
  `/center-point/` is `404` on both. ⚠️ **Still open: no human has opened the live app since the
  merge** — `curl` does not run JavaScript. See "How the 2026-09-16 deploy was verified".

**Previous (2026-09-15):** frontend `?v=bed-guard-0915` + backend `@54` — the ward-gate /
one-infant-per-bed release (#63) plus the discharged-record fix (#66), deployed in two steps,
`ward-gate-0915` via PR #65 and `bed-guard-0915` via PR #67 (20:42 ICT), backend `@54` via `clasp`
at 20:47 ICT. Verified on both hosts and against the pulled version 54 source — see "How the
2026-09-15 deploy was verified".
🟢 **Deploy gate is CLOSED on both hosts** — merging into `release` deploys Cloudflare *and* GitHub
Pages; `main` deploys nothing. See "Release-branch deploy gate".

## How the 2026-09-22 frontend releases were verified

**PR #92 → `release` = `31a4226` (23:02 ICT).** Merged on Praew's instruction ("merge แล้ว deploy"),
shipping #91 (`c6e32b9` on `main`); `release`'s tree is byte-identical to `c6e32b9`. From the post-release
comment on #92:

1. `harnesses`, `Workers Builds: neofeed` and GitHub Pages' `build` / `deploy` / `report-build-status`
   all succeeded on the merge commit.
2. **`node tools/verify-release.mjs 31a4226`, 0 failures (59 passes), 23:08 ICT:** on both hosts every
   file the app loads, `manifest.json`, `moved.html` and `icons/` are byte-identical to git at
   `31a4226`, every `?v=` token matches its file's hash, and Cloudflare's CSP `script-src` is `'self'
   https://accounts.google.com`.
3. **Not yet done by a person:** a bedside order on this release, and the two-sheet form printed
   double-sided on the ward printer. An order saved on it is identifiable: its `Daily_Log` AG and its
   printed footer carry `c=6f6abad0a9`.

**PR #88 → `release` = `edbd11f` (21:15 ICT).** Opened and merged on Praew's instruction (*"เปิด release
PR แล้ว merge เลย"*), pinned with `--match-head-commit 9b8de5e` so nothing merged into `main` meanwhile
could ride along. `release` held no content of its own: its tree was byte-identical to `6ee2762`, the
`main` commit #85 shipped, so the merge result was exactly `main`'s tip, which `harnesses` had passed.

1. `harnesses` green on #88's own run and on the merge commit (run 35739080660).
2. The Cloudflare Workers build succeeded on `edbd11f` (14:16:18 UTC), and GitHub Pages built it
   (14:16:37 UTC, no error).
3. **Served bytes, both hosts, 21:16 ICT:** the shell, every script and link it names, `manifest.json`,
   `moved.html` and all eight `icons/` files are byte-identical to git at `edbd11f`, and every `?v=`
   token equals its file's hash (`compiled/app.js?v=47c3f626cb`, was `650b9f174d`). The Cloudflare CSP's
   `script-src` is `'self' https://accounts.google.com`. The check had first been shown to fail: pointed
   at `main` before the merge, it failed on exactly #87's 15 files (plus two bugs in the checker itself,
   fixed before the real run). Recorded as a comment on #88. `tools/verify-release.mjs` now runs the
   same check in one command, and gave 0 failures against `edbd11f` the same evening.
4. **A real browser, not signed in (21:41 ICT):** desktop Chromium emulating 390×844 loaded the
   Cloudflare host. The login screen rendered under the CSP, the page did not overflow, no element on it
   could be dragged sideways, and `appVersion()` returned `b=f48894ce64;…;a=47c3f626cb`, the stamp in
   the facts table below.
5. **Not yet done by a person:** a phone, signed in — no sideways drag on the Dashboard, the Calculator
   button on the Dashboard only, and the new icon.

**PR #85 → `release` = `066528d` (17:39 ICT).** No post-release check was recorded on #85. Nothing
depends on one now: step 3 covers every file #85 shipped, as served today.

**Rollback (frontend):** revert #92's merge commit on `release` to return to `edbd11f`'s frontend (and
#88's after it for `066528d`). Both hosts rebuild from `release`, and no backend step is involved.

---

## How the 2026-09-22 backend deploy was verified

**Backend `@56`.** PR #84, with #86 folded in, was merged into `main` as `7efbb3b` on Praew's instruction
(*"merge #84 แล้ว deploy clasp"*) and deployed the same afternoon, following `REFERENCE.md` § Backend:

1. **All three copies agreed before anything was overwritten.** The mirror's `รหัส.js`, a `clasp pull` of
   the editor HEAD and a `clasp pull --versionNumber 55` were byte-identical to `gas-backend.gs` at
   `f3e9e23`, the source `@55` was cut from. Nobody had edited in the Apps Script editor since `@55`.
2. **Identity and settings:** `clasp show-authorized-user` → `peeraporn.po@chula.ac.th` (clasp 3.3.0).
   The manifest is unchanged. The new code's only new service call is `CacheService…remove`, which needs
   no new scope, and it adds no sheet column, so there was no `sheetHealthReport()` gate to run.
3. `gas-backend.gs` from `7efbb3b` was copied into `รหัส.js` with `git show` (LF): +73 / −24. Committed in
   the mirror (`9027d7e`), then `clasp push` (16:31 ICT) and `clasp create-version` → **56**. `clasp pull
   --versionNumber 56` is byte-identical to `7efbb3b:gas-backend.gs`.
4. **Post-merge CI on `main` (`7efbb3b`) was green before the switch.**
5. **`clasp update-deployment -V 56 AKfycbz8Nt…`** at 16:34:59 ICT. `clasp list-deployments` shows
   `AKfycbz8Nt…` at `@56`, and the count stayed **26**, so `NEOFEED_GAS_URL` is unchanged.
6. **Live smoke test**, with no credentials and no writes, using the same three probes as `@55`'s deploy.
   `ping` → `{"ok":true,…}`. `GET` with no action → `Use POST for authenticated actions.` A malformed
   `POST` → the generic Thai error. The answers were identical before and after. The first `ping` after
   the switch got an HTTP 404 from Google's redirect, once. Three retries 40–60 s later all answered 200.
7. **Praew's sign-in rule, run against the deployed code:** *"ต้องมี email อยู่ใน list user email จาก google
   sheet ที่กำหนดไว้เท่านั้น ถึงจะ login ได้ และสามารถใช้ gmail, DNS จาก chula ทั้งหมด ที่มีรายชื่ออยู่เข้าได้ โดยไม่ต้องขอ
   password จาก V team"*. A 40-check script ran in `test/gas-vm-sandbox.cjs`, pointed through
   `NEOFEED_GAS_SRC` at the very file `clasp pull --versionNumber 56` returned. Google's tokeninfo was
   simulated. It checked:
   - Listed `gmail.com` and each of the five Chula domains: adding the row creates no NeoFeed password, the
     Google sign-in succeeds with no password change, and the app is served.
   - Unlisted addresses on all of those domains and on `redcross.or.th`: refused, by Google and by
     password alike.
   - `active` = FALSE: refused. A deleted row ends a session already in use.
   - The control: a `redcross.or.th` row still gets its temp password.

   40/40 pass on `@56`. The same script against `@55`'s code fails 8, all on the four domains this deploy
   added. The script is not in the repo. `test/verify-chula-google-signin.cjs` pins the same rules for the
   Chula domains, and `verify-review-0917-backend-security.cjs` pins the Gmail sign-in.
8. **Not yet done by a person:** a real Chula Google sign-in, which goes through Chula's Workspace (and,
   for `chula.ac.th` and `student.chula.ac.th`, Chula's Microsoft SSO page). Nor a forced password change
   followed at once by a request.

**Rollback (backend):** `@55` is a clean target. `@56` adds no column, and `@55` ignores the `authMethod`
that `@56` sessions carry, so those sessions fall back to the domain rule:
```
clasp update-deployment -V 55 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```

---

## How the 2026-09-18 ward-requests deploy was verified

**What ships:** PR #77 merged `main` (`fc2c35c`) into `release` as `96afcd0` — opened by
`praewxtvl`, approved by `tasamew` at 04:17:23 UTC, merged by `tasamew` at 04:17:33 UTC / 11:17 ICT.
Eight commits since the previous release (`dfeb15b`), merge included: PR #75 (the ward requests) and
two commits pushed straight to `main` (`6d52242`, `fc2c35c`: Soluvit/Peditrace × Factor and its docs).
`git diff origin/main origin/release` was empty when checked. What changed on the hosts: `data.js`
(`CONSTANTS_VERSION` `2026-09-05.1` → `2026-09-18.1`), `compiled/calculator.js`, and the two shell
tokens that load them; `calculator.jsx` changed too, published but not loaded. No backend change:
`gas-backend.gs` is untouched.

**Confirmed from primary sources** (read-only; `gh`, then `curl` at 04:37–04:38 UTC / 11:37 ICT, by
the method in the next section):
- ✅ **Checks on `96afcd0` itself:** `harnesses` success (run 35306407007, 04:17:38–04:21:39 UTC);
  `Workers Builds: neofeed` success at 04:18:01 UTC; `pages build and deployment` (run 35306405983)
  success — the Pages build of `96afcd0` is `built` with no error, and the `github-pages` deployment
  reached `success` at 04:18:15 UTC.
- ✅ **Served bytes, both hosts:** `/` is byte-identical to `release`'s `index.html`, and all eight
  scripts are byte-identical to `origin/release`, each hashing to its own `?v=`. Two tokens changed:
  `data.js?v=1857fa896b` (84,295 bytes) and `compiled/calculator.js?v=c22c5394ad` (189,428 bytes); the
  other six are unchanged. The `vendor/` files, the six `.jsx` sources, `manifest.json` and
  `moved.html` are byte-identical too, and the `404`s and Cloudflare's CSP are unchanged.

**What changes for staff** (details in `CHANGELOG.md` 2026-09-18 (2)):
- A feed ticked **MEN (trophic)** counts toward no nutrient total: no tile, alert, saved `Daily_Log`
  figure, printed total or copied order includes it.
- A **Magnesium tile** beside Na, K, Ca and P. **Aminoplasmal 15%** is built but not offered on NICU
  or SCN, which is every patient today.
- **Every new NICU/SCN TPN order starts with 30 mL dead space.** The pharmacy form prints the Factor and
  PREPARED figures and ปริมาตรคาสาย 30 mL; a day copied from yesterday turns yesterday's 0 into 30; each
  infant's first order afterwards shows *Dead space 0 → 30 mL* under "Changes vs previous order".
- **Soluvit and Peditrace are × Factor**, so the infant receives the full 1 mL/kg. On an overfilled bag
  the printed vitamin mL, components and WFI now differ from the KCMH worksheet (G43/G45): 2.5 against
  2.0 mL for a 2 kg infant on a 120 mL day.
- ⚠️ **Pharmacy.** `BACKLOG.md` said to tell pharmacy about × Factor *before this release ships*.
  Nothing in the repo records that it was done; it is now the first item in § Now.

**Still NOT confirmed — `curl` does not run JavaScript:** the same three gaps as in the next section,
and nobody has reported using this frontend. **The quickest proof** is its stamp. Saves and printouts
from this frontend carry

```
b=f48894ce64;d=1857fa896b;i=e7f309e445;c=c22c5394ad;f=690bebc4ac;r=2ab223374f;l=7c8755be83;a=b7969bb20d
```

with constants `2026-09-18.1` (`Daily_Log` AF, and the printed footer). A stamp with `d=3626f2a02e` and
`c=7afa9076db` came from a tab loaded between 09:10 and 11:17 ICT (the #74 frontend); one with named
tokens such as `a=sync-poll-0916`, from a tab loaded before 09:10.

**Rollback (frontend):** revert `96afcd0` on `release` — `git revert -m 1 96afcd0` in a PR into
`release`, the procedure in the next section — which returns both hosts to `dfeb15b`. The backend
needs no change either way.

---

## How the 2026-09-18 frontend deploy was verified

*Superseded at 11:17 ICT by PR #77 (section above). The tokens and stamp in this section are
`dfeb15b`'s; `data.js` and `compiled/calculator.js` have changed since.*

**What ships:** PR #74 merged `main` (`f0c172c`) into `release` as `dfeb15b` — opened by
`praewxtvl`, approved by `tasamew` at 02:03 UTC, merged by `tasamew` at 02:10:44 UTC / 09:10 ICT.
Enumerated because a `main` → `release` merge ships everything waiting (the 2026-09-16 lesson): 33
commits since the previous release (`098bd37`), which are PR #73 (the 2026-09-17 review) and three
docs-only changes (#72, `42ce553`, `f0c172c`). Nothing else rode along, and
`git diff origin/main origin/release` is empty. What changed on the hosts: both shells, `boot.js`
(new), `compiled/` and `vendor/` (new), `data.js` (null-safe weight look-ups only;
`CONSTANTS_VERSION` stays `2026-09-05.1`), `moved.html`, and the host configuration (`_headers`,
`.assetsignore`, `_config.yml`, `wrangler.jsonc`). Five `.jsx` sources changed as well; all six are
still published, for this release only, but no shell loads them any more.

**Confirmed from primary sources** (read-only; `gh`, then `curl` at 02:54–02:55 UTC / 09:54 ICT):
- ✅ **Checks on `dfeb15b` itself:** `harnesses` success (run 35298318707, 02:10:51–02:14:37 UTC);
  `Workers Builds: neofeed` success at 02:11:24 UTC; `pages build and deployment` (run 35298317108)
  success — the Pages build of `dfeb15b` is `built` with no error, and the `github-pages` deployment
  reached `success` at 02:11:26 UTC. The combined commit status reads `pending` only because this
  repo has no commit statuses; everything here reports as a check run.
- ✅ **Served bytes, both hosts, every request with a `?nocache=` query string.** `/` is
  byte-identical to `release`'s `index.html` (61,438 bytes) on Cloudflare and on GitHub Pages. Each
  script the shell loads was fetched twice, once exactly as a browser asks for it and once with
  `&nocache=` added. Every copy is byte-identical to `origin/release`, and every `?v=` token equals
  the first 10 hex characters of the SHA-256 of the file it loads (CRLF → LF, as `token()` in
  `tools/build.mjs`):

  | Script | `?v=` | Bytes |
  |---|---|---|
  | `boot.js` | `f48894ce64` | 3,037 |
  | `data.js` | `3626f2a02e` | 81,018 |
  | `compiled/icons.js` | `e7f309e445` | 2,515 |
  | `compiled/calculator.js` | `7afa9076db` | 186,708 |
  | `compiled/fenton.js` | `690bebc4ac` | 27,307 |
  | `compiled/registry.js` | `2ab223374f` | 57,286 |
  | `compiled/log.js` | `7c8755be83` | 28,158 |
  | `compiled/app.js` | `b7969bb20d` | 130,398 |

  The two `vendor/` React 18.3.1 files (no token; the name carries the version) are byte-identical
  too, and so are the six `.jsx` sources, `manifest.json` and `moved.html`. Cloudflare answers
  `/moved.html` with a `307` to `/moved`, its default HTML handling, and serves the same bytes there.
  `boot.js` matters most here: without it the app silently falls back to LOCAL MOCK MODE.
- ✅ **Not served — `404` on both hosts:** `gas-backend.gs`, `STATUS.md`, `tools/build.mjs`,
  `tools/package.json`, `test/verify-build-shells.cjs`, `center-point/`, `NeoFeed.html`.
- ✅ **Cloudflare's CSP, as served:** `script-src 'self' https://accounts.google.com` — no
  `'unsafe-inline'`, no `'unsafe-eval'`, no unpkg — and `connect-src` names the NeoFeed Apps Script
  deployment by its full path. GitHub Pages still sends no CSP (it has no `_headers` support).
- ✅ **Caching:** Cloudflare serves the shell with `Cache-Control: public, max-age=0, must-revalidate`,
  so each device gets the new shell at its next page load. GitHub Pages sends `max-age=600`, which
  matters little, because that host only redirects.

**Still NOT confirmed — `curl` does not run JavaScript:**
- ❌ **No one has reported using the new frontend since the merge.** Byte identity proves what is
  *served*, not that it *runs*. If the live CSP refused one of the scripts, the page would be blank,
  and only a browser can show that.
- ❌ **Which devices have switched.** A tab opened before 02:11 UTC keeps running `sync-poll-0916`
  until it is reloaded. That pairing is safe — it is what ran with `@55` from 08:42 to 09:10 ICT — but
  it has no idle logout and none of the review's client fixes.
- ❌ **The GitHub Pages redirect now runs from `boot.js`**, not from an inline script in the shell.
  `curl` shows `boot.js` is served; the redirect was last watched in a real browser on 2026-09-11,
  under the old inline guard.

**The quickest proof, no bedside session needed:** every save records the frontend that made it in
`Daily_Log` column AG (`appVersion`), and every printed order carries the same stamp in its footer,
after "app". The new frontend's stamp is

```
b=f48894ce64;d=3626f2a02e;i=e7f309e445;c=7afa9076db;f=690bebc4ac;r=2ab223374f;l=7c8755be83;a=b7969bb20d
```

A stamp made of the old named tokens (for example `a=sync-poll-0916`) came from a tab still on the
old frontend. `window.NEOFEED_DATA.appVersion()` returns the same string in the console of the login
screen, with no sign-in.

**Then, at the bedside** — what only this frontend makes checkable (also in `BACKLOG.md` § Now):
1. The login screen must render, not stay blank, and should appear almost at once (on 2026-09-17 it
   took 10.7 s).
2. Leave a workstation untouched for 30 minutes: it must log out and say why.
3. Correct the birth weight of an infant with a saved order: Print must refuse, with the
   dosing-weight banner.
4. Enter a growth measurement on one device, then edit the same infant's diagnosis on another device
   that has not synced: the measurement must survive.
5. An infant on full feeds must no longer demand a lipid or K override reason.
6. Open `valhalla-health.github.io/neofeed/`: it must land on the Thai "moved" page.

**Rollback (frontend):** revert `dfeb15b` on `release` — `git revert -m 1 dfeb15b` on a branch cut
from `release`, then a PR into `release`; branch protection means `tasamew` approves it, and there is
no direct push. Both hosts redeploy from `release`. Revert the whole merge, never single files:
`_headers`, both shells, `boot.js`, `compiled/` and `vendor/` only work as a set (`REFERENCE.md`).
The result is `sync-poll-0916` with `@55`, the pairing that ran from 08:42 to 09:10 ICT today,
including Praew's real login and save; the backend needs no change. To release the review again
afterwards, revert the revert: Git counts the reverted commits as already merged, so a plain
`main` → `release` PR would not bring them back. If the primary host shows a blank page,
`npx wrangler rollback` (or the Worker's *Deployments* tab) is faster while the revert PR waits, but
it covers Cloudflare only, and any build from `release` before the revert lands would put the new
frontend back.

---

## How the 2026-09-18 backend deploy was verified

**Backend `@55`.** Deployed on Praew's explicit go-ahead, following `REFERENCE.md` and the review's
pre-deploy gate, with each step checked:

1. **All three copies agreed before anything was overwritten.** The mirror's working tree was clean.
   `clasp pull` of the editor HEAD, and of `--versionNumber 54`, into clean scratch dirs were
   byte-identical to the mirror's `รหัส.js` and `appsscript.json`, and the mirror was byte-identical to
   `gas-backend.gs` on `release`. Nobody had edited in the Apps Script editor since `@54`.
2. **Deploy identity and settings:** `clasp show-authorized-user` → `peeraporn.po@chula.ac.th`
   (clasp 3.3.0). The manifest is unchanged (`timeZone: Asia/Bangkok`, `executeAs: USER_DEPLOYING`,
   the same two `oauthScopes`), and the new code calls no Google service that needs another scope
   (new calls: `Utilities.gzip`/`ungzip`/`newBlob`/base64 and `LockService.waitLock`).
3. Copied `gas-backend.gs` from `7049f60` into `รหัส.js` with `git show`, so no CRLF: +1586 / −344
   lines. Committed in the mirror (`42dd655`), `clasp push`, `clasp create-version` → **55**.
4. **Pre-deploy gate: `sheetHealthReport()`, run by Praew from the editor, FAILED first.**
   `Patient_Registry` row 1 held `weights(JSON)`, `lengths(JSON)`, `hcs(JSON)` in M1:O1, so the
   column guard (`_assertSchema`, D7) would have refused every registry write. Every version of the
   code since the first commit writes `weights`/`lengths`/`hcs`, so the suffixes were added by hand;
   `@54` and earlier read by position and never noticed. Before anything was relabelled, a temporary
   read-only diagnostic (pushed to HEAD only, never deployed, removed afterwards) showed nothing had
   shifted: all 58 records hold JSON arrays in M–P, M's elements carry `dol`/`w`/`l`/`hc` and P's
   carry `bed`/`date`. Praew retyped M1:O1 and labelled the blank P1 (`bedHistory`) and Q1
   (`statusDate`). The second run passed: both tabs `ok: true`, and `Patient_Registry` has no blank labels.
5. **The rest of that report (08:40 ICT):**
   - the workbook is **158,024** grid cells = **1.6 %** of the 10,000,000-cell limit (`Audit_Log`:
     1,630 rows × 26 columns = 42,380 cells) — the trim in `BACKLOG.md` is worth doing, not urgent;
   - `archivedNoStatusDate` **3** — the infants who left ward devices at this deploy (the review
     estimated 47). `active` 30, `archivedWithin30d` 8, `archivedOlder` 17, `duplicateSessionIds` 0;
   - `measurementArraysFailingValidation` **1** — a Transferred record, off ward devices, whose stored
     first weight is `3` (kilograms where grams belong). `@55` refuses an edit of that record until
     the cell is corrected (`BACKLOG.md` § Now);
   - `activeWithNoEntryIn30d` 7, `sexNotBoysOrGirls` 0; `Daily_Log` 216 rows, 3 with a blank sessionId.
6. **`clasp update-deployment -V 55 AKfycbz8Nt…`** at 08:42:09 ICT. `clasp list-deployments` shows
   `AKfycbz8Nt…` at `@55`, and the count stayed **26**, so `NEOFEED_GAS_URL` is unchanged.
7. **Verified after going live:** `clasp pull --versionNumber 55` into a clean scratch dir is
   byte-identical to `gas-backend.gs` at `7049f60`, manifest unchanged. Live smoke test with no
   credentials and no writes, before (`@54`) and after (`@55`):
   - `GET ?action=ping` → `{"ok":true,…}` both times;
   - malformed `POST` (`not json`) → `@54` returned the raw parse error (`Unexpected token 'o', "not json"
     is not valid JSON`); `@55` returns the generic `เกิดข้อผิดพลาดในระบบ — ลองใหม่อีกครั้ง`, which proves
     `@55` is the one serving;
   - `GET` without an action → `{"error":"Use POST for authenticated actions."}`.
8. **Real login + save:** ✅ reported working by Praew (live `sync-poll-0916` client × `@55`). Which
   save path it used (an order or a registry edit) was not recorded.

⚠️ **clasp 3.3.0 never deletes a file that exists only in the remote project.** `clasp push` compares
the local files with HEAD, so after the temporary diagnostic it answered "Script is already up to
date" and left the extra file there. It was removed by pushing a scratch copy with one trailing
newline added (any change makes `push` send the full file set, which replaces the project's content),
then pushing the mirror; `clasp pull` confirmed HEAD = mirror, two files. `@55` was cut before the
diagnostic existed.

**What changes for staff under `@55` + `sync-poll-0916`** (the rest of the review needs the new frontend):
- **Sessions end 12 h after they start.** A session already open at the switch was stamped at its
  first request afterwards, so the deploy logged nobody out.
- **Saves are refused, with a Thai message, if a column is inserted by hand** into `Daily_Log` or
  `Patient_Registry`, or if a row moves between the read and the write (UP-B3/B4). Nothing is written.
- The 3 undated archived infants no longer reach ward devices (the admin archive keeps them). Sync
  reads less of the sheet and is served from a 5-minute cache.
- Login failures give one generic message, lockout counts before the slow hash, and logins, failures,
  lockouts and password changes are audited.

**Rollback (backend):** `@54` is a clean target. `@55` adds no columns, and old code ignores its new
cache and property keys (revoked session epochs stay revoked). The relabelled headers need no
rollback, because `@54` reads by position:
```
clasp update-deployment -V 54 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```

---

## How the 2026-09-16 deploy was verified

**What ships:** PR #70 (the sync-screen fix) merged to `main` as `39c7dd3`, then PR #71 merged
`main` → `release` as `098bd37`. 17 commits, because `release` had silently accumulated 15 before
this one — **a `main` → `release` merge is never "just the change you were working on"**, and the
backlog has to be enumerated before it is called a deploy. Alongside the sync fix it carried
**Center Point v2** (#57, #69), which `CHANGELOG.md` 2026-09-16 (2) had described as *"still a
synthetic draft; nothing deployed"*.

**Confirmed (primary sources, not inspection):**
- ✅ `origin/release` = `098bd37`; `git merge-base --is-ancestor 6e3b95f origin/release` passes, so
  the sync fix is genuinely on the deployed branch.
- ✅ `git show origin/release:NeoFeed.html` carries
  `grid-template-rows: var(--header-h) auto 1fr`, `.app > [role="status"] { grid-column: 1 / -1;
  grid-row: 2; }`, and `src="data.js?v=sync-poll-0916"` / `src="app.jsx?v=sync-poll-0916"`.
- ✅ **GitHub Pages** `pages build and deployment` run 206 on `098bd37` — **success**, 10:30 UTC.
- ✅ `harnesses` green on `098bd37` itself (run 41, 10:30 UTC), and on both `39c7dd3` (PR #71's
  head) and `6e3b95f` (PR #70's head). It is a required check on `release`.
- ✅ **Center Point is inert on the ward's screen.** `calculator.jsx` gains 66 lines, every one
  behind a `centerPoint` prop: that identifier appears **15× in `calculator.jsx` and 0× in
  `app.jsx` / `registry.jsx` / `log.jsx` / `fenton.jsx`**. The legacy screen never passes it, so the
  prop is always `undefined` there and every CP branch is dead code. `center-point/` is excluded
  from both hosts (`_config.yml` for Pages, `.assetsignore` for Workers).
- ✅ Both shells byte-identical (`cmp index.html NeoFeed.html`); all 30 harnesses + `DEAD=0` + the
  center-point build and its 5 client tests pass on `39c7dd3`.

**Closed later the same day (10:47 UTC / 17:47 ICT, from Praew's workstation)** — the first entry
of this section was written by a session whose egress policy answered `403` to `CONNECT` for both
hosts, so it recorded two gaps. Both are now closed by primary sources:
- ✅ **Served bytes, both hosts.** `curl` of `neofeed.valhalla-health.workers.dev` and
  `valhalla-health.github.io/neofeed` returns `200`; the root (vs `index.html`), `app.jsx`, `data.js` and
  `calculator.jsx` are each **byte-identical** (`cmp`) to the same file on `origin/release`, and the
  root carries both `v=sync-poll-0916` tags. `/center-point/` returns **`404` on both** — CP is not
  served from the clinical domain.
- ✅ **Cloudflare Workers' build on `098bd37`** — `Workers Builds: neofeed` **success** 10:29:48 UTC
  (with `build`, `deploy`, `report-build-status` and `harnesses` all success on the same commit).

**Still NOT confirmed:**
- ❌ **No human has opened the live app since the merge.** Byte-identity proves what is *served*,
  not that it *runs* — `curl` does not execute JavaScript. The bedside checks below are the only
  evidence that the poll and the grid fix work in a real ward browser.

**The 60-second byte check, for whoever repeats this** (`?v=` forces past any cache):

```bash
curl -s https://neofeed.valhalla-health.workers.dev/ | grep -c 'v=sync-poll-0916'   # expect 2
curl -s https://valhalla-health.github.io/neofeed/ | grep -c 'v=sync-poll-0916'     # expect 2
```

**Then, at the bedside — the two things only this deploy makes checkable:**
1. Leave the registry open and untouched for ~5 minutes. **The topbar pill's timestamp must advance
   on its own.** Before this deploy it never did on a workstation that stayed focused, which is the
   entire content of the "sync นานกว่าปกติ" report.
2. **Hover the pill.** Its tooltip now reports the last round trip in seconds. That number is what
   `BACKLOG.md` § Now needs to size the backend half of "slow" (`getActivePatients` re-reads the
   whole `Daily_Log` on every sync, and the new 4-minute poll multiplies how often that is paid).

**Rollback:** revert `098bd37` on `release` and push — both hosts redeploy from `release`. No schema
change, no backend change, no migration. The only persistent side effect is extra `readRegistry`
rows in `Audit_Log` (~15/hour per open tab) for as long as the poll is live.

**2026-09-10 — PR #58, "Save / Submit / Print" publish-lock design — backend now deployed.** See
`CHANGELOG.md` 2026-09-10 (2) for the full description. Merged to `main` (`4878a39`, frontend
cache-bust fix `5005db7`), which auto-deployed the frontend to both hosts. The backend half
(`publishDailyLog()`, the `publishLog` doPost action, `updateDailyNutrition`'s
revision-on-published-edit branch, `Daily_Log` AH–AL) was deployed separately via the
`~/nicu-tools/neofeed/` clasp mirror, per `REFERENCE.md` — see "How `@52` was verified" below.

**`ENABLE_PUBLISH_GATE` (`data.js`) still defaults off** — the backend fully supports it now, but
nothing in the UI calls `publishLog` or exercises the revision path until the flag is deliberately
flipped. Frontend and backend are no longer mismatched the way the first version of this entry
described.

Cache-bust: `data.js?v=publishlock-0910`, `calculator.jsx?v=publishlock-0910`,
`app.jsx?v=publishlock-0910`. Both HTML shells confirmed byte-identical. `gas-backend.gs`'s new
20th harness (`test/verify-publish-lock.cjs`, 76 assertions) and the full existing suite are green;
see `CHANGELOG.md`.

**2026-09-10 — frontend-only, no backend involved.** Patient-identification review: `<PatientPicker>`
(the header's "switch patient" modal) now shows the twin/multiples label next to the name, same as
the registry table already did — two twins previously rendered as identical rows there except for a
small bed chip. The printed TPN order form's `"AN:"` field is relabeled `"NeoFeed ID:"` (it was never
the hospital's real Admission Number, just the derived, collision-prone `sessionId`) and now also
prints the twin letter next to the name. `git push` deploys this to both hosts automatically.
Cache-bust: `calculator.jsx?v=patientid-0910`, `registry.jsx?v=patientid-0910`, both HTML shells
confirmed byte-identical. New harness `test/verify-picker-print-identity.cjs` (9 assertions) plus one
added case in `verify-gas-registry-upsert.cjs`; all 22 `verify-*.cjs` harnesses green. See
`CHANGELOG.md` 2026-09-10.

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

## How the 2026-09-15 deploy was verified

**Frontend.** PR #63 → `main`, then PR #64 bumped the cache-bust tokens, and PR #65 `main` → `release`
deployed `ward-gate-0915`. While the backend deploy was being planned, a bug turned up in that
release: the one-bed guard refused edits to a discharged record whose old bed had been reused.
PR #66 → `main` fixed it (`CHANGELOG.md` 2026-09-15 (2)), and PR #67 `main` → `release` deployed it,
approved and merged by `tasamew` at 20:42 ICT. That left `ward-gate-0915`'s version of the bug live
for about 3.5 h, client-side only; `@53` never had the server guard. Checked against the live URLs:

- **Cloudflare and GitHub Pages** both serve `data.js`, `registry.jsx`, `app.jsx` at `?v=bed-guard-0915`
  and `calculator.jsx` at `?v=ward-gate-0915`. `data.js` is 79,305 bytes on both hosts, matching
  `release`. `gas-backend.gs` returns 404 on both.
- **In a real browser** (Cloudflare, login screen only, no sign-in):
  - `window.NEOFEED_DATA.appVersion()` returns
    `d=bed-guard-0915;i=notes-date-sel1;c=ward-gate-0915;f=ga-clamp42;r=bed-guard-0915;l=bed-dol-io2;a=bed-guard-0915`.
  - `NEOFEED_DATA.bedBlocker` and `EditPatientModal` are defined, and `NEOFEED_GAS_URL` is the production deployment.
  - The only console error is a *report-only* `frame-ancestors` notice from Google's own
    `accounts.google.com` sign-in frame. Nothing was blocked.
- CI `test` passed on `fd49e1b`, on `8406cd7` (`main`) and on `release` after #67. A `pages-build-deployment` succeeded on `release`.

**Backend `@54`.** Deployed on Praew's explicit go-ahead, following `REFERENCE.md`, with each step checked:

1. **Remote diffed before overwriting.** `clasp pull` of the live project HEAD into a clean scratch dir
   was identical to the mirror's `รหัส.js` and `appsscript.json`, and the mirror was identical to `@53`'s
   source (`ffb62ee`). Nobody had edited HEAD in the Apps Script editor since `@53`, so nothing was lost.
2. **Deploy identity and settings, checked before deploying:**
   - `clasp show-authorized-user` → `peeraporn.po@chula.ac.th`;
   - `appsscript.json` has `timeZone: Asia/Bangkok` and `executeAs: USER_DEPLOYING`;
   - 53 versions and 26 deployments before the deploy.
3. Copied `gas-backend.gs` from `8406cd7` into `รหัส.js`. The mirror diff was **+45 lines and nothing
   else**: `_normBed` and `_bedConflict` with #66's status check, plus the two-line call inside
   `registerPatient`. Committed in the mirror (`45341e0`). `clasp push` pushed 2 files, and
   `clasp create-version` created **54**.
4. **Verified before going live:** `clasp pull --versionNumber 54` into a clean scratch dir matched
   `gas-backend.gs` at `8406cd7` (ignoring CR). The status check is present, the `@53` markers
   (`LOGIN_FAILED_MSG`, `MIN_PASSWORD_LENGTH`, `_patientInSyncWindow`) are still there, and the
   manifest is unchanged.
5. **`clasp update-deployment -V 54 AKfycbz8Nt…`**: the count stayed **26**, so no new deployment
   was created and `NEOFEED_GAS_URL` is unchanged. `clasp list-deployments` shows `AKfycbz8Nt…` at `@54`.
6. **Live smoke test**, with no credentials and no writes:
   - `GET ?action=ping` → `{"ok":true}`;
   - `POST registerPatient` without a token → `{"error":"Unauthorized"}`;
   - `POST getActivePatients` without a token → `{"error":"Unauthorized"}`.

   The bed guard sits behind the auth gate, so this proves the deployment answers, not the guard
   itself. The guard is pinned by `verify-gas-registry-upsert.cjs` § 6 against the same source.

**What staff see under `@54` + `bed-guard-0915`:**
- **A bed already held by an Active infant is refused, including across devices.** The server
  refuses registering or moving another Active infant onto it with
  "เตียง … มี … อยู่แล้ว — ต้องย้ายผู้ป่วยรายนั้นออกก่อน จึงจะบันทึกเตียงนี้ได้ (หนึ่งเตียงต่อหนึ่งราย)".
  Until today only the client checked, against a `patients` snapshot that could be minutes old.
- **Discharged, Transferred and Expired records can be edited** even after their old bed has been
  reused. Setting one back to Active on that bed is refused.
- ⚠️ **Beds that were double-booked before 2026-09-15** (two Active infants on one bed, including
  legacy spellings such as `NICU-3` vs `NICU 3`): re-saving *either* infant without moving one of
  them is refused. The client has refused this since #65, and the server now does too. The fix is
  to transfer one of them. Nobody has checked the live census for this; it needs a signed-in person.

⚠️ **Still unexercised by a human:** registering onto an occupied bed from a second device, and
editing a discharged record whose bed was reused. Both were added to the bedside session in
`BACKLOG.md` § Now.

**Rollback (backend):** `@53` is a clean target, because `@54` adds no columns and changes no stored format:
```
clasp update-deployment -V 53 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```
**Rollback (frontend):** revert the PR #67 merge on `release`, which returns to `ward-gate-0915` and
its discharged-record bug. Revert PR #65 as well to return to `review-0911`. Either works with `@54`
or `@53`.

---

## How the 2026-09-12 frontend deploy was verified

PR #59 → `main` (which deployed nothing, by design), then PR #60 `main` → `release`, approved by
`tasamew` because GitHub forbids self-approval. That merge deployed Cloudflare and GitHub Pages
together. Checked against the live URLs, not inferred from the green checks:

- **Cloudflare** serves `data.js?v=review-0911`, `calculator.jsx?v=review-0911`,
  `registry.jsx?v=review-0911`, `app.jsx?v=review-0911`; `data.js` is 74,204 bytes (the pre-deploy
  file was 73,033) and contains `function appVersion`.
- **In a real browser:** no CSP violation — the `accounts.google.com/gsi/style` error observed on
  2026-09-11 is gone and the Sign-In button renders; `window.NEOFEED_DATA.appVersion()` returns
  `d=review-0911;i=notes-date-sel1;c=review-0911;f=ga-clamp42;r=review-0911;l=bed-dol-io2;a=review-0911`,
  derived from the loaded files so it cannot go stale; `window.TweaksPanel` is gone.
- **Headers:** `X-Robots-Tag: noindex, nofollow` plus the `<meta name="robots">` tag; `style-src` now
  includes `https://accounts.google.com/gsi/style`.
- **Not served (404):** `tweaks-panel.jsx`, `_config.yml`, `gas-backend.gs`, `STATUS.md`,
  `SECURITY.md`. **Served (200):** every `.jsx` module, `data.js`, `manifest.json`, icons.
- **GitHub Pages** (legacy host, still redirecting to Cloudflare) serves the same 74,204-byte
  `data.js` and still 404s `gas-backend.gs`, `STATUS.md` and `tweaks-panel.jsx`.

**Rollback (frontend):** revert the PR #60 merge on `release`. Independent of the backend — `@53`
works with the previous frontend, which is exactly the pairing that ran for ~20 h today.

---

## How `@53` was verified

Deployed on Praew's explicit "deploy backend" (2026-09-12), per `REFERENCE.md`, each step checked:

1. **Mirror diffed first, not overwritten.** `~/nicu-tools/neofeed/รหัส.js` differed from `main`'s
   `gas-backend.gs` only in line endings (CRLF on disk) — content identical to `5005db7`, the `@52`
   source. Nothing unique in the mirror. `appsscript.json` `"timeZone": "Asia/Bangkok"` confirmed (the
   date logic assumes it — `REFERENCE.md`).
2. **Deploy identity before deploying:** `clasp show-authorized-user` → `peeraporn.po@chula.ac.th`.
3. Copied the PR #59 branch's `gas-backend.gs` (`df85531`) → `รหัส.js`, committed in the mirror
   (`8009b39`). `clasp push` → 2 files. `clasp create-version` → **53**.
4. **`clasp update-deployment -V 53 AKfycbz8Nt…`** — deployment count stayed **26** (no new
   deployment; `NEOFEED_GAS_URL` unchanged). `clasp list-deployments` shows `AKfycbz8Nt…` at `@53`.
5. **`clasp pull --versionNumber 53` into a clean scratch dir, diffed against `gas-backend.gs` →
   identical** (ignoring CR). `LOGIN_FAILED_MSG`, `MIN_PASSWORD_LENGTH`, `_patientExists`,
   `_patientInSyncWindow` and the publish `expectedLastModified` check are all present.
6. **Live smoke test** (single-use redirect captured and fetched once): `GET ?action=ping` → `ok`;
   unauthenticated `getActivePatients` → `{"error":"Unauthorized"}`; `login` with a non-staff email →
   `"email หรือรหัสผ่านไม่ถูกต้อง"` — the new generic message, which proves `@53` is what answers
   (`@52` said "ไม่พบบัญชีนี้ในระบบ"), and under `@53` that request writes no Script Property.

**What staff saw during the ~20 h the backend ran ahead of the frontend (window now closed):**
- Login failures read "email หรือรหัสผ่านไม่ถูกต้อง" for both unknown email and wrong password; a
  disabled account only hears "บัญชีนี้ถูกระงับ" after typing the right password.
- A new password must be ≥ 10 characters; the old modal still says "อย่างน้อย 6" but shows the
  server's "อย่างน้อย 10" refusal.
- Ward devices (and, until the new frontend asks for `includeArchived`, admin devices too) no longer
  receive patients discharged/transferred more than 30 days ago. The registry already hid them after 7.
- Saving an order for a patient whose registration never reached the server is refused.
- Nothing else is visible: Submit/publish is still unreachable from the UI (`ENABLE_PUBLISH_GATE` off).

⚠️ **Still unexercised by a human:** a real login + save + edit against `@53` + `review-0911` —
now one bedside session for both halves, see `BACKLOG.md` § Now.

**Rollback (backend):** `@52` is a clean target — `@53` adds no columns and changes no stored format:
```
clasp update-deployment -V 52 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```
If PR #59's frontend is live by then, roll it back too (its Submit sends a stamp `@52` ignores —
harmless — but the admin archive request assumes `@53`).

---

## How `@52` was verified

Not assumed — each step checked, per `REFERENCE.md`:

1. **Diffed the mirror against the repo first, not overwritten.** `~/nicu-tools/neofeed/รหัส.js`
   (still at `@51`'s source, `26465c6`) vs. `gas-backend.gs`: every line of the 134-line diff traced
   to PR #58 (the five new columns, `_revisionFields`, the `updateDailyNutrition` revision branch,
   `publishDailyLog`, `getActivePatients`'s new fields, `ensureLogHeaderColumns`'s WANT map). The
   mirror held nothing unique — no reconciliation needed, only a copy.
2. **Deploy identity confirmed before deploying, not after.** `clasp show-authorized-user` →
   `peeraporn.po@chula.ac.th`, the documented deploy identity.
3. Copied `gas-backend.gs` → `รหัส.js`, committed in the mirror's own git repo (`f453583`).
   `clasp push` → 2 files (`รหัส.js`, `appsscript.json`). `clasp create-version` → **52**.
4. **`clasp update-deployment -V 52 <existing id>`** — the deployment count stayed at **26**, which
   is the proof a *new* deployment was not created and `NEOFEED_GAS_URL` is unchanged.
5. **`clasp pull` into a clean scratch dir (not the working mirror), diffed against `gas-backend.gs`
   → byte-identical.** Confirms what's live is what's in source control.
6. **Live smoke test:** an unauthenticated `getActivePatients` against the production URL returns
   `{"error":"Unauthorized"}` — the script loads, `doPost` runs, `verifyToken` refuses, no patient
   data returned. Captured the single-use `script.googleusercontent.com/macros/echo?…` redirect
   `Location` header and fetched it once, per the method note below.
7. **Frontend cache-bust confirmed live on both hosts** (`data.js?v=publishlock-0910`,
   `calculator.jsx?v=publishlock-0910`, `app.jsx?v=publishlock-0910`) before this deploy, so backend
   and frontend are now genuinely in step, not just both individually current.

⚠️ **Still unexercised by a human:** a real login, a real Save, a real Submit and a real Print with
`ENABLE_PUBLISH_GATE` flipped on — everything above proves the backend is correctly *deployed*, not
that the end-to-end flow works against a live login outside the test harnesses' mocks. That's the
standing item to close before turning the flag on for real staff.

**Rollback (backend):** `-V 51` restores the pre-publish-lock source (provenance AF-AG, staff-role
fail-closed, input validation, locks, night-shift date fix — everything `@51` had):
```
clasp update-deployment -V 51 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```
Safe to roll back to at any time: `@52`'s new columns/functions are additive and nothing in `@51`
reads them, so dropping back to `@51` just makes `publishLog` unreachable again (the frontend
already can't reach it either, with the flag off).

---

## How `@51` was verified

Not assumed — each step checked, per `REFERENCE.md`:

1. **Deploy identity confirmed before deploying, not after.** Decoded the `id_token` clasp already
   had stored (`~/.clasprc.json`) rather than trusting `STATUS.md`'s own prose — came back
   `peeraporn.po@chula.ac.th`, the documented deploy identity.
2. **Mirror diffed against the repo first.** `~/nicu-tools/neofeed/รหัส.js` (still at `@50`'s source,
   `a5a60ee`) vs. `gas-backend.gs`: 190 changed lines across 15 functions, none of it TEMP-DEBUG or
   otherwise unaccounted for — every hunk traced to a named, dated fix (provenance columns,
   staff-role validation, input-throw validation, the two new locks, the duplicate-entry guard, the
   night-shift date fix). Copied over and committed in the mirror's own git repo before touching GAS.
3. `clasp push` → 2 files (`รหัส.js`, `appsscript.json`). `clasp deploy --deploymentId
   AKfycbz8Nt...` → **51**, same deployment ID (`NEOFEED_GAS_URL` unchanged).
4. **`clasp list-deployments` shows `AKfycbz8Nt...` at `@51`** with the description this deploy was
   cut with.
5. **`clasp pull` into a clean scratch dir (not the working mirror), diffed against `gas-backend.gs`
   → byte-identical.** Confirms what's live is what's in source control, not some intermediate
   `@HEAD` state.
6. **Both live frontend hosts checked directly** (not assumed from the git push alone): GitHub Pages
   and the Cloudflare Workers URL both serve `data.js?v=fenton-weight-v2-0905` and
   `calculator.jsx?v=saltrow-negdose-0905` — the cache-bust actually shipped, on both hosts.

⚠️ **Known accepted risk, confirmed with Praew before deploying, not discovered after:** the new
Staff-role validation fails closed — a blank/misspelled role that used to be silently treated as
`doctor` is now rejected. Praew confirmed all current Staff rows already carry a valid role, so this
was not re-verified row-by-row against the live sheet before deploying.

⚠️ **Still unexercised by a human:** a real login and a real Calculator save against `@51` — the
same standing item `@50`'s verification left open, now compounded by the new fail-closed role check
and the same-day duplicate-entry guard, neither of which has been exercised outside the test suite's
mocks.

**Rollback (backend):** `-V 50` restores the source `@50` was actually built from (no TEMP-DEBUG,
plausibility guard present) — the only clean rollback target on the list, since everything in `@51`
shipped in one batch:
```
clasp update-deployment -V 50 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```
That reintroduces the un-fixed night-shift date bug, the un-locked `updateWeights`/
`logDailyNutrition`, and the pre-fail-closed role handling — a real rollback, not a free one. Prefer
fixing forward (cut `52` from a corrected source) unless `@51` is actively locking staff out.

---

## How `@50` was verified

Not assumed — each step checked, per `REFERENCE.md`:

1. **Mirror diffed first, not overwritten.** All 37 lines unique to `~/nicu-tools/neofeed/รหัส.js`
   were the TEMP-DEBUG code the repo had just reverted; the 3 lines unique to the repo were their
   de-instrumented replacements. The mirror held nothing unique. Backup taken first, into
   `~/nicu-tools/_backups/` — **outside** the clasp project dir, which has no `.claspignore`.
2. **`clasp show-authorized-user`** → `peeraporn.po@chula.ac.th`, the correct deploy identity.
3. `clasp push` → 2 files. `clasp create-version` → **50**.
4. **`clasp update-deployment -V 50 <existing id>`** — the deployment count stayed at **26**, which
   is the proof a *new* deployment was not created and `NEOFEED_GAS_URL` is unchanged.
5. **`clasp pull` into a scratch dir, diffed against `gas-backend.gs` → identical.** The deployed
   source contains `_checkRange` (19), `_provenanceFields` (4), `_ensureLogWidth` (4) and
   **zero** occurrences of `TEMP-DEBUG`, `_debugLog` or `getDebugLogText`.
6. **Live smoke test:** an unauthenticated `getActivePatients` against the production URL returns
   `{"error":"Unauthorized"}` with `content-type: application/json` — the script loads, `doPost`
   runs, `verifyToken` refuses, and no patient data is returned.
   ⚠️ *Method note for whoever repeats this:* `curl -L` does **not** work here. Apps Script 302s to a
   single-use `script.googleusercontent.com/macros/echo?user_content_key=…`; following it
   automatically consumes the key and the retry returns Google Drive's *"ไม่สามารถเปิดไฟล์ได้"* HTML,
   which looks like a broken deploy and is not. Capture the `Location` header and fetch it **once**.

⚠️ **Still unexercised by a human:** a real login and a real Calculator save against `@50`. That is
what would confirm `Daily_Log` AF–AG actually fill with `2026-08-26.1`, and it is also the standing
`BACKLOG.md` item about `@46`/`@47`'s auth changes never having been exercised outside a stub.
**One real login plus one save discharges both.**

**Rollback (backend):** there is no clean target, and that is worth knowing *before* an incident.
`-V 49` restores the TEMP-DEBUG instrumentation; `-V 47` drops the plausibility guard, which only
became live at `@50`. If `@50` misbehaves, prefer **fixing forward** — cut `51` from a corrected
source — and reserve this for a genuine emergency:
```
clasp update-deployment -V 49 AKfycbz8NtHuyTdo4EP-ZKb5n5LIRqVzGSY286MZRlXMniO51xjiuQO7eOLvltsrejkL4GgV
```

**Rollback (frontend, Cloudflare):**
```
npx wrangler rollback
```
GitHub Pages has no rollback — revert the commit and push.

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
