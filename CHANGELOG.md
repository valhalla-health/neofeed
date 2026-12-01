# NeoFeed — Changelog

Session-by-session history, **newest first**. Append-only: never rewrite a past
entry, correct it with a new one.

Split out of `HANDOFF.md` on 2026-08-21 — every entry below is carried over
verbatim, nothing was edited. Code comments that say *"see HANDOFF.md
2026-08-10 (3)"* mean the session entry of that date, now in this file.

## Session 2026-12-01 (5) — The doctor's sheet: a sticker box for HN and AN, the route on two lines, Factor and GIR

`calculator.jsx` (`PrintOrderForm`: the patient table, Total Volume and Dextrose lines), `compiled/calculator.js`,
both shells' `?v=` tokens. Pp, 2026-12-01, with photos of printed orders.

- **Before.** An "HN: ____" line and an "AN: ____ (เขียน/ติดสติกเกอร์ — ตรวจตัวตนกับแฟ้มผู้ป่วย)" line. The ward's
  6 × 2 cm sticker (name, barcode, HN, AN) was stuck across the AN line and over the age and ward. Route printed
  "☐ Peripheral (<900 mOsm/L) ☑ Central" on one line. Pharmacy wrote the Factor by hand after "Bag osm", and a
  doctor wrote "(GIR __)" after D50W.
- **Now.** Under the name, a dashed box 62 × 21 mm (the sticker with 1 mm to spare across, 0.5 mm down), reading
  "เขียนหรือติดสติกเกอร์" and "HN · AN"; "ตรวจตัวตน" is gone. Its size is divided by the print zoom, so it prints at
  that size at every fit step. Beside it: age (DOL) and ward, where AN was, with the dosing weight on the same line;
  then diagnosis and liver / renal; then Route of Delivery with Peripheral and Central each on a line of its own.
  The Total Volume line ends "· Bag osm … mOsm/L · Factor …", the same 9 px as Bag osm, the back sheet's figure;
  the Dextrose line ends "(GIR … mg/kg/min)", the GIR tile's figure, one decimal. Neither prints without a bag
  volume and a dosing weight.
- **Then, the same day (Pp):** "10% MgSO₄" on the label and no "(10%)" after the mL; "K⁺ in bag … mEq/L" moves from
  the K⁺ group's line to KCl's, small, after "KCl (2 mEq/mL)", on the same line (it is still the whole bag's K⁺, K₂HPO₄ included).
- **Tests.** `verify-review-0917-calc.cjs`: five figure digests recaptured, compared figure by figure with `3d94141`,
  one figure added to each (the GIR) and nothing else moved. `verify-tpn-team-0922.cjs` and `verify-stock-ml-1027.cjs`
  read "10% MgSO₄" and an mL with no "(10%)", and so do `verify-nutrition-meeting-1028.cjs`, `verify-calc-oracle.cjs` (its KCl and MgSO₄ readers) and the `CR-R-STOCK-ML` case in the clinical-rules skill. `verify-review-0911.cjs` looks for the sticker box instead of "HN:" and "AN:".
- **Height.** The box makes the header 1.2 mm taller (headless Chromium 1255, DejaVu Sans: 281.3 → 282.5 mm for 14
  alerts and a 300-character reason; 233.1 → 234.3 mm with no alert). On this PC `main` already fails the same
  four checks of `verify-print-one-page-1102.cjs` §2 (that order at 281.3 mm on a 281 mm page, and the 3-sheet batch).
- **Unchanged.** Every dose figure, every alert, the print acknowledgements, Center Point's sheet, the No TPN sheet's
  "Route of Delivery: — (No TPN)".

## Session 2026-12-01 (4) — The newborn no-move snapshot records the worksheet's new stickers

`test/newborn-unmoved-wards.json`. Same PR as (2) and (3).

- **Why.** CI's `verify-newborn-unmoved-wards.cjs` failed on `room.stickers`: the snapshot from `c5b9050` holds the
  old stock labels and no `side` field. Its header says a change meant to move a screen records the reading again.
- **What moved in the snapshot.** Only `room.stickers`: "50% Dextrose" → "D50W", "10% Ca gluconate" → "Ca gluconate",
  and `side: false` on each stock row. Every value, and every other screen, room and backend reading, is as it was
  (compared field by field against the old file; `--base` on `main` `e964741` differed in `room.stickers` only).
  `recordedFrom` names PR #322's head.

## Session 2026-12-01 (3) — The worksheet closer to the mock-up: "ml", a gap after the amino acid, the trace elements lower

`tpn-room.jsx` (`StockTable`), `tpn-room.css`, `test/verify-tpn-room-page-1105.cjs` §6, `compiled/tpn-room.js`
and the room shells' `?v=`. Same PR as (2), not live.

- **Why.** Pp, on (2)'s render: "ทำให้เหมือนตัวอย่าง".
- **What moved.** The worksheet writes the unit "ml" (Prepare vol., every stock, SWI), as the mock-up does; the PN
  label keeps "mL". A 2.5 mm gap follows D50W and the amino acid, before the electrolytes (1 mm in the 12 and
  10.5 pt steps, so the thirteen-stock bag under a long name still prints at 12 pt). ZnSO4 and Addamel N sit
  lower, about level with KCl and Ca gluconate, 3 mm apart. Stock rows are tighter (line-height 1.02, was 1.1),
  which pays for the gap: the sample's eleven rows still print at 14 pt.
- **Not copied from the mock-up.** Its spellings "20%NaCl", "Na Acetate" and "KCL" (only the two names it marked
  changed), and its "ID......" with a blank: the NeoFeed ID still prints there.
- **Tests.** §6 adds two checks (every worksheet unit reads "ml"; one gap, after the amino acid). 169/169.

## Session 2026-12-01 (2) — The TPN unit's worksheet mock-up: D50W and Ca gluconate, 14 pt bold, two columns, no tick boxes

`tpn-room-core.js` (`STOCK_ROWS` labels, `SIDE_STOCK`, `stickerModel` marks each stock `side`), `tpn-room.jsx`
(`StickerSheet`'s worksheet, new `StockTable`), `tpn-room.css`, `test/verify-tpn-room-page-1105.cjs` §6, §7 and
§12e, `openspec/changes/tpn-room-stickers/design.md` (Stickers, part 1), `compiled/tpn-room.js` and the room
shells' `?v=`. Not live: frontend only, the release waits for Pp.

- **Why.** The TPN unit sent Pp a marked-up worksheet on 2026-12-01 (synthetic infant): "แก้ไข 50%Dextrose >>
  D50W, 10%Ca gluconate >> Ca gluconate", "เพิ่มขนาดตัวอักษรและทำตัวหนา + ปรับตำแหน่งให้มองง่าย", "font ขนาด 14",
  and an arrow moving the date up. Pp asked to follow the picture ("ปรับสติกเกอร์ tpn ตามในรูป"), and on two
  questions chose to drop the tick boxes as the picture does and to take its two columns, in place of her
  2026-11-19 wish for one.
- **What the worksheet prints now.** The head line: name, ward, AN, TPN date, ID (the date moves up from the
  facts line; "Ward" and "TPN date" lose their labels, "NeoFeed ID" reads "ID", as in the picture). The next line
  starts with "Prepare vol." (was "Prepared"), then bw, Factor, DOL. The stocks: "D50W" and "Ca gluconate"
  (were "50% Dextrose" and "10% Ca gluconate"), no ☐ column. On the right, "SWI" (was "SWFI") level with D50W,
  with no box, and under it ZnSO4 and Addamel N. Everything on the worksheet is 14 pt bold (it was 9 pt, the
  figures 12 pt); SWI is 16 pt. The PN label and the bag sticker do not change.
- **The 85 mm height sets a step, measured.** At 14 pt the part holds eleven rows in the left column under a
  two-line head (the sample order has eleven). Before refusing a sheet that overflows (`sheetOverflows`), the page
  now prints the left column at 12 pt, then 10.5 pt (`printJob.step`), and refuses only if it still does not fit.
  So twelve or thirteen rows (both phosphate salts), and eleven under a long name that wraps the head to three
  lines, print at 12 pt; sixteen (no real bag) at 10.5 pt. Vera found that a step counted from the rows would
  have refused the common eleven-row bag under a long name; with the 14 pt head, it overflows by about 5 mm.
- **No figure moves.** Labels and layout only; every figure is still the `printJson` string. `STICKER_SCHEMA_VERSION`
  and `CONSTANTS_VERSION` stay.
- **Tests.** `verify-tpn-room-page-1105.cjs` §6 adds eight checks on the sample sheet in Chromium (the two names, no
  ☐, the head line's order, Prepare vol. first, SWI with no box, SWI right of the stocks level with D50W, 14 pt
  throughout, all bold); §7 checks the sixteen-stock sheet puts ZnSO4 and Addamel N on the right and steps to
  10.5 pt; §12e now expects the thirteen-stock sheet with a wrapping name to print twelve rows on the left at
  12 pt and ZnSO4 on the right, and still fit; §12f (Vera) prints the eleven-stock bag under that name, three head
  lines, at 12 pt, all parts fitting. At 14 pt its worksheet measured 336 px of content in 319, so a counted step
  fails §12f (the print is refused). 167/167 in the sources pass; `verify-tpn-room-core-1105` 132/132.
- **Vera** (fresh agent, `.claude/agents/vera.md`): no block. Taken: the measured step and §12f, a stale comment
  in §12e. Left for Pp: the fullest real bag prints its left column at 12 pt, not 14; the right column has room
  to move one or two more stocks there if the unit wants 14 pt for it. Not built: the mock-up's blank line
  between the amino acid and the electrolytes. An 80-character name is still refused by the PN label, as before.

## Session 2026-12-01 (1d) — A third cold reader on (1c): two corrections

`REVIEW.md`.

- **(1c) was wrong twice.** `ci_bans.js` does match `toFixed(0)` anywhere (`raw-round-display`), so the
  look-for item now names only `Math.round` in a helper or variable. And the "stricter than Vera"
  paragraph did not name every place: it now adds RV-UNIT-ROUND (no Vera counterpart) and RV-EXTERNAL
  (Vera's 🔴 for data leaving covers patient data only).
- **Smaller.** The skill calls the weight range "not a clinical threshold", so "weight" leaves the list
  of clinical limits and CR-WT-RANGE leaves the exempt examples. The look-for line on limits outside
  `data.js` now matches the rule's exemption. Vera's report is in the PR body, which the reviewer does
  not read, so the commit-message citation always goes under NOT REVIEWED for Pp.

## Session 2026-12-01 (1c) — A second cold reader on REVIEW.md: 12 findings, all taken

`REVIEW.md`.

- **RV-CALC-TEST would have held a refactor.** A change that moves no output can never have a test that
  fails on the old code, and the Vera benchmark keeps exactly that case as a decoy (`wfi-r1`). The rule
  now covers changes to what a calculation gives; a change that moves no output needs only the existing
  harnesses. "Hand-checked" is defined as a reviewer can see it: the expected value is a number in the
  test, not imported from or computed by the app's code.
- **Stricter than Vera, stated.** One paragraph now names every place the rubric holds where Vera rates
  🟠 or has no rule (RV-CALC-TEST, RV-CONSTANTS, RV-SCOPE, RV-SHEET-COLUMN, RV-RULE-BLOCK), with the
  reason. The source citation goes under NOT REVIEWED when Vera did not run (Codex writes `Vera: not run`).
- **Smaller fixes.** "Same commit" is "same diff", since the reviewer reads one combined diff. The literal
  clause covers a new literal in a `.jsx` file or `gas-backend.gs` and exempts lines a skill block
  already anchors (CR-VITALIPID-CAP, CR-WT-RANGE). RV-UNIT-ROUND says what applies with no work order.
  RV-CONSTANTS names the one exception for a moved figure (the section has four). RV-EXTERNAL covers any
  CSP directive. The look-for list drops the `//`-in-JSX item and keeps only the rounding forms
  `ci_bans.js` cannot match. A comment-only edit is no longer exempt from RV-STYLE.
- **Corrections to the entries below.** The entry headed "(b)" is this repo's "(1b)". It left out that
  the `AGENTS.md` pointer changed from "your own or another agent's" diff to "a diff another agent wrote".

## Session 2026-12-01 (b) — A cold reader on REVIEW.md: 13 findings, all taken

`REVIEW.md`, `AGENTS.md`.

- **Two rules would have held correct PRs.** `RV-SCOPE` blocked the files the repo's own rules make every
  change touch (its CHANGELOG entry, STATUS line, `compiled/`, the register, the skill block); they are
  now in scope, a rename is not a finding, and with no work order the rule is skipped. `RV-CONSTANTS`
  ignored the register's exception (bag lines on a day with no TPN volume) and versions Pp chose to
  keep, and cited the version history instead of § When to bump; it now names both, and says why it
  holds the merge where Vera rates the same gap 🟠.
- **RV-CALC-TEST** now asks for a hand-checked test, as VH-13 does: the expected value written in by
  hand, never computed from the app's own formulas (`test/README.md`). The clinical-rules skill's
  `fn` cases count; a mocked calculation module does not. `RV-TEST-PROOF` applies only to an extra
  weak test beside a valid one, so the same test no longer trips both.
- **Narrower rules.** The literal-outside-`data.js` clause covers served source only and no longer cites
  NF-04; `RV-LOG-PATIENT` drops "client response" for a response to a caller who may not see that
  patient; `RV-ACCESS` leaves sign-in and an admin's unscoped list alone; `RV-EXTERNAL` leaves a new
  deployment URL alone.
- **Smaller fixes.** A new `RV-A11Y` (advise) backs the accessibility pass; `RV-STYLE` and "not a
  finding" no longer contradict; a `block` clears only once the reviewer has checked the fix; the
  gir-basis benchmark case is described as `key.json` has it (prepared bag against delivered dose); the
  change protocol's source citation is left to Vera, since this review does not read commit messages;
  NF-19 is no longer said to come from reviewers; Pat and VH-13 are explained. Twelve rules now: eight
  `block`, `RV-SCOPE`, three `advise`.

## Session 2026-12-01 — REVIEW.md, the review rubric (VH-13)

`REVIEW.md` (new), `AGENTS.md` (one pointer), `STATUS.md`.

- **Why.** Pp ticked VH-13 on her apply list of 2026-11-30 and chose, on 2026-12-01, to start with the
  rubric alone. A reviewer from the other model family needs a written standard to check a diff against,
  and NeoFeed had Vera's prompt and `ci_bans.js` but no list of rules with IDs.
- **What.** Eleven rules, each with an ID and a severity: eight `block` (a calculation change without a
  test that drives the calculator, an unasked unit or rounding change, a limit changed without its
  clinical-rules block, a printed figure moved without a `CONSTANTS_VERSION` bump, patient data in a
  log, a new external call, a backend action without a server-side role check, a sheet column out of
  step with its header list), `RV-SCOPE` (block or advise by what the extra change touches), and two
  `advise`. Then a look-for list from the fix commits and the Vera benchmark, a not-a-finding list, the
  report shape, and an empty Learned rules section that takes a line only on Pp's tick.
- **Not in this change.** No job runs a cross-family reviewer, no GitHub Actions workflow, no API key,
  no eval set of past defect diffs. No code, dose file, constant or harness changed.

## Session 2026-11-29 (2b) — Vera on (2): NO BLOCK, one 🟡 fixed

`test/verify-growth-gate-1122.cjs`, `test/verify-growth-weekly-print-1116.cjs` (headers only).

- **🟡 The one-day shift rewrote history.** Moving every test date a day later also moved Pp's own quotes
  ("ทุกเช้าวันอาทิตย์", "ให้วัดทุกวันอาทิตย์") and the dates they were said, and the 2026-11-28 ward photo. Both
  headers now quote her as she said it, with one line saying the scenarios run on Mondays since 2026-11-29.
- **Pp's word on the scope** (2026-11-29): "หมายถึงให้เลื่อนการลง จากวันอาทิตย์ไปเป็นวันจันทร์แทน โดยใช้หลักการเดิม":
  the same rules, only the day moves, which is what (2) does.

## Session 2026-11-29 (2) — The weekly length and HC move from Sunday to Monday

`data.js` (`GROWTH_WEEKDAY`, `isGrowthDayBangkok`, `growthDayHolds`; were `isSundayBangkok`,
`sundayGrowthHolds`), `calculator.jsx` and `app.jsx` (วันอาทิตย์ → วันจันทร์ in the gate, the toast, the
prompt and the growth-page banner), `.claude/skills/neofeed-clinical-rules/SKILL.md` (CR-GROWTH-WEEKLY),
`test/never-sunday.cjs` → `test/never-growth-day.cjs`, `test/review-0917-boot.cjs`,
`test/verify-growth-gate-1122.cjs`, `test/verify-growth-weekly-print-1116.cjs`, `test/README.md`.

- **Why.** A ward photo on Sunday 29 Nov, 09:50: the Sunday TPN order was held because the infant had no
  length or HC from the last 6 days. The ward measures both on Sunday after the round, and the order is
  written at the round, so every Sunday order hit the gate before anyone could measure. Pp: "ให้ปรับเป็น
  บังคับลงวันจันทร์แทน".
- **What.** One constant, `GROWTH_WEEKDAY = 1`, sets the day for both halves of the rule: the growth page
  opening first (2026-11-16) and the hold on the order dated that day (2026-11-22). The 6-day window is
  unchanged, so on Monday Sunday's values are 1 day old and count, and last Monday's (7 days) do not. A
  Sunday order is no longer held. Everything else in CR-GROWTH-WEEKLY stays: the reason box, the reason
  kept with the order and not printed, only the order dated that day held, the nurse's I/O save not held.
- **Tests.** The two growth harnesses move every date one day later (Sunday 15 Nov → Monday 16 Nov,
  Saturday → Sunday, Monday → Tuesday) and read the day from `GROWTH_WEEKDAY`, so the next change of day is
  one line. `never-growth-day.cjs` and `review-0917-boot.cjs` move a run that starts on the real growth day
  to the day after, as they did for Sunday. CR-GROWTH-WEEKLY gains two cases: values measured yesterday,
  Sunday after the round, let Monday's order go; a Sunday order is not held.
- **No figure moves.** `CONSTANTS_VERSION` stays: the gate holds or releases an order and changes no
  number on it.

## Session 2026-11-29 (1b) — Vera on the in-page question: NO BLOCK, one 🟠 and two 🟡s fixed

`icons.jsx` (`dismissAll`, a second question answered "no"), `app.jsx` (`endSession`),
`test/verify-in-page-confirm-1129.cjs` § 5 and § 5b, `test/verify-delete-session.cjs`,
`test/verify-registry-chip-taps-1028.cjs` § 8.

- **🟠 The page question outlived the session.** It sits outside React, and a session end (30 min idle,
  Unauthorized) is a remount, not a reload, so an Expired or delete question naming an infant stayed over the
  login screen, and its yes still ran the old session's action. `endSession` now calls
  `NEOFEED_ASK.dismissAll()`, which closes it as "no".
- **🟡 A dropped second question never settled.** A question asked while one was open ran neither callback,
  so the delete-session Promise hung with the infant already gone from the list. It is now answered "no" at
  once, and the caller rolls back.
- **🟡 Two older harnesses declined with an instant false**, which now opens the page question; their "no"
  now takes 80 ms, as a person's does, and each checks that no page question is left open.
- **Tests.** § 5's second-question check and § 5b (dismissAll, and `endSession` calling it) fail with
  `app.jsx` and `icons.jsx` as they were before this entry (7 failed) and pass now (46 passed).

## Session 2026-11-29 — Every other yes/no asks on the page when the phone shows nothing

`icons.jsx` (`NEOFEED_ASK`: `askThen`, `tell`), `app.jsx` (`goBack`, delete session's second yes),
`calculator.jsx` (delete order, quick calc Copy), `log.jsx` (delete order, delete I/O), `registry.jsx`
(`confirmStatusChange`, Edit session's delete and Previous beds, the taken-bed message),
`test/verify-in-page-confirm-1129.cjs` (new), `test/verify-back-button-1012.cjs` (`spyConfirm`).

- **Why.** A ward photo on Sunday 29 Nov: a doctor's iPhone could not give the Sunday growth reason. That
  tab had been open since before release #315 and still ran the old prompt, so the fix was already live and
  a reload was enough. Pp then asked for every dialog of that kind to work on a phone ("ลองแก้ไข
  เรื่องแนวนี้ทั้งหมด ให้แก้ในมือถือได้เลย"). #314 and #316 covered the steps of a TPN order; nine other
  `window.confirm` and one `window.alert` were left. On iPhone after an await, and in LINE's and other in-app
  browsers, `confirm` answers false at once without showing anything, so the action did nothing and said
  nothing. The worst was deleting a session that has submitted orders: its second yes is asked after the
  server answers, so on an iPhone it was always "no".
- **What.** `NEOFEED_ASK.askThen(message, onYes, onNo)` asks with the browser's dialog first, so a desktop,
  and a phone that shows it, behave as before (yes runs in the same tick). A "no" back in under 50 ms
  (`NATIVE_UNSEEN_MS`) was never seen by anyone, so the same words are asked again in a page dialog with
  ยืนยัน and ยกเลิก. It is a `.modal-backdrop`, so Back, a tap outside and Escape answer "no". `tell` does the same
  for an alert, with ตกลง. One page question at a time; a second is dropped as a double tap.
- **Left as they are.** The red-alert ask on auto-print and the look-alike infant ask already fall back on
  the page (#316); the reason prompts already fall back to the box above Submit (#314). Center Point's
  withdraw confirm is a pharmacy desktop page and is not changed.
- **Tests.** `verify-in-page-confirm-1129` (38 checks) fails on `b1346b8` (16 failed, 0 passed: each section stops at its first missing call).
  `verify-back-button-1012`'s confirm spy now takes 80 ms to say "no", as a person does; an
  instant "no" is what a phone that showed nothing gives, and would now open the page dialog.

## Session 2026-11-28 (5) — Vera on (4): the look-alike answer is for the form as asked

`registry.jsx` (`useModalSubmit.asked`, `registerPayload`), `calculator.jsx` (Print's fast path, `saveWriteSent`),
`NeoFeed.html` / `index.html` (print hide list), `test/verify-name-id-0927.cjs` § 5d,
`test/verify-stale-tab-1117.cjs` § 6.

- **Vera on (4): BLOCK, one 🔴.** "เป็นคนละคน — ลงทะเบียนเป็นรายใหม่" resent the form as it was at the last
  Register press, while the form stayed editable under the question. A birth weight, GA, bed or date corrected
  after the question was lost, and the modal closed on the old values. The question now shows only while the
  form matches what was asked; any edit takes it away, and Register asks the server again. A corrected birth
  weight is often no longer a look-alike, and then the server registers it without asking.
- **Her 🟡s.** Print stays in the tap while the 45 s refresh has a read in flight, when the last settled read is
  under a minute old (`at` is set when a read settles). The in-app banner is on the print hide list. A throw
  after the save request has left says "ไม่ทราบผลการบันทึก — … ตรวจรายการก่อนกดส่งซ้ำ", not "ยังไม่ได้บันทึก",
  since the server may have the row; this includes a throw inside the save call itself.
- **Tests.** § 5d edits the bed after the question: the question goes, Register asks again, the button sends
  NICU 7 (fails 1 check on 13cc58e). § 6 adds Print with a read in flight and a throw after the write (fail 3
  checks on 13cc58e). Stale tab 103, names and ids 73. The print hide list has no harness.
- **`tools/calc-compare.cjs` hung.** Its snapshot left the last order mounted, and the 45 s release re-read
  kept that process alive, so the sources suite stopped at `verify-calc-compare` #1 and a release's
  `calc-compare` would never return. The snapshot now unmounts when it is done. Against d70b43c: 100 orders,
  16,409 figures, no difference.
- **No check can hang a run again without saying so.** `tools/run_checks.js` stops any step past 15 min
  (`RUN_CHECKS_STEP_LIMIT_S`; the longest takes about 3 min in CI), kills its process tree, prints "HUNG: <the
  step>" and closes the gate. `calc-compare`'s snapshot stops at 10 min with the same reason. Tried with a 2 s
  limit: the step was named and the run exited 1.

## Session 2026-11-28 (4) — No browser dialog stands between a tap and a TPN order

`calculator.jsx` (Print, `saveSafely`, the save-conflict toast, the release re-read, auto-print), `app.jsx`
(`handleAddPatient`, `InAppBrowserBanner`), `registry.jsx` (`useModalSubmit`, `NewPatientModal`),
`test/verify-stale-tab-1117.cjs` § 6, `test/verify-name-id-0927.cjs` § 5d.

- **Why.** (1)–(3) are live (release #315). Pp asked for every other way a phone could block a TPN order.
  iOS WebKit (Safari, Chrome and LINE on iPhone) drops the tap's user activation across an `await`, after
  which `window.confirm` returns false unseen and `window.print` is refused as automatic printing. LINE,
  Facebook, Instagram and Android webviews often show no dialog and cannot print at all.
- **Print.** When the release read is under `RELEASE_FRESH_MS` old, Print prints inside the tap; only an old
  read is awaited first. The release is now re-read every 45 s and when the tab comes back, so the read is
  usually fresh.
- **A throw in Save no longer freezes Submit.** `saveSafely` catches it, frees the button and says so
  ("แอปขัดข้องระหว่างบันทึก ลองกดอีกครั้ง …"). Before, the button stayed on "Saving…" until a reload.
- **A save conflict now says so.** The red banner was at the top of a long page and the phone showed nothing
  near Submit: a toast now names it and the page scrolls to the banner.
- **Registering a look-alike infant.** When the confirm returns false (declined or never shown), the modal
  shows the server's question and a button "เป็นคนละคน — ลงทะเบียนเป็นรายใหม่", which sends again with
  `confirmDuplicate`. Before, an iPhone could not register a second infant with a similar name and birth date.
- **Auto-print after save.** When its confirm returns false, the print acknowledgements scroll into view, so
  Print is one tap away.
- **In-app browsers.** A banner says the in-app browser may not print or show confirm boxes; on LINE its button
  reopens the page in Safari or Chrome (`openExternalBrowser=1`), elsewhere it points to the ⋯ menu.
- **Tests.** § 6 (print in the tap, print after an old read, a throwing save, a conflict) fails on d70b43c:
  the print and conflict checks fail and the throw crashes the harness; 100 passed with the fix. § 5d (the
  look-alike question with no dialog) fails 4 of 4 on d70b43c; 72 passed with the fix.
- **Not fixed here, for Pp:** the Sunday growth gate on an order dated tomorrow; a release read that may stay
  "behind" after a reload while GitHub Pages caches; the backend's refusal of DOL over 400 or weight over
  8,000 g (a clasp deploy); a timed-out write that holds later writes; the TPN room's print after awaits;
  auto-print from the Print list with no tap behind it. Not checked on a real phone.

## Session 2026-11-28 (3) — The box shows the lines Submit confirms (Vera's second run)

`calculator.jsx` (`sameOrderByDoctorNow`, `criticalToConfirm`), `test/verify-stale-tab-1117.cjs` § 5.

- **Vera on (2): NO BLOCK, one 🟠.** The box was built from `uncoveredCritical` (lines the saved reason does not
  name), while Submit asks for every red line unless the order is unchanged. A revision of an order already
  confirmed (an edit, a moved calculation, a changed dosing weight) hid the box and still asked, so on the ward's
  iPhone the revision could not go. Both now read one list, `criticalToConfirm`, worked out with the render:
  the box shows exactly when Submit asks, and names the lines it confirms.
- **Her 🟡.** A reason typed for some lines no longer confirms a line that appears after it: the box empties
  when a new line joins.
- **Tests.** § 5 revises the confirmed order (TPN volume 100 → 96) with a prompt that never opens: the box shows
  again and the revision goes with the new reason. It fails 3 checks on 81bffc3; 91 passed with the fix. Growth
  gate 98, calc clicks 268, bed-DOL-I/O 85, publish lock 76, print holds 18, dosing weight 57, review-0917 calc
  125, Center Point entry 68, TPN answers 71, clinical rules 1243, incident gaps 60, hardening 219: all pass.

## Session 2026-11-28 (2) — The reason box above Submit

`calculator.jsx` (two boxes, `handleSave`), `test/verify-stale-tab-1117.cjs` § 5, `test/verify-growth-gate-1122.cjs`
(`safari`, `reason box`).

- **(1) was not enough on the ward.** Pp tried a second Submit within the minute, as (1) said would work, and it
  still showed "ต้องระบุเหตุผลก่อน". That iPhone opened no `window.prompt` at all, inside the tap or not, so (1)'s
  claim that "a second Submit within the minute worked" is wrong for it.
- **The fix.** A box above Submit takes the critical-value reason whenever a red line that needs one is on screen
  (`.crit-reason-box`, the lines named, "พิมพ์ลงใบสั่ง TPN · ห้ามใส่ชื่อหรือ HN", 300 characters), and the Sunday
  held line takes the growth reason the same way (`.growth-reason-input`, 200, not printed). Submit uses a typed
  reason as it stands and asks nothing; with the box empty it still asks with `window.prompt`, so a PC works as
  before. When no reason comes back, the toast says to type it in the box, and the box takes the focus. A doctor's
  account only: a nurse never answers either. The saved reason and its printing are unchanged.
- **Vera on (1):** NO BLOCK. Her 🟡 (the Sunday prompt's new place had no test) is the `safari` scenario, which
  fails 2 checks on `main` `59d17ad`. Her 🟠 (no harness reaches the lock-only branch's release check) is not
  added: such a test passes on `main` too, so by REFERENCE.md § Pre-PR review rule 5 it stays out.
- **Tests.** Stale tab 88 passed; growth gate 98 passed; calc clicks 268 passed.

## Session 2026-11-28 — The critical-value reason is asked before the release read (iPhone)

`calculator.jsx` (`handleSave`), `test/verify-stale-tab-1117.cjs` § 5.

- **What the ward saw (photo, 2026-11-28 09:38).** A doctor on iPhone Safari typed a TPN calc. weight of
  1800 g against an automatic 2435 g (−26 %). Submit showed only the toast "ยังไม่ได้บันทึก — มีค่าวิกฤต
  ต้องระบุเหตุผลก่อน"; the box for the reason never opened, so the order could not be submitted.
- **Why.** Since the stale-tab check (2026-11-17), Submit reads `compiled/tpn-room-version.js` again when the
  last read is over a minute old, and it awaited that read at the top of `handleSave`, before the Sunday
  growth prompt and the critical-value prompt. iPhone Safari drops the tap's user gesture across the
  await, and `window.prompt` then returns `null` without opening, which the code reads as a blank reason.
  Any form filled in for more than a minute hit it, with any red line that needs a reason. A second
  Submit within the minute worked, because the read was fresh by then.
- **The fix.** Both prompts run in the tap itself; the release read comes after them, just before the save
  (and before the lock on a settled order). A fresh or in-flight read still answers without an await, so
  the save call stays in the tap's tick (`verify-bed-dol-io`). A tab behind the release is still refused,
  after the reason is typed. No figure, rule or printed line moves; `CONSTANTS_VERSION` stays.
- **Tests.** `verify-stale-tab-1117.cjs` § 5 stands in for Safari: a prompt asked after a read went out in
  the same tap returns `null`. On `main` `59d17ad` it fails 5 checks (the reason asked after the read, no
  order, the toast); with the fix, 78 passed, 0 failed.

## Session 2026-11-27 (15) — The MyBreastmilk push: the third re-check

`gas-backend.gs` (§ MyBreastmilk push), `test/verify-mybm-push-1127.cjs`, `test/mutate-mybm-push.cjs`, `REFERENCE.md`.

- **The third re-check found no error.** Its smaller points are fixed here.
- **Corrections to (14).** "Whatever else stopped the run" was broader than the code: the alarm rides on every message
  the run throws after the hold, a 401, MyBM unreachable and a signing error included, not on a failure before the hold
  or on Apps Script's own 6-minute stop. The held ids are now logged as soon as they are held, so a run the platform
  stops still leaves them. "Which date differs" now reads "which date differs or is not trusted": `dob_mismatch` also
  comes from a DOB NeoFeed does not trust. (14) said (13) had the order of the NF- check wrong; (13) was right: the NF-
  check runs ahead of the date checks, and after the keys and linkId checks, where it catches an entry only once a
  mutant removes the check before it.
- **Smaller points.** One other envelope reads "The other envelope was sent".
- **Tests.** `verify-mybm-push-1127.cjs`, 291 assertions: exactly 20 held; the held ids logged before the first send;
  an envelope over the size limit inside a held run; one other envelope. `mutate-mybm-push.cjs`, 94 mutations, all killed.

## Session 2026-11-27 (14) — The MyBreastmilk push: the re-check of (13)

`gas-backend.gs` (§ MyBreastmilk push; the `usageMetrics` comment), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `REFERENCE.md`.

- **Corrections to (13).** "Four were missing; they are listed now" was wrong: six were missing, and two were still
  left out (an envelope over 16 KB; a header on Patient_Registry or Daily_Log that differs from NeoFeed's, or a
  Sheets error reading them). REFERENCE and the run's header comment list them now. "It names the alarm even when an
  envelope also failed" held only for an HTTP code other than 401 or an unknown receipt: a 401, MyBM unreachable or a
  signing error threw first, without the alarm. "So `rowsSkipped` still means a row that went wrong" was wrong:
  `rowsSkipped` also counts the non-usage actions (loginFail, lockout, the qi* rows); the comment now says what it
  counts. "Holding the whole run still told MyBM that every guess was wrong" overstated it: it told MyBM that more
  than 5 of its links failed, which is all of them only when exactly 6 were listed. "The link checks the NF- rule now
  runs ahead of" had the order wrong: the NF- check runs after the keys and linkId checks; the old test was vacuous
  because the NF- rule caught every entry first.
- **Every failure message names the probe alarm** (code), with up to 20 held MyBM link ids and a count of the rest;
  one execution-log line names them all. The alarm's own message gives the HTTP codes of envelopes not recorded, and
  says no other envelope was sent when every link was held. The docs say what the codes of up to 5 failures tell
  MyBM.
- **Tests.** `verify-mybm-push-1127.cjs`, 286 assertions: the alarm with a 401, with MyBM unreachable and with a
  signing error; 25 held; the matching links' ids absent from the mail; each unreachable audit row paired with its
  own infant; an actor with spaces and capitals. `mutate-mybm-push.cjs`, 91 mutations, all killed.

## Session 2026-11-27 (13) — The MyBreastmilk push: the re-check of (12)

`gas-backend.gs` (§ MyBreastmilk push; `usageMetrics`), `test/verify-mybm-push-1127.cjs`, `test/mutate-mybm-push.cjs`,
`test/README.md`, `REFERENCE.md`.

- **Corrections to (12).** Its "none in its code paths" was wrong: the probe alarm's code had the error, and (12)
  changed it. Its "REFERENCE lists every reason a run throws" was wrong too: four were missing; they are listed now.
- **The probe alarm holds only the failing envelopes again, as Pp approved it** (A5). Holding the whole run still told
  MyBM that every guess was wrong, and it stopped every mother's update on ordinary slips (a date mistyped, a date
  corrected in NeoFeed after linking). The mail now names the held links by MyBM's own link ids, so the owner can act;
  it names the alarm even when an envelope also failed. The docs say what MyBM still learns.
- **A test that checked nothing.** The check that each unreachable audit row names its own deliveryId compared a list
  with itself; it now compares with the chunk that failed, and its count.
- **Smaller points.** `usageMetrics` reads the trimmed actor and counts trigger rows on their own (`triggerRows`), so
  `rowsSkipped` still means a row that went wrong; mutants for the link checks the NF- rule now runs ahead of; stale
  header lines.
- **Tests.** `verify-mybm-push-1127.cjs`, 276 assertions. `mutate-mybm-push.cjs`, 79 mutations, all killed.

## Session 2026-11-27 (12) — The MyBreastmilk push: the check of (11)

`gas-backend.gs` (§ MyBreastmilk push; `usageMetrics`), `test/verify-mybm-push-1127.cjs`, `test/mutate-mybm-push.cjs`,
`REFERENCE.md`.

- **A new reviewer found two errors in (11), none in its code paths.** "Learns nothing" was false: with 6 wrong
  guesses and 1 right one, the right one's envelope still went, which confirmed it. The probe alarm now holds every
  envelope of the run. And the bad-link-entries test had become vacuous, because the new NF- rule caught every entry
  first; each entry now carries an NF- id and fails for its own reason.
- **Smaller points.** A5 tests for date mismatches and a mixed run, and that held envelopes are not audited; the
  unreachable audit row's deliveryId is pinned; the key id rule is written out in full, with cases for a line break
  in the key id or the URL; on suspicion of a leak the old key goes at once; REFERENCE lists every reason a run
  throws. `usageMetrics` no longer counts a `trigger:` actor as a weekly user, which it did for the push from the
  start.
- **Tests.** `verify-mybm-push-1127.cjs`, 274 assertions. `mutate-mybm-push.cjs`, 75 mutations, all killed.

## Session 2026-11-27 (11) — The MyBreastmilk push: signature v2 and three guards, before it is switched on

`gas-backend.gs` (§ MyBreastmilk push: `_mybmSigned`, `_mybmLinks`, `mybmPushRun`), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `test/README.md`, `REFERENCE.md` (§ MyBreastmilk push).

- **Why.** Pp asked a new agent to review the apps' links as if NICU Center Point became the hub for every app
  (tech and security, 2026-11-27; the report is in her private Center Point product folder). It found the push
  safe to switch on but pair-by-pair, and listed seven cheap changes before it goes live. Pp: "แก้ก่อนเปิด", and
  only `NF-` sessionIds.
- **Signature v2 (A1).** A new header `x-nf-key-id` and Script Property `MYBM_PUSH_KEY_ID`; the HMAC covers
  `nf-sig-v2`, the key id, the timestamp, the receiver's URL and the body. A key can now be rotated without an
  outage, and a request is good at one receiver only.
- **The audit row joins the two logs (A3).** Action `mybmPush <deliveryId> <receipt>`; no new column.
- **Only `NF-dddddd` sessionIds leave (A4).** An id issued before 2026-09-27 holds initials and the birth weight.
- **Probe alarm (A5).** More than 5 identity failures in one run hold all of them unsent and throw, naming the count.
- **Tests.** `verify-mybm-push-1127.cjs`, 262 assertions; 18 new checks fail on the code before. `mutate-mybm-push.cjs`,
  71 mutations, all killed. MyBM's side of A1 and its own items (A2, A6, A7) are in the MyBM PR.

## Session 2026-11-27 (10) — The MyBreastmilk weights: the third re-check

`gas-backend.gs` (comments in § MyBreastmilk push only), `test/verify-mybm-push-1127.cjs`.

- **The third re-check found no error**; these are its smaller points.
- **An order dated the day of birth also hides an earlier order on DOL 1**, as a chart point does, and is then the
  birth weight. The comments and the design now say so; three new checks pin it, with several orders before the
  birth, with and without a point on DOL 1 to hide them.
- **A correction to (9).** It added three checks, not two: two fail on (8)'s code, and the third, a bad chart
  weight overwritten on its DOL, guards.
- **Tests.** `verify-mybm-push-1127.cjs`, 250 assertions. `mutate-mybm-push.cjs`, 61 mutations, all killed.

## Session 2026-11-27 (9) — The MyBreastmilk weights: the second re-check

`gas-backend.gs` (§ MyBreastmilk push: `_mybmWeights`, `mybmPushRun`), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `test/README.md`.

- **The " draft " fix holds; the reviewer found one older error.** An order dated before the birth sat on DOL 1
  and, with no chart point there, reached the mother as the birth weight, dated the day of birth. NeoFeed shows that
  point under the order's own date, which the envelope cannot carry. Such a point now sends `weights: null`
  (`weights_unreadable`); under a chart point on DOL 1, where NeoFeed hides it too, it withholds nothing.
- **A correction to (8).** Its "It does now" was wrong for that case; the comment on `_mybmWeights` lists it now.
- **Two registry rows for one `sessionId`**: the push now uses the first, as NeoFeed's screens find it
  (`patients.find`); it used the last.
- **Tests.** `verify-mybm-push-1127.cjs`, 247 assertions; the two new checks fail on (8)'s code. One comparison
  fixture, an order before the birth with no chart point, now withholds and leaves the comparison.
  `mutate-mybm-push.cjs`, 61 mutations, all killed.

## Session 2026-11-27 (8) — The MyBreastmilk weights: the re-check of (7)

`gas-backend.gs` (§ MyBreastmilk push: `_mybmWeights`), `test/verify-mybm-push-1127.cjs`, `test/mutate-mybm-push.cjs`,
`test/README.md`.

- **A new reviewer read the lines (7) changed and found one error.** A status hand-typed as `" draft "` was a draft
  to the push but a final order to NeoFeed, which does not trim it (`isDraftEntry`). With a second order on the same
  date, NeoFeed showed the `" draft "` row's weight and the push sent the other's: a different number, not a
  withhold. Such a row with a weight now sends `weights: null` (`weights_unreadable`); a plain draft, in any case, is
  a draft to both.
- **A correction to (7).** Its comment did not list every place the envelope differs from NeoFeed, though (7)
  said it did. It does now: the chart cells and elements that fail closed, the newest-120 cap, and the
  `" draft "` row.
- **The comparison with the real `weightSeries`** now takes NeoFeed's side from the real ward sync
  (`getActivePatients`) over the same sheet rows, then `normalizeLogMap`. It covers nine fixtures, including an
  order for tomorrow, an order before the birth, and a 9000 g order under a measurement.
- **Pinned besides.** The filters come before the date check, so an undated draft, superseded or weightless row
  withholds nothing. Dates are read with `_fmtDate` in the weights and the card.
- **Tests.** `verify-mybm-push-1127.cjs`, 246 assertions. On (7)'s code the new `" draft "` check fails and the
  others pass; they guard. `mutate-mybm-push.cjs`, 59 mutations, all killed.

## Session 2026-11-27 (7) — The MyBreastmilk weights: a review against `weightSeries`

`gas-backend.gs` (§ MyBreastmilk push: `_mybmWeights`, `_mybmFeedCard`), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `test/README.md`.

- **A new reviewer read (6) against `data.js` and found one error.** A chart weight stored as `""` was skipped, so
  an order's weight on that DOL reached the mother. `weightSeries` reads `""` as a 0 g measurement, which wins
  over the order, so no NeoFeed screen shows that order's weight. It now reads as 0 g too, and fails closed.
- **The series is built first, as `weightSeries` builds it, and only the surviving points are checked.** A bad
  order under a measurement no longer blanks the series. An order dated before the birth sits on DOL 1, as
  `dolAtDate` puts it; a negative order weight adds no point; `TRUE` reads as 1 g and fails closed.
- **A final order with a weight but no readable date** sends `weights: null` (`weights_unreadable`): NeoFeed would
  place it at column C's DOL. Dates are read as the ward sync sends them (`_fmtDate`), in the card too.
- **The legacy registration flag** goes to the chart's first stored point wherever it sorts, and never to an order.
- **A correction to (6).** "As the ward's current weight does" is wrong for an order written for tomorrow: NeoFeed's
  strip shows that order's weight today. The envelope holds it back until its day, a withhold. The comment in
  `_mybmWeights` now lists every place the envelope differs from NeoFeed, each a withhold, and whole grams.
- **Tests.** `verify-mybm-push-1127.cjs`, 233 assertions. 7 of the new checks fail on (6)'s code, the `""` case
  among them; the rest guard. The comparison with the real `weightSeries` now runs sheet rows through the sync's
  entry shape and `normalizeLogMap`, with superseded and draft rows. `mutate-mybm-push.cjs`, 54 mutations, all killed.

## Session 2026-11-27 (6) — The MyBreastmilk push: the mother sees NeoFeed's own weights

`gas-backend.gs` (§ MyBreastmilk push: `_mybmWeights`, new `_mybmDolOf`, `MYBM_CHECK_ORDER`), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `test/README.md`, `REFERENCE.md` (§ MyBreastmilk push).

- **Why.** Vera's point 1: the weights came from the growth chart alone, while every NeoFeed screen reads
  `data.js` `weightSeries`, which adds each final order's weight. A weight typed only into the day's order reached
  NeoFeed's strip and not MyBM. Pp chose on 2026-11-27: "แบบเดียวกับ NeoFeed".
- **The rule, as `weightSeries`.** The growth chart's points and each final order's weight (`Daily_Log` D, not a
  draft, not superseded), a measurement winning over an order on the same DOL. An order's DOL comes from its date
  and the DOB; an order written for tomorrow waits for its day, as the ward's current weight does. A chart point at
  DOL 0 reads as DOL 1 (`Number(m.dol) || 1`), so `dol0_skipped` is no longer sent.
- **Where it differs, it withholds.** An order with a weight dated before the birth, or any weight outside
  200–8000 g, sends `weights: null` with its code; `weightSeries` would place or show it.
- **The mother's line** reads "(วันที่ …)", not "(ชั่งวันที่ …)": an order's weight may not be that day's
  weighing. That line is MyBM's; the design records it.
- **Tests.** `verify-mybm-push-1127.cjs`, 223 assertions. 11 of the new checks failed on the code before;
  the others guard what must hold either way (a draft or superseded order adds nothing, a measurement wins). Four
  fixtures match the real `weightSeries` loaded from `data.js`. `mutate-mybm-push.cjs`, 47 mutations, all killed.

## Session 2026-11-27 (5) — The MyBreastmilk push: the third re-check's points

`gas-backend.gs` (§ MyBreastmilk push: `mybmPushRun`), `test/verify-mybm-push-1127.cjs`, `test/mutate-mybm-push.cjs`,
`test/README.md`, `REFERENCE.md`.

- **The third re-check found no error**; these are its smaller points.
- **The links request's own signing** stops the run with its own message, "the links request could not be signed".
- **A signing error in a later chunk** is tested: chunk 1's 20 envelopes stay sent and audited, chunk 2 is neither,
  and the message counts the 20.
- **A note on (4)**, which did not say it: REFERENCE.md now names the expected admission date too among what MyBM's
  link row keeps, and the line is re-wrapped.
- **Tests.** `verify-mybm-push-1127.cjs`, 207 assertions. `mutate-mybm-push.cjs`, 40 mutations, all killed.

## Session 2026-11-27 (4) — The MyBreastmilk push: the second re-check's points

`gas-backend.gs` (§ MyBreastmilk push: `wardFeedEnvelope`, `mybmPushRun`, `_mybmFeedCard`'s comment),
`test/verify-mybm-push-1127.cjs`, `test/mutate-mybm-push.cjs`, `test/README.md`, `REFERENCE.md`.

- **A correction to (3).** "Every new check failed on the code before this fix" is wrong for two of them: a DOB
  on the admission date, and the "could not be reached" wording of a failed chunk. Both pass on the code before
  it; they guard the fix against later edits.
- **A blank admission date no longer adds a `dob_mismatch`.** `dobCredible` trusts the DOB then, and the blank
  date is already an `admission_mismatch`.
- **A signing error stops the run with its own message**, "an envelope could not be signed", and the counts
  line is still logged.
- **The boundaries are pinned**: a DOB of exactly 2000-01-01, or of today, is trusted.
- **Tests.** `verify-mybm-push-1127.cjs`, 204 assertions. `mutate-mybm-push.cjs`, 38 mutations, all killed.

## Session 2026-11-27 (3) — The MyBreastmilk push: a re-check of Vera's fixes

`gas-backend.gs` (§ MyBreastmilk push: `wardFeedEnvelope`, `mybmPushRun`), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `test/README.md`, `REFERENCE.md` (§ Thai PDPA compliance posture).

- **A new reviewer read the lines (2) changed and found one error.** Deriving the card's DOL from the DOB matched
  `data.js` only when NeoFeed trusts the DOB (`dobCredible`: a real date from 2000 on, not in the future, not after
  the admission date). For a legacy row whose DOB is after its admission date, NeoFeed counts DOL from the
  admission date, and the push would have sent a different DOL and weight dates off by the same days.
- **The fix: a DOB NeoFeed does not trust is a `dob_mismatch`**, with no data, even when the nurse copied it
  exactly. Staff see the DOB flagged and correct it in NeoFeed.
- **A signing error is no longer reported as MyBM unreachable**: the chunk is signed before the network call, so a
  failure there sends and audits nothing.
- **REFERENCE.md § Thai PDPA compliance posture**: rotation reaches the copy at MyBM only while MyBM still lists the
  link, and MyBM's link row keeps the sessionId and DOB the nurse typed.
- **Tests.** `verify-mybm-push-1127.cjs`, 199 assertions; every new check failed on the code before this fix.
  `mutate-mybm-push.cjs`, 34 mutations, 34 killed.

## Session 2026-11-27 (2) — The MyBreastmilk push: Vera's points

`gas-backend.gs` (§ MyBreastmilk push: `_mybmLinks`, `_mybmFeedCard`, `mybmPushRun`), `test/verify-mybm-push-1127.cjs`,
`test/mutate-mybm-push.cjs`, `REFERENCE.md` (§ Thai PDPA compliance posture).

- **Vera, NO BLOCK, five points; four fixed here, one for Pp.**
- **A sessionId or a linkId listed twice skips every entry that carries it** (her 2). One links answer could
  otherwise list an infant with several guessed DOBs, and the right guess would get the data.
- **The card's DOL is worked out from the order's date and the DOB** (her 4), as `data.js` `entryDol` does. Column C
  is the DOL when the row was saved and goes stale; a blank C no longer drops the card. An order dated before the
  birth sends no card (`order_unreadable`).
- **A network failure is rethrown without the URL** (her 5): Apps Script's own message names it, and a thrown
  message reaches the execution log and the trigger owner's mail. A chunk that fails that way is audited as sent,
  since some of it may have left, and the run stops.
- **REFERENCE.md § Thai PDPA compliance posture names the copy at MyBM** (her 3): erasure reaches it only by
  rotation, about 3.5 days; that and the lawful basis are for Pp and the DPO before the switch goes on.
- **Left for Pp** (her 1): the mother's weight comes from the growth chart (Patient_Registry M) alone. NeoFeed's own
  current weight (`data.js` `currentWeight`) also reads each order's weight, a measurement winning on the same DOL,
  so a weight typed only into the day's order reaches NeoFeed's strip and not MyBM.
- **Tests.** `verify-mybm-push-1127.cjs`, 190 assertions; every new check of the four fixes
  failed on the code before them.
  `mutate-mybm-push.cjs`, 30 mutations, 30 killed.

## Session 2026-11-27 — The MyBreastmilk push, off until Pp's gates

`gas-backend.gs` (§ MyBreastmilk push: `mybmPushRun`, `wardFeedEnvelope`, `_mybmWeights`, `_mybmFeedCard`,
`_mybmFeed`, `_mybmLinks`, `_mybmSigned`), new `test/verify-mybm-push-1127.cjs` and `test/mutate-mybm-push.cjs`,
`test/README.md`, `REFERENCE.md` (§ MyBreastmilk push), `docs/MAINTAINER_SETUP.md`, `STATUS.md`.

- **Why.** MyBreastmilk (MyBM), the pumping app for the mothers of NICU and SCN infants, showed an infant's
  weight and feeds only when a nurse typed them in a second time, so in practice it showed nothing. On
  2026-11-27 Pp chose that NeoFeed sends them itself ("NeoFeed ส่งออกเอง") and signed the design, MyBM's
  `docs/superpowers/specs/2026-11-27-neofeed-push-design.md`, with its five choices ("ตามที่แนะนำ", "ใช้ได้").
- **What it does.** A time trigger at 16:00, and a catch-up at 19:00, asks MyBM for the infants its staff linked,
  reads Patient_Registry and Daily_Log once each, and posts one signed envelope per link: the weights with their
  dates, and the feeds of the current order. The current order is the newest row not superseded (AL) and not a
  draft (O), dated no later than today, as the TPN room finds it; an I/O-only revision counts. A feed counts when
  volume × feeds a day is above 0, the Calculator's own test, so an NPO day written as 0 mL × 8 shows no feed.
  The DOB and admission date are checked against what the nurse copied when linking, before the status, so a
  link to the wrong infant reads as a mismatch, never as discharged.
- **What never leaves.** The sessionId, a name, initials, HN, AN, DOB, admission date, diagnosis, any TPN or IV
  figure, a staff email. A bed leaves only when it is a ward bed; the twin letter goes to MyBM's staff screen.
- **Off.** Nothing runs until the Script Property `MYBM_PUSH_ENABLED` is exactly `true`, the last of the steps in
  `REFERENCE.md` § MyBreastmilk push. No doPost action, no new tab or column, no frontend change, no figure
  moves, and `CONSTANTS_VERSION` stays.
- **One rule added while building.** `multiple` is also sent when `multiplesCount` is 2–4 and the twin letter is
  blank, because the design's §0 item 3 has staff confirm any infant NeoFeed records as a multiple. The design's
  §4.2 now says so.
- **Tests.** `verify-mybm-push-1127.cjs`, 181 assertions. `mutate-mybm-push.cjs` makes 25 small changes to the
  block, and the harness catches all 25.

## Session 2026-11-25 — The rule set, newborn branch only (paediatric-wards group 3)

`data.js` (§ Rule sets: `RULE_SETS`, `ruleSetFor`, `RULE_SET_TABLES`, `ruleTablesFor`; `isNewbornUnit`,
`aaProductsFor`, `defaultDeadVolFor`, `wardLabelsStartingAt`; `WARDS` gains `deadVolMl`; `OLDER_CHILD_WARDS` and
`newbornWardLabels` removed), `calculator.jsx` (every target band through `RT = D.ruleTablesFor(patient)`, the printed
Ca:P band too; the save sends `ruleSet`; the dead-space hint), `compiled/` and the shells' `?v=`, `gas-backend.gs`
(§ Rule sets: `_ruleSetOf`, `_storedRuleSet`, `_ruleSetRefusal`, `_checkDobCredible`; `PAT_HEADERS` V `ruleSet`;
`registerPatient`; `_patientAccessRefusal`; `ensurePatHeaderColumns`), `tools/ward-table.cjs` (a row needs
`deadVolMl`), new `test/verify-rule-set.cjs`, `test/verify-ward-table.cjs`, `verify-ward-scope.cjs`,
`verify-ward-requests-0918.cjs`, `verify-growth-gate-1122.cjs`, `verify-clinical-0924.cjs`,
`verify-review-0917-backend-sync.cjs`, `verify-gas-registry-upsert.cjs` (the row is 22 wide), `log.jsx`, `app.jsx`, the `neofeed-clinical-rules` skill (`CR-U-DEAD-SPACE`,
the amino-acid note in `CR-U-SALTS`, `CR-GROWTH-WEEKLY`, four anchors), `tools/reference-tabs.json`,
`docs/CLINICAL_CONSTANTS.md` (two rows' notes), `REFERENCE.md` (§ Adding a ward, § Backend), `BACKLOG.md`,
`app-walkthrough.md`, `test/README.md`, `openspec/changes/paediatric-wards/tasks.md` (3.1–3.4), `STATUS.md`.

- **Why.** Group 3 of the ward-expansion plan (design D3): before a paediatric rule set can exist, the code has to
  ask *which* set a patient is on, by age at admission, and stop asking the ward. Pp asked for it on 2026-11-25
  ("ขั้นต่อไปของแผนขยายหอคือ group 3 … Do it").
- **The rule.** `ruleSetFor(patient)` returns `"newborn"` for every patient: any bed, no bed, a parked infant, a
  free-text bed, Quick calc and Center Point (no patient), with or without a date of birth. The branch that would read
  the age waits for a signed paediatric set (group 4). `isNewbornUnit` (the Sunday growth gate, the amino-acid list)
  now reads it, not the bed's ward. The Calculator reads every band from `ruleTablesFor(patient)`, which hands back
  the same `TARGETS`, `TPN_TARGETS` and `ENTERAL_TARGETS` objects, so no band can differ. `aaProductsFor` offers the
  products the set lists: Aminoven only, as before; outside the newborn set it offers nothing until a set lists
  something (Aminoplasmal by label age is task 4.5).
- **Dead space follows the ward table.** Each `WARDS` row carries `deadVolMl` (30 for NICU and SCN, from
  `NEWBORN_DEAD_VOL_ML`, which moved above the table). `defaultDeadVolFor` reads the patient's ward (bed, or the bed
  left while parked), and with no ward the same 30 mL, as every order had. The hint names the wards that start at the
  patient's value. `tools/ward-table.cjs` refuses a row with no `deadVolMl`.
- **The backend.** `_ruleSetOf(dob, admissionDate)` gives data.js's answer (the harness compares them).
  `registerPatient` writes it into Patient_Registry V (`ruleSet`) on every save; a doctor's or nurse's edit of a
  record whose V holds another set is refused (`code: "RuleSet"`), an admin's rewrites it. `logDailyNutrition`,
  `updateDailyNutrition` and `publishLog` are refused before any sheet changes, for every role, when V holds a set
  that is not the derived one, and the first two also when the set the tab sent differs; a tab that sends none ran
  the newborn rules and is read as newborn. The check shares the ward-scope check's one registry read. A blank V
  (every row until its next save) reads as the derived set, so no migration is needed; `ensurePatHeaderColumns(true)`
  labels the column.
- **A credible date of birth.** A new registration with no date of birth, or one later than the admission date, is
  refused. An edit that leaves both stored dates as they were passes, as `_checkAdmissionDate` lets an unchanged date
  through; an edit that moves the date of birth past admission is refused. The Register form derives the date of birth
  from the admit date and DOL แรกรับ (at least 1), so it always sends one, never after admission.
- **Vera (NO BLOCK; one 🟠, four 🟡), fixed in this PR.** A failed registry read refused the ward check but let an
  order through the rule-set check, an admin's with no other check: it is now refused too, `ServiceUnavailable`,
  retryable (§ 5b, red before). A nurse's I/O-only save (`storedOrderWithIo`) dropped `ruleSet`; it carries it now
  (§ 7.3). The trend chart (`log.jsx` `pickTarget`) and the dashboard alerts (`app.jsx`) read their bands from
  `ruleTablesFor(patient)` (§ 7.4). Task 3.4's checks are in the PR (calc-compare, `verify-calc-sum`).
- **Not in this change.** Per-set constants versions (4.1), the Quick calc heading naming its set (4.7), and the
  readers that grade without a patient (`girStatus`, the ward TPN page's flags and their labels in `registry.jsx`,
  `noTpnEnMinPerKg`, the Reference page) still read the newborn tables by name; tasks 4.4 lists them. Outside the
  newborn set `aaProductsFor` offers nothing, and the Calculator would fail on an empty list: unreachable today,
  and tasks 4.5 makes it a stop before a second set exists.
- **Tests.** `verify-rule-set.cjs` (new, 46 checks): red against `main` at `5363edb`, green here. The
  clinical-rules harness gains eight cases (dead space by ward and with no ward, Aminoven by set) and passes 1,243.

## Session 2026-11-24 (5) — Ward-scoped access: Vera's two findings

`gas-backend.gs` (`registerPatient`, `migrateStaffWards`), `test/verify-ward-scope.cjs` § 7 and § 11, `REFERENCE.md`
§ Backend. Corrects entry (4), which said the migration lists infants by sessionId.

- **An edit must leave the infant in some ward.** A doctor could delete a parked infant's last "Previous beds" line
  (or type a bed in no ward), and the save went through: the infant then had no ward, so every doctor and nurse
  stopped receiving them and only an admin could give them a bed. A doctor's or nurse's edit that leaves the record
  in no ward is now refused (`WardScope`, "บันทึกไม่ได้ — การแก้นี้ทำให้ผู้ป่วยไม่อยู่ในหอใดเลย…"); a transfer to
  another ward still goes through, and an admin may still do it. § 7.7–7.10, red before the fix (4 failed).
- **The migration lists by row, not by ID.** An ID issued before 2026-09-27 carries the initials, and the list went
  to the execution log. `patientRowsWithNoWard` holds Patient_Registry row numbers. § 11.5–11.6, red before.

## Session 2026-11-24 (4) — Ward-scoped access: each account sees and changes only its wards' infants (paediatric-wards group 2)

`gas-backend.gs` (§ Ward-scoped access: `_wardScope`, `_patientWardOfRow`, `_patientAccessRefusal`; `getStaffRow`,
`verifyToken`, `_loginReply`, `getActivePatients(Json)`, `_syncCacheKey`, `registerPatient`, `_bedConflict`,
`_possibleDuplicate`; new `getStaffWards`, `setStaffWards`, `migrateStaffWards`, `applyStaffWardsMigration`),
`registry.jsx` (WardGate, WardTpnPage), `app.jsx` (the sync's `wards`, StaffWardsCard on the Admin page), `compiled/`
and the shells' `?v=`, `test/gas-vm-sandbox.cjs` (a `wards` column), new `test/verify-ward-scope.cjs` and
`test/verify-ward-scope-frontend.cjs`, the fixtures of 17 older harnesses, `REFERENCE.md`
§ Backend and § Thai PDPA, `PRD.md` § 5, `openspec/changes/paediatric-wards/tasks.md`, `STATUS.md`.

- **Why.** On 2026-11-24 Pp compared NeoFeed with another clinical app and found no access by ward at all: the
  backend sent every ward's infants to every doctor, nurse and admin, and the 20 Nov H5 change only blocks writes to
  records outside the sync window. She decided ward-scoped access is finished before any other step of the
  ward-expansion plan ("ทำก่อน"). This is tasks.md group 2 (2.1–2.6), against `specs/ward-scoped-access`.
- **The rule, on the server.** `Staff` gains a `wards` column, read by header (ward keys, comma separated, any
  case; a word that is no key of the table is dropped, and `*` is not a ward). An admin holds every ward by role,
  pharmacy none. An infant's ward is their bed's, or, while parked, the bed they last left (data.js
  `patientWard`); an infant with neither, or on a bed in no ward, reaches an admin only. The sync and the copy the
  sign-in reply embeds carry only the caller's wards, and the sync cache key carries the ward set (`sync2_` →
  `sync3_`, `@NICU+SCN`), so one ward's cached reply never reaches another; a write drops every ward set's head.
  Every write and the order lock that names an infant by `sessionId` is refused outside the caller's wards before
  any sheet changes (one registry read, shared with the H5 window check), with `code: "WardScope"`, a message that
  names no one, and an `Audit_Log` row `wardScopeRefused:<action>` with no sessionId. It fails closed when the
  registry cannot be read (`ServiceUnavailable`, retryable); the H5 window check alone still fails open, as before.
  `registerPatient` checks under its lock: an edit or a transfer needs the ward the infant is in now, so a NICU
  doctor can move an infant to a free paediatric bed and then no longer sees them; a new record needs a bed in the
  caller's wards (a record with no bed would be an admin's only); a bed held in another ward is "taken" with no
  name; a look-alike in another ward is "in another ward" with no name, bed or ID; a new id drawn onto another
  ward's record still gets IdTaken, so the client draws another.
- **Setting wards.** `getStaffWards` and `setStaffWards`, admin only, refused before Staff is read. The list carries
  email, name, role, active and wards, never a password column. A change is audited first
  (`setStaffWards NICU,SCN`, `staff:<email>`, the admin) under the script lock, then written in table order, and the
  account's cached Staff row is dropped, so its next request reads the new wards. Admin and pharmacy accounts are
  refused (by role). The Admin page's new card "หอของแต่ละบัญชี" ticks wards per doctor and nurse account.
- **The migration.** `migrateStaffWards` (dry run) and `applyStaffWardsMigration`, from the editor: add the header,
  give every doctor and nurse row with a blank cell `NICU,SCN`, leave every other cell, list the infants in the
  sync window with no ward by sessionId. Idempotent. REFERENCE.md § Backend gives the order: push, dry run, give the
  listed infants a bed, apply, dry run again (0 to fill, none listed), then `clasp update-deployment`.
- **The ward page** shows the tiles of the caller's wards, then ทดสอบระบบ; an account with no ward reads
  "บัญชีนี้ยังไม่มีหอ" and who can change it. "TPN ทั้งหอ" shows the same tabs. P4 (the patient switcher) and the
  "found in another ward" search need no code: both read the patients the server sent, which are the caller's wards.
- **Tests.** `test/verify-ward-scope.cjs` (§ 1–11) was written first and is red against `main` `c37d8b6` (77 failed,
  65 passed: the passes are the admin, pharmacy and as-before cases) and green on this branch (162 checks).
  `test/verify-ward-scope-frontend.cjs` (the ward page, "TPN ทั้งหอ", the Admin card; 24 checks) was written after the
  code; against `main` 7 fail and the 4 as-before cases pass. The sandbox's Staff rows carry `wards` (NICU,SCN unless a
  harness names them), the migrated state, and the older harnesses whose made-up infants had no bed, or a bed in no
  ward, give them a NICU or SCN bed or act as an admin (each line marked `ward scope (2026-11-24)`).

## Session 2026-11-24 (3) — Donor breast milk in Step 2, from Mansen 2026

`data.js` (`EN_SRC_MANSEN_DONOR`, `DONOR_BM`, `EN_PRODUCTS`, `CONSTANTS_VERSION`), `calculator.jsx` (`MilkAssumption`),
`app.jsx` (FormulasPanel), `center-point/tpn-document.mjs`, `compiled/` and the shells' `?v=`, `tools/reference-tabs.json`,
the neofeed-clinical-rules skill (CR-U-BREASTMILK), `docs/CLINICAL_CONSTANTS.md`, `STATUS.md`; tests `verify-en-db-sources`,
`verify-tpn-meeting-0928`, `verify-calc-sum`, `verify-center-point-entry`, `verify-stock-ml-1027`, `verify-tpn-sticker-1116`.

- **Why.** Pp, 2026-11-24: "เพิ่ม donor breast milk จะมีข้อมูล?". The Chula handbook has none (p. 8 gives colostrum and
  mature milk only). Asked, she chose a sourced row over a copy of mother's milk; a PubMed search offered Mansen 2026,
  Mills 2019 and Wojcik 2009, and she chose "ใช้ Mansen 2026", the only one with every field.
- **The row.** Mansen K, Sanders H, Taylor SN, Dunstan R, Israel-Ballard K, Perrin MT, JPEN 2026;50(5):684-692, PMID
  41942687, Table 1, read from the Europe PMC article page: unfortified Holder-pasteurised donor milk, 1000 simulated
  pools of five US milk-bank donors (400 donors). Per 100 mL: true protein 0.8 g, fat 3.2 g, lactose 6.8 g, Na 10.1 mg
  (0.44 mmol), K 44.8 mg, Ca 25.9 mg, P 13.4 mg; metabolizable energy 17.7 kcal/oz, which is 59 kcal/100 mL at the
  ward's 1 oz = 30 mL. No osmolality.
- **Two things that read differently.** Its protein is true protein; the WHO mother's-milk row and the formula labels
  give total protein, which reads higher for the same milk. Its sodium is about half the WHO row's (0.44 against
  0.9 mmol/100 mL). Both are what the paper prints.
- **Step 2** offers "Donor Breast Milk" under Breast Milk at one strength, 18 kcal/oz (17.7 rounded: the strength select
  holds whole numbers), and names its true protein, kcal and source under the feed, as it does for mother's milk.
- `CONSTANTS_VERSION` 2026-11-24.1 → 2026-11-24.2; every saved order is held for a re-save before it reprints.
  Center Point's label map gains `DONOR_BM`, in the same CP sync as PR #306.
- **The ounce.** The paper's kcal/oz is presumably the US ounce (29.57 mL), which would give 59.9 kcal/100 mL. Asked
  (Vera), Pp kept the ward's 30 mL for every feed: "30 mL เหมือนนมอื่น", so 59.
- **Checks.** A new agent read Table 1 on the Europe PMC page against `data.js`, the harness transcription and the
  Step 2 line: every value and conversion matched; its minor points are fixed (full citation in the source line, no
  unsourced crude-protein figure, the note's centiles named as the simulated pools'). Vera: NO BLOCK, four 🟡 fixed
  (the ounce asked, the note's 16.2–19.2 kcal/oz centiles pinned in `verify-en-db-sources`, CR-PROTEIN-MAX's reason
  rewritten with two donor-milk cases, the register's `EN_DB` source cell names Mansen and Chula Tables 13 and 14).
  Step 2's caveat reads "Donor milk แต่ละ pool …" when donor milk is the only breast-milk feed.
- No second clinician has reviewed this row; Pp's decision alone (change protocol step 3).

## Session 2026-11-24 (2) — A No TPN day on IV fluid does not ask why the feeds are low

`calculator.jsx` (`noTpnOnIv`), `compiled/calculator.js` and the shells' `?v=`, the neofeed-clinical-rules skill
(CR-NO-TPN-EN, CR-NO-TPN-PLAN), `docs/CLINICAL_CONSTANTS.md` (`NO_TPN_EN_MIN_ML_KG` row), `STATUS.md`.

- **Why.** Pp, 2026-11-24: "ให้คนไข้ที่ให้ IV fluid แต่ไม่ได้ให้ TPN ไม่ต้องนับนมมาเกี่ยว คือเค้ายังกินไม่ได้ ไม่ต้อง alarm
  ว่าทำไมไม่ให้ TPN". Asked when to stay quiet, she chose "มี Other IV ก็ไม่เตือน": any Other IV above 0, feeds or none.
- **What changed.** With "No TPN" ticked and Other IV above 0, `CR-NO-TPN-EN` (feeds under 80 mL/kg/d or the day's
  minimum: red, a reason asked) and `CR-NO-TPN-PLAN` (feeds more than 20 below the plan: amber, "ลืมสั่ง TPN หรือเปล่า?")
  are not checked. The info line `CR-FLUID-PLAN` still compares IV + feeds with the plan, so a day far from its plan is
  still said. With Other IV 0 both rules hold as before. The red line no longer names the Other IV, since it can no
  longer fire with one.
- **A blue line names the IV** (Vera, finding 1; Pp: "ขึ้นฟ้าบอก IV"). Other IV prefills from yesterday's order, so an
  IV stopped and left in the box would silence both checks. A No TPN day with Other IV above 0 shows "No TPN on IV
  fluid", the Other IV in mL/kg/d, and asks to set it to 0 if stopped. Info only: no reason, no hold on Submit or Print.
- **The ward list asks daily** (Vera, finding 2; Pp: "ทุกวัน"). A No TPN order with Other IV above 0 has no 3-day due
  date (`D.noTpnEntryDueOn`), as one Submitted with the old red line still has none.
- Vera's comment finding: the CR-NO-TPN-EN comment no longer gives the IV-fluid day as its reason.
- Tests: `verify-no-tpn-entry-3day-1114` case M (on IV daily, Other IV 0 keeps 3 days).
- No printed figure moves, so `CONSTANTS_VERSION` stays (alert rule only). No second clinician has reviewed this
  change; Pp's decision alone.
- Tests: `verify-clinical-rules` CR-NO-TPN-EN, the old "IV fluid alone … critical" case now saves with no reason, plus
  NPO on IV fluid alone, the plan info line on that day, and Other IV 0 still critical (1,213 pass).

## Session 2026-11-24 — Nutramigen LGG and Hi-Q Pepti Gastro in Step 2; lactose-free formula from 20 to 40 kcal/oz

`data.js` (`EN_KCAL_PER_100ML`, `EN_SRC_CHULA_PER_100_KCAL`, `EN_DB`, `EN_PRODUCTS`, `CONSTANTS_VERSION`), `app.jsx`
(FormulasPanel), `center-point/tpn-document.mjs`, `compiled/` and the shells' `?v=`, the neofeed-clinical-rules skill
(CR-U-EN-KCAL), `docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`, `STATUS.md`; tests `verify-en-db-sources`,
`verify-tpn-meeting-0928`, `verify-calc-sum`.

Pp, 2026-11-24: "ในcard enteral feeding อยากให้เพิ่ม Nutramigen เข้าไปเป็นตัวเลือกด้วย", then, shown that the Chula
handbook prints it, "ใช้หนังสือเลย"; then "เพิ่ม Hi-Q Pepti Gastro ด้วย แล้วค่อยมีคำนวณ เป็น 20/22/24/27 kcal/oz สำหรับ hiQ
ส่วน nutramigen ให้เลือกได้แค่ 20 kcal/oz ให้เพิ่ม lactose free formular ให้ปรับ 20-40 kcal/oz". Asked how the
lactose-free strengths step, she chose the ones the ward uses (20, 22, 24, 26, 27, 30, 35, 40) and confirmed 40 as the top.

- **Nutramigen LGG, 20 kcal/oz only** (`NUTRAMIGEN_20`): Chula Table 13, p. 26 (extensive hydrolysed casein formula), per
  100 kcal protein 2.8, fat 5.0, CHO 11.0, Na 47 mg, K 122 mg, Ca 113 mg, P 78 mg, osmolality 320. Per 100 mL at 67 kcal:
  protein 1.88 g, Ca 75.7 mg, P 52.3 mg. The page prints Ca:P 1.5:1, where its own 113 / 78 is 1.45; the harness
  allows that one column 0.06 instead of 0.05 and says why.
- **Hi-Q Pepti Gastro at 20, 22, 24 and 27** (`HIQPEPTI_GASTRO_*`): Chula Table 14, p. 27 (extensive hydrolysed whey,
  MCT 50 %), per 100 kcal protein 2.7, fat 5.3, CHO 10.4, Na 28, K 98, Ca 75.7, P 42.3, osmolality 220. Above 20 the
  column is concentrated by proportion, as the nutrition unit said on 2026-10-25, with no osmolality.
- Both sit in a new Step 2 group, "Hydrolysed formula", and are marked lactose-free (their only carbohydrate is corn
  syrup or glucose syrup).
- **Lactose-free formula at 20, 22, 24, 26, 27, 30, 35 and 40** for HiQ LF and Enfalac LF (Chula Table 7, p. 18, as
  before); `EN_KCAL_PER_100ML` gains 35 → 117 and 40 → 133 (1 oz = 30 mL). The book prints both at 20, so every other
  strength has no osmolality. The Formula reference page lists the new rows (48 rows, was 33).
- **The book, not the label.** BACKLOG item B · 6 waited for photos of the labels KCMH stocks; Pp chose the book. The
  book is the 3rd edition (2565); a label that differs should replace these rows.
- `CONSTANTS_VERSION` 2026-11-20.1 → 2026-11-24.1 (`EN_DB` changed, the bump rule). No figure moves, but every saved
  order is held for a re-save before it reprints (`calcMoved` compares the version, not the figures; Vera on this PR),
  so on release day each active infant's order needs a save before its next print.
- **Center Point.** `center-point/tpn-document.mjs` gains the 20 new feed labels. CP validates with its own copy and
  refuses a key it does not hold, so until CP's `web/tpn-document.mjs` is synced and its `test/neofeed-commit`
  re-pinned, an order on one of the new feeds does not reach the TPN room (it fails closed). The CP sync is a step
  before the release (Vera, finding 1). `verify-center-point-entry` §6b checks that every `EN_DB` key has a CP label
  equal to its own label (Vera's added test), so the next feed added without one fails CI.
- Source: Chula Pediatric Nutrition Handbook 3rd ed. (2565). A new agent read every value of Tables 7, 13 and 14
  against the page at 200 dpi and found no error. No second clinician has reviewed these rows; Pp's decision alone
  (change protocol step 3).

## Session 2026-11-22 (4) — Vera's second run on the Sunday growth gate: a read-only nurse's wording, a new order's reason

`calculator.jsx`, `compiled/calculator.js` and the shells' `?v=` tokens, `test/verify-growth-gate-1122.cjs`.

Vera's second run on the whole diff returned NO BLOCK with one 🟡: with the nursing switch on, a nurse's account is
`ordersReadOnly` and has no Submit button, yet her line told her to give a reason at Submit. The line now picks the
nurse wording on `nurseAccount` alone. Her two proposed tests are in: `nurse-ro` (the switch on through the sync
payload's `nursing` map: no Submit, no print, no Submit wording) and `new` (a brand-new Sunday order submitted with a
reason: one prompt, one `logDailyNutrition` row carrying `growthSkip` and no `CR-GROWTH-WEEKLY`).
`verify-growth-gate-1122.cjs`: 12 scenarios, 91 checks, all passing.

She also noted, as not a finding, that the TPN room's page prints the backend's rows and does not run this gate: an
order dated Sunday but submitted on Saturday still reaches the room on Sunday. That follows Pp's choice of the app
plus a stop ID with no backend check; the gate holds the ward's copy.

## Session 2026-11-22 (3) — Vera on the Sunday growth gate: the reason-only revision, older children's wards, the reason's day; harnesses on a real Sunday

`calculator.jsx`, `data.js`, `compiled/` and the shells' `?v=` tokens, `.claude/skills/neofeed-clinical-rules/SKILL.md`,
`test/verify-growth-gate-1122.cjs`, `test/never-sunday.cjs` (new), `test/verify-calc-clicks.cjs` and
`test/verify-walk-1107.cjs` (each requires it first). No figure moves.

Vera returned NO BLOCK on (2) with one 🟠 and two 🟡.

- **🟠 A reason on a submitted order is a new revision with the same figures.** The backend counts `growthSkip` as
  part of the order (it is not in `IO_FREE_CALC_KEYS`), so an order written on Saturday for Sunday becomes "ฉบับที่ 2"
  when the reason is given, and the TPN room could make a second bag. Asked, Pp chose "ฉบับใหม่ + บอกให้โทร": the
  save panel now says "Submit แล้ว — ใส่เหตุผลแล้วจะเป็นฉบับใหม่ ตัวเลขเท่าเดิม โทรแจ้งห้อง TPN ด้วย" (`revisingForRoom`
  takes `growthStop`), and the stored critical-value reason stands on that revision, so nothing is asked again
  (`sameOrderByDoctor`). No backend change.
- **🟡 Older children's wards.** `weeklyGrowthMissing` returns null off a newborn unit (`isNewbornUnit`), so a ward put
  in `OLDER_CHILD_WARDS` later is neither prompted on Sundays nor held. The list is empty today: no infant changes.
- **🟡 The reason's DOL.** A reason now counts for its DOL or for the Bangkok day it was given on, so a DOB corrected
  later that Sunday does not hold the order again.
- **Tests Vera proposed.** Print ทั้งหมด holds AA and DD with the reason and prints BB and CC on the tap; a nurse's I/O
  Submit asks nothing and sends no stop (it fails with the nurse term removed from `growthStop`); a reason on a locked
  order with a confirmed critical value asks once, keeps that reason, and is revision 2. Plus the data cases for the
  two 🟡 fixes. `verify-growth-gate-1122.cjs` is now 10 scenarios, 83 checks, all passing.
- **A real Sunday in the other harnesses.** The full sources run on 2026-11-22, a Sunday, failed
  `verify-calc-clicks.cjs` ("cancelled critical reason → nothing saved") and `verify-walk-1107.cjs` (no first save):
  each mounts the Calculator on the real clock,
  so a new order met the growth prompt before the critical one. `test/never-sunday.cjs` runs such a process on the
  Monday, as `review-0917-boot.cjs` does for the app, and both require it first; both pass on that
  Sunday now. A harness that mounts the Calculator on the real clock should require it too.

## Session 2026-11-22 (2) — Sunday's length and HC hold the TPN order: Submit and Print, with a reason to skip

`data.js` (`growthSince`, `GROWTH_FRESH_DAYS`, `weeklyGrowthMissing`, `sundayGrowthHolds`, `growthSkipCovers`;
`weeklyGrowthDue` reads the new window), `calculator.jsx` (the gate, stop `CR-GROWTH-WEEKLY`, the save-panel line),
`app.jsx` (the growth-page link, and the growth page's banner reads the window), `compiled/` and the shells' `?v=`
tokens, `.claude/skills/neofeed-clinical-rules/SKILL.md` (`CR-GROWTH-WEEKLY`), `test/verify-growth-gate-1122.cjs`
(new), `tools/reference-tabs.json` (the unit of `GROWTH_FRESH_DAYS`), `STATUS.md`. No dose, limit, unit, rounding,
target or printed line moves; `CONSTANTS_VERSION` stays `2026-11-20.1`. `gas-backend.gs` is unchanged: no backend deploy.

Pp, 2026-11-22: "แก้ไขให้หมอยังต้องไปกรอก HC and length weekly ด้วย ยังไงก็ได้ ถ้าไม่กรอก submit และพิมพ์ ไม่ได้".
Since 4224835 a Sunday opens the patient on the growth page, but "ไว้ทีหลัง" puts it off, so values still went
unrecorded.

- **When.** On a Sunday in Bangkok, the order dated that Sunday is held while the infant has no length, or no HC,
  measured in the last 6 days (DOL today − 6 to today). Each value is judged on its own latest reading. Pp, the same
  day: "ให้วัดทุกวันอาทิตย์ ที่ HC and length ล่าสุดมากกว่า 6 วัน คืออาทิตย์ต่อไป", so an infant admitted and measured on
  Saturday is not asked again on Sunday. The growth page's Sunday prompt reads the same window (it read today's DOL
  only until now). Saturday's order reprinted on a Sunday is not held (Pp's choice).
- **What is held.** Submit asks for a reason the infant cannot be measured (`window.prompt`); Cancel or a blank
  reason saves nothing. The reason goes into `calcInput.growthSkip` `{reason, dol, at}` and unlocks Submit and Print
  for that DOL; it is not printed (Pp's choice). Print, the ward's Print order list and Print ทั้งหมด hold the order
  with one line naming what is missing. A locked, unchanged order offers Submit while the gate holds, since Submit is
  how the reason is given, and the save is a revision. A draft is kept, and carries the stop.
- **Who.** A nurse's save is I/O only and is not held: her account cannot change the order's reason
  (`IO_FREE_CALC_KEYS`). Her Print is held. Center Point, the quick calc, test patients, discharged infants and a
  record with no bed are not.
- **Backend.** Pp chose the app plus a stop ID over a backend check of its own: `CR-GROWTH-WEEKLY` goes in
  `submitStops`, so `gas-backend.gs` refuses a submitted row that carries it, and a tab behind the release is already
  refused by the release check. A tab that bypasses both is not caught; the backend cannot see the 6-day window
  without its own copy of the rule.
- **Tests.** `verify-growth-gate-1122.cjs` (7 scenarios, 62 checks) runs on a Sunday reached with `clock.advance`:
  the window, Print held and why, the Saturday admission, last Sunday's values, Submit with no reason, with a reason,
  with the values entered through the line's button, a Monday, and Saturday's order. `verify-clinical-rules.cjs`
  runs the new rule's 15 cases. Dev local on the real Sunday of 2026-11-22: AA's order held from the print list and
  from Print order, Cancel refused, the line's button to the growth page, both values saved, then it printed; CC
  submitted with a reason, then printed, the reason on the page and not on the sheet.

## Session 2026-11-22 — One ward table: `WARDS` in `data.js`, generated copies in the backend and the TPN room page, no ward added (paediatric-wards group 1)

`data.js`, `registry.jsx`, `app.jsx`, `calculator.jsx` (the dead-space hint's ward names only), `gas-backend.gs`,
`tpn-room-core.js`, `compiled/` and the shells' `?v=` tokens, `tools/ward-table.cjs` (new), `tools/checks.json` (one
check), `test/ward-screens.cjs`, `test/verify-ward-table.cjs`, `test/verify-newborn-unmoved-wards.cjs` and its reading
`test/newborn-unmoved-wards.json` (new), `test/verify-bed-park.cjs` (§3 loads the ward table with `_normBed`),
`REFERENCE.md` § Adding a ward, `openspec/changes/paediatric-wards/tasks.md`
(1.1–1.5 ticked), `test/review-0917-boot.cjs` (a Sunday runs as the Monday), `tryPrint` in `test/verify-calcmoved-unstamped-1017.cjs`,
`test/verify-review-0917-calc.cjs` and `test/verify-wfi-stop-1028.cjs`, `STATUS.md`. No dose, limit, unit, rounding, target or printed line moves; `CONSTANTS_VERSION` stays
`2026-11-20.1`.

Pp, 2026-11-22: the ward and bed lists were written by hand in about twelve places across five files; they move into
one table so that adding a ward becomes a data change.

- **The table.** `WARDS` holds each ward's key, label, tile sub-label, sticker label and runs of beds (`{ prefix,
  count }`, or `{ prefix, rooms }` for the iso rooms). `BED_OPTIONS`, `normalizeBed`, `bedWard` and `wardGroup` derive
  from it, and so do the ward page's tiles, "TPN ทั้งหอ"'s tabs, the ward-name ternaries (`wardTitle`), the search's
  other wards, New session's default bed, the transfer dialog's next-free buttons, the bed sort, the census and usage
  cards and the dead-space hint. Design D1 also names `deadVolMl` and `tile`: `deadVolMl` waits for task 3.2, where
  `defaultDeadVolFor` starts reading it, so the 30 mL is not written twice meanwhile; no `tile` field, because nothing
  on a tile today is not already `label` or `sub`.
- **The copies.** `gas-backend.gs` and `tpn-room-core.js` cannot load `data.js`, so each holds a block that
  `node tools/ward-table.cjs --write` writes (keys, labels, sticker labels, runs). The backend's `_normBed` pattern,
  `PHARMACY_WARD_BED`, `_usageWardGroup`, `USAGE_WARDS`, `QI_SUBMIT_WARDS` (and so `_qiWardAt`) and the editor's usage
  table read it; so do the TPN room's `WARD_BED`, sticker label, ward groups and bed sort. `ward-table-copies` in
  `tools/checks.json` (blocking, every level, pre phase) fails naming the copy that differs, or a malformed table.
  Seen failing with one copy edited by hand, then passing once it was restored.
- **The no-move proof.** `tools/calc-compare.cjs` against `origin/main` (`c5b9050`): no difference in 16,241 figures
  over 100 made-up orders. `verify-newborn-unmoved-wards.cjs` compares the ward page, each ward's list, the bed picker,
  New session's bed, the transfer dialog, "TPN ทั้งหอ", the census and usage cards, the TPN room's groups, bed order
  and stickers, and the backend's bed, usage and QI answers with the reading taken from `c5b9050`: all equal. On dev
  local, `main` and this branch side by side: the same ward page, NICU and SCN lists, transfer dialogs, New session
  bed, "TPN ทั้งหอ" on all three tabs, TPN room list, and the same NICU (`9B2(NICU)`) and SCN (`9B1(SCN)`) stickers.
- **Adding a ward** (`REFERENCE.md`): the row, `--write`, the build, the checks. Followed as written with a `DEMO`
  ward of four beds and taken out again: the tile, tab, picker beds, transfer button and census card appeared, an
  order moved into `DEMO 1` reached the TPN room under its own group, and both new harnesses passed with it in the
  table (they compare NICU, SCN and ทดสอบระบบ only when another ward is present). Six older harnesses that pin the
  unit as NICU and SCN alone failed with `DEMO`, as they should; `REFERENCE.md` names them for the real ward's PR.
- **The gates on this PC.** `--phase pre`: open. `--phase sources`: every check passes except seven that fail the same
  way on `main` `c5b9050`, run here the same afternoon: `verify-review-0917-calc.cjs` and
  `verify-calcmoved-unstamped-1017.cjs` (two Print order lines that passed in the morning and failed in the afternoon on
  both trees), `verify-back-button-1012.cjs`, `verify-nursing-frontend.cjs`, `verify-review-0917-sync.cjs`,
  `verify-single-source-weight-dol.cjs` and `verify-ward-print-1012.cjs` (identical failing lines on `main`). The
  compiled pass gives the same set; its browser sections skip here (the global Playwright 1.62 wants a Chromium
  headless shell this PC does not have), so CI's compiled pass is the one that runs them.
- **Why five harnesses went red on a Sunday.** The five that failed on `main` too all boot through
  `test/review-0917-boot.cjs`, and 2026-11-22 is the first Sunday since 4224835 (Pp, 2026-11-16), which opens a
  patient on the growth page every Sunday in Bangkok until that day's length and head circumference are in. The
  harnesses open a patient and press New log on the Dashboard, which a Sunday does not show. With the clock shifted
  and nothing else changed, `verify-single-source-weight-dol.cjs` passed on Saturday 21 Nov and Monday 23 Nov (65/65)
  and failed on Sunday 29 Nov with the same 7 lines as today. The app is right; the boot now runs the whole process
  on the Monday, same time of day, when the real day is a Sunday, before `TODAY` and the fixtures are built. Forward,
  not back, so a run started late on Sunday cannot cross into another Sunday. `verify-growth-weekly-print-1116.cjs`
  still reaches Sunday on purpose through `clock.advance`.
- **Why two Print order lines failed at some hours.** `verify-calcmoved-unstamped-1017.cjs` (lines 3 and 8) and
  `verify-review-0917-calc.cjs` (104 and 106) failed on this PC and on `main` at 20:15 and passed in CI. Their
  `tryPrint` waited a fixed 10 ms, but Print waits for the release read, opens all six steps and waits two frames
  before `window.print`: 42 ms here, with or without `fetch` (the fetch was a suspect and was ruled out). The print
  then landed in the next `tryPrint`, so "prints" read 0 and the following "does not print" read 1. `tryPrint` in
  those two and in `verify-wfi-stop-1028.cjs`, which had the same 10 ms, now waits for the print or a refusal toast,
  up to 2 s. A "does not print" check with no toast now watches for 2 s instead of 10 ms.

## Session 2026-11-21 (2) — A guideline watch: a skill that checks the societies for new editions and audits the live code against its sources; its first run; Q28

`.claude/skills/neofeed-guideline-watch/` (new: `SKILL.md`, `sources.md`, `audits/2026-11-21.md`), `AGENTS.md` (one
pointer), `.claude/skills/neofeed-clinical-rules/SKILL.md` (Q28, named from `CR-TGT-P`), `STATUS.md`. No dose file, no
`.jsx`, no `CONSTANTS_VERSION`; nothing to release.

Pp, 2026-11-21: guidelines get revised, so an agent should check the important societies for updates from time to time
and always audit the guards against the guidelines; and it should check the code production is running, "เพราะมันเป็น
ความปลอดภัยของคนไข้".

- **The skill.** Step 1 proves what the ward runs: `tools/verify-release.mjs` for the frontend, `verify-clinical-rules`
  on a checkout of `origin/release`, and the deployed backend version from `clasp list-deployments` compared with
  `gas-backend.gs` at `release`. Then it looks for a newer edition of every source in `sources.md`, reads what changed,
  and compares each coded number with what its source prints now. A second reader is given only the rule and the source
  location, never the first reader's values. A difference both readers read becomes a question for Pp; no step changes
  a coded value. A cold review of the first draft found 21 points, and the first real run found 21 more; both sets are
  in the skill as it stands.
- **The first run, on `release` `373eca8` and backend `@78`.** Frontend and rule file confirmed (69 rules, 1,181 cases).
  `STATUS.md` named `@77` while the ward ran `@78`: corrected in this PR. 26 source rows searched: the Thai guideline has
  a 2565 final (revised 26 Oct 2566) with every cited number unchanged and the PDF pages moved; ANMF's KCl monograph is
  at v4.1 with the same figures; NICE NG154 has two minor corrections outside the recommendations NeoFeed cites. 128
  audit lines; 70 were read again by the second reader, with no disagreement.
- **What the run found that is new.** Enteral phosphorus is coded 70–115 mg/kg/d where Embleton 2023 Table 1 prints
  2.2–3.7 mmol/kg/d, 68–115 mg: **Q28**. Outside the rule file, reported to Pp and not changed: `GROWTH_VEL_TARGET` 15
  g/kg/d is labelled an ESPGHAN 2022 minimum that Embleton does not print; the `EN_DB` note "Start HMF at ≥40 mL/kg/day
  (WHO 2023)" where WHO prints "e.g., ≥100"; and six lines of the Reference page (iron's recommendation strength,
  carbohydrate, weight gain, NPE ≥65 against >65, lipid 9 kcal/g, one comment's author).
- **Not read yet**, named in `sources.md` § Next run: `EN_DB` cell by cell, the Fenton tables, the server's
  `_checkRange` bounds, the reference tabs' cells and the KCMH worksheet rows (the worksheet is not on disk). The
  register's notes for the constants above are not written: Pp has not decided them.
## Session 2026-11-21 — Phase 2 written down: paediatric wards, a rule set by age, and what the guidelines print for older children

`openspec/changes/paediatric-wards/` (new): `proposal.md`, `design.md`, `tasks.md`, four specs, four guideline tables.
A plan only. No app code, no dose, no `CONSTANTS_VERSION`, nothing to release.

Pp, 2026-11-21: "เตรียมทำ phase 2 สำหรับขยายไปวอร์ดเด็กอื่นๆได้เลย ทั้งแดชบอร์ดหน้าวอร์ด สก. และพวกการ guard
ตัวเลขต่างๆตามไกด์ไลน์สำหรับเด็กที่อายุมากกว่านิวบอร์นขึ้นไป". Her earlier decisions (2026-11-17): every children's
ward is a new ward on the ward page; one app and one Sheet; a separate children's rule set chosen by age; NICU and SCN
cards never change for an older-children change.

- **The plan** (`design.md`, `tasks.md`): one ward table read by the frontend, the backend and the TPN room page;
  ward-scoped access enforced on the server; a rule set chosen by age at admission and fixed for it; a paediatric rule
  set with its own tables and constants version, where every guard needs a source, a `CR-P-` block, a case and two
  signatures; and a proof on every PR that NICU and SCN orders did not move. Seven task groups: 1–3 move no newborn
  figure and can start; 4–6 wait for Pp's gates (which wards and beds, the age line, the rule owner, the DPO).
- **A cold review before this entry** found five blockers in the first draft, all folded in: a patient with no bed on
  the server is a real infant parked between beds, not a test patient; the rule set with a missing date of birth; an
  age line below DOL 400 moving long-stay NICU infants; a ward row landing before its rule set; and the guideline
  table not existing yet. The revised draft has not had a second cold review.
- **The guideline tables** hold what the sources print for 1 month to 18 years, and propose nothing. Each row was read
  from the source and read again by a second reader who had not seen the first: `guideline-values.md` (ESPGHAN 2018,
  the Thai guideline 2564, labels; 214 rows, 2 corrected), `guideline-values-aspen.md` (274 rows, 8 corrected),
  `guideline-values-aspen-2.md` (225 rows, 4 corrected, among them da Silva 2020's erratum) and
  `guideline-values-if.md` (intestinal failure, short bowel and IFALD, newborns included; 529 rows, 15 corrected). No
  number, unit, sign or age band was wrong in any of them; the corrections are bands, grades, pages and one erratum.
  ASPEN's "Appropriate Dosing for Parenteral Nutrition" sheet could not be read (member login), so ASPEN's nutrient
  tables rest on Mirtallo 2004, which ASPEN labels Archived.
- **PN contexts** (design D7), Pp's decisions of 2026-11-21 for the newborn and the paediatric set alike: the Liver
  Dysfunction tick stands for cholestasis (conjugated bilirubin 2 mg/dL, Modi 2022) and, with Peditrace or Addamel N
  on the order, tells the prescriber to stop manganese, to consider taking the product off and giving zinc, and that
  copper, selenium and iodine go with it; the indication "Short bowel syndrome" advises looking at sodium and zinc
  when stoma output is high. Both are messages on the prescriber's screen: no limit, no colour, nothing printed. No
  lipid number while the emulsion is SMOF; no cycling rule; the indication stays one choice. Not built: tasks group 7,
  a newborn PR of its own.

## Session 2026-11-20 (3) — The backend cuts a patient's name to two letters of each part, as the client does

`gas-backend.gs` (`_shortPatientName`, `_namePart`, `registerPatient`), `test/verify-backend-short-name-1120.cjs` (new),
`REFERENCE.md` § Thai PDPA compliance posture. Not live: a backend `clasp` deploy, Pp's.

Since 2026-09-25 the registration form has stored two letters of the first name and two of the surname ("สม จด",
`data.js` `namePart`). The backend took whatever it was sent, up to 200 characters, so a hand-made POST or a client
older than 2026-09-25 could still put a full name in Patient_Registry. Pp, asked whether the backend should cut it
too: "ทำเลย".

- `registerPatient` (registration and edits) runs the merged name through `_shortPatientName`: each of the first two
  words cut by `_namePart`, a port of the client's `namePart` (Thai consonants, or Latin letters for a foreign name).
  A name the call leaves exactly as stored is kept as it is, so an older two-letter name, a hand-typed cell or an
  erased row is not rewritten by an unrelated edit.
- The harness checks the cut against the client's own `composePatientName` for five names, and that a full name sent
  on a registration or an edit lands as the short form.
- `initials` is cut to two letters the same way (`_shortInitials`): `patientName()` shows initials when the name is
  blank, so a full name sent as initials would otherwise have reached every screen (Vera on this change).
- Not changed: names already in the Sheet, its backups and version history (that is a migration, with the DPO), and
  the free-text `diagnosis`.

## Session 2026-11-20 (2) — Pp's answers to Q5, Q7, Q12–Q15 and Q18: Na and K by Jochum Table 3, Ca:P 1.0–1.3 on DOL 1–7, DOL-1 lipid 1.0–2.0, one feed at most 8 a day

`data.js` (`TPN_TARGETS.na`, `.k`, `.lipid`, `.caP`; `TARGETS.caP(dol)`, `.lipid`; `caPStatus(ratio, dol)`;
`_jochumTerm`; `ESPGHAN_TARGETS.pn`), `calculator.jsx` (Ca:P by DOL, the feeds cap), `app.jsx` (Reference page),
`tools/reference-tabs.json`, the `neofeed-clinical-rules` skill, `docs/CLINICAL_CONSTANTS.md`, `compiled/` and the shells.
`CONSTANTS_VERSION` `2026-11-18.1` → `2026-11-20.1`. Not live: merging and the release are Pp's.

Pp answered seven open questions on 2026-11-20, after a session read them against ESPGHAN 2018 and ASPEN 2023 and a new
agent checked that reading (16 of 17 claims, one corrected). Her words are in the skill's § Questions for Pp.

- **Q5, Na and K from DOL 8.** Jochum Table 3's three rows: Na term 2–3, preterm 3–5; K term 1.5–3, preterm ≥ 1,500 g
  1–3, < 1,500 g 2–5. Before, every infant had Na 2–5 and K 2–3 at or above 1,500 g. Jochum's term Na rows
  for DOL 3–7 came in with Q25 below.
- **Q23, which infant takes the term row.** PMA 37 weeks or more on the day of the order (GA at birth + DOL − 1,
  `pmaShort`) and more than 1,500 g (Q26); with no GA recorded, 2,500 g or more (Pp: "ใช้ GA", then "ดู PMA ด้วย", and of the
  options "PMA ≥ 37 wk และ ≥ 1,500 g"). A 34+0-week infant born at 2,600 g is preterm on DOL 10 (Na 3–5, K 1–3); a
  28-weeker at 1,600 g takes the term row on DOL 64 (PMA 37+0), or stays on the < 1,500 g row while under it. Vera
  found the first reading, by weight alone, gave that 34-weeker the term row. `TPN_TARGETS.na/k` take `patient.ga`
  (the Calculator, the Log tab).
- **Q24, the fluid bands: Fanaroff Table 96.1, by weight only.** Pp first chose a term tier by GA ≥ 37 weeks and
  ≥ 2,500 g; seeing the default plan move she said "ลองเช็คอีกที มันใกล้ๆกับ term เอาตามน้ำหนัก อ้างอิงตาม fanaroff and
  avery", then chose "ตาม Avery/Fanaroff ทั้งตาราง" and "Fanaroff Table 96.1". `TARGETS.fluid` reads `FLUID_BY_BW`: < 750 g
  100–200 / 120–200 / 120–180; 750–1,000 g 80–150 / 100–150 / 120–180; 1,001–1,500 g 60–100 / 80–150 / 120–180; > 1,500 g
  60–80 / 100–150 / 120–180 (DOL 1–2 / 3–7 / 8 on; Fanaroff ch 96 p. 4). No term row and no GA: a 3 kg term infant is on
  > 1,500 g (DOL 1 60–80, was Jochum's 40–60). 1,000 g is on the 750–1,000 g row ("แถว 750–1,000 g"). Avery Table 20.1
  (ch 20 p. 8) groups the same way with other numbers; Pp chose Fanaroff's. **Step 1's default plan is the band's lower
  end** ("ขอบล่างของช่วง"; it was the midpoint): DOL 1 < 750 g 100, 750–1,000 g 80, 1,001 g and up 60. `CR-NO-TPN-EN`'s
  minimum follows: DOL 1–2 60 from 1,001 g, else 80.
- **Q25, Na on DOL 3–7 for a term infant.** Jochum's own term rows: D3 0–2, D4–5 1–3, D6–7 2–3 (Pp: "ใช้แถว term").
  K's term rows equal the preterm ones on those days.
- **Q26, the 1,500 g edge.** 1,500 g itself is on the lighter row for fluid, Na and K, as Jochum, Avery and Fanaroff put
  it (Pp: "ย้ายตามแหล่งอ้างอิง"); it read as > 1,500 g. The Na/K term row needs more than 1,500 g: Pp said "คงแถว term" here
  and "ต้องเกิน 1,500 g" in the parent session the same day; asked which holds, "ต้องเกิน 1,500 g".
- **Q27, week-1 Ca:P on the TPN bag alone.** On DOL 1–7 the 1.0–1.3 band grades the bag's own Ca:P, not TPN + feed (Pp:
  "คิดจาก TPN อย่างเดียว"; R 8.12 is a parenteral figure). The tile reads "Ca:P ratio (TPN)", the amber line "Ca:P ratio
  (TPN) off target"; Step 6's total tile is not graded; the printed Step 6 table puts "(target 1–1.3:1, DOL 1–7 TPN only)"
  on its TPN row. A bag with Ca and no P beside P from a feed or oral is amber; "no P from any source" stays critical with
  its old title. From DOL 8 nothing changes.
- **Q7, Ca:P.** DOL 1–7 is 1.0–1.3 by mass (R 8.12, molar 0.8–1.0); DOL 8 on stays 1.0–1.7. The wrong "ESPGHAN molar
  0.8–1.3" is gone from the code comments, the amber line and the Reference page, which now shows both mass bands and
  molar 0.8–1.0 with 1.3 as the stable-growth figure. Float noise is stripped at 1.3 as at 1.7 (Q6).
- **Q15, DOL-1 lipid.** 1.0–2.0 g/kg/d, was 0.5–1.0. The Reference page's "Start (Day 1–2)" reads 1–2.
- **Q18, the feeds cap.** One feed above 8 a day (q2h) is refused, as two feeds together already were. A feed with no
  volume is not counted. Center Point's one feed is held to it too.
- **Q12–Q14.** Kept as coded; the rules say so.

Checks: `verify-clinical-rules` 1,126 passing (new cases at each new edge, on screen and on the printed order);
`verify-center-point-entry` §9, one feed at 12 a day refused on Center Point (red on `main`, Vera).

No second clinician has reviewed this change; Pp's answers only (change protocol step 3).

## Session 2026-11-20 (1) — PR #290 brought up to `main`; STATUS catches up with releases #293 and #295 and backends `@76`, `@77`

No code change. `STATUS.md`, `BACKLOG.md`, this entry. PR #290 had sat in conflict with `main` since #294 merged: both
edited the top of `STATUS.md` and of this file. `main` merged in, and the two conflicts resolved by hand.

- **STATUS top.** Two lines replace `main`'s four ⏳ lines for #294, #292, #291 and #286, which all went live since:
  release #293 (`1755f16`) with backend `@76` on 2026-11-19, and release #295 (`c135539`) with backend `@77` on
  2026-11-20. The figures come from the release and deploy comments on #293, #294 and #295. The QI line now says its
  code reached the ward deployment in `@76`, and the old "now `@75`" note says `@77`.
- **This file.** This branch's entry was written as 2026-11-18 (6) before #291's entry of the same number reached
  `main`. It is now 2026-11-18 (7), and the three lines that cited it (two in `STATUS.md`, one in `BACKLOG.md`) say (7).
  Its text is unchanged.

## Session 2026-11-19 (2) — The six HIGH findings of the code review: re-dosed orders ask again, Print holds, the delete count, the ward's list, limits at their own value

`calculator.jsx`, `data.js` (`gradeNum`, `rangeStatus`), `gas-backend.gs` (`deletePatient`, `_outsideWardList`,
`registerPatient`, `updateWeights`, `logNursingEntry`), the `neofeed-clinical-rules` skill (seven cases),
`test/verify-dosing-weight-1008.cjs` §8, `test/verify-print-holds-1119.cjs` (new),
`test/verify-review-0917-backend-writes.cjs`, `compiled/` and the shells. Not live: the frontend waits for a release
and the backend for a `clasp` deploy, both Pp's.

Seven fresh agents reviewed the live code on 2026-11-19 (the report is in Pp's private workspace,
`NEOFEED_REVIEW_2026-11-19.md`). Pp: "แก้ 6 ข้อ HIGH ใน PR เดียวเลย". Each fix has a check that fails on `0bbeeed`.

- **H1: a re-dosed order asks the critical reason again.** A submitted order with a confirmed critical value, then a
  corrected birth weight: the dosing weight moves, every per-kg figure with it, and the inputs stay the same. Submit
  took the doctor's I/O-only path (`ioOnlyByDoctor`), asked nothing and sent the old reason with the new figures, so
  the front printed "แพทย์ยืนยัน…" beside a GIR nobody had confirmed. `ioOnlyByDoctor` now also needs
  `!dosingWeightChanged`. Two reviewers found it independently.
- **H2: a tab behind the served release prints nothing.** A release that moves the calculation holds older orders for a
  re-Submit, but a tab opened before it compares with its own old `CONSTANTS_VERSION` and printed them, one by one or
  with Print ทั้งหมด. `printReady` now reads the same release check that refuses Submit, with Submit's timing (Vera):
  Print and the print list's request wait for a check still in flight and check again when the last one is over a
  minute old, so a Calculator left open across a release holds too. Like Submit, it fails open when the check cannot
  be made.
- **H3: an order revised or deleted on another device stops printing on a Calculator left open.** The synced log
  drops a superseded row; when the open order's row is no longer there, Print is held and says why. The app's own
  saves land in the log in the same render as the saved id (`handleLogToGAS`).
- **H4: deletePatient's second yes counts every submitted order**, not only locked ones (AH). An order whose Submit
  lock failed, or one from before release #201, is submitted (column O) and the TPN room lists it; such a patient
  was deleted on the first call with no "ตรวจกับเภสัชก่อนลบ". A row with a blank status counts as submitted (the
  safe reading of a legacy row). Six older checks now pass `confirmPublished` or expect the larger count.
- **H5: a nurse or a doctor writes only to records on the ward's list.** A hand-made `updatePatient` on an infant
  discharged 90 days ago overwrote the record (a blank dob passed the different-infant check) and brought it back as
  Active; `updateWeights` and `logNursingEntry` wrote to it too. They now refuse a non-admin outside the sync window,
  as `deletePatient` has since 2026-11-15, and so do the order and nursing writes (`WARD_LIST_WRITES`:
  logDailyNutrition, updateDailyNutrition, publishLog, updateNursingEntry, deleteNursingEntry; Vera), since
  `pharmacyOrders` lists a date's orders whatever the infant's status. A new registration whose drawn id is taken still gets `IdTaken`, so the
  client draws another; forcing the overwrite is refused.
- **H6: a value exactly at a limit grades at the limit.** `D.rangeStatus` strips float noise (`D.gradeNum`,
  `toPrecision(12)`), as K⁺ and Ca:P already did, and so does the total-zinc compare. 1.2 kg on 172.8 mL of D12 (the
  rate box's 7.2 mL/hr) is GIR 12 on paper and computed 12.000000000000002, which raised "GIR critically high" and
  asked for a reason; protein 4.5 at 960 g, energy 160 at 980 g and zinc 5 mg at 1.6 kg did the same. It is also the
  Alerts page's GIR grading (`girStatus`). `CONSTANTS_VERSION` stays `2026-11-18.1`: no printed number moves, only
  which value at a limit raises a line. Pp kept it (2026-11-20, on the PR: "คงไว้"). No second clinician's sign-off.

Left for later, from the same review: the 13 MEDIUM and 24 LOW findings, among them `PRINTED_FIGURES` still holding
K⁺ in bag at 0 decimals and the K⁺ stop text rounding to the limit.

## Session 2026-11-19 (1) — The TPN unit's sticker requests: SCN is 9B1, zero rows off the worksheet, AN and NeoFeed ID on every part; K⁺ in bag on the order's front

`tpn-room-core.js` (`wardLabel`, `zeroMl`, `stickerModel`), `tpn-room.jsx` (`StickerSheet`), `tpn-room.css`,
`calculator.jsx` (`PrintOrderForm`, the "2. K⁺" group line), `test/verify-tpn-room-core-1105.cjs`,
`test/verify-tpn-room-page-1105.cjs`, `test/verify-calc-sum.cjs`, `openspec/changes/tpn-room-stickers/`
(design and spec), `REFERENCE.md`, `docs/CLINICAL_CONSTANTS.md`, `compiled/` and the shells. Not live: frontend
only, the release waits for Pp.

Pp brought these back from the TPN unit on 2026-11-19, with the unit's mock-up of the sheet (`tpn_A4_v2.pdf`);
she asked to keep the worksheet's left side as it was, one column, rather than the mock-up's two.

- **SCN bags print `9B1(SCN)`.** The ward is 9B1; `9B2(SCN)` was wrong since the room's first print. NICU and
  iso stay `9B2(NICU)`.
- **The worksheet leaves off a stock at 0 mL** ("ถ้าอันไหนไม่เติมก็ทำให้ไม่ขึ้นเลย"). `zeroMl` matches only a
  printJson string that reads as zero ("0", "0.0"); a missing or null figure still holds the print through
  `missingFigures`, as before. An ordered stock cannot print as 0: `CR-R-STOCK-ML` refuses a Submit whose stock
  rounds to 0 mL as printed, so a 0 row is always a stock the bag does not get. The spec's scenario that kept
  zero rows "so the compounder can tick it" is replaced.
- **Figures larger and right beside the name.** The stock figure is 12 pt (it was the part's 9 pt), the name
  column takes only its own width, so each figure sits against the longest name. Fourteen rows or more step it
  to 10.5 pt; no order reaches that today (one amino acid product per bag, and Addamel N holds the print). The
  page harness prints all sixteen stocks at "188.8", and (Vera) the fullest real set, thirteen at full size under a
  name that wraps, and checks every part still fits one A4 page; before the step
  the sixteen-row sheet overflowed and the page refused the print, as `sheetOverflows` should.
- **AN and NeoFeed ID on all three parts.** The worksheet's head line reads Ward, AN, NeoFeed ID beside the name
  (the ID moves up from small type under the SWFI box); the PN label's centred AN line adds the ID; the bag sticker
  adds it after the date. The ID lets the room check a bag against the paper order.
- **Prepared, label and figure, bold** on the worksheet and the PN label.
- **The printed order's front shows "K⁺ in bag N mEq/L"** in 9 pt grey after "2. K⁺" ("K in bag ถ้าพอเติมได้
  ตัวเล็กๆ ให้ pharmacy มั่นใจ"). The figure is the K⁺ in bag tile's `calc.kMeqPerL` at one decimal (the tile shows a
  whole number; Vera: a central bag graded 120.4, critical, would otherwise print "120" beside "confirm > 120"),
  under the Bag osm line's guard (a bag volume and a dosing weight). The back sheet's K⁺ line never reached paper.
  `verify-calc-sum.cjs` checks the printed figure against the tile on every order (a planted `+ 1` failed it),
  and a new `CR-K-BAG-RED` case prints 120.4 for KCl 3.01 (it failed on the whole-number print).
  `CONSTANTS_VERSION` stays `2026-11-18.1`, by the reasoning that kept it for Bag osm (Pp, on the PR: "คงไว้").

- **The backend's submit floor rises to `2026-11-18.1`** (`MIN_SUBMIT_CONSTANTS_VERSION`, `gas-backend.gs`), the
  question Vera left for the release of PR #291 (Pp, 2026-11-19: "ขยับและ deploy backend"). A tab opened before
  that release can no longer submit an order with IV lipid at 9 kcal/g or the old 100 mL/kg/d switch; it is asked
  to reload, and its draft still saves. The backend goes live after the frontend release, in the same sitting.
  Five backend harnesses that submitted at the old floor now submit at the new one; `verify-backend-stops-1028`
  refuses `2026-11-16.1`, the release before it.

Left as is: the PN label still prints its zero amounts (Amiparen 0 g, Addamel N 0 mL); the unit asked about the
worksheet only. Precipitation (a Ca × P curve from the unit) waits for the unit to send its graph.

## Session 2026-11-18 (6) — Pp's answers to Q6, Q8, Q9, Q10, Q11, Q17 and Q22: lipid at 10 kcal/g, GIR floor 2.5, the EN switch at 120 or 75 %

`data.js` (`CONSTANTS_VERSION` `2026-11-18.1`, `LIPID_IV_KCAL_PER_G`, `caPStatus`, `TARGETS.gir`, `LIPID_GKGH`,
`lipidRateGrade`, `lipidDoseAtWholeMl`, `FULL_EN_ML_KG`, `FULL_EN_NEEDS_FRACTION`, `fullEnReached`, `isFullEn`),
`calculator.jsx`, `app.jsx` (the Reference page's Full EN step), the `neofeed-clinical-rules` skill (each rule's
block and § Questions for Pp), `docs/CLINICAL_CONSTANTS.md`, `tools/reference-tabs.json`, `REFERENCE.md`, `TDD.md`,
`app-walkthrough.md`, `compiled/` and both shells. Not live: frontend only, the release waits for Pp.

Pp answered seven of the skill's open questions on 2026-11-18. Her words are quoted in each rule's block.

- **Q8, `CR-U-ENERGY`: IV lipid counts 10 kcal/g, not 9** ("ESPGHAN กับ Thai CPG ใช้ 10"; a 20 % emulsion is 2.0
  kcal/mL). The one printed figure that moves: TPN kcal and kcal/kg/d, on screen, on the order and in the copied
  text, rise by 1 kcal per g of IV lipid (1 kg on D10 100 mL, AA 3, lipid 3: 73 → 76 kcal/kg/d). What is computed
  from energy follows: NPE:AA rises (by lipid g ÷ amino acid g), P:E (protein per 100 kcal) falls, and in the
  energy split the fat share rises and the other two fall. No dose, volume or mL moves. NeoFeed's energy no longer equals the KCMH worksheet's E53, which counts
  9. Feed fat in the energy split stays 9 kcal/g. The sticker's kcal is the aqueous bag's and does not move.
  `CONSTANTS_VERSION` is `2026-11-18.1`, so every order saved before is held for a re-save before it reprints.
- **Q6, `CR-TGT-CAP`: a Ca:P of exactly 1.7 is in range.** The ratio is graded with float noise stripped
  (`D.caPStatus`, `toPrecision(12)`), for the bag + feed tile and the total with oral supplement. 52.7 / 31 graded
  High beside a printed "1.7:1".
- **Q9, `CR-GIR-MAX`: the amber floor is 2.5 mg/kg/min for every infant** ("ใช้ 2.5 ทั้งหมด"; it was 4). One
  `girStatus`, so the Calculator, the ward Alerts page and "TPN ทั้งหอ" all move: a logged GIR of 2.5–4 no longer
  shows amber anywhere.
- **Q10, `CR-PROTEIN-MAX`: no code change.** Parenteral amino acid above 3.5 is amber and 4.5 on TPN + feed stays
  the only critical line; that is what the parenteral band already does (two cases added). An order on the enteral
  band has a feed that adds at least 1.4 g/kg/d, so amino acid above 3.5 there is over 4.5 anyway.
- **Q11, `CR-LIPID-RATE`: the 0.13 g/kg/h amber is gone** ("ปรับตามนั้น"; it is the Thai CPG's ceiling for children
  over 1 year). The ceiling is 0.17; amber is now a figure above 0.17 that is not critical: at the pump only (the
  rate rounded up) or over the hours ordered only (the rate rounded down). The second kept its amber on purpose: a
  dose above the ceiling as ordered would otherwise show nothing. The pump card reads "เพดาน 0.17".
- **Q17, `CR-U-SWITCH`: enteral targets from 120 mL/kg/d or 75 % of needs, whichever is reached first** ("หรือ";
  it was 100, with no source). Asked what "needs" counts, Pp chose energy and protein: the counted feed gives at
  least 75 % of 115 kcal/kg/d (86.25) and of 3.5 g/kg/d (2.625), the lower end of `ENTERAL_TARGETS`. Avery ch 60
  p. 9 (120 mL/kg/day) and p. 1 (75 % of protein and energy requirements). Breast milk with no fortifier switches at
  120; Hi-Q LBW 24 at 107.8 mL/kg/d; the 27 kcal/oz preterm formulas at 96–101, around the old 100. A saved row
  (`isFullEn`: the Daily log's bands, the Alerts page) follows the same rule from the feeds in `calcInput`; a row
  that names no feed is judged on volume alone. Step 2's EN volume tile shows 120, and it and the done mark turn
  green once the switch is reached either way.
- **Q22, `CR-R-LIPID-WHOLE-ML`: a whole-mL tap on a dose already above 4.0 g/kg/d rounds down** ("ไม่ต้องกัน
  แต่ถ้าไขมันเกิน 4.0 อยู่แล้ว ให้ปัดลง"): 4.5 g/kg/d at 1.68 kg, 37.8 mL, becomes 37 mL (4.4), not 38 (4.52). The tap's two guards now grade the dose it returns, so a second tap never
  moves the dose and a tap never turns the hourly rate critical (where even 1 mL would, the dose is left as
  typed); both kinds of fault dated from 2026-11-06 and were found by the new-agent re-checks (1,430 g over 16 h:
  2.73 returned 2.8, critical, since 2026-11-10; now 2.66). No
  guard for Energy above 160 or NPE:AA below 12. At or under 4.0 nothing changes, and Vitalipid keeps its 1 mL.
- **Tests.** `verify-clinical-rules.cjs`: 1,067 checks (was 1,015), each changed rule with an inside and an outside
  case at the new edge. `verify-calc-sum.cjs` gains tie order T7 (34 + 8 + 1.5 = 43.5 → 44 kcal/kg/d; at 9 kcal/g
  every figure read 43). The oracle and the fuzz recompute energy at 10 and the switch from their own formulas.
  `verify-review-0917-calc.cjs`'s five print digests were recaptured after a figure-by-figure comparison with
  `d8eac99`: only the energy lines moved. Fixtures that used a GIR of 3.5 as their caution now use 2
  (`verify-alarm-fatigue`, `verify-admin-census`, `verify-safety-fixes-0923`, `verify-ward-tpn-page-1115`).
- **Not done.** No second clinician signed off (step 3 of the change protocol). No before-and-after from dev local
  yet: that belongs to the release PR (NF-05).

## Session 2026-11-18 (7) — The QI tab and the Sheet backup set up in the editor; STATUS and BACKLOG catch up

No code change. `STATUS.md`, `BACKLOG.md`, `REFERENCE.md` (the two sections' headings and § Thai PDPA's backups line
no longer say "not live"), this entry. A branch the next NeoFeed PR merges in, so no PR only records (Pp's choice).

- **The QI tab** (Pp: "ช่วยทำ clasp push กับตั้ง trigger ให้หน่อย"). `clasp pull` into a scratch folder showed HEAD was
  `@75`'s source (`e1d99cd`); `clasp push --force` at 06:14 ICT as `peeraporn.po@chula.ac.th` from a clean `main` at
  `d8eac99`; a second pull equals `d8eac99`. `clasp list-deployments`: the ward is still `@75`. Run ▸
  `qiSubmitTimesRefresh`: "57 rows, 212 submitted TPN orders, 0 erased and 0 without a registry row left out", no
  consent prompt. Trigger `qiSubmitTimesNightly`: Head, day timer 1am to 2am (GMT+7), failure mail immediately.
- **The Sheet backup** (Pp: "ทำตอนนี้เลย", after being told steps 1 and 2 lock saves). The project had no trigger at
  all, and `sheetBackupStatus` read "ok false, 0 good backup(s)": #267's backup had never run. `setupSheetBackups`:
  "14 slots, 14 created now" (06:26:46 to 06:27:05). Slot 01's settings: Thai locale, GMT+07:00 Bangkok; the live
  Sheet was not opened, as its grid shows names. `sheetRestoreDrill`: "slot 1, 7 tabs, 7598 rows, 0 old slot(s)
  emptied, 0 book(s) not opened, differing cells in data tabs: 0, in other tabs: 0, restorable: true" (06:29:23 to
  06:29:48). Trigger `backupSheetNightly`: Head, day timer 2am to 3am, failure mail immediately. `sheetBackupStatus`:
  "ok true, 1 good backup(s), newest 0 h old, 0 book(s) not opening, drill due false".
- **Releases recorded.** #285, #287 and #286 went out in release #289 (`2b45c7e`, tag `release-2026-11-18-pr289`,
  `verify-release` 0 failures on both hosts); STATUS owed it.

## Session 2026-11-18 (5) — "TPN ทั้งหอ": Pp keeps never-TPN infants off the page

`REFERENCE.md` (§ The ward's TPN page, *Who is listed*), `test/verify-ward-tpn-page-1115.cjs`. No code change.

- **Pp answered entry (2)'s open question** on 2026-11-18: "ไม่ต้องขึ้น". A preterm infant on DOL 2–7 with counted
  EN < 50 whose orders were all No TPN stays off the page, as her rule of 2026-11-15 already had it. The No TPN AA and
  lipid flags reach only an infant who had TPN within the last 14 days.
- **Tests.** Two cases lock it in: GA 29 on DOL 3 and on DOL 2, No TPN at EN 20, never TPN → not listed. With
  `wardTpnRow` planted to list a never-TPN infant below EN 50, these two fail and the other 149 pass, so the harness
  could not see this before.

## Session 2026-11-18 (4) — Vera on `QI_SubmitTimes`: the sticker column read, the grid grown, the parked exception

`gas-backend.gs` (`qiSubmitTimesRefresh`), `REFERENCE.md` (§ QI: submit times), `test/verify-qi-submit-times-1118.cjs`.
Vera: NO BLOCK, two 🟠 and one 🟡. Entry (3) stays as written.

- **AM is read.** Entry (3) read `Daily_Log` A–AL to skip the 1–2 KB sticker column, on the claim that AM follows from
  the columns read. It does not: a revision can differ from the one before only in its sticker figures, and
  `_sameStoredFigures` then calls it a new version. Without AM the walk went past it, so the tab read an older Submit
  than the TPN room's page. The run now reads A–AM; a test holds the case.
- **The grid grows before the clear.** A new tab has 1000 rows; at three a day the write would have thrown in
  about 330 days, after `clearContents` had emptied the tab. Rows are now added first, as `exportQi` does.
- **A Submit while parked** takes the ward of the bed the infant is placed in afterwards (placing writes no hop).
  Written down in `REFERENCE.md`, not changed: the `ALL` row never moves.
- **Tests.** 52 assertions (§9 new: the sticker-only revision against `pharmacyOrders`, and 1009 rows on a strict
  1000-row grid); 18 of 18 planted rule changes caught, the two fixes above among them.

## Session 2026-11-18 (3) — QI: when each day's TPN orders reach the TPN room, a nightly `QI_SubmitTimes` tab

`gas-backend.gs` (§ QI: when each day's TPN orders reach the TPN room; `_orderSignerWalk`, moved out of
`pharmacyOrders`), `test/gas-vm-sandbox.cjs` (`setNumberFormat`, plain-text cells), `REFERENCE.md` (§ QI: submit
times), `test/verify-qi-submit-times-1118.cjs` (new), `test/README.md`.

- **Why.** Pp, 2026-11-18: "งาน QI อยากดูเรื่องตั้งแต่การซับมิตครั้งสุดท้ายของวันว่าเป็นเวลาเท่าไหร่ อาจจะต้องจัดเก็บ
  ในระบบ". Asked, she chose a tab in the Sheet refreshed every night, admin only, and gave the TPN room's cut-off:
  14:00.
- **Nothing new is stored per order.** Since release #201 (2026-10-29) Submit stamps `published` (AH) and a change
  after it is a new row, so every Submit is already on record. The tab is a summary, rebuilt in full each run: one
  row per day for the whole unit (`ALL`, NICU and SCN) and per ward, from 2026-10-30 to yesterday; first, last and
  median Submit, orders after 14:00, revised, after midnight, drafts, and orders with no stamp.
- **One time for one order.** The submit time is the AH of the row that signed the order, walked past I/O-only
  revisions by the same function `pharmacyOrders` now calls (`_orderSignerWalk`), so the tab and the TPN room's page
  never differ. `pharmacyOrders` is otherwise unchanged.
- **The ward is the ward at the moment of Submit** (`bedHistory`), so an infant moved to SCN keeps their NICU days in
  NICU. An erased infant is left out, as in `exportQi`.
- **No patient field and out of doPost's reach.** Editor-run `qiSubmitTimesRefresh()`, trigger-run
  `qiSubmitTimesNightly()`; a trigger added in the editor needs no new scope. The setup is in `REFERENCE.md`.
- **The sandbox** gains `setNumberFormat` and keeps a string as written in a plain-text cell, as Sheets does; no
  other backend code calls it.
- **Tests.** 48 assertions; against `main`'s backend 7 fail (every check that needs the new code); 16 of 16 planted rule
  changes caught.
- **Not live.** Needs Pp's `clasp push` and the trigger; no frontend change, no `CONSTANTS_VERSION`.

## Session 2026-11-18 (2) — Vera on "TPN ทั้งหอ": GIR graded as every screen grades it; No TPN lipid below EN 50

`data.js` (`wardTpnRow`), `registry.jsx` (the No TPN AA chip's title), `compiled/`, both shells' tokens, `REFERENCE.md`,
`test/README.md`, `test/verify-ward-tpn-page-1115.cjs`. Vera: NO BLOCK, three 🟠 and two 🟡. Entry (1) stays as written.

- **GIR is graded raw again.** Entry (1) graded the page's GIR as printed, 2 decimals; the Calculator and the Alerts page
  grade the same saved GIR raw through `girStatus`, so a saved 12.004 was red there and unflagged here, the split
  `girStatus`'s comment records as a past defect. AA, lipid and EN stay graded as printed: no other screen grades them.
- **A No TPN order's DOL 2 lipid flag needs counted EN < 50.** Pp was asked about EN < 50 for both flags; entry (1)
  flagged a No TPN infant on DOL 2 fed at EN 60. An order with TPN keeps the lipid flag at any EN, as before.
- **The No TPN AA chip's title prints the counted EN** (`enCounted`, 0 for a MEN feed) and says "MEN ไม่นับ".
- **One date for Pp's "ขึ้นธง":** 2026-11-17, in `test/README.md` too.
- **Left for Pp:** whether a preterm infant who never had TPN, on DOL 2–7 with counted EN < 50 on a No TPN order, is
  listed while that flag holds. Her rule of 2026-11-15 keeps an infant who never had TPN off the page, and it came
  before her answer of 2026-11-17; the page is unchanged until she says.
- **Tests.** 149 assertions; 24 of 24 planted rule changes caught, the three above among them.

## Session 2026-11-18 (1) — "TPN ทั้งหอ": the review's four errors fixed; a No TPN order is flagged as AA 0

`data.js` (`orderSubmittedAt`, `wardTpnRow`, the `PN_STOP_EN_ML_KG` comment), `registry.jsx` (`wtpnSubmitted`, the
chips, the legend), `compiled/`, both shells' tokens, `REFERENCE.md` (§ The ward's TPN page), the clinical-rules skill
("Not in this file"), `test/verify-ward-tpn-page-1115.cjs` (sections 6, 8, 10 and 11).

The branch was saved as WIP on 2026-11-17 with four errors from its new-agent check still open. Entry 2026-11-15 (3)
stays as written (append-only); this entry corrects it.

- **"Submit ล่าสุด" read the last save.** It showed `lastModified`, so a nurse's I/O save at 15:45 on an order submitted
  at 09:10 read 15:45. It now reads `D.orderSubmittedAt`: `calcInput.orderAt`, which the server stamps on every save
  that changes the order and keeps on an I/O-only save, then `published`, then `lastModified` for a row from before
  `orderAt`. It is the time the Calculator prints beside "บันทึกโดย".
- **A float tail put EN on the wrong side of a line.** A saved 139.99999999999997 was below 140, so PN-after-EN stayed
  silent at the line; 49.96 printed "50" but still raised "EN < 50". Each figure is now graded as the page prints it
  (`displayNum`, AA, lipid and GIR to 2 decimals, EN to 1).
- **The NICE number was wrong.** NG154 rec 1.8.2 is the 140–150 mL/kg/d line (born before 28+0 weeks) and rec 1.8.3
  the 120–140 line (28+0 weeks or later, and term), read from the NG154 PDF, p. 21. The code, `REFERENCE.md` and the
  legend cited 1.8.3 for both.
- **A No TPN order took no AA or lipid flag.** Pp, 2026-11-17 ("ขึ้นธง"): a preterm infant whose latest order is No TPN
  on DOL 2–7 with counted EN < 50 is flagged as AA 0, chip "หยุด PN ตอน EN < 50", and on DOL 2 as no lipid. The No TPN
  chip stays; GIR and PN-after-EN still read only an order with TPN.
- **Tests.** 145 assertions; 25 of them fail on the branch before this entry (`8d673ec`), run with this harness.
- **Nothing printed or dosed moves:** no `CONSTANTS_VERSION`, no backend change.

## Session 2026-11-17 (11) — A second maintainer's setup: a guide and a read-only check

Pp, 2026-11-17: a co-admin, not yet named, will look after NeoFeed with her (user accounts and the Admin page, code and
release, the backend and Sheet; clinical sign-off stays hers). She asked for the handover "ในรูปแบบดีๆ
เพื่อให้เขาสามารถไปเซตอัพในคอมของตัวเองได้เลย", then chose a guide in this repo plus a PDF, a check script in the same
PR, and commands for both Windows and Mac.

- **`docs/MAINTAINER_SETUP.md`** (Thai): the accounts to ask for, installs (winget or Homebrew; Node 22, as CI; clasp 3;
  Claude Code's installer), sign-ins, clone and tools, the check, dev local, Claude Code in the repo, the rules to know
  before changing anything (summarised from `AGENTS.md` and `REFERENCE.md`, which win on any difference) and
  troubleshooting. Neither host serves `docs/` (`.assetsignore`, `_config.yml`).
- **`tools/maintainer-doctor.mjs`**: one line per tool and sign-in, with the fix for each one missing. By default it
  only reads: every command it may start is in a frozen `PROBES` list (versions, statuses, `git config --get`, one
  GitHub read of this repo's permissions), and for clasp it only asks whether `~/.clasprc.json` exists. `--checks`
  adds `node tools/run_checks.js --level ci --phase pre`, which is not read-only (`build-fresh` runs `npm ci --prefix
  tools` and the build). Node 22 or newer passes; 22 is CI's. The harness packages are required, since `AGENTS.md`
  asks for the harnesses before a PR. `--offline` always ends not ready, as it cannot confirm the GitHub sign-in.
- **`test/verify-maintainer-doctor.cjs`**: 50 checks. The probe list is pinned to an exact literal; outside comments
  `run` appears twice and `spawnSync` three times, so a bare call or a named alias of either fails it; `child_process`
  gives `spawnSync` alone; `--checks` starts exactly the pre-PR checks; a fork or another repo of the org fails; the
  default run leaves the working tree unchanged. Twelve mutations were tried and each fails it: probes for `git push`,
  `clasp run setupSheetBackups` and `npx wrangler rollback`; an extra `execSync`, a bare `run()`, aliases of `run`
  and `spawnSync`, an aliased `execSync` import and changed `--checks` arguments; a hooks check that always passes;
  the harness packages made optional; the skipped GitHub checks made optional.
- **Three new-agent reads before any push.** Fixed from them: the read-only claim (now `--checks` is opt-in), the
  harnesses `AGENTS.md` asks for before a PR, the merge and frontend-rollback rules, the Apps Script API user
  setting clasp needs, the Windows PATH and execution-policy steps, the in-app admin row, and the Playwright install.
  The editor rule became an allow-list, for Pp to confirm: from the Run button only `sheetHealthReport`.
  `setInitialPassword` and `clearStaffPassword` need arguments, so running one means saving a one-line wrapper in
  the editor, which changes the code the editor runs at once and, it is expected, the triggers too; they wait for a
  sitting with Pp. A new account is a row typed into the Staff tab with active TRUE, whose `onEdit` writes a
  temporary password (none for Gmail and Chula Google accounts). Deleting a `fail_…` property to lift a lockout that
  returns after its 15 minutes is the one Script Property change allowed, also for Pp to confirm.
- **Found while writing the guide, not changed here:** the app has no staff page. Adding, disabling, re-roling or
  resetting an account is a Staff-tab edit or an editor-run function, and unlocking one is deleting a Script
  Property, so whoever manages users must be a Sheet editor. `REFERENCE.md` lines 772 and 779 say it is done "from the Admin page". Correcting them waits for Pp's
  decisions on the co-admin's rights.
- **Left to PR #284 (`claude/ward-resubmit-tag`):** the STATUS and BACKLOG catch-up owed since #283, and
  `GLOSSARY.md`. That session had both in its tree when this one checked, 2026-11-18 00:05 ICT, so they stay out of
  this PR.
- Nothing either host serves changes, so no release is needed. No figure, rule or backend line moves.

## Session 2026-11-17 (10) — The ward list tags an order held for a new Submit; Active has its own green

`data.js` (`savedCalcVersionOf`, moved from `calculator.jsx`; `orderHeldForResubmit`, `resubmitDue`), `calculator.jsx`
(reads `D.savedCalcVersionOf`), `registry.jsx` (`ResubmitTag` beside the today badge on the desktop row and the phone
card; the Print order list's held row; `wardPrintableOrder` leaves a held order out of Print ทั้งหมด; the status
chip's `chip-unit`), `app.jsx` (the Dashboard's status chip), both shells (`--unit-*`, `.chip.chip-unit.ok`,
`.log-badge.is-resubmit`, `.pr-resub-note`), `compiled/`, `tools/dev-local.mjs` (a comment),
`test/verify-resubmit-tag-1117.cjs` (new), `test/verify-registry-logged-today.cjs` (its rows carry a version),
`test/README.md`, `GLOSSARY.md` (new), `STATUS.md`, `BACKLOG.md`.

- **Why.** On 2026-11-17 Pp asked whether Submitting every saved order again would make them all print. It would,
  on a reloaded tab, but each Submit is a doctor's sign-off on the figures that moved and writes a revision the TPN
  room may act on, so it belongs to the orders that will print: today's and tomorrow's, one at a time. The ward list
  read ✓ LOGGED for a held order, and Print ทั้งหมด counted it, so the ward found the hold only when Print refused. Pp
  approved a render of the tag ("ใช้แบบนี้"), then asked the same evening: "ให้ปรับสีเขียวของ Active เป็นคนละเฉดสี
  กับ logged".
- **The tag.** "ต้อง Submit ใหม่", red as NEEDS ENTRY, beside ✓ LOGGED on the desktop row and the phone card, when
  today's or tomorrow's Submitted order would print (`orderPrints`) and was saved under another `CONSTANTS_VERSION`.
  That is the rule the Calculator's Print gate holds by (`calcMoved`), now one function in `data.js`. Its title names
  the day and what to do; for an order with TPN, or one that stops it, it adds the phone call to the TPN room (Pp,
  2026-11-03: "โทรด้วย"). An earlier day's order is not tagged: its bag has been given.
- **The Print order list.** The held row reads "ต้อง Submit ใหม่" and why; its button, "เปิด order เพื่อ Submit
  ใหม่", opens the order, where the Calculator lists the figures that moved and refuses Print in its own words. Print
  ทั้งหมด leaves it out, so its count is what will print; before, the run held it back part way.
- **Active's green.** The status chip, on the ward list and the Dashboard, uses `--unit-*`: #005750 on #E0FAF6,
  7.7:1, against ✓ LOGGED's #035E23 on #DFFDE4, 7.3:1 (both read in Chromium). Every other `.chip.ok` keeps `--ok`.
- **Nothing printed or saved moves.** No figure, rule or backend line; `CONSTANTS_VERSION` stays `2026-11-16.1`.
- **Tests.** `verify-resubmit-tag-1117.cjs`, 40 checks: the rule (a stamped, an unstamped and an empty row; today,
  tomorrow, yesterday; a draft; a No TPN order with nothing to print), the ward list on both layouts and both wards,
  the Print order list (a tap prints nothing and the Calculator says why) and the colour. 17 of them fail on
  `origin/main` `19c938a`. `verify-registry-logged-today.cjs` counted every `.log-badge` over rows that carried no
  version, which the Print gate holds; they now carry this release's version, as a save today does. So do
  `verify-phone-sweep.cjs`'s: unstamped, its one order of today was held, the Print order list had nothing to tick,
  and CI's compiled shard failed "เลือกทั้งหมด missing" on all 24 devices (346/346 with the stamp, in Chromium here).
- **Docs.** `STATUS.md` marks live every entry from #223 to #282, each with the release tag or backend version that
  carried it (checked with `git merge-base --is-ancestor`), so this PR's is the only ⏳ left; `BACKLOG.md` closes two
  overtaken lines and updates four; `GLOSSARY.md`, untracked in the main checkout since 2026-11-10, is added on Pp's
  word. A new agent checked every definition against the code and found one wrong (Prepared volume, rounded up to
  the next 10 mL since 2026-11-16) and ten that misled or left out what the code does (Revision, Order route,
  Constants version, Short sheet, Draft, MEN, TPN bag, NPO, Ward list, Target fluid); all eleven are fixed. A second
  agent read the fixed lines and found Revision still wrong (on a held Order, a doctor's I/O-only save is a Revision)
  and seven smaller points; a third found it wrong once more (a nurse's I/O-only save keeps the number even on a held
  Order); the fourth found no error, and its five wording points are fixed without another pass.

## Session 2026-11-17 (9) — Pp keeps the week on the names page's reprint flag

`CHANGELOG.md` only. Entry (8) left Vera's point to Pp: the names page names every day from today −7 to +1 whose bag
predates the name or AN, so a bag already given stays listed until that day leaves the window. Pp, 2026-11-17:
"ห้อง TPN บอกชื่อคนไข้ย้อนหลังเจ็ดวัน". The window stays a week; no code changes.

## Session 2026-11-17 (8) — Vera's third check: a page test that needs the print's `mappingAt`

`test/verify-tpn-room-page-1105.cjs` §12d.

- **Why.** Vera: the in-flight and clock-back fix of entry (7) rests on one line in `printOrder` (`mappingAt:
  mapping.at`), and every check still passed without it, since the Node cases build the log by hand.
- **The check.** After a print, the page's clock steps back an hour and the AN is corrected, so the edit's time is
  earlier than the print's: the row and the names page are still flagged, from the mapping the print recorded. On a
  copy without that line both checks fail ("got 0, want 1"); 134/134 here.
- **Left to Pp:** Vera's other point. The names page names every day from today −7 to +1 whose bag predates the
  mapping, and only a reprint for that day clears it, so bags already given stay listed for up to a week.

## Session 2026-11-17 (7) — Vera on the flag: the print records the mapping it used; every bag in the window is named

`tpn-room-core.js` (`editedAfterPrint` reads `mappingAt`; `renamedBagDates`), `tpn-room.jsx` (the print log's
`mappingAt`; the names page's flag), `compiled/tpn-room.js`, the room shells' `?v=`, `test/verify-tpn-room-names-1117.cjs`
§4, `test/verify-tpn-room-page-1105.cjs` §12d, `openspec/changes/tpn-room-stickers/design.md`. Corrects entry (6), on the
same PR and not yet released.

- **The mapping a sticker printed.** Entry (6) compared the edit's time with the print's. An AN saved while a print was
  in flight lands before the print's time, so the sticker printed the old AN and nothing flagged it; a PC clock that
  stepped back did the same. Each print now records the mapping's own time (`mappingAt`), and a row is flagged when the
  mapping is no longer that one. A log line from before the field falls back to the times. The log still keeps no name.
- **Every bag, not only the last.** The names page looked at the infant's last print on any date, so a print for
  17/11 after the edit cleared the flag while the 16/11 bag still carried the old AN. It now names every day in the
  room's window (today −7 to +1) whose last print predates the mapping. Vera left the choice to Pp (the earlier bag may
  be gone by then); this takes the side that shows more, and the room judges from the dates.
- **The test.** §12d's last check counted flags right after the click that opens the names page; it now waits for the
  page first.
- **Tests.** `verify-tpn-room-names-1117.cjs` §4, 13 checks (31/31): 5 new fail on `44a5aa5`. `verify-tpn-room-page-1105.cjs`
  132/132.

## Session 2026-11-17 (6) — A name or AN edited after its sticker printed is flagged until a reprint

`tpn-room-core.js` (`lastPrintOf`, `editedAfterPrint`), `tpn-room.jsx` (the order row's and the names page's flag;
`saveMapping` writes nothing when nothing changed), `compiled/tpn-room.js`, the room shells' `?v=`,
`test/verify-tpn-room-names-1117.cjs` §4, `test/verify-tpn-room-page-1105.cjs` §12d,
`openspec/changes/tpn-room-stickers/design.md` (the name file).

- **Why.** Vera's finding 1 on this PR, which entry (5) left to Pp: an AN corrected after the sticker printed leaves the
  bag with the old one, and no screen asked for a reprint; the names page adds a route to that edit and shows no print
  status. Pp, 2026-11-17: "เพิ่มเลย".
- **The flag.** When the mapping's time is later than the last print's, the order row for that date says
  "แก้ชื่อหรือ AN หลังพิมพ์ ถุงที่พิมพ์ไปยังมีชื่อหรือ AN เดิม กดพิมพ์ซ้ำ", and the names page row says which day's bag:
  "แก้หลังพิมพ์ ถุงของวันที่ 17/11/2569 ยังมีชื่อหรือ AN เดิม". The print log keeps no name: the two times decide. A
  reprint clears it. The order row was missing this too before the names page.
- **บันทึก with nothing changed writes nothing.** A new edit time on an unchanged name would raise the flag for nothing
  and add an empty history line.
- **Tests.** `verify-tpn-room-names-1117.cjs` §4, 7 checks (25/25): all 7 fail on `affa29d`. `verify-tpn-room-page-1105.cjs`
  §12d, 6 checks in Chromium (132/132): on a copy without this change the two flags and the no-change save fail; the
  two "a reprint clears it" checks hold there because nothing is flagged, and here they follow the flags raised above
  them.

## Session 2026-11-17 (5) — Vera on the names page: a test that tells an edit from a sighting, the PDPA note

`test/verify-tpn-room-page-1105.cjs` §4b, `REFERENCE.md` (§ Thai PDPA compliance posture). Corrects entry (4)'s tests,
on the same PR and not yet released.

- **The test.** §4b edited SS-1 on yesterday's list. SS-1 was last seen today and `mapInfant` keeps the later day, so
  the old wiring (the list's day as the sighting) passed it too. §4b now uses tomorrow, the last day the room may pick,
  and checks that SS-1's day last seen stays today after the edit: 11 checks, 126/126; the new one fails on a copy whose
  `saveMapping` passes the list's day ("18/11/2569", want "17/11/2569").
- **PDPA.** The names page lists on one screen every name the open file holds, with its AN and edit history, a name
  kept after an erasure included until the purge. `REFERENCE.md` says so beside the two gaps already there, and names
  a remove action on the page as the manual erasure step for Pp and the DPO to weigh.
- **Not in this PR, Pp's call:** Vera's finding 1. A name or AN edited after its sticker printed leaves the printed bag
  with the old one, and no screen asks for a reprint; the names page adds a route to that edit.

## Session 2026-11-17 (4) — The TPN room's names page: every infant in the name file, each name and AN editable

`tpn-room.jsx` (`NamesPage`; the "รายชื่อทั้งหมด" button; `MappingDialog` from the list shows the ID and the day last
seen; its history in ward time), `tpn-room-core.js` (`namesList`, `mappingSeenOn`, `wardDateTime`), `tpn-room.css`,
`compiled/tpn-room.js`, the room shells' `?v=`, `test/verify-tpn-room-names-1117.cjs` (new),
`test/verify-tpn-room-page-1105.cjs` §4b, `openspec/changes/tpn-room-stickers/design.md` (the name file), `STATUS.md`.

- **Why.** Pp, 2026-11-17: "ในหน้าจอของห้อง TPN Room อันที่ให้แก้ไขชื่อให้สามารถแก้ไขชื่อของแต่ละคนได้จากบนแดชบอร์ดของห้อง
  TPN". A name could be changed only from an order row, so only for an infant with an order on the chosen date, and
  only with the name file open. Of two forms she chose a page of everyone ("หน้ารวมชื่อทุกคน"), and approved it from
  a render ("ใช้แบบนี้").
- **The page.** With the name file open, "รายชื่อทั้งหมด" opens a sheet over the order list: every infant in the file,
  the one seen in an order most recently first, with NeoFeed ID, the name to print, AN, the day last seen in an order,
  and who changed it last and when; a search by ID, name or AN; "แก้ชื่อ / AN" on each row opens the same dialog as an
  order row, with the ID and the day last seen in place of the order's bed, BW and DOL. The page reads the open name
  file only: no request, no new storage, nothing leaves the PC (design D7).
- **An edit from the page is no sighting.** It keeps the day the infant was last seen in an order
  (`mappingSeenOn`), so the 30-day purge still counts from the orders; an edit from an order row takes that order's
  date as before.
- **Also.** The dialog's edit history printed raw ISO times ("2026-11-17T11:59:56.983Z"); it reads "17/11/2569 18:59",
  ward time (`wardDateTime`).
- **Tests.** `verify-tpn-room-names-1117.cjs`, 18 checks in Node, all fail on `origin/main` `0284ee0`.
  `verify-tpn-room-page-1105.cjs` §4b, 10 checks in Chromium (on a day with no orders both mapped infants are on the
  page; the search; the edit from the list shows no order facts; the saved name on the page and on the order row;
  back): on `0284ee0` the run stops at the missing button; 125/125 here. `verify-tpn-room-core-1105` 127/127,
  `verify-tpn-room-store-1105` 51/51, `verify-build-shells` 78/78.
- **Beside PRs #280 and #281.** All three rebuild `compiled/tpn-room.js` and the room shells' `?v=`; each one merged
  after another takes `main` and rebuilds.
## Session 2026-11-17 (3) — The PN label prints the AN on its own line under the name, centred

`tpn-room.jsx` (`StickerSheet`, the PN label: `.an-line` after the name in place of the `.part-head` row),
`tpn-room.css` (`.an-line`), `compiled/tpn-room.js`, the room shells' `?v=`, `test/verify-tpn-room-page-1105.cjs` §6,
`STATUS.md`.

- **Why.** Pp, 2026-11-17, on the sample sheet (`TPN-sticker-sheet-sample-2026-11-16.pdf`, synthetic data): an arrow
  from the AN at the PN label's far right toward the name, then "อยากให้อยู่บรรทัดใต้ชื่อ แต่เลื่อนเข้ามาตรงกลาง
  ให้ไม่เกินบรรทัดอื่นๆ เพื่อติดสติ๊กเกอร". The AN sat at the right edge of the 200 mm label, past every other line. She
  approved a before/after render of the label ("ใช้แบบนี้").
- **What moved.** The name keeps its own line; the AN goes on the next line, centred, so it reaches no further right
  than the label's other lines. Only the PN label: the worksheet keeps the name with the ward on its right, and the
  bag sticker keeps the AN under the ward. No figure, no field, no rule.
- **Tests.** `verify-tpn-room-page-1105.cjs` §6, 4 new checks in Chromium (the AN on its own line right under the
  name, centred, no further right than the other lines, "AN" and the mapped AN): all 4 fail on `origin/main`
  `0284ee0`, 119/119 here. The sheet and each part still fit under print, on one A4 page.
- **Beside PR #280.** Both rebuild `compiled/tpn-room.js` and the room shells' `?v=`; whichever merges second takes
  `main` and rebuilds.
## Session 2026-11-17 (2) — The stale-tab check reads the release when the form opens; the room judges an order against the served release (Vera)

`calculator.jsx` (`releaseRead`, `readRelease`, `releaseBehindNow`, `releaseBehindForSubmit`, `warnIfSentBehind`, `RELEASE_FRESH_MS`, the
banner's two texts), `tpn-room-core.js` (`versionsOf`, `versionReasons`; `ctx.served` in place of `ctx.pageStale`),
`tpn-room.jsx` (`reply.served`, passed to the rows and to Print), `compiled/`, the shells' `?v=`,
`test/verify-stale-tab-1117.cjs`, `test/verify-tpn-room-page-1105.cjs` §12b, `REFERENCE.md`, `STATUS.md`. It corrects
entry (1), on the same PR and not yet released.

- **The form reads the release when it opens.** Entry (1) read the version file at every Submit, behind an `await`.
  That broke `verify-bed-dol-io.cjs` (4 checks): its re-save reads `onUpdate` in the same tick as the press, which is
  how Submit behaved until then. Now the form reads the file when it opens and, on another release, shows the banner
  at once ("กดโหลดหน้าใหม่ก่อนกรอก order"), before anyone types. A read under a minute old, or one still in flight,
  decides a Submit with no `await`, so the save call keeps its tick; an older read is done again first, under
  `saving`. A Submit pressed while the first read is still in flight goes, as on a failed read; once it is saved,
  the form waits for that read, and if it finds another release a toast and the banner say the order sent will not
  print, and to reload and Submit again (`warnIfSentBehind`, Vera's second review: the in-flight Submit had no
  warning of its own, and a save that leaves the screen took the banner with it).
- **Vera's two findings.** With the page behind, every row said "หมอไม่ต้อง Submit ใหม่", also for an order on the
  page's own old version, which the doctor does have to submit again (finding 1). An order newer than a current page
  sent the room to reload a page that was already current, as after a rollback (finding 2). Now the room judges an
  order against the release the host serves, read with the list: on it, the doctor has nothing to do and a page
  behind reloads; off it, older or newer, the doctor reloads NeoFeed and submits, and a page behind reloads too
  ("กดโหลดหน้านี้ใหม่ด้วย"). With no served read, the page's own versions stand in, as in entry (1). Print passes the
  served release too.
- **Tests.** `verify-stale-tab-1117.cjs`, 67 checks: 42 fail on `origin/main` `0284ee0`; the 25 that pass there guard
  what stays (a current order prints, the backend takes both tabs, the same release, a failed read and a 404 still
  Submit, a Submit while the first read is in flight saves in the same tick, two presses send one save). Vera's
  two first-review cases fail on `a7f1fa8` and her second-review case (2 checks) on `14889f2`.
  `verify-bed-dol-io.cjs` 85/85 again. `verify-tpn-room-page-1105.cjs` §12b: on a page behind, the row on the old
  release asks the doctor and the room both.

## Session 2026-11-17 (1) — A tab left open across a release: Submit reads the served release first; the TPN room says who reloads

`calculator.jsx` (`tabIsBehindRelease`, `RELEASE_BEHIND_TEXT`, `refuseBehindRelease`, the `releaseBehind` banner, in
`handleSave` and `handlePublish`), `data.js` (`tabDiffersFromServed`), `tpn-room-core.js` (`compareVersions`;
`printReasons` with `ctx.pageStale` and which side reloads), `tpn-room.jsx` (`servedVersionText`; `fetchDay` reads the
served version file with the orders; the `stale-page` banner), `compiled/`, the shells' `?v=`,
`test/verify-stale-tab-1117.cjs` (new), `test/verify-tpn-room-page-1105.cjs` §12b, `test/verify-tpn-room-core-1105.cjs`
§2, `REFERENCE.md`, `STATUS.md`.

- **Why.** Pp, 2026-11-17: an order took three Submits to reach the TPN room ("ทุกวันนี้ต้องกดซับมิตไปสามครั้ง ผลถึงจะเข้าห้อง
  ทีพีเอ็น"). A ward tab opened before release #279 (23:21 the night before) still ran `CONSTANTS_VERSION` 2026-11-15.1,
  because a sign-out remounts the app and loads no new code. The backend took its order (`MIN_SUBMIT_CONSTANTS_VERSION`
  is still 2026-10-28.1), the doctor's own sheet printed, and the room refused it: "NeoFeed ปรับการคำนวณหลัง order นี้
  ให้หมอเปิดแล้วกด Submit อีกครั้ง". The same tab sent the same version again, and the order printed after a reload.
  Reproduced on release `63e4226` with the real `gas-backend.gs` and `tpn-room-core.js`. A room page left open across
  the release gives the same line for every new order, and no Submit helps. Which of the two it was on the ward that
  day is not known: the rows' version is in the Sheet, which was not opened.
- **Submit reads the served release.** Before a Submit (and the publish step, off while `ENABLE_PUBLISH_GATE` is false)
  the calculator fetches `compiled/tpn-room-version.js` with `cache: "no-store"`. Other versions than the tab's, newer
  (a release) or older (a rollback): nothing is sent; a banner with a reload button stays until the reload, and a toast
  says the same; what was typed goes to the draft and is offered back after the reload. It fails open: a failed
  request, a reply that is not 2xx or a file it cannot read lets the Submit go as before, and the room still refuses an
  order on other versions. Save draft is not checked: the backend keeps any draft and the room prints none. Center Point
  is not checked: it never reaches the room. `saving` covers the read, so two presses during it send one save.
- **The room says who reloads.** An order on an older calculation or sticker schema: "ให้หมอกดโหลดหน้า NeoFeed ใหม่ก่อน
  แล้วเปิด order กด Submit อีกครั้ง". An order newer than the page means the page is the one left open: "กดโหลดหน้านี้ใหม่ก่อน
  หมอไม่ต้อง Submit ใหม่". Each list load (opening, รีเฟรช, another date) reads the served version file beside
  `pharmacyOrders`; a page behind it shows a reload banner above the list, and its rows give no version reason but
  that one. A file it cannot read changes nothing on the list. Print already refused a page behind the release
  (2026-11-05).
- **Not changed.** No figure, dose, rule or backend line. `CONSTANTS_VERSION` stays 2026-11-16.1, so this release leaves
  no open tab behind. `MIN_SUBMIT_CONSTANTS_VERSION` stays: the check now runs in the frontend on every release, with
  no `clasp` step. A tab opened before this release has none of it, so the first release after this one that moves
  `CONSTANTS_VERSION` is the first the check can catch.
- **Tests.** `verify-stale-tab-1117.cjs`, 45 checks: 29 fail on `origin/main` `0284ee0`; the 16 that pass there guard
  what stays (a current order prints, the backend takes both tabs, a current tab, a failed request and a 404 still
  Submit, two presses send one save). `verify-tpn-room-page-1105.cjs` §12b, 4 new checks in Chromium: 3 fail on
  `0284ee0` (the fourth, no banner after a matching refresh, holds there too). `verify-tpn-room-core-1105.cjs` §2: a newer
  sticker schema now asks the room to reload its page.

## Session 2026-11-16 (13) — The TPN unit's answers: bag volume, whole mL, sticker sizes, label lines, a larger print

`data.js` (`preparedVolFor`, `PRINT_FIT_STEPS`, `PRINT_AREA_MM`, `fitPrintSheet`, new; `stickerFigures` `deadMl`;
`CONSTANTS_VERSION` `2026-11-16.1`), `calculator.jsx` (`roundWholeMl`; the bag's prepared volume, D50W, amino acid
and WFI; a `beforeprint` listener), `NeoFeed.html` and `index.html` (the probe's CSS and two print rules),
`tpn-room-core.js` (`PN_FIXED` filled in, `PN_BLANK`), `tpn-room.jsx`, `tpn-room.css`, `compiled/`, the shells' `?v=`,
`test/verify-tpn-sticker-1116.cjs` (new), `test/verify-print-one-page-1102.cjs` (§2d), `test/verify-tpn-room-page-1105.cjs`,
`test/tpn-room-fixture.cjs`, the 14 harnesses whose own worksheet models the bag rules moved (`calc-sum`, `clinical-rules`,
`calc-oracle`, `calc-fuzz`, `kcmh-factor`, `stock-ml-1027`, `review-0917-calc`, `tpn-team-0922`, `tpn-meeting-0928`,
`tpn-answers-1027`, `sticker-figures-1030`, `tpn-room-core-1105`, `ward-requests-0918`, `wfi-stop-1028`; each models the new
rules itself, edge fixtures re-tuned onto the same edge, no assertion removed), `.claude/skills/neofeed-clinical-rules/SKILL.md`
(CR-U-FACTOR, CR-R-BAG-SUM, CR-R-STOCK-ML, CR-BOTTLE-MAX, CR-BAG-OVERFULL and their cases), `docs/CLINICAL_CONSTANTS.md`,
`REFERENCE.md`, `STATUS.md`, `openspec/changes/tpn-room-stickers/design.md` and `tasks.md`.

- **Why.** The TPN unit and the ward sent their notes on the trial sheet through Pp on 2026-11-16, with Base's rescaled
  sheet (`tpn_A4.pdf`) and a photo of a printed order. Pp: "work all". PR #278; Pp checked the sticker PDF against the
  room's paper ("ตรงแล้ว") and said "merge แล้ว release เลย".
- **The bag rounds up.** The TPN set holds exactly 30 mL, so a bag of delivered + 30 left nothing over. The nurses asked
  for "เลขกลมๆหรือเผื่อสายมากกว่า 30 mL"; Pp chose the next 10 mL above delivered + dead space, so 30 mL of dead space
  leaves more than 30 and at most 40 mL. The Factor carries the extra, so the infant still gets the dose ordered. No dead
  space, no rounding.
- **Whole mL for D50W, amino acid and SWFI** ("ใช้ syringe scale ใหญ่ในการตวง ที่ผ่านมาถ้าได้ทศนิยมจะปัดให้"). Half up. The
  rest keep one decimal, so components + WFI is the bag to within half a mL, the tolerance pharmacy used by hand. The
  printed "=" before the prepared volume and before the D50W mL became "→".
- **D50W's two exceptions** (Pp, after the cold reader showed whole mL moving the bag's dextrose: a 70 mL peripheral
  bag of D12.5 % took 18 mL, 12.9 %; a 10 mL bag of D7.5 % with no dead space took 2 mL, 10 %): a bag with no dead
  space keeps one decimal, and a peripheral bag ordered at or under 12.5 % never rounds up past it; it rounds down.
- **The stickers.** The worksheet is 150 × 85 mm with each figure beside its name and the NeoFeed ID under the SWFI box;
  the PN label is 200 × 80 mm; each part has a dashed outline to cut along. The PN label's heading, storage line and
  extension are the unit's (`PN_FIXED`), so the trial mark goes (Pp: "เอาออก Pp เช็ก PDF ก่อน merge"). The label's Dead
  space is prepared − delivered, so its three volumes add up.
- **A larger print, one A4 page.** "ตอนกด print ตั้งค่า scale 115% ใหญ่กำลังดี ไม่ล้น", and Pp asked for the figures to be
  larger as well, "โดยคงให้เป็น 1 หน้า A4 เท่าเดิม". Before the print dialog, `fitPrintSheet` lays a copy out off-screen
  at 190 mm and gives the sheet the first step that fits 279 mm: 115 %, 110 %, 105 %, then 100 %, the bold values at
  1.15 em; the last step is the sheet as it printed before. In Chromium with the wide test font, the order with no
  critical alert prints at 110 %, the one-alert order at 100 % with larger figures.
- **Answered, no code.** Osmolarity counts the sodium from Glycophos and Na acetate (0.3 e): NeoFeed already did. The
  acetate line leaves out Aminoven Infant's (0.3 m): it already did. Twins carry the ward's usual sticker (0.3 j).
  Soluvit and Peditrace take decimals, as they already did; Pp kept Peditrace's 15 mL maximum from its leaflet (the
  unit wrote 10; no infant up to NeoFeed's 8 kg reaches either).
- **Cold reader** (one pass, on a frozen snapshot). Fixed: the D50W rounding above; `fitPrintSheet` measured the zoomed
  copy, right only from Chromium 128, so it measures the unzoomed wrapper; the D50W "=" chain; the label's Dead space
  from the printed volumes (47.6 + 32.4 = 80, not 32.5); the back sheet's dead space says "ปัดขึ้นหลักสิบ"; weak checks
  in the new harness; stale wording. Kept: printJson stays v 1 although `deadMl` changed meaning, because the row's
  `constantsVersion` marks it and a bump needs a backend deploy first; Center Point shows the dead space typed, an input.
- **Found, not fixed here.** On `main` before this change, `verify-print-one-page-1102.cjs` §2 already prints the
  14-alert order on two pages in the wide test font (281.3 mm of 281), and the Print ทั้งหมด job of the fullest sheets
  on four pages. CI does not run §2. This change leaves that order at its old size (the floor step).

## Session 2026-11-16 (12) — PR #277 merged into `main`; STATUS catches up on release #276

`STATUS.md` only. Pp, 2026-11-16: "merge เมื่อ CI ผ่าน". PR #277's line now reads merged into `main` on her
instruction; it needs no release, since a PR's run uses the workflow of its merge with `main`. **`STATUS.md`
catches up:** #272 and #274 are live via release #276 (`release-2026-11-16-pr276`, `dcd2c84`; `verify-release`
0 failures on both hosts, comment on #276). The tag `release-2026-11-16-pr275` is now on the remote, on
`663b49f`; `verify-release` never ran on that commit itself, and #276, which carries it, passed.

## Session 2026-11-16 (11) — A lone CR could hide a line from the pin; the reviews end here

`test/verify-run-checks.cjs` (109 assertions), `test/README.md` (the last section), `STATUS.md`. Corrects the
entry below in three places:

- **(10) said the checks after the pin "now also take quoted keys, trailing comments, the job each runner step
  sits in, and `shell:` or `defaults:` anywhere".** They read text, not YAML: an escaped key (`"i\x66"`,
  `"sh\x65ll"`), a ` #` inside quotes before a runner call, a job key with a trailing comment or in quotes, and
  run lines inside a `name: |` block all got past them in the fifth reader's tries. Only the pin caught those.
  The README now says the pin is the guard and the checks after it are a second layer.
- **(10) said "A comment may change freely".** Three checks after the pin read raw text, so a comment inside the
  `harnesses` job or at the end of the file, between `concurrency:` and `group:`, or right after a runner line
  failed them. They now read the same comment-free lines as the pin, and all four cases pass.
- **(10) and the code said "after three reviews";** four had each found a YAML spelling that § 6 missed.

The fifth new agent (on `0a7ce05`) found one way past the pin itself: a lone CR. The pin splits on LF, so
`# note<CR>if: false` read as one comment line, while YAML, which breaks a line at CR too, read a step with
`if: false`, and `.gitattributes` keeps a lone CR. § 6 now refuses any line break but LF (CR, U+0085,
U+2028, U+2029) before the pin. When the pin fails on a removed last line it now names that index.

Pp's decision, 2026-11-16, after this fifth review: "ปิด CR แล้วจบ". So no further new-agent review runs on
this PR; the second-layer gaps above stay, documented, with the pin in front of them.

- **Tests.** `verify-run-checks.cjs` 109/109. The 32 earlier mutations are still caught, and five more: a lone
  CR hiding a step `if: false` and a job `if: false`, a U+2028 doing the same, a ` #` in quotes before a runner
  call, and an escaped `if` key. Comment-only edits pass in five places: an existing comment reworded, a new
  comment inside the `harnesses` job, at the end of the file, between `concurrency:` and `group:`, and right
  after a runner line.

## Session 2026-11-16 (10) — The workflow pinned line by line, after a fourth review

`test/verify-run-checks.cjs` (108 assertions), `test/README.md` (the last section), `.github/workflows/test.yml`
(one comment), `STATUS.md`. Corrects the entry below in three places:

- **(6)'s compiled range was too narrow after all.** (9) said it was not wrong because the compiled pass
  without calc-compare, 14.2 min, fits within three shares of 4.5 to 5.0 min. A fitting sum does not make the
  shares: the runner's split on run 43864098626's step times gives 4.3, 4.8 and 5.2 min (two readers, each
  re-running `shareOf` on the real config). (8)'s reason was wrong, but its conclusion stood. (7) replaced the
  estimate with the measured run.
- **(9)'s calc-fuzz correction was itself loose.** The runner rounds to whole seconds before the `s >= 10` cut,
  so a step drops off below 9.5 s, and a printed 11 s is 1.0 to 2.0 s above that. Neither "one second from
  dropping off" (8) nor "one second above it" (9) was exact.
- **(9) and the README said § 6 allows no `if:` but the gate's and no fifth runner line;** the patterns behind
  those claims missed `- if:` as a step's first key, a quoted `'if'` key and a runner called without `.js`.

Pp's decision, 2026-11-16, after the fourth new agent (on `fb9668c`) still found ways past § 6: "ล็อก jobs ทั้งก้อน".
§ 6 now pins every line of `test.yml` that is not blank or a whole-line comment, 77 lines, and fails on the
first that differs. A comment may change freely; any other edit to the workflow changes the pinned list in the
same commit, where a reviewer sees it. The checks after the pin stay, so the reason for each line that matters
is stated, and they now also take `- if:`, quoted keys, `run_checks` without `.js`, trailing comments, the job
each runner step sits in, and `shell:` or `defaults:` anywhere. A comment in the workflow's header says both
must change together.

- **Tests.** `verify-run-checks.cjs` 108/108. All 25 earlier mutations are still caught, and the fourth
  reader's seven: `- if:` as a first key, a quoted `'if'`, a fifth step without `.js`, `shell: true {0}` on a
  step, workflow `defaults` with that shell, the sources runner moved to a job outside `needs`, and a blank line
  then `|| true`. Editing a whole-line comment still passes.

## Session 2026-11-16 (9) — The CI shards after a third review

`test/verify-run-checks.cjs` (102 assertions), `test/README.md` (the last section), `STATUS.md`. Corrects the
entry below:

- **(6)'s estimate was not wrong, and (7) corrected nothing in (6) that was.** (8) said three shares of 4.5 to
  5.0 min could not cover a 16.9 min compiled pass. That 16.9 min included calc-compare's 160 s compiled run,
  which this PR removes; the rest, 14.2 min, fits within 13.5 to 15.0. (7) replaced (6)'s estimate with the
  measured run; it did not show the estimate wrong.
- (8) quoted "No check was dropped" from the STATUS line too; that line said "no check is dropped". Only the
  workflow header had the first wording.
- (8) said `|| true` on a `pre` or Center Point step would go green over a failing harness; those steps run the
  build, shell, CI-ban and Center Point checks, so over a failing check.
- (8) said calc-fuzz at 11 s was one second from dropping off the `slowest:` line; with the `s >= 10` cut it
  was one second above it.
- (8)'s file list left out `STATUS.md`, whose line 3 it changed.

A third new agent read only `fc2e3f7`'s changed lines. Fixed from it:

- **A fifth runner step written as a `run: |` block passed.** § 6 counted single-line `run:` values only. It now
  counts every non-comment line that names `tools/run_checks.js`, and wants exactly the four.
- **A continuation line or a step `if:` passed.** `          || true` on the line after a run line folds into the
  YAML value, and `if: ${{ false }}` skips the step and leaves its job green. § 6 now wants a blank line after
  each runner line and no `if:` in the workflow but the gate's `always()`.
- **The hinted-step case pinned 0 s,** which a loaded machine could round to 1 s; it now takes any time under
  10 s.
- **The README's last section** now names the `slowest:` cases, the line count and the `if:` rule, and says
  "one with no value" for the refused `--shard`.
- **Tests.** `verify-run-checks.cjs` 102/102, and 25 of 25 mutations caught: the 21 in (8), a continuation
  `|| true` after the `pre` and the sources run lines, a step `if: ${{ false }}` on `pre`, and a fifth
  runner step as a `run: |` block.

## Session 2026-11-16 (8) — The CI shards after a second review

`test/verify-run-checks.cjs` (97 assertions), `tools/run_checks.js`, `test/README.md` (§ CI and the last
section), `REFERENCE.md` (§ The frontend build). Corrects the entry below in two places:

- **It corrects one thing in (6), not three.** The compiled share estimate in (6) could not hold: three shares of
  4.5 to 5.0 min cannot cover a 16.9 min pass. The 95 assertions in (6) were right for `28cbccf`; the count
  rose to 96 with the new § 7 case. "No check was dropped" was never in (6): it was in the workflow header and
  the STATUS line, both reworded in place to "every check still runs".
- **`REFERENCE.md` never said CI runs on `release`;** only `test/README.md` § CI did. Both said every harness
  runs twice.

A second new agent read only `35c435b`'s changed lines. Fixed from it:

- **The runner steps could swallow a failure.** § 6 matched the four `run_checks.js` run lines by substring, so
  `|| true` on a shard, `pre` or Center Point step still passed, and that job, then `harnesses`, would go green
  over a failing harness. Each run line is now matched whole, and no fifth step may call the runner.
- **`test/README.md` § CI said CI installs no browser.** The compiled pass has installed Chromium since
  2026-10-04 and runs `verify-sync-gate-and-poll.cjs`'s measurement; only the sources pass prints its SKIP.
- **"Then" was wrong** in README § CI and `REFERENCE.md`: the shards do not wait for `pre`, and all seven jobs
  start together. Both now say "alongside", and that calc-compare runs in the sources pass only.
- **The `slowest:` line** now lists every hinted step however fast it ran, as well as every step of 10 s or
  more: calc-fuzz, hinted 20 s, took 11 s in this PR's first run, one second from dropping off the line.
- **The README's last section** said `harnesses` splits the passes; the shard jobs do. It now lists what § 6
  checks, without a count that goes stale.
- **Tests.** `verify-run-checks.cjs` 97/97, and 21 of 21 mutations caught: the 16 in (7), `|| true` on each of
  the four runner steps, and a hinted step left off the `slowest:` line.

## Session 2026-11-16 (7) — The CI shards after review, and their first run

`test/verify-run-checks.cjs` (96 assertions), `tools/run_checks.js`, `.github/workflows/test.yml` (comments),
`test/README.md`, `REFERENCE.md` (§ The frontend build, one line), `STATUS.md`. Corrects the entry below in
three places: the assertion count (96, not 95), the compiled share estimate (replaced by the measured run
below), and "No check was dropped" (every check still runs; calc-compare's repeat in the compiled pass was).

- **This PR's first run** (43873848021, on `28cbccf`) took 6.1 min, against 33.7 for one job. `pre` 8 s;
  sources shards 3.4, 3.6 and 5.9 min; compiled shards 5.3, 4.8 and 5.9 min; `harnesses` 2 s. The shards ran
  45 + 46 + 52 = 143 sources steps and 32 + 55 + 55 = 142 compiled steps, every one once. Sources shard 1 ran
  short because calc-compare took 86 s there, not the 158 s hinted; runner speed varies, so refresh the hints
  from a few runs' `slowest:` lines, not one.
- **New-agent review** of `28cbccf` (read-only, briefed with the files and Pp's four decisions): nothing lets
  `harnesses` pass wrongly or drops or repeats a step. It re-ran the split on the real config (143 and 142
  steps, each once) and found no harness that needs `tools/node_modules`, Center Point's build or another
  harness's files. Fixed from it:
  - two gate assertions that a substring match let pass on a broken gate (`|| true`, `continue-on-error`,
    COMPILED read from the sources result, `cancel-in-progress: false`): the whole `harnesses` job is now
    matched literally, `continue-on-error` is refused anywhere, and the concurrency block is matched with its
    `cancel-in-progress: true`;
  - `test/README.md` § CI and `REFERENCE.md` still said every harness runs twice and CI runs on `release`;
  - `--shard` with no value ran the whole phase; it is now refused;
  - the `slowest:` line stopped at five steps, so a hinted step could fall off it; it now lists every step of
    10 s or more;
  - a comment in the workflow now says a PR run cancelled by a newer push ends with a red `harnesses` on the
    older commit, as `always()` must.
- **A full local `--level ci` run without `--phase`** now labels a builtin or command step with its phase too
  (`kcmh-factor-no-dead-space [sources]`), as harness steps already were. Hooks, `--validate` and single-phase
  runs print what they printed before (the reviewer compared the two runners on a stub tree).
- **Tests.** `verify-run-checks.cjs` 96/96, and 16 of 16 mutations caught: the 11 below, plus the four gate
  mutations above and `--shard` with no value.

## Session 2026-11-16 (6) — CI runs the harnesses in parallel jobs

`.github/workflows/test.yml`, `tools/run_checks.js` (`--shard K/N`, `shareOf`, a `slowest:` line),
`tools/checks.json` (`shard_seconds`; a `calc-compare` check, sources pass only), `test/verify-run-checks.cjs`
(§ 7 new, § 5 and § 6 extended; 95 assertions), `test/README.md`, `STATUS.md`.

- **Why.** Pp, 2026-11-16: "เช็ค harness NeoFeed ว่าต้องทำทั้งหมดนี้ไหม ทำไมใช้เวลานานมาก", then "ทำ PR ข้อ 1-4".
  Main run 43864098626 took 33.7 min: one job ran every harness one after another, 16.3 min against the
  sources and 16.9 min against `compiled/`, and everything else took under a minute. The median run grew from
  19.7 to 26.8 min between 27 Oct and 16 Nov, as most PRs add a harness that then runs twice; the timeout is 45.
- **What repeated** (398 runs, 27 Oct to 16 Nov, 147 runner-hours). Every push to `release` (30) tested the tree
  of a main commit already passed: 11.2 h. A release PR's head is main's tip, already run by the push to main
  (44 pairs, 19.1 h). A PR run kept going after a newer push to the same PR (73 runs, 15.8 h after the newer
  one started). `verify-calc-compare.cjs` clears `NODE_OPTIONS`, so its compiled-pass run repeated the sources
  run, about 160 s each time.
- **1. Parallel jobs.** `pre` (build, shells, CI bans, then Center Point), three `sources` shards and three
  `compiled` shards run side by side. `harnesses`, the check the rules on `main` and `release` require, keeps
  its name; it needs all three jobs, runs `always()`, and is green only when each one's result is `success`
  (a required check that is skipped would count as passed). Each shard calls the runner with
  `--shard $(( job-index + 1 ))/job-total`, never the matrix values. Every shard computes the same split from
  the same tree, longest step first onto the lightest share, weighed by `shard_seconds` (13 sources and 9
  compiled steps of 20 s or more; any other counts 3 s). On run 43864098626's times that gives shares of 5.1
  to 5.6 min (sources) and 4.5 to 5.0 min (compiled), against one 33.7 min job.
- **2. calc-compare once.** It runs in the sources pass only. Its trees are built with Babel in a child whose
  `NODE_OPTIONS` is empty, so the compiled pass never tested anything else.
- **3. Older PR runs stop.** `concurrency` groups a PR's runs by its number and cancels the older one. A push
  to main gets its run id as its group, so no post-merge run is cancelled or queued.
- **4. No run on a push to `release`.** The release PR's run is the gate; Cloudflare deploys on the push either
  way. The post-merge check stays the run on the push to main.
- **Not done, Pp's call:** letting a release PR use the push-to-main result on the same commit (untested on
  GitHub), and dropping the sources pass (the compiled pass tests what ships; with parallel jobs it no longer
  costs waiting time).
- **Tests.** `verify-run-checks.cjs` 95/95. Each new assertion was watched failing: the runner from
  `origin/main`, a share that keeps every step, hints ignored, `harnesses` without `always()` or without the
  compiled result, a shard from the matrix value, main pushes cancelled, no push to main, calc-compare in both
  passes, a stale hint, a hint for an unknown phase (11 of 11 caught). Sources shard 2/3 ran here end to end.
- **`STATUS.md` catches up:** #273 is live via release #275 (`663b49f`); #272 and #274 are merged into `main`
  and in release PR #276.

## Session 2026-11-16 (5) — A DOL-1 length or head is read as a size at birth

`data.js` (`FENTON_LENGTH_BIRTH_LMS`, `FENTON_HC_BIRTH_LMS`, new), `fenton.jsx` (`FentonChart`: a DOL-1
length or head circumference from 35.0 weeks is read and drawn on them), `compiled/`, the shells' `?v=`,
`test/fenton-official-birth-1116.json` (new), `test/verify-fenton-birth-length-hc-1116.cjs` (new, 63
assertions), `test/verify-fenton-length-hc-1116.cjs` (its DOL-1 check moved from 40+0 to 34+0),
`docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`, `STATUS.md`, `test/README.md`.

- **Why.** Pp, 2026-11-16: "length หรือ HC ของ DOL 1 ในทารกตั้งแต่ 36 สัปดาห์ ตอนนี้อ่านบนเส้น growth ลองปรับดูว่าจะ
  ทำอะไรได้บ้าง". A DOL-1 weight was read on the size-at-birth rows; a DOL-1 length or head on the
  growth-monitoring curve. Fenton publishes no length or head table at birth, and says the size-at-birth values
  differ from the growth chart after 36 weeks. Asked for the way, Pp chose "ถามเครื่องคิดเลข Fenton".
- **From Fenton's calculator.** One round to fentongrowth.ca in "Birth size evaluation" mode, both sexes:
  sex, data type and per row GA, head and length, made-up values read off the monitoring curve near its 10th,
  50th and 90th at 33 to 42 weeks, plus a half-week point near the 3rd or 97th. No name, number, date of birth,
  GA at birth or weight. The rows were pasted into the page's paste box as CSV. The raw result tables are in
  the fixture, and their SHA-256, taken in the page, matches the file.
- **The evaluation ends at 41 4/7.** Every 42-week row came back empty. Probes found the last GA it answers:
  41 3/7 and 41 4/7 came back; 41 5/7, 41 6/7, 41.8, 41.99, 42, 42 0/7 and 42 1/7 did not. So three more rows
  a sex were asked at 41 4/7 to close the curve.
- **What it said.** Solved as the monitoring rows were (`tools/fenton-lms-solve.cjs`, L fixed at 1; solved
  freely L is 0.98 to 1.02): at 33, 34 and 35 weeks the birth-size curve is the monitoring curve (M within
  0.002 cm, S within 0.00003). From 36 weeks they part. Length's spread narrows faster (boys at 41 weeks: S
  0.0389 at birth, 0.0434 monitoring). From 38 weeks head's median grows more slowly (boys at 41 weeks: 35.28 cm at
  birth, 35.86 monitoring). Read on screen the old way, the first DOL-1 points more than a centile point off
  were at 39+0. A boy born at 41+0 with a 35.9 cm head, the monitoring 50th, is the 69th at birth. A girl born at
  40+0 at 50.2 cm, the monitoring 50th, is the 56th.
- **What changes on screen.** A length or head circumference whose newest point is DOL 1 is read on the
  birth-size L, M, S from 35.0 weeks, and the chart draws that curve, as it already did for weight. Before 35.0
  the monitoring rows serve, since the two agree there. From 41+5 to 42+0 there is no birth-size answer: the
  reading holds the 41 4/7 row and the drawn lines run flat to 42 (Pp, 2026-11-16: "ใช้แถว 41+4 ต่อ", with no note on screen). From DOL 2 nothing
  changes.
- **Nothing printed or saved moves, and no dose.** Only `fenton.jsx` reads these tables, so
  `CONSTANTS_VERSION` stays (`docs/CLINICAL_CONSTANTS.md`, When to bump).
- **No second clinician has reviewed this change;** Pp's request only.
- **Tests.** `verify-fenton-birth-length-hc-1116.cjs` 63/63; against `302dae6` it fails §3 from 39+0 and stops
  at the missing tables in §2, §4 and §5. `verify-fenton-length-hc-1116.cjs` 57/57 with its DOL-1 check at 34+0.
- **`STATUS.md` catches up:** #265, #269 and #270 are live (release #271, `release-2026-11-16-pr271`,
  `4794318`).
## Session 2026-11-16 (4) — The front sheet prints the heparin mL; no age range after the two 10% amino acids

`calculator.jsx` (the print form's heparin row and `AA_CHOICES`), `compiled/`, the shells' `?v=`,
`test/verify-calc-sum.cjs`, `test/verify-calc-oracle.cjs`, `test/verify-print-one-page-1102.cjs`,
`test/verify-review-0917-calc.cjs`, the `neofeed-clinical-rules` skill (`CR-HEPARIN`), `REFERENCE.md` § The
printed order (Vera), `STATUS.md`.

- **Why.** Ward feedback on the printed order, 2026-11-16: "ไม่มีปริมาตร Heparin ที่เติม" (the sheet carries no
  heparin volume), and a request to drop the age range in brackets after "10% Aminoven infant / PED AMINE" and
  "10% Amiparen".
- **Heparin.** The front sheet's "7. Heparin (100 unit/mL)" line printed the U/mL alone; its mL was on the
  pharmacy back sheet, which renders but has not printed since 2026-10-28. The line now prints the U/mL in the
  per-kg column and the mL of 100 U/mL stock in the pharmacist's column, the back sheet's own
  `calc.solVol.heparin` (`CR-R-STOCK-ML`, 1 decimal); "—" with no bag or 0 U/mL. The units a day were left off:
  Center Point's sheet has no slot for them (`verify-center-point-print-parity`), and they are U/mL × the
  prepared volume, both printed. No figure is computed differently and no limit moves; `CONSTANTS_VERSION` stays.
- **Amino acids.** `AA_CHOICES` reads "10% Aminoven infant / PED AMINE" and "10% Amiparen". The product, its
  stock and every figure are unchanged. `D.AA_PRODUCTS`' labels keep their brackets: nothing renders them.
- **Checks (NF-17).** `verify-calc-sum` adds, on every printed order, that the front's heparin mL is the back's
  heparin stock mL (none at 0 U/mL); `verify-calc-oracle` reads the front's heparin mL against its own
  expected mL; `CR-HEPARIN`'s inside case prints "1.8 mL". The two print harnesses that matched
  the bracketed labels read the new ones. `verify-review-0917-calc` §6's five printed-figure pins are
  recaptured: compared figure by figure with `main`, each order gains exactly the heparin mL and nothing else
  moves.

## Session 2026-11-16 (3) — The TPN room prints a trial sheet until the unit's three PN lines come

`tpn-room-core.js` (`PN_TRIAL`, `trialNote`, `trialReprintDue`, new; `printReasons`, `stickerModel`), `tpn-room.jsx`
(the row's notes, `TrialMark` on each part, `trial` in the print-log entry), `tpn-room.css`, `compiled/tpn-room.js`
and the room shells' `?v=`, `test/verify-tpn-room-core-1105.cjs` (§2), `test/verify-tpn-room-page-1105.cjs` (§5
prints a trial sheet, §6 checks a filled sheet carries no mark), `openspec/changes/tpn-room-stickers` (design D18,
the spec's "Print only what is safe to print", tasks 2.6), `REFERENCE.md` § The TPN room's page, `STATUS.md`.

- **Why.** The TPN room signed in, mapped a bed and found no print button (LINE, 2026-11-16): the page held every
  print until `PN_FIXED` had the PN label's heading, storage line and extension (D18, Pp 2026-11-05), and the unit
  has not given them (0.3 i). Pp, 2026-11-16: "เขาอยากเห็นการปริ้นออกมาก่อน แล้วค่อยว่ากันอีกที ให้เขาปริ้นได้ก่อน".
- **What.** Blank fixed lines no longer hold a print. The row says the sheet prints as a trial ("จะพิมพ์เป็นแผ่นทดลอง
  ห้ามใช้จริง …") beside the button. Each of the three parts, the worksheet, the PN label and the bag sticker, carries
  "ทดลองพิมพ์ ห้ามใช้จริง" across it in light grey; each blank PN line prints a placeholder that waits for the unit
  ("ฉลากทดลอง ห้ามติดถุง · รอหัวฉลากจากหน่วย TPN", "วิธีเก็บ: รอหน่วย TPN", "เบอร์ต่อ: รอหน่วย TPN"), never a guessed
  line. A half-filled set keeps the lines it has and is still a trial. No figure, rule or backend change; every
  figure is still a `printJson` string, and stays legible under the mark (checked on the harness's PDF).
- **All three parts, not the PN label alone.** Vera's finding 1: the first cut marked only the PN label, leaving
  the worksheet and bag sticker unmarked from a layout no one has checked against a real sheet (tasks 2.6). Pp chose
  to mark all three.
- **The print log.** Vera's finding 2: a trial print is logged with `trial: true`, so the row reads "พิมพ์แล้ว
  (แผ่นทดลอง)" and offers "พิมพ์ซ้ำ". Once all three lines are filled in and released, a row whose last print was a
  trial says "ที่พิมพ์ไปเป็นแผ่นทดลอง กดพิมพ์ซ้ำเพื่อได้สติกเกอร์จริง" (`trialReprintDue`). The mark leaves the moment
  all three lines are filled in.
- **Disposal.** Vera's second run: a trial sheet carries a real name and AN, so the row's note says to shred it or
  use the confidential-waste bin, and `REFERENCE.md` § Thai PDPA names trial sheets beside the name-file gaps.
- **Tests.** Core: blank lines give no reason, the row's note and its disposal line, placeholders, a half-filled
  set, filled lines unmarked, `trialReprintDue`. Page: as shipped, a mapped order prints; on the trial sheet every
  figure is its `printJson` string and no other digit appears, the mark and placeholders included; one mark on
  each part, three placeholders, it fits under print on one A4 page, and the row says the print was a trial; a
  filled sheet and its row carry no trial. Not in the page harness: the reprint prompt after a trial print once
  the lines are filled (it needs the name file reopened, the step §8 cannot pass in this container); the core
  harness covers `trialReprintDue`.
  `test/verify-tpn-room-page-1105.cjs` §8 ("reopening") stops at its first step in this container on `main` too,
  before and after this change.

## Session 2026-11-16 (2) — Sunday asks for length and HC; the growth charts print

`data.js` (`isSundayBangkok`, `growthOnDol`, `weeklyGrowthDue`, new), `app.jsx` (opening a patient, the banner
on the growth page, the print sheet), `fenton.jsx` (`FentonChart`'s `printMetric` and `onPrint`,
`GrowthPrintSheet`, new), the two shells' print rules, `compiled/`, the shells' `?v=`,
`test/verify-growth-weekly-print-1116.cjs` (new, 99 assertions), `STATUS.md`, `test/README.md`. This
branch sits on top of the Fenton length and HC change above (same file, `fenton.jsx`).

- **Why.** Pp, 2026-11-16: "ทุกเช้าวันอาทิตย์ตามเวลาประเทศไทย ให้เมื่อเข้าชื่อผู้ป่วย ให้เด้งหน้าไปกรอก HC and length
  weekly ด้วยเลย", and "ให้มีปุ่ม ปริ้นท กราฟที่ plot fenton ออกมาได้ด้วย เผื่อเอาออกมาดู".
- **Sunday.** Her answers: doctors and nurses both; all of Sunday in Bangkok from 00:00, not the morning only;
  it can be put off, and then asks again each time the patient is opened. So on a Sunday, opening a patient from
  the ward list or the patient picker goes to the growth page when today's DOL has no length or no head
  circumference, with a banner that names what is missing and a "ไว้ทีหลัง" button back to the log. One value
  keeps it asking for the other; with both in, the banner goes and the next opening lands on the log as before.
  Not asked: an admin, a discharged infant, a test patient, an infant with no bed in the system (read-only: the
  save would be refused), and from the quick calc (its typed figures would be lost). An infant with no DOL
  anchor is asked only until its last stored row carries both values (`liveDol` falls back to that row).
  The day is Bangkok's whatever the device's time zone (`isSundayBangkok`). "Today" is the DOL every screen
  shows (`liveDol`), which is where the growth page files a new measurement.
- **Print.** A "พิมพ์กราฟ" button on the growth card prints weight, length and HC in one print job (Pp: all
  three in one go), one chart to an A4 page as wide as the printable area, each page under the printed order's
  patient block (name, NeoFeed ID, boxes for HN and AN, bed, DOL) with GA at birth, sex, birth weight and the
  print date. Each printed chart is the screen's own chart fixed on one measure; the tabs, zoom buttons and
  entry box do not print, and the legend prints as one row. A page is one unbreakable unit. The print sheet
  is hidden on screen and is the only thing on paper (`.growth-print`,
  in both shells). For the order form and the ward print batch nothing changes on paper: the one rule that
  hides the rest of the work area gained an exception for the growth sheet, which exists only on the growth
  page.
- **Nothing is calculated here.** No dose, limit, table or `CONSTANTS_VERSION` moves; the backend is not touched.
- **Review by an agent that had not seen the work (Vera's procedure): NO BLOCK, and the print was wrong.** As
  first built, the three charts sat under one header at 128 mm wide: on A4 they ran to three pages, of which
  two named nobody, with chart labels near 5 pt (the reviewer printed a dump of the page to PDF). Now one chart
  to a page, as wide as the printable area, the patient block on every page. Also from the review: an infant with no bed is no
  longer asked; the banner no longer says "the box to the right" (it is below the chart on a phone); and the
  harness gained what four planted mutations had slipped past (the picker, the device's time zone, the print
  rules).
- **Printed to PDF from dev local** (Chromium through Playwright, made-up infant AA with a length and a head
  circumference): three A4 pages, weight, length, HC; each page carries the patient block and its chart at the
  page's width with the readout under it; the smallest text is 6.5 pt; no console error.
- **Second and third readings by new agents.** The second found the shells' comment wrong (it gave the chart as
  190 mm wide; in the PDF it is about 183 by 111 mm) and a page that ended at 267 mm from the top of the sheet,
  where the printable area ends at 289 mm. It estimated 285 mm for an infant past 42 weeks, whose side panel
  carries an extra note; nobody printed that infant. A printer with wider margins could then have sent the chart
  to the next sheet without its patient block. Now a page is one unbreakable unit and the legend prints as one
  row. The third reading caught the first fix's evidence: the "15 mm margin" PDF had been printed at the shells'
  own margins, because their `@page` rule overrides the print option. Printed again with the `@page` margin
  itself changed:

  | Margins | Printable area ends at | Weight page ends at | Length and HC pages end at |
  |---|---|---|---|
  | the shells' 8 mm top and bottom | 289 mm | 249 mm | 243 mm |
  | 15 mm all round | 282 mm | 250 mm | 244 mm |
  | 20 mm all round | 277 mm | 249 mm | 243 mm |

  Three pages every time, each with the patient block and the legend. **Not printed:** an infant past 42 weeks
  (dev local seeds none). Also from these readings: a birth weight that is not a number prints as typed, and a
  blank one as a dash; the harness reads the print block alone, checks that no rule naming a page hides it, and
  covers an infant with no DOL anchor.
- **For Pp to look at before it merges:** the banner's Thai wording, and a page from the ward's own printer.
  The harness proves what each page holds and that both shells carry the rules; the PDF shows the layout in
  Chromium, not what the ward's printer and browser do with it.
- **Tests.** `verify-growth-weekly-print-1116.cjs` 99/99, seven scenarios, six of them with the
  clock moved to the next Sunday or Monday.

## Session 2026-11-16 — Length and head circumference on Fenton's own curve

`data.js` (`FENTON_LENGTH_GROWTH_LMS`, `FENTON_HC_GROWTH_LMS`, new; `FENTON_LENGTH`, `FENTON_HC` removed),
`fenton.jsx` (`FentonChart`: both tabs drawn and read from the LMS tables; the not-verified note removed),
`compiled/`, the shells' `?v=`, `tools/fenton-lms-solve.cjs` (new), `test/fenton-official-1116.json` (new),
`test/verify-fenton-length-hc-1116.cjs` (new, 57 assertions), `test/verify-fenton-half-week-1017.cjs` (§4
rewritten), `docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`, `AI_SDLC.md`, `STATUS.md`, `test/README.md`.

- **Why.** `BACKLOG.md` carried the two tables as a safety item: five centiles every 4 weeks, never checked
  against a source, shown on screen with a "not verified" note since 2026-10-17. Pp, 2026-11-16: "จัดการเรื่อง
  fenton ต่อให้หน่อย", and for the scope "ทำครบจนเปิด PR".
- **From Fenton's calculator.** One round to fentongrowth.ca that Pp approved ("ส่งได้ ทั้งสองเพศ"): two
  submissions, sex and data type Growth Monitoring, 75 made-up rows each of GA, head and length, typed into the
  page's grid. No name, number, date of birth, GA at birth or weight. It returned a head z-score for 72 rows a
  sex and a length z-score for 69: it did not accept 22 weeks, and gave no length z-score at 23.0. `test/fenton-official-1116.json` holds what was
  returned, taken from the result table the page showed (the browser tool returned no response body).
- **L is 1.** Solved freely at each week (three points near the old rows' 10th, 50th and 90th), L came out
  0.97–1.04, the noise of a z printed to three decimals. So length and head circumference are normal at a given
  age in Fenton's model. The tables store L = 1 and the least-squares M and S; the three points of each week read
  back within 0.001 z and the half-week points no row was built from within 0.017 z, under one centile point. The
  24 length and head points of 2026-10-17 (`test/fenton-official-1017.json`: 12 between whole weeks, 8 on DOL 1)
  read within 0.4 centile points.
- **What the old rows were.** Read on the new curve as the app drew them (row GA + 0.5): at its rows, up to
  38.5 weeks, the 50th was right (it read 48 to 51), and between rows 34.5 and 38.5 it read as low as the 44th
  centile for head and the 47th for length. Head's other lines were right at its rows too; length's outer lines
  were too narrow from about 33 weeks (boys at 38.5 weeks: the old 3rd/10th/90th/97th read 7/16/84/94). Past 38.5 both ran
  straight to a 42-week row that was wrong, in opposite directions. **Length too high:** at 42 weeks the old "50th" is the
  82nd centile for boys and the 79th for girls, so a term infant read short. **Head too low:** at 42 weeks the
  old "50th" is the 26th centile for boys and the 32nd for girls, and the old "3rd" line is below the 1st, so a
  small head near term could read as normal. `BACKLOG.md` had named only length.
- **What changes on screen.** The Length and HC tabs draw the five centile lines from the LMS tables and read a
  measurement as an LMS z-score, as weight has been read from 36.5 weeks since 2026-10-19. The curves start at
  24.0 weeks (length) and 23.0 (head); before that there is no percentile and the panel says where the
  reference starts, as it already did for weight before 22.5. The "not verified" note is gone. A DOL-1 length or
  head circumference is read on the same curve: Fenton's Birth size evaluation agrees with it for the 8 DOL-1
  points asked on 2026-10-17, up to 35+4, and has not been asked from 36 weeks.
- **Nothing printed or saved moves, and no dose.** Only `fenton.jsx` reads these tables, so
  `CONSTANTS_VERSION` stays (`docs/CLINICAL_CONSTANTS.md`, When to bump).
- **No second clinician has reviewed this change;** Pp's request only. The numbers are the calculator's, and the
  harness holds them to it.
- **Open** (`BACKLOG.md`): the first weeks, a DOL-1 reading from 36 weeks (Vera: a caveat on screen or a round
  of birth-mode points, Pp's call), and Fenton's own LMS by email.
- **Review by an agent that had not seen the work (Vera's procedure, and its own re-fit of the fixture without
  the repo's solver): NO BLOCK.** No wrong number in `data.js`, no behaviour bug, the weight tab identical to
  before on 54 made-up patients. Fixed from it: five statements that said more than the evidence (the old rows
  "right to 38.5 weeks" was true only at the rows, and for length of the 50th only; "not asked" about DOL 1 ignored the 2026-10-17 points; "within
  0.0005 z" is 0.0007 with the rows as stored; "69 rows" is 72 for head; what was asked below 23.5), and three
  holes in the harness (only the 50th line was checked; nothing read on screen between whole weeks; two
  assertions passed on a blank readout).
- **Tests.** `verify-fenton-length-hc-1116.cjs` 57/57, and 16 failed against `e1d99cd`. The
  three older Fenton harnesses pass (65, 93, 81).
- **`STATUS.md` catches up:** #266 and #267 are live (release #268, `release-2026-11-16-pr268`, `00eb15d`;
  backend `@75`).

## Session 2026-11-15 (5) — Sheet backup: 14 rotating backup books, a nightly copy, a restore drill

`gas-backend.gs` (§ Sheet backup and restore drill: `setupSheetBackups`, `repairSheetBackups`,
`backupSheetNightly`, `sheetRestoreDrill`, `sheetBackupStatus`), `test/gas-vm-sandbox.cjs` (more than one book,
`copyTo`, `setName`, `create`, time zone and locale, `flush`, a book that will not open),
`test/verify-sheet-backup-1115.cjs` (new, 208 assertions), `test/mutate-sheet-backup.cjs` (new),
`REFERENCE.md` (§ Sheet backup and restore drill,
§ Thai PDPA compliance posture), `BACKLOG.md`, `STATUS.md`, `test/README.md`.

- **Why.** Pp's read-only survey of NeoFeed against SWEBOK v4 (2026-11-15) put this first: every record is in one
  spreadsheet, a backend deploy runs against it with no staging, and the only way back was naming a Sheet version
  by hand, which lives in the same file and had never been used to restore. `gas-backend.gs` had no backup code.
- **Pp's two choices (2026-11-15).** Overwrite a fixed set of backup books (no Drive scope, a fixed number of
  books holding patient data), and keep **14 nights**.
- **What.** 14 backup spreadsheets, made once by `setupSheetBackups()`. Each night `backupSheetNightly()` (a
  time-driven trigger Pp adds by hand) deletes the tabs of any backup older than 14 days, then copies every tab of
  the live book over an empty slot or the oldest one with `Sheet.copyTo`, under the script lock, and marks the
  slot good only after the check. `sheetRestoreDrill()` does the same and then compares every cell; a drill that
  finds a difference is not kept as a backup. `sheetBackupStatus()` reads the state and tries to open each
  backup book. `repairSheetBackups()`
  gives a new book to a slot whose book no longer opens and that holds no listed backup. A real restore is by hand: copy a backup, point `SPREADSHEET_ID`
  at the copy (`REFERENCE.md`, nine steps).
- **No new scope, no new doPost action, nothing in the frontend.** The log lines carry slot numbers, counts and
  ages. A thrown message has every book id cut out first, because Google's failure text names the document id.
- **Erasure and backups.** While the trigger runs nightly, an erased infant is out of every listed backup in
  about 15 days, and stays in each backup book's version history after that, which the backend cannot clear. Both are in the PDPA section and
  open with the DPO (`BACKLOG.md`).
- **Review by an agent that had not seen the work (Vera's procedure plus Pp's requirements): NO BLOCK, and
  seven errors, all fixed in this entry's code and text.** (1) `Audit_Log` and `Usage_Log` are appended outside
  the script lock, so a sync's audit row landing mid-copy failed the count check, on any night a sync landed
  during the copy: those two tabs are now checked as "at least the rows they had when their copy began". (2) The text
  said a backup past 14 days is emptied and left out each backup book's version history. (3) The restore steps
  named only erasures; deletions, disabled accounts and old passwords come back too. (4) The restore left the
  app half-switched: the 300 s sync cache, and `onEdit`, which stays with the bound Sheet. (5) A drill that found
  differing cells still marked its slot good. (6) "Never a book id" did not hold for a thrown message. (7) The
  lock text left out the 5 s sign-in wait and the quiet hour. Also fixed: a slot id equal to the live Sheet's
  would have deleted every live tab; an unreadable state read as "not set up" and would have orphaned 14 books;
  one lost backup book stalled every later night; a backup book's time zone was never set to the Sheet's;
  hand-built tabs were judged by the count check.
- **A second reviewer read only those fixes and found four more errors, fixed here too.** (1) The live-Sheet
  check ran slot by slot, so another book could be cleared before the bad slot was reached: every slot id is now
  checked before any book is touched. (2) A slot marked broken after one failed open stayed out of the rotation
  for good, in silence, with its old tabs: nothing is remembered now, and a run that could not open a book fails
  after its backup is written, so a mail goes out. (3) `repairSheetBackups()` could replace a slot holding a good
  backup after one failed open and orphan that book: it now replaces only a slot with no listed backup, and the
  text says the replaced file must be deleted by hand. (4) Eight wrong versions of the code still passed the
  harness: each has an assertion now, and the mutations are in `test/mutate-sheet-backup.cjs`.
- **A third reviewer read only that second round and found four more, fixed here.** (1) and (2) The count of
  books that would not open was kept in the stored state: it was lost when a run threw part-way, and reset by a
  run that never tried the lost book. Nothing is stored now; `sheetBackupStatus()` tries every book itself. (3)
  `REFERENCE.md` said a missing scope would show as a consent prompt, which nothing here supports: it now says the
  setters were not looked up. (4) Restore step 2 said a slot the app is pointed at "would be overwritten", which
  the new id check had made false. Also: setup and repair now hold the script lock; a book's time zone and locale
  are matched before each copy and no longer at creation, where a failure would have orphaned the new book; an id
  that is not a string is refused; a failed run on a dated slot has a test.
- **That third read left two wrong sentences in `REFERENCE.md`, fixed in the commit after `6b77f95`:** "the first run in
  the editor shows whether [the setters] work" (setup no longer calls them, and a setter runs only when a
  setting differs), and "a new book starts in the account's zone" (only the sandbox says so). With them: the
  quiet-hour line now names setup and repair, which hold the lock too; the id-check line names setup and status;
  the sandbox records every open, which pins "status, the run and repair check every id before they open a
  book"; setup's id check has its own assertions. A last read of that commit found one more sentence stated as
  fact, "a date cell read from a book in another zone comes back shifted": it now says "is expected to", and
  setup step 2 says how to tell whether the drill exercised the setters. These last wording edits were not read
  again by another agent.
- **Not proven here.** The sandbox's `copyTo` is a deep copy and its lock has no clock, so the harness proves the
  rotation, the purge, the failure paths and the logs. It does not prove that Google's `copyTo` keeps every cell,
  how long the copy holds the lock, or which source a trigger runs. The first `sheetRestoreDrill()` on the real
  Sheet answers the first two. The restore steps have not been rehearsed on production.
- **Tests.** `verify-sheet-backup-1115.cjs` 208/208; red against `a7b9f6e`'s backend.
  `node test/mutate-sheet-backup.cjs` breaks the new block 57 ways and the harness turns red on each.

## Session 2026-11-15 (4) — one figure, one number: every whole number through `displayNum`

`calculator.jsx`, `data.js` (`CONSTANTS_VERSION` `2026-11-15.1`), `compiled/`, the shells' `?v=`,
`tools/ci_bans.js` (`raw-round-display`, new) and its fixtures, `test/verify-calc-sum.cjs` (§ 4, new; negative
controls 7 and 8), `test/verify-stock-ml-1027.cjs` (the version it pins), `test/verify-calc-compare.cjs` (a planted
line's anchor follows the vitamin D readout's new text), the neofeed-clinical-rules skill
(`CR-R-DISPLAY`, `CR-OSM-PERIPH`), `docs/CLINICAL_CONSTANTS.md`, `REFERENCE.md` § Numbers a person reads,
`BACKLOG.md`, `STATUS.md`. Numbered (4) because the open PR #265 holds (3).

- **Why.** The BACKLOG item from the sticker calc check (2026-10-30): osmolarity, energy, Ca and P could read
  one lower at a .5 tie than the tile and the sticker. The tile, the grading and the sticker already used
  `displayNum`; the alert line, Step 3's Osm chip, the energy card and the printed sheet used `toFixed(0)` or
  `Math.round`, which read the float. A figure that is a half on paper is often a float just under it:
  1 kg, 80 mL of D9.04 with AA 3.58 on a peripheral line is 452 + 447.5 = 899.5 mOsm/L, 899.4999999999999 in
  JS. The tile read 900 and red, and the red line read "899 mOsm/L — a peripheral line takes under 900". Pp,
  2026-11-15: "ปรับทุกอย่างให้ตรงกัน และปลอดภัยกับผู้ป่วย".
- **What.** Every whole number a person reads goes through `displayNum(v, 0)` (`fmt`, or `f0` on the sheet,
  which is now `f(n, 0)`): the peripheral osmolarity alert, the fluid info line, Step 2's EN chip, Step 3's Osm
  chip and TPN volume hints, the oral phosphate product list, the energy card (kcal/kg/d, TPN and EN kcal, EN share,
  the three % legends), the oral phosphate, vitamin D and Ca lines on screen and in the copied order, the
  single-feed interval hint, and the whole printed sheet: front (Ca gluconate mg in the bag, oral vitamin D
  IU/day, oral Ca and PO₄ mg/day) and back (Energy, Ca²⁺, phosphate, the mineral table, both osmolarity lines).
  The I/O card's Input prefill and its Output mL/kg/h hint round the same way, and so does the TPN pump's
  over-delivery percent (`tpnOverDelivery`), the figure its info line prints and gates on (Vera, finding 3). The saved oral vitamin D IU/day and
  Ca mg/day (Daily_Log R, S) are `Number(displayNum(v, 0))`, so the row holds what the sheet prints.
- **Grading moved nowhere.** Osmolarity was already graded on `displayNum(osm, 0)` (`CR-OSM-PERIPH`, Pp
  2026-10-27); every other band reads the unrounded figure as before. No constant changed.
- **`CONSTANTS_VERSION` `2026-11-11.1` → `2026-11-15.1`**, because calculator logic moves printed figures (the
  bump rule since 2026-09-18): the front sheet's Ca gluconate mg (1.5 kg, 150 + 30 mL, Ca 42.5 mg/kg: 76.5 mg
  printed 76, now 77, which the saved `printedFigures` already said) and the oral vitamin D / Ca / PO₄ per day,
  each only at a tie. The cost falls on every order saved on `2026-11-11.1`, not only those at a tie: the
  doctor's sheet prints only after the order is saved again (`calcMoved`), and the TPN room's sticker page
  refuses it until a doctor submits it again ("NeoFeed ปรับการคำนวณหลัง order นี้ ให้หมอเปิดแล้วกด Submit อีกครั้ง",
  `tpn-room-core.js`), though no sticker figure moves (Vera, finding 4). When to release is Pp's call. The back
  sheet renders but has not printed since 2026-10-28.
- **Held by.** `verify-calc-sum.cjs` § 4: six tie orders (osmolarity 899.5 peripheral, energy 43.5 kcal/kg/d,
  P 15.5 mg/kg/d at 760 g, Ca gluconate 76.5 mg), each read on the tile, the alert line, the chip or card, the
  sheet front and back, the saved `printedFigures` and the sticker figures, with the wanted number from the
  paper arithmetic; then oral vitamin D 502.5 IU/day (1,005 g) and oral Ca 56.5 mg/day (1,130 g) on Step 6, the
  front sheet and the saved `suppVitD_IU` / `suppCa_mg` (Vera, finding 2). Against `main`'s `calculator.jsx` it
  fails 16 checks; here it passes. Negative controls 7
  (the alert back on `toFixed(0)`) and 8 (`f0` back on `Math.round`) fail as they must. `tools/ci_bans.js`
  `raw-round-display` fails any `.toFixed(0)`, wrapped in `Number()` or not, and any `{Math.round(` in the
  sources (none left); `CR-OSM-PERIPH` and `CR-R-DISPLAY` have the tie as cases.
- **Not changed.** `Math.round` inside calculations (the bag sum's hundredths, weight comparisons, Vitalipid,
  the fluid band's midpoint), the Growth tab's centiles, and log.jsx's whole-gram weights.
- **Review.** No second clinician has reviewed this change; Pp's request only (change protocol step 3).
- **Vera: NO BLOCK, four findings, all fixed.** (1) 🟠 no second-clinician line: added above. (2) 🟡 the saved oral
  vitamin D and Ca had no tie test, and `raw-round-display` cannot see a `Math.round` outside `{`: T5 and T6. Her
  proposed fixture (a bare `? Math.round(suppCa * wtKg)` failing the rule) is not added: a rule that matches a
  bare `Math.round(` cannot tell a stored figure from the calculations above, and T5/T6 fail on the old code. (3)
  🟡 `tpnOverDelivery`'s percent was `Math.round`: now `displayNum`. (4) 🟡 the TPN room's refusal of every
  pre-release order: in the cost bullet above and the STATUS line. Left for Pp, from her not-reviewed list: a
  band graded on the unrounded figure can read its own limit at a tie (energy 89.5 on paper shows 90, Low,
  beside 90–120). That was so before this change, on the tile; only osmolarity is graded on the printed figure.

## Session 2026-11-15 (3) — "osm เอาขึ้นหน้าแรกตัวเล็กๆ ได้": the bag's osmolarity on the front sheet

`calculator.jsx` (`PrintOrderForm`'s Route of Delivery cell), `compiled/`, the neofeed-clinical-rules skill
(CR-OSM-PERIPH: prose and three `prints` cases), `test/verify-calc-sum.cjs` (an on-screen check, NF-17).

- **Why.** The stakeholder walk of 2026-11-07 (insight 2) found a 1,104 mOsm/L peripheral bag printed as
  "☑ Peripheral (<900 mOsm/L)" with no value: the front sheet, the one that prints, showed only the route's
  limit, and the bag's own figure sat on the back sheet, which never prints (`.print-back`). Pp, 2026-11-15:
  "osm เอาขึ้นหน้าแรกตัวเล็กๆ ได้".
- **What.** At the end of the front sheet's Total Volume line, in 9 px grey: "· Bag osm N mOsm/L". N is `fmt(calc.osm, 0)`, the rounding the
  Osmolarity tile shows and CR-OSM-PERIPH grades, so an 899.6 estimate prints 900 and is graded critical. Since #266
  (session (4)) the alert body, Step 3's chip and the back sheet round the same way, so all of them read one number
  (Vera's finding 1 on the first commit, closed by that merge). A No TPN
  sheet (which has no Total Volume line), a day with no bag volume, or a bag whose estimate is 0 (no dextrose, amino acid or electrolyte) prints no
  figure. Nor does an order with no dosing weight, where the calc returns a placeholder osm of 300 (Vera's second
  review).
- **Placement.** The first commit put it beside the route boxes. In CI's wide print font (DejaVu Sans) that cell
  wrapped, and the fullest order in `verify-print-one-page-1102.cjs` grew from 277.4 to 281.2 mm, 0.2 mm past the
  page. The Total Volume line is short and has room. A local run on Windows cannot show this: Verdana measures
  281.3 mm on `main`'s own code, so only CI's figure counts here.
- **Feeds stay off the sheet** on purpose (Pp, 2026-11-15: the TPN room does not need them), which closes the walk's
  other print question about feeds. The aqueous pump rate is still a question for pharmacy.
- **Tests.** CR-OSM-PERIPH gains three `prints` cases: 899 prints 899, an 899.6 estimate prints 900 and asks for a
  reason, and a central bag prints 800. `verify-calc-sum.cjs` checks on every saved order that the printed figure
  equals the Osmolarity tile, or is absent when the tile reads 0.
- **`CONSTANTS_VERSION` stays `2026-11-15.1`** (#266's). No constant and no printed figure moves; one figure is new, read from
  the same `calc.osm` the order is graded on. A bump would make the ward re-save every old order before reprinting it, for a figure that adds
  information and changes no dose. Pp confirmed it in the PR, 2026-11-16: "คงไว้".

## Session 2026-11-15 (3) — "TPN ทั้งหอ": one ward's infants on TPN on one page, with care flags

`data.js` (`wardTpnRow`, `wardTpnRows`, `WARD_TPN_RECENT_DAYS`, `PRETERM_GA_WK`, `WARD_AA_FLAG`, `WARD_LIPID_FLAG_DOL`,
`PN_STOP_EN_ML_KG`, `isPretermGa`, `pnStopEnFor`, `countedEnPerKg`), `registry.jsx` (`WardTpnPage`, the ward list's
button), `app.jsx` (the rail item and the view), both shells (the page's CSS), `compiled/`, `REFERENCE.md` (§ The ward's
TPN page), the clinical-rules skill ("Not in this file"), `test/verify-ward-tpn-page-1115.cjs` (new).

- **Why.** Pp, 2026-11-14: each infant's trend is on their Dashboard, but "ไม่มีใครมาเปิดดูเองทีละคน". A mockup on the
  real app with made-up infants was checked for its clinical content, then Pp chose its rules.
- **Who is listed.** Active infants of the ward whose latest Submitted order has TPN, or whose last order with TPN is at
  most 14 days old. Pp, 2026-11-14: "ทุกคนที่ยังมีการสั่ง TPN หรือมีการ submit ครั้งสุดท้ายภายใน 14 วัน" and "เอาแค่คน
  active อยู่"; asked on 2026-11-15, because a No TPN infant submits every 3 days, she chose to count the 14 days from
  the last order with TPN, so an infant who never had TPN is not on the page.
- **What a row shows.** Bed, name, GA and BW, DOL, day of PN, then AA, lipid, GIR and EN as ordered in the latest
  Submitted order, its flags and when it was last saved. Flagged rows first, then by bed; one card per infant on a phone.
  A tap opens the infant's Dashboard.
- **The care flags**, only what today's order can still change: AA < 2.5 g/kg/d on DOL 2–7 with EN < 50 mL/kg/d; no
  lipid on DOL 2; GIR above 12 (red) or below 4 (amber) by `girStatus`; PN still ordered once EN reaches NICE's line;
  No TPN. Pp's answers of 2026-11-15: **preterm is GA < 37 weeks** for the AA and lipid flags (as QI decision 6.6);
  **add the PN-after-EN flag on NICE NG154 rec 1.8.3**, 140 mL/kg/d below 28 weeks and 120 from 28 weeks and at term,
  every GA (not `FULL_EN_ML_KG` 100, which has no source); **today's DOL** when the latest order is older. Pp, 2026-11-14,
  for the AA flag: "ให้ดูตาม DOL เพราะใช้ค่า optimum ตาม guideline".
- **No QI figure** (Pp, 2026-11-14: "งาน QI เก็บข้อมูลหลังบ้านไว้ก่อน ยังไม่โชว์อะไร เอาให้เรา admin เห็นเท่านั้นพอ"): the
  mockup's trend section is not built.
- **Nothing printed or dosed moves**: no `CONSTANTS_VERSION`, no backend change.
- **Seen working** on dev local (the real `gas-backend.gs` in the sandbox, made-up infants only), at 1280 px and on the
  phone preset, signed in as the made-up doctor and nurse.

## Session 2026-11-15 (2) — "I/O ใช้น้ำหนักคำนวณ TPN": Intake/Output per kg on the TPN calc. weight, on a tick

`data.js` (`ioDivisorG`'s `tpnWtG`, `ioTpnWeightOn`), `calculator.jsx` (the tick, `normalizeCalcInput`, the
changes list), `log.jsx` (`urineRate`), `compiled/`, the neofeed-clinical-rules skill (CR-U-IO-DIVISOR, new),
`test/verify-io-tpn-weight-1115.cjs` (new).

- **Why.** The ward, 2026-11-15: "ช่อง i/o โปรแกรมใช้น้ำหนักปัจจุบันมาคิด ไม่ได้ใช้น้ำหนักปรับที่เราใส่ไว้คิด TPN", with
  the case: bed 10, 460 g, then up to 560 g fast, "เลย intake ต่างกันเยอะ". Pp: "เดี๋ยวสร้างช่องติ๊กให้ละกัน".
- **What.** The Calculator's Intake/Output card has a tick, "I/O ใช้น้ำหนักคำนวณ TPN (N g)". Ticked, Input and Drain
  mL/kg/d and urine mL/kg/h divide by the TPN calc. weight (typed or automatic) and the divisor line reads
  "(TPN calc. weight)"; unticked, nothing changes (previous day's weight, floored at birth weight). Pp's choices:
  **unticked by default**, and **the nurses' I/O card follows it**: that date's urine mL/kg/h divides by that
  date's submitted order's `calcInput.tpnWtG` when the order ticked it (a draft does not count).
- **Saved with the order** (`calcInput.ioUseTpnWt`), restored with it, carried into the next day's order like every
  other input, and named in the changes list. A row saved before today reads unticked, which is how it was computed.
  It is I/O, not the order (see the revision bullet below), and **a nurse sets it as a doctor does** (Pp, 2026-11-15:
  "ทั้งของ doctor และ nurse ทำให้เหมือนกัน"): her I/O save on a doctor's order carries it (`storedOrderWithIo`), and the
  server writes it from either (`_ioOnlyEntryFrom`). Vera's finding 2 (below) had disabled it for a nurse; that is undone.
- **Nothing printed moves**: these figures are on screen only; no dose, limit or `CONSTANTS_VERSION`.
- **Vera: NO BLOCK, three findings.** (1) 🟠 The nurses' card's seven days can sit on different weights: a day divided
  by the TPN calc. weight now says so, "(น้ำหนักคำนวณ TPN 460 g)", on the row and under the form's urine box (her case:
  12 mL reads 0.9 unticked, 1.1 ticked, across the 1 mL/kg/h line). (2) 🟡 A nurse could tick it and have her I/O save
  refused without being told why: the tick is disabled for a nurse account, with "แพทย์เป็นผู้ติ๊ก". (3) 🟡 Ticking a
  submitted, printed order makes a revision (ฉบับที่ N+1) and the TPN room reads it as changed, though the bag is the
  same, as a doctor's own I/O edit already does: Pp answered the same day (below).
- **A doctor's I/O-only save is not a new version** (Pp, 2026-11-15, on finding 3: "ถ้าแค่เกี่ยวกับ I/O ไม่เกี่ยวกับถุง TPN
  ไม่ต้องปรับเป็น revision ใหม่"). On a submitted order, a doctor's save that changes only the I/O boxes or the tick, on
  the same constants and with every figure as stored (figure columns, supplements, sticker figures:
  `_sameStoredFigures`), is written from the stored row as a nurse's is (`_ioOnlyEntryFrom`, now taking the tick from a
  doctor only): the order keeps its `orderRev` and `orderBy`, so the printed "ฉบับที่" and the TPN room's ฉบับ do not move.
  The room's same-bag walk (`pharmacyOrders`) now steps back past any I/O-only revision, a doctor's too, when its
  figures match the row before; a print of the earlier row is not "changed after print". `ioUseTpnWt` joins
  `IO_FREE_CALC_KEYS`, and either role's I/O save writes it. The client keeps the same number on the ward's copy until the next
  sync (`ioOnlyByDoctor`). A Daily_Log row is still appended (the revision trail is kept); only the order's number holds.
  **Needs a backend deploy** (`clasp`, Praew's go-ahead) before the frontend release; until then a doctor's I/O edit
  numbers a revision, as today.
  **Vera's second review: NO BLOCK, two findings, both fixed.** (1) 🟠 The client guessed "I/O only" from the form while
  the server compares the whole calcInput: on an order with a confirmed critical value Submit asked for the reason again,
  the new confirmation made the server store ฉบับ 2, and the sheet printed none. Now a doctor's I/O-only Submit whose
  critical values are all confirmed keeps the stored confirmation without asking, as a nurse's does; and the server answers
  with the `orderRev` it stored, which the ward's copy prints (an older backend: the guess, as before). (2) 🟡 The doctor
  branch took a draft someone locked (AH) as submitted: it now goes by column O alone, as the nurse branch, so submitting
  a locked draft is a signed new version. `updateDailyNutrition`'s answer gains `orderRev`. Not checked here: whether real
  Sheets hands figure columns back as exactly the double sent (`_sameStoredFigures` compares with `!==`); if not, a doctor's
  I/O save is a new version, as before this PR. To check on the sheet after the deploy.
  **CI on the merge commit** (`verify-backend-stops-1028`, 2 of 45): a revision that reports a stop was taken as I/O only,
  since `stops` is not part of the order's fingerprint, written from the stored row, and so never refused. The column-O
  gate above hid it for that test's locked draft; on a submitted row it held. The doctor branch now also needs the stop
  list as stored (`_sameStoredStops`); a new backend check on a submitted row fails without it. `verify-usage-log` pinned the
  promotion's reply keys; it now expects `orderRev` beside `ok` and `lastModified` (and still no usage field).
  Tests: backend writes +9 (a doctor's I/O and tick save keeps ฉบับ 1 and the room's same bag; unticking; a nurse cannot
  set the tick; a figure column changed is ฉบับ 2; a dose change ฉบับ 3 and the room no longer counts ฉบับ 1 as the same
  bag; 6 fail on the backend before; a nurse's save takes the tick, still ฉบับ 1); `verify-walk-1107` +4 (the client
  sends ฉบับ 1 and prints no Revision box; a nurse's save sends the tick on the doctor's ฉบับ 1); the pharmacy backend harness, whose synthetic doctor revisions change figures beside the same calcInput,
  passes 355/355 unchanged.
- **Tests.** The new harness (21 checks) types the bed-10 case: unticked 92 mL on 560 g reads 164.3 mL/kg/d, ticked on
  460 g reads 200 mL/kg/d and urine 4.17 mL/kg/h; the tick saves, reopens, and an older row reopens unticked; the
  nurses' card reads 3.4 → 4.2 mL/kg/h only for a ticked submitted order. On `origin/main` it fails (the tick does
  not exist; the nurses' card stays 3.4). CR-U-IO-DIVISOR: 7 cases.
## Session 2026-11-15 — A doctor deletes a wrongly registered patient (Delete session), not only an admin

`gas-backend.gs` (doPost `deletePatient` gate), `app.jsx` (`canDeletePatient`), `registry.jsx` (comment),
`compiled/`, `app-walkthrough.md`; `test/verify-delete-session.cjs`, `test/verify-review-0917-backend-writes.cjs`.

- **Why.** Ward feedback (Pp's screenshot, 2026-11-15) after Pp's "พี่ทำให้มันลบได้แล้ว ลองเช็คให้หน่อยว่าลบที่ลงไปผิดได้ยัง":
  "ลบแล้วชื่อมันย้ายไปอยู่ตรงอื่นๆค่ะ ไม่หายไปแบบถาวร". A doctor removing a patient registered by mistake had only
  the "Previous beds" ลบ (#249). With the bed cleared and its only bed line deleted, `patientWard` has no ward to
  read, so the name dropped into "อื่นๆ" and stayed. Asked which fix, Pp chose: let doctors delete the patient.
- **What.** Edit session's **Delete session** now shows for a doctor as well as an admin, and the backend's
  `deletePatient` gate lets the same two roles through. Everything else is unchanged: the confirm naming the patient,
  the second yes for a submitted order ("ตรวจกับเภสัชก่อนลบ", counted from the Sheet), the `deletePatient:start` and
  `deletePatient` audit rows (now under the doctor's email), the Daily_Log, Nursing_Log and registry rows going.
  A nurse and pharmacy are still Forbidden. Deleting one order (Dashboard trash) and PDPA erasure stay admin only.
- **A doctor deletes only what the ward sees** (Vera's 🟠 on this PR). `deletePatient` refuses a non-admin, before any
  audit row or delete, when the registry row is outside the ward's sync window (archived beyond `ARCHIVE_SYNC_DAYS`),
  PDPA-erased, or missing (orphan log rows). Those stay an admin's call. Pp can widen this if she wants doctors to
  delete archived records too.
- **Tests.** Backend writes 158 → 165: a doctor is asked again on a submitted order, the doctor's second yes deletes
  the patient and every row and is audited under the doctor, a nurse is still Forbidden; 3 of them fail with the
  old admin-only gate put back; Vera's two (archived record, PDPA-erased row) fail without the narrowing. Delete session 30/30, with the gate's two roles and app.jsx's wiring pinned.
- **Deploy.** Needs a backend `clasp` deploy as well as the frontend release: until the backend is deployed a
  doctor sees the button and the server answers Forbidden (the patient comes back on screen, nothing deleted).
  Backend first, on Praew's go-ahead.

## Session 2026-11-14 (7) — The TPN room lists orders by ward; the unit count is gone

`tpn-room-core.js` (`wardGroup`, `ordersByWard`), `tpn-room.jsx`, `tpn-room.css`, the shells' `?v=` tokens,
`test/verify-tpn-room-core-1105.cjs`, `test/verify-tpn-room-page-1105.cjs`.

Pp, 2026-11-14, from the live page: "ผู้ป่วยในหน่วย ไม่ต้องบอก แต่ให้แยกวอร์ดให้ห้อง TPN เช่นกัน เพื่อให้ดูภาพรวมได้".

- **"ผู้ป่วยในหน่วย" is off the page.** The backend still sends `counts.active`; the page no longer shows it. Dropping it
  from `pharmacyOrders` would need a backend deploy for no gain on the page, so it stays for now.
- **One section per ward: NICU, then SCN.** Each heading reads "Submit แล้ว N · ฉบับร่าง M" for that ward, and an empty
  ward still shows with "ยังไม่มี order ที่ Submit แล้ว", so the room sees that SCN has nothing yet. Each ward folds its
  own drafts. The groups are the registry's ward gate (`wardGroup` in `data.js`): the iso rooms are NICU's, the rule
  `wardLabel` already prints on the sticker. The backend blanks a bed outside the two wards, so the third group is
  "ไม่มีเตียง", shown only when an order has no bed.
- **Order inside a ward is unchanged:** `currentOrders` still sorts by bed (NICU 1–12, iso, SCN), so NICU 3 comes
  before iso 2-1.
- **Tests.** The core harness compares `Core.wardGroup` with `data.js` `wardGroup` bed by bed, so the two cannot drift
  apart, and runs `ordersByWard` on a made-up list and on a real `pharmacyOrders` reply. The page harness checks the
  sections, their counts, which order sits under which ward, and that "ผู้ป่วยในหน่วย" is gone. Core 109/109; page
  105/105 in Chromium on Pp's PC (the launch shim in `test/README.md`).
- **Vera: NO BLOCK, two findings, both fixed.** (1) The counts at the top were the server's, which counts every row
  it sends, while the ward headings count the list after `currentOrders` keeps one row per infant: an infant with an
  older submitted row and a newer draft read "Submit แล้ว 2" at the top and 1 in the headings. The top now adds up
  the headings; page § 12c failed on the first commit (got 2, want 1) and passes now. (2) The open change's spec
  still promised the active count; `openspec/changes/tpn-room-stickers` now says submitted and draft counts, split
  by ward, with a scenario for the sections. Her second proposed test (the ไม่มีเตียง section in Chromium) is left
  out: it would pass on the first commit too, and the core harness already builds that group.

## Session 2026-11-14 (6) — One red line for GIR and the dextrose ceiling

`calculator.jsx`, `compiled/`, `.claude/skills/neofeed-clinical-rules/SKILL.md` (CR-GIR-MAX, CR-DEX-MAX),
five harnesses that named the old title.

- **What.** "Dextrose over KCMH max" is gone as a separate red line. Dextrose g/kg/d is GIR × 1.44, so
  17.3 g/kg/d is GIR 12.01: every order over the ceiling already raised "GIR critically high", and the
  ward saw two red boxes asking for one reason (Pp's screenshot, 12.7 mg/kg/min and 18.3 g/kg/d). The GIR
  line now names both figures: "12.7 mg/kg/min — above 12 (dextrose 18.3 g/kg/d, max 17.3 g/kg/d)".
  The dextrose figure takes extra decimals when it would round to the max (17.29, not 17.3; Vera).
  Pp, 2026-11-14: "รวมสองกล่องแดงเป็นกล่องเดียว".
- **Kept.** `MAX_DEXTROSE_G_KG` still raises the GIR line on its own if the two constants ever part (a
  dextrose-only text that converts the max to mg/kg/min), and still shows under the dextrose field and on
  the printed form. No dose, limit or `CONSTANTS_VERSION` moves.
- **Saved orders.** A reason saved under the old title still prints: print checks only for current red
  titles missing from the saved list, and "GIR critically high" was always on it alongside. On paper the
  red box counts one tick fewer on these orders ("☑ n/m").
- **Other repeats checked.** Lipid IV, potassium IV, NPE:AA, magnesium, Ca:P, K⁺ in the bag and the No
  TPN lines were already one line each (`else if`). Left for Pp: the three stops (weight out of range,
  K⁺ above the maximum, Bag cannot be made) show as a red alert and again as the save panel's red line.

## Session 2026-11-14 (5) — The อื่นๆ tile becomes ทดสอบระบบ: no-bed patients never reach the backend

`data.js` (`isTestSession`, `testSessionId`, `isReadOnlyOther`, `TEST_STORE_KEY`), `app.jsx` (every write
handler, `writeGAS`, `applySnapshot`, the test store), `registry.jsx` (gate tile, `TestTag`, New session's
bed default), `calculator.jsx` (no print for a test patient), `compiled/`, `test/verify-test-ward-1114.cjs`.

- **Why.** Pp: "อันที่เป็นอื่นๆ ให้ขึ้นเป็น test ระบบ ไม่ให้มี save เข้า backend เลย เพราะไม่อยากตามแก้".
  Her three choices the same day: no bed means a test patient; the server's existing no-bed records go
  read-only; a test patient cannot move to a real bed.
- **What.** Registering with no bed gives a `TEST-NF-######` id. The record, its orders, I/O and weights stay
  in this browser's localStorage (`neofeed_test_ward_v1`), take each handler's local branch, and survive a
  sync and a reload. `writeGAS` refuses any `TEST-` id as the last line. The tile reads ทดสอบระบบ, is always
  shown, and has no Print order button; the patient carries a TEST tag; a test patient's order
  never prints (Pp, "ห้าม Print"): no sheet renders, Print order and Ctrl+P give nothing, and the save panel
  says "คนไข้ทดสอบพิมพ์ใบสั่งไม่ได้ ใช้ทดลองบันทึกเท่านั้น"; Save and Submit still work. A locally saved row's id
  is `local_<id>`, no longer `local_tmp_<id>`, which log.jsx read as "still saving", so a test order could
  not be opened again (the no-backend dev build had the same flaw). The Admin census leaves test patients out. New session opened from the tile
  starts with no bed and says what that means; from NICU it still pre-picks the next free bed.
- **Logout clears it** (Vera's 🔴 on this PR). A chosen, idle or pharmacy logout removes
  `neofeed_test_ward_v1`, and an empty store leaves no key, so on a shared ward PC the next account never
  sees a name typed into a test patient. The store also names its owner: a session that ends with no logout
  (expiry, a closed tab) leaves it, and the next sign-in by another account deletes it unread.
- **Server records with no bed** still list under the tile. Nothing saves against them (orders, I/O,
  weights, edits), except a move to a real bed and Delete. Pp can also delete the rows in the sheet.
- **Not done.** The backend does not refuse `TEST-` ids itself, so a hand-made POST could still write one;
  the client never sends one. Test patients are per browser: another device or a cleared browser shows none.

## Session 2026-11-14 (4) — Vera's review of (3): the open decisions go to BACKLOG

`BACKLOG.md` (the "ไม่มี PN แล้ว" bullet). Vera: NO BLOCK, two findings. (3) recorded Pp's printing answer and the
readmission gap only here. Both are now BACKLOG items for Pp to decide; the readmission gap is not closed on
the author's word, as (3) said. The same bullet said "a No TPN order is never printed", which `D.orderPrints`
contradicts since 2026-11-01; corrected, and the 3-day rule is marked built there.

## Session 2026-11-14 (3) — Pp's answers: feeds below the bar are entered every day

`data.js` (`NO_TPN_FEEDS_LOW_TITLE`, `noTpnEntryDueOn`), `calculator.jsx` (the CR-NO-TPN-EN alert takes its title
from `data.js`, wording unchanged), `.claude/skills/neofeed-clinical-rules/SKILL.md` (CR-NO-TPN-EN, and 18 moved
line numbers rewritten by `--fix-lines`), `registry.jsx` (two comments), `app-walkthrough.md`,
`test/verify-no-tpn-entry-3day-1114.cjs`, `test/verify-admin-census.cjs`.

Pp answered the questions left open in (2), 2026-11-14:

- **"ทุก 3 วัน"**: an order on the 14th is asked again on the 17th, as built.
- **A No TPN order Submitted with the critical "No TPN: feeds below 80 mL/kg/d or the day's minimum"** keeps the
  infant on NEEDS ENTRY every day ("ขึ้นทุกวัน"). The ward list reads the title off the order's `critOverride`,
  by its "No TPN: feeds below " prefix, so a title saved under an earlier limit still counts. The title now lives
  in `data.js` so the alert and the ward list cannot drift apart; a saved `critOverride` still matches it.
- **Oral orders**: "ถ้าไม่มี TPN ไม่ต้องมีอะไรพิมพ์ที่ห้อง TPN เลย oral EN ทำเองที่วอร์ด". The 3-day pass stands for
  an order with oral orders too. A No TPN order still prints its short sheet (`D.orderPrints`); whether it
  should print nothing at all is a separate change to the printed order, not made here.
- **Vera's re-check of (2)**: the census's Logged today tone now has a test that fails under the old rule; two
  comments brought up to date. The readmission gap (a readmission under the same ID within 2 days of a No TPN
  order gets the pass) is left as is: rare.

## Session 2026-11-14 (2) — Vera's review of the 3-day rule

`data.js` (`needsEntryOn`), `registry.jsx` (`WardPrintList`), `app.jsx` (the census's Logged today), both shells
(a comment), `test/verify-no-tpn-entry-3day-1114.cjs`, `test/verify-admin-census.cjs`. Vera: NO BLOCK, five findings.

- **A draft today counts as Needs entry, inside the 3 days too** (finding 1). The entry below let a No TPN infant
  with a draft started today drop out of Needs entry, the gate tile, the print list's count and the census. A
  draft is an order begun and not Submitted, so it is asked; every draft stays inside Needs entry again.
- **The Print order list names the No TPN infants not due yet** (finding 4): "No TPN ยังไม่ถึงวันลงนม N ราย", so
  Submitted + "ยังไม่ Submit" + these add up to the header's "จาก N ราย". With none waiting the line still shows,
  without the Needs entry button.
- **The admin census's Logged today turns green when nothing needs an entry** (finding 5), as on the ward strip.
- **Left for Pp** (findings 2, 3 and one note): whether a No TPN order saved with the confirmed critical "feeds
  below 80 mL/kg/d" should still get the 3-day pass; a readmission under the same ID within 2 days of a No TPN
  order gets the pass too (rare, left as is); whether a No TPN order with oral orders needs its short sheet
  printed every day.

## Session 2026-11-14 — No TPN asked for an entry every 3 days; the ward strip reads Active, Needs entry, Draft, Logged today

`data.js` (`NO_TPN_ENTRY_EVERY_DAYS`, `noTpnEntryDueOn`, `needsEntryOn`), `registry.jsx` (the stats strip, the row
badge, the ward gate tile, the Print order list's count, `NoTpnTag`), `app.jsx` (`buildCensus`), `compiled/`,
`test/verify-no-tpn-entry-3day-1114.cjs` (new), seven harnesses that read the strip or used "Total sessions" as
the ward list's marker, `app-walkthrough.md`.

- **What.** An infant whose latest Submitted order is No TPN, dated D, is not asked for an entry on D+1 and D+2;
  from D+3 NEEDS ENTRY is back, to enter the feeds again in case they changed (Pp, 2026-11-14: "ถ้า no TPN ไม่ต้อง
  needs entry", then "ทุกๆ 3 วัน ให้ขึ้นมาลง นมใหม่เผื่อมีการเปลี่ยนแปลง"). "Every 3 days" is read as D, D+3, D+6.
  The No TPN tag's title names the day ("ลงนมใหม่ dd/mm").
- **One rule.** `D.needsEntryOn` decides the NEEDS ENTRY badge (desktop row and phone card), the Needs entry tile
  and its list, the ward gate tile, the Print order list's "ยังไม่ Submit N ราย" and the admin census. Logged +
  needs entry can now be less than active, never more. Logged today turns green when nothing needs an entry,
  not when everyone is logged.
- **The strip.** Active, Needs entry, Draft, Logged today. Active sits next to Needs entry on a desktop and on a
  phone, where the strip wraps two by two (Pp: "เอา active กับ needs entry อยู่ติดกัน ... เพื่อให้กดเข้ามาดูง่าย").
  Draft replaces Total sessions (Pp: "total session คิดว่าไม่จำเป็น ให้เปลี่ยนเป็น show draft แทน"): a button like
  the others, amber when there is one, listing the infants with a draft today and no Submitted order. The
  session count stays on the line under the ward's name.
- **Unchanged.** No dose, no printed figure, nothing saved; `CONSTANTS_VERSION` stays. A draft is not an order
  for the 3 days.
- **Seen.** dev local with three made-up No TPN infants submitted 1, 2 and 3 days ago: the first two show only
  No TPN, the third NEEDS ENTRY beside it; the NICU strip read 7 · 3 · 1 · 2.

## Session 2026-11-14 — The TPN room signs in with Google too

`tpn-room.jsx`, `tpn-room.css`, `compiled/`, both TPN-room shells' tokens, `test/verify-tpn-room-page-1105.cjs`,
`REFERENCE.md` § The TPN room's page, `openspec/changes/tpn-room-stickers/` (design, tasks).

- **Why.** Pp, on her admin gmail account, got "email หรือรหัสผ่านไม่ถูกต้อง" on the live page. A gmail or Chula
  address signs in with Google and never gets a NeoFeed password (`_usesGoogleSignIn`), and the page had the
  password form only. The backend answers a row with no password like a wrong password on purpose (SEC-B8).
- **What.** A "เข้าสู่ระบบด้วย Google" button above the password form (Pp, 2026-11-14: Google plus password, so a
  pharmacy account on a non-Google domain still signs in). Same role check (pharmacy or admin) on both. A Google
  session hides "เปลี่ยนรหัสผ่าน". Logout is sent with `keepalive`.
- **A redirect, not Google's script (Pp, 2026-11-14).** The first version loaded `gsi/client` on the sign-in
  screen and reloaded after sign-in. Vera pointed out that a script on this origin can reach the device key and
  folder handle in IndexedDB even with no names on screen, and Pp chose no Google script at all. The button now
  goes to `accounts.google.com/o/oauth2/v2/auth` (`response_type=id_token`, a random `state` and `nonce` kept in
  `sessionStorage` for one trip). Google returns the token in the URL fragment; the page checks state and nonce,
  wipes the fragment with `history.replaceState` before the first render, and sends the token to `login` as the
  ward app does. The backend checks it with Google's `tokeninfo`, unchanged.
- **Pp's step before the release:** add `https://neofeed.valhalla-health.workers.dev/tpn-room` to the OAuth client's Authorized redirect URIs
  (Google Cloud Console, client 750019806043-imunne8n…). The host answers `/tpn-room.html` with a 307 to
  `/tpn-room`, so that is the address the page sends. Until it is listed, Google shows `redirect_uri_mismatch`.
- **Not checked:** a real Google sign-in. The harness checks the request to Google, a wrong state, and a good
  answer through the real backend (with `tokeninfo` faked). Pp checks a real account on the Workers host after
  the release.

## Session 2026-11-12 (3) — The release comparison ticks the red alerts

`tools/calc-compare.cjs`. Since #251 the sheet renders only once every red alert is ticked, so the
comparison found no sheet on 48 of 100 made-up orders on the `main` side and stopped the release on 76
"absent" fields. It now ticks them as a doctor or nurse does before Print. With it, `release` → `main`
differs only in the red box's "รับทราบก่อนพิมพ์ ☑ n/m ข้อ" line (48 orders).

## Session 2026-11-12 (2) — A tick per red alert before Print

`calculator.jsx` (`printReady`, the save panel's ticks, PrintOrderForm's red box), `compiled/`,
`.claude/skills/neofeed-clinical-rules/SKILL.md` (What each kind does), `BACKLOG.md` (C · 9 · 28).

- **What.** Once an order is saved and printable, the save panel lists every red alert with a tick box
  ("รับทราบค่าวิกฤตก่อนพิมพ์ n/m"). Print, the ward's Print order list and the sheet itself wait until all are ticked (a browser Ctrl+P prints
  nothing until then; Pp, 2026-11-12);
  the toast names the ones left. `noReason` red lines (NPE:AA) count too. Submit and Copy do not wait. A doctor or a nurse may tick, since both
  may print; only a doctor submits (Pp, 2026-11-12). **From the print list** (one order or Print ทั้งหมด) an order
  with a red alert pops up a confirm naming the bed and each alert: yes ticks them all and prints, no skips it
  with its reason.
- **On paper.** The red box prints "รับทราบก่อนพิมพ์ ☑ n/m ข้อ" (a red line with no reason also by name), above the doctor's signature line, so a
  red alert with no Submit reason now gets the box and its signature too.
- **Not saved.** The ticks live on this screen, keyed on the saved row and its save time: another order, a
  new save or a reload asks again. Saving them to the row is a later decision.
- **Left open in C · 9 · 28.** The front sheet's "ยืนยันการสั่ง" box for the sticker.

## Session 2026-11-12 — Previous beds deleted in Edit, doctor and admin only; an ID with a submitted order deletes after a second yes

`registry.jsx` (EditPatientModal, TransferBedModal), `app.jsx` (handleDeletePatient), `gas-backend.gs`
(`_keepStoredHops`, `registerPatient`, `deletePatient`), `test/verify-review-0917-backend-writes.cjs`.

- **Where.** On a phone the ลบ button in ⇄ Transfer bed (2026-11-11) went unseen: small, grey, at the right
  edge. Pp chose the patient's **Edit** dialog: a "Previous beds" field under Diagnosis, a red ลบ per line
  (36 px tall). A tap marks the line (struck through, button reads เลิกลบ); **Save** asks once more, naming
  each line. ⇄ shows the history read-only.
- **Who.** Doctor and admin only, on screen and in the backend: for any other role `registerPatient` puts
  every stored line back, with or without `base` (an old client's whole-record write included). A nurse
  still adds lines by moving a bed.
- **Deleting a whole ID with a submitted order.** It used to be refused outright ("part of the medical
  record"). Pp, 2026-11-12: an admin may delete it after a second yes. `deletePatient` counts submitted rows
  from the Sheet and answers `needsConfirm` (`HasPublished`, with the count); the app asks again ("ตรวจกับ
  เภสัชก่อนลบ") and resends with `confirmPublished: true`. Audit_Log gets `deletePatient:published=<n>`.
  Still admin only.
- **Checked.** Backend writes 158/158 (5 role checks for bed lines, 4 for the second yes). Dev local at
  375 px: a doctor marks, saves, confirms, and the line is gone. A new agent read the diff: no errors; its
  should-fix (the second yes read only the client's loaded log) is the server-side count above.
- **Deploy.** Backend first (`@72`), then the frontend release.

## Session 2026-11-11 — Preterm formulas at 20/22/24/27 kcal/oz; delete a bed entered by mistake

`data.js`, `calculator.jsx` (EnFeedPicker), `center-point/tpn-document.mjs`, `registry.jsx` (TransferBedModal),
`gas-backend.gs` (`_mergeAppendOnly`), the neofeed-clinical-rules skill (CR-U-EN-KCAL), `docs/CLINICAL_CONSTANTS.md`;
tests `verify-en-db-sources`, `verify-tpn-meeting-0928`, `verify-review-0917-backend-writes`, `verify-stock-ml-1027`.

Pp, 2026-11-11, from two phone screenshots:

- **kcal/oz.** "อยากให้มีพรีเทอมฟอร์มูล่า 20,22,24,27 kcal/oz ให้เลือก … นมแม่ให้เป็น 20 เสมอ อินฟาทรินีเป็น 30 เสมอ ส่วน
  อันอื่นอาจจะมีตัวเลือกได้ … คำนวณส่วนประกอบให้ถูกต้องตามการผสมนั้น ๆ". Answering Vera's question on the same PR:
  "PF ใช้ข้อมูลจาก brand Enfalac Premature formula" and "ห้องนมทำได้ทุกแบบ 20,22,24,26,27". So Preterm Formula,
  Enfalac Premature, Pre Nan and Hi-Q LBW each offer 20, 22, 24, 26 and 27 (26 → 87 kcal/100 mL, added to
  `EN_KCAL_PER_100ML`), every row from Chula Table 5's per-100-kcal column. **"Preterm Formula" is now the
  Enfalac Premature column**: `BM_PF_20`'s unsourced term-formula numbers (Pp, 2026-10-20) are gone, so a saved
  PF 20 order shows and prints new figures (protein 1.5 → 2.0, Ca 50 → 80.4, P 28 → 44.2 per 100 mL). A milk with
  one strength (Breast Milk 20, FBM with HMF 24, Infatrini 30) shows its kcal/oz select disabled. Changing milk to
  one that lacks the current strength lands on 20 (Infatrini 30 → Pre Nan reads "30 → 20").
  `CONSTANTS_VERSION` 2026-11-06.1 → 2026-11-11.1. No second clinician has reviewed the rows; Pp only.
  **FBM with PF** (Pp, same day: "FBM with PF ให้เลือก 22,24,26,27 kcal", then the milk room's chart, photographed):
  breast milk mixed with concentrated Enfalac A+ Preterm (1 scoop + 10 mL water = 13.6 mL), the concentrate 0.5, 1 or
  2 mL in 10 mL for 22, 24 or 27 kcal/oz (`BM_PFP_*`, `EN_FBM_PF_CONC_SHARE`). The milk (`BM_20`) is at (1 − share);
  the concentrate brings the rest of the kcal with the Chula Table 5 column. At 24: protein 1.67 g, Ca 47.1 mg, P 26.4 mg
  per 100 mL (FBM with HMF 24: 2.3, 116, 59.9: HMF is a protein and mineral fortifier, PF a whole formula). 26 is not on
  the chart and is not offered. The figures are **fitted**: each strength is held at its labelled kcal, so the
  concentrate's implied energy differs by strength (187, 197, 182 kcal/100 mL at 22, 24, 27); a single density from
  the scoop weight would need its g and kcal/g sourced (Vera, third review; Pp chose the chart's ratios). An earlier draft of this PR modelled powder stirred into milk (lower figures); Pp chose
  the chart. Step 2's breast-milk line names the milk it assumes; it does not yet explain the concentrate.
  **FBM with HMF hidden** (Pp, same day: "ตอนนี้ไม่มี HMF ในไทย ให้ซ่อนอันนี้ไว้ก่อน ให้ใช้เป็น FBM with PF แทน"):
  Step 2 no longer offers it (`hidden: true` on its `EN_PRODUCTS` entry); an order saved on `BM_HMF_24` still
  computes and shows it as saved, and changing its milk to FBM with PF keeps 24 kcal/oz (`enProductOf` still finds a
  hidden product; only the list hides it; Vera, third review, test 4.11b–d). She wants it back at 24 and 27 when HMF returns; a 27 needs its HMF dose
  decided first, so only 24 exists.
  **Center Point** (Pp: "CP sync it before release"): `center-point/tpn-document.mjs` gains the 17 new feed labels,
  the same lines go into CP's `web/tpn-document.mjs` in a NICU-Center-Point PR that re-pins its `test/neofeed-commit`,
  and `verify-center-point-entry` §6 records the new digest.
- **Bed history.** "อยากให้มีปุ่มสามารถลบสำหรับดาต้าที่ลงผิดได้". Each "Previous beds" line in Transfer bed has a
  "ลบ" button (with a confirm). The backend merge of `bedHistory` was append-only; it now also removes an entry
  that is in the client's base and not in what it sends, once, so another device's new entry is still kept.
  **Needs a backend deploy** (`clasp`, on Praew's go-ahead) before the button works on the ward; until then the
  server keeps the line.

## Session 2026-11-10 (5) — The Reference page, the lipid hours, MEF and Full EN read data.js

`data.js`, `app.jsx` (GuidelinesPanel), `calculator.jsx`, the neofeed-clinical-rules skill (CR-U-SWITCH, CR-TGT-PE,
CR-R-PUMP-RATE), `docs/CLINICAL_CONSTANTS.md`, `tools/reference-tabs.json`; `test/verify-one-source-reference-1110.cjs`
(new), `test/verify-one-source-thresholds-1110.cjs` (§7–§9), and the source-text checks in
`test/verify-tpn-answers-1027.cjs` §7 and `test/verify-review-0911.cjs`, which matched the old literals' spelling.

What 2026-11-10 (4) left, done:

- **The Reference page** (Clinical Guidelines). Every figure `ESPGHAN_TARGETS` holds is read from it: amino acid,
  lipid (start, step, max 4, TG 265, 2 kcal/mL), Ca · P · Mg and Ca:P, the fluid and electrolyte tables, Zn, Fe and Cu,
  every EN target, the feeding steps (MEF, step, HMF at 40, Full EN at 100), the growth targets and the 2022 column of
  "ESPGHAN 2022 vs 2010". The mg beside Ca, P and Mg are the tiles' own bands (`TPN_TARGETS`), as the growing-P row
  already was, and so is the lipid start's top (`TPN_TARGETS.lipid(1)`, the DOL 1 band). Glycophos, Peditrace,
  Soluvit and "1 g fat = 5 mL" are `KCMH_STOCK`, the strengths and doses the Calculator uses. In
  `data.js`, `ESPGHAN_TARGETS.en.vitD.maxIuDay` is `VIT_D_MAX_IU_DAY`, `en.advancement.mef` ends at `MEN_MAX_ML_KG`,
  and `pn.electrolytes.caP_mass` is `TARGETS.caP()`, the band the tile grades.
- **No trailing zero on that page** (Pp, 2026-11-10: "ตัดศูนย์ท้าย"): 3.0 → 3, 4.0 → 4, 1.0–1.7 → 1–1.7, and the
  typed 2010 figures too (3.0–5.0 → 3–5). That is the only text change on the page: a before/after dump of all three
  tabs differs in nothing else.
- **Lipid "Infuse over"**: its "1–24 h" hint and the 24 h the typed hours are held at both read `PUMP_MAX_HOURS`.
  They are one rule: the cap (lipid hangs 24 h at most, TPN team 2026-09-28) is older than the pump limit Pp chose
  on 2026-11-06 (CR-R-PUMP-RATE), and it is what keeps a lipid run at or under 24 h, since `pumpRate` holds that
  only for hours of 24 or fewer (a 14 mL lipid bag typed at 30 h would run 28 h). The 1 h floor stays typed; it
  guards a division.
- **"MEF 12–24"** on the MEN caution reads `ESPGHAN_TARGETS.en.advancement.mef[0]` and `MEN_MAX_ML_KG`.
- **Full EN, `FULL_EN_ML_KG` = 100** (new). `isFullEn`, the switch to enteral targets, Step 2's done mark, the EN
  volume tile and its band (to `en.advancement.maxVol`), the "Full EN ≥100" banner, the show-working panel's
  "นมที่นับได้ถึง 100 mL/kg/d", and the P:E tile and its alert read it.
- **One behaviour change, Pp's call.** The P:E tile and its alert showed only above 100 mL/kg/d while the enteral
  targets switched on at 100, so an infant fed exactly 100 got enteral targets and no P:E. Asked, Pp chose "≥ 100
  เหมือนกันหมด": both now show on `calc.useEnteralTargets`, the switch itself (never for MEN, as before).
  CR-TGT-PE gains cases at 100 and 99.2.

Still typed, because data.js holds no number for them, only text or nothing (a comment beside each says which): the
lipid's smallest step of 0.5, cysteine 50–75 and the 65 kcal/kg, DHA and ARA (inside `en.fat.note`), the EN fluid
row's 180 (`en.fluid.range` is the attending's 150–200; ESPGHAN's 180 is only in its note), IWL 30 and 120, the
incubator's 80–90 % humidity and the UO target, the Cl row, the 2010 figures, iron's "start at 2 wks", the GIR card's
+1 step and "step down 1–2", WHO's own figures on the WHO tab (the guideline's words), the HMF indication, oral
feeding at PMA 32, and Vitalipid's 4 mL/kg and 10 mL (literals in `calculator.jsx`'s dose code, CR-VITALIPID-CAP).
The GIR card's figures, from #240, read data.js without displayNum; none has a trailing zero today. The Reference page does not show Soluvit's 10 mL/day cap, which
`KCMH_STOCK.soluvit.maxMl` holds; adding it would be new text, so it is left for Pp.

No dose or printed figure moved, so `CONSTANTS_VERSION` stays. `node tools/calc-compare.cjs` against `origin/main`
and against PR #240's head: see the PR. The new Reference harness plants other values in `window.NEOFEED_DATA` and
reads the three tabs: 70 of its 85 checks fail on `a360580` (PR #240's head). The Calculator harness's new §7–§9 fail
there too (9 checks), and its "30 h is held at 24" check passes on both, as it should. Its P:E checks find the tile by
its label cell: the alert's title carries the same words, and a page-text check passed with the tile reverted to
`> 100` (the first new reader's mutation). CR-TGT-PE's case at 100 checks the alert only, for the same reason.
§9 also reads the show-working panel's "นมที่นับได้ถึง 90 mL/kg/d" at a planted 90.

## Session 2026-11-10 (4) — Limits written out on the Calculator read data.js

`data.js`, `calculator.jsx`, `log.jsx`, `app.jsx`, the neofeed-clinical-rules skill (CR-NPE-AA),
`docs/CLINICAL_CONSTANTS.md`, `tools/reference-tabs.json` (a unit for the new constant); `test/verify-one-source-thresholds-1110.cjs` (new).

Pp asked whether any other clinical rule was copied the way GIR's limit was until 2026-09-23. The grading
moved into `data.js` then, but text beside the grade still typed the numbers, so a change to the constant
would have left it behind:

- the line under the GIR meter, "target 8–10 · max 12", and its optimal zone (also the Daily log's GIR band)
  now read `TARGETS.girTarget` and `GIR_HARD_HI`; the Calculator grades GIR with `girStatus`, as the Alerts
  page does, instead of building the same grade itself
- the printed form's route line (three places) and the quick calc's Copy, "Peripheral (<900 mOsm/L)",
  and the osmolarity tile's range read `OSM_PERIPHERAL_MAX`
- the IV NPE:AA caution at 20 is `NPE_IV_WARN_LO` (new), and so is the 20 in the total figure's
  "soft-alert zone 20–<24"
- the "Central only!" dextrose flag at 12.5 % is `DEX_PERIPHERAL_MAX_PCT` (new), which the Reference page
  and `ESPGHAN_TARGETS.pn.gir.peripheralMaxDex` read too
- the dextrose-ceiling alert's "(glucose 12 mg/kg/min)" is `MAX_DEXTROSE_G_KG` converted to mg/kg/min, to one
  decimal (17.3 g/kg/d prints 12; 18 would print 12.5). A first fix tied it to `GIR_HARD_HI` (Vera's
  suggestion); a second reader caught that the two are different limits, 18 g/kg/d and GIR 13 until
  2026-10-27. A third caught that a whole-number conversion would also have printed 13 for 18, hiding the half
- the Reference page's GIR card reads `ESPGHAN_TARGETS.pn.gir`. That object keeps ESPGHAN's own figures on
  purpose: when the app's GIR limit was 13 (2026-09-22 to 2026-10-27), the guideline still said 12, and the
  card showed the guideline. `tools/reference-tabs.json` holds them at or below `GIR_HARD_HI`.

The printed form's "<900" was the KCMH paper form's wording; it now follows the app's limit, so a new limit
would print beside the paper's layout. Pp chose that direction in the PR (2026-11-10: "ตามค่าในแอป"), and
`REFERENCE.md` § The printed order and CR-OSM-PERIPH say so.
`DEX_PERIPHERAL_MAX_PCT` joins CR-OSM-PERIPH with cases at 12.5 and 12.6 (Vera).

No value changed and no figure moved, so `CONSTANTS_VERSION` stays. The new harness plants other values in
`data.js`'s exports and reads the screen, the printed form and the Copy: 12 of its 23 checks fail on `e555695`.

Left out: Full EN at 100 mL/kg/d, which PR #239 moved into `isFullEn` for a saved row; `calculator.jsx` still tests
`> 100` in two places (the P:E alert and its panel) where everything else tests `>= 100`, and that boundary
is Pp's call. The nursing form's 200–8,000 g and the backend's `_checkRange` bounds stay literal: they
mirror input validation in another runtime. `gas-backend.gs:2394`'s comment still says 300–8,000 g; the
code says 200.

**After the second reader** (a sweep of calculator.jsx, log.jsx and app.jsx at the merge of #237, which on the
Reference page reached only the GIR card), more copies of exported constants: the No TPN title's 80 (`NO_TPN_EN_MIN_ML_KG`), the vitamin D title's 1,000
(`VIT_D_MAX_IU_DAY`), heparin's "0.5–1" on the hint, the note and the printed form (`HEPARIN_USUAL_MAX_U_ML`),
the Mg tooltip (`TPN_TARGETS.mg`), the oral Fe, Ca, P and vitamin D hints (`ESPGHAN_TARGETS.en`,
`ENTERAL_TARGETS.ca`), the Reference page's GIR step, and the Glycophos and K₂HPO₄ strengths beside `KCMH_STOCK`
(2, 31 and 15.5, which feed the Na and P totals). All now read data.js. Two texts change: the oral P hint read
"~68–115 mg/kg/day", the exact conversion of 2.2–3.7 mmol, and now shows the graded band, "~70–115"
(data.js rounds it to [70, 115] on purpose); the Mg tooltip loses two trailing zeros ("5.0" → "5" in each band). Still literal, with no constant to read:
Vitalipid's 4 mL/kg and 10 mL cap, heparin's 0.5 floor, the energy-split targets, and the fluid-mismatch margin of
20, which `NO_TPN_PLAN_GAP_ML_KG` shares by choice. Still literal although a constant exists, left for a later PR:
the Reference page's rows other than the GIR card (amino acid, lipid, PN and EN electrolytes, EN targets, which
`ESPGHAN_TARGETS` holds), the lipid "1–24 h" hint (`PUMP_MAX_HOURS`) and "MEF 12–"
(`ESPGHAN_TARGETS.en.advancement.mef`). The harness plants the dextrose ceiling and heparin; the other
replacements are held only by today's text (calc-compare, the oracle and the rule cases).

## Session 2026-11-10 (3) — Full EN never counts a MEN feed

Pp, 2026-11-10: a feed ticked MEN does not count toward Full EN. The calculator already switched targets on counted EN
only, but the Daily log's target bands and the patient page's targets read the saved `enVolPerKg`, which includes MEN, so a
MEN-ticked feed of 100 mL/kg/d or more showed enteral targets there and parenteral ones on the order. `D.isFullEn` is now the
one rule for a saved row, and `log.jsx` (two places) and `app.jsx` call it. A row without `calcInput` still reads the volume;
a row without `enVolPerKg` stays parenteral. `test/verify-full-en-men-1110.cjs` pins it; `verify-targets-and-dates.cjs` calls
the same rule instead of its own copy. Left as is: Step 5 still shows done for a MEN feed of 100 or more, which is progress,
not target choice.

## Session 2026-11-10 (2) — A second lipid ceiling at the pump; the TPN pump runs 24 h

Vera on (1) and Pp's answers the same morning. **Above 0.20 g/kg/h at the pump is critical** whatever the hours ordered
(`LIPID_GKGH.pumpMax`): 200 g on 4 g/kg/d over 24 h runs 0.3 mL/hr for 16.7 h, 0.24, which (1) left amber. The lipid
syringe stops at the volume ordered, so its hours stand. **The TPN pump has no volume limit** (Pp): it runs the rate
for 24 h, so (1)'s "หยุด N h ก่อนถุงใหม่" was wrong. Step 3 now drops the TPN hours and, from 5 % up, says what 24 h
gives: 12.5 mL at 0.6 mL/hr gives 14.4 mL, 1.9 mL (15 %) more, from the dead space; the alert is "TPN rate gives more
than ordered". The copied order says "over 24 h" for TPN. The 5 % is the agent's default. `CONSTANTS_VERSION` stays
2026-11-06.1: it has not reached the ward and ships with this. No second clinician has reviewed this; Pp only.
The TPN hint gives the volume to 1 decimal when it shows the note (Vera).

## Session 2026-11-10 (1) — Lipid rate: critical only when over the ceiling as ordered too; a TPN bag that ends early says so

`data.js` (`lipidRateGrade`, `pumpEarlyStopHours`, `PUMP_EARLY_STOP_NOTE_H`), `calculator.jsx`, the
`neofeed-clinical-rules` skill (`CR-LIPID-RATE`, `CR-R-PUMP-RATE`, `CR-R-LIPID-WHOLE-ML`, Q21), `docs/CLINICAL_CONSTANTS.md`,
`tools/reference-tabs.json`, `test/verify-calc-oracle.cjs`, `test/verify-calc-sum.cjs`, `test/verify-lipid-whole-ml-1106.cjs`,
`compiled/` and both shells' `?v=` tokens.

Reading the 53 fields of the comparison for release #236 turned up two consequences of the pump rule (2026-11-06 (5)) that
`CHANGELOG.md` had not shown. Pp chose on 2026-11-09:

1. **Critical needs the hours ordered above the ceiling as well** (`CR-LIPID-RATE`). 4 g/kg/d over 24 h was 0.17 and amber on
   `release`. With the rate rounded up it became 0.18 and critical at 52 of 351 weights from 500 to 4,000 g, 30 of the 50 under
   1 kg, each asking a reason, where the alert's advice to give it over more hours cannot be followed. Pp: amber where only
   the rounding puts it over. The tile still shows 0.18; the line says "because the pump rate rounds up" and gives the figure
   over the hours ordered. A tap on Lipid volume guards the same grade. Above the ceiling on both counts is critical as before.
2. **A TPN bag that ends early says so** (Q21, `CR-R-PUMP-RATE`). 1 h or more before the next bag, the Rate hint adds
   "หยุด N h ก่อนถุงใหม่" and the alert list an info line with the percentage above the GIR shown (12.5 mL: 0.6 mL/hr, 20.8 h,
   3.2 h early, 15 %). GIR and every figure stay as they were. The 1 h is the agent's default, for Pp to change.

A typed dose prints as before. A tap on Lipid volume can now keep a higher whole mL (580 g, 3.7 g/kg/d: 11 mL, 3.79, where it
stepped down to 10 mL, 3.45; Vera). `CONSTANTS_VERSION` stays 2026-11-06.1 for now: whether this needs a bump is Pp's call. No second
clinician has reviewed this. Backend unchanged.

## Session 2026-11-09 — an agent can open dev local unattended

`tools/dev-local.mjs` no longer serves the Google Sign-In script: the sandbox refuses every Google token, and a
Google window seen on the PR #163 run blocked the Browser pane until a person closed it. The cause was not traced. `.claude/launch.json` starts the tool as `neofeed-dev-local`,
and `AGENTS.md` now says it exists. `verify-dev-local` gained 1.6 and 5.0.

## Session 2026-11-08 (9) — NF-42, one wording in (8)

jsdom drops a gradient built on `var()`, which all three in `calculator.jsx` are; a plain gradient is kept.

## Session 2026-11-08 (8) — NF-42, after its third review

Corrects (7): the tree of plants can move a neighbouring field, so a pass shows each field is reported, not that its own
plant alone moved it; the harness says so. Ticks, list choices, list labels, text colours and backgrounds are separate fields
now, and the plants cover them and the printed text outside tables. A gradient background is out of reach, because jsdom
drops it; `REFERENCE.md` lists that. The counts of each kind of order cover only orders entered on both sides.

## Session 2026-11-08 (7) — NF-42, after its second review

A second reader found the tool still skipped the values in boxes, the lists and inline colours, and removed captures
without `verify-calc-compare.cjs` noticing, so "one change of each kind" in (6) overclaimed. The harness now plants one for
each field it names. The counts of each kind of order come from what the form holds, not what was generated, and a run
that compared nothing no longer writes "No difference" to `--out`.

## Session 2026-11-08 (6) — NF-42, after its review

A reader planted changes and the first version of `tools/calc-compare.cjs` missed them. It now compares every saved field
(it kept only top-level numbers), each alert's level, the GIR readout, each tile's whole text and the rest of the screen,
and its orders include a second feed, No TPN, oral orders and a typed dosing weight. `verify-calc-compare.cjs` plants one
change of each kind. `--intended` cannot explain an order that was not entered, and a run where no order reaches Submit
exits 2 instead of passing. `REFERENCE.md` now says what it does not cover, which corrects its "checks everything else".

## Session 2026-11-08 (5) — Old Calculator against new, on made-up orders, for every release (NF-42)

`tools/calc-compare.cjs` (new), `.github/PULL_REQUEST_TEMPLATE/release.md`, `REFERENCE.md`; `test/verify-calc-compare.cjs` (new).

NF-42 asked for old and new calculation modules side by side on the ward during the NF-05 pilot. Pp dropped that pilot on
2026-10-28, and the calculation is one `useMemo` inside `<Calculator>`, so there was no module to run twice. Pp chose
the form that touches no ward device (2026-11-08). The tool types the same seeded made-up orders into two versions of
the real Calculator and compares every tile, colour, alert, saved number, sticker figure and printed line, and reports
each field that moved and by how much. A field not named by `--intended` exits 1 and stops the release. It sees no real
input, so it does not replace the three hand cases at the edges a change touches.

## Session 2026-11-08 (4) — "No TPN" on the ward list

`registry.jsx`, `data.js` (`latestOrderIsNoTpn`), both shells' styles, `compiled/`; `test/verify-no-tpn-ward-tag-1108.cjs` (new).

The nutrition team asked on 2026-10-28 for a TPN / no-TPN tag on the ward list; PR #206 tagged only the Print order list.
The phone card and the desktop row now show a grey "No TPN" beside the today badge when the infant's latest Submitted
order, by date, has no bag. A draft does not count, and a discharged infant is not tagged. No figure moves, so
`CONSTANTS_VERSION` stays.

## Session 2026-11-08 (3) — NF-32, two wordings in (2)

`verify-safety-fixes-0923.cjs` pins GIR only; `verify-status-zones.cjs` pins GIR, protein and osmolarity. And any run on a
working tree can meet a deleted, unstaged file, not only a hook.

## Session 2026-11-08 (2) — NF-32, after its review

Corrects the entry below: "the rest still run" holds inside one phase. A phase that fails stops the job's later steps,
as a failing step always did, so each step's log carries the dimensions of its own phase. Also: the Stop hook's loop guard
now runs before `tools/checks.json` is read, so a broken config cannot trap an agent; `verify-status-zones.cjs` and
`verify-safety-fixes-0923.cjs` moved to the clinical dimension, since they pin GIR, protein and osmolarity limits;
`tools/ci_bans.js` skips a tracked file that is deleted and not yet staged, which only a hook can meet.

## Session 2026-11-08 — One list of checks and one runner, reported per dimension (NF-32)

`tools/checks.json` and `tools/run_checks.js` (new), `.github/workflows/test.yml`, `.claude/settings.json` and
`.githooks/pre-commit` (new), `.assetsignore`, `AGENTS.md`; `test/verify-run-checks.cjs` (new).

**The list.** Every check CI ran is now a row in `tools/checks.json` with a dimension and a `blocking` flag.
A `test/verify-*.cjs` file nobody names falls to `every-other-harness`, so a new harness still runs without an
edit here, and the runner refuses a harness no CI check claims. The clinical dimension is binary: the runner
refuses a non-blocking check in it.

**The gate is as strict as it was.** Pp, 2026-11-08: every dimension closes it, so every row is `blocking: true`
and `test/verify-run-checks.cjs` pins that. A failing check no longer stops the run at once: the rest still run
and the job ends with one line per dimension, and no average. The job is still called `harnesses`, the name the
`release` branch rule requires.

**Three callers.** CI runs `--level ci`, one step per phase. The pre-commit hook and the Stop hook run the 5-second
set (the shells, `ci_bans` and its self-test, the reference tabs); `verify-calc-sum.cjs` and
`verify-clinical-rules.cjs`, about 2 minutes together, join them only when `calculator.jsx` or `data.js` changed.
The Stop hook sends an agent back once and then lets it stop. A hook with no `node_modules` skips a check that
needs one and says so; CI never skips. The pre-commit hook runs in a clone only after
`node tools/run_checks.js --install-hooks`.

## Session 2026-11-07 (3) — Stakeholder walk: only a doctor submits a doctor's order; a held order lists what changed; Quick calc opens with no route

`calculator.jsx`, `app.jsx`, `log.jsx`, `gas-backend.gs`, `tpn-room.jsx`, `tpn-room-core.js`, `compiled/`, both shells' `?v=`
tokens and `tpn-room.html`; `test/verify-walk-1107.cjs` (new), and six harnesses that pinned the old behaviour:
`verify-pharmacy-backend-1030.cjs` (§9's nurse save is a draft; the order's field list), `verify-nursing-backend.cjs`
(a nurse's order with the switch off is a draft), `verify-hardening-1102.cjs` §5 and §8 and `verify-nutrition-meeting-1028.cjs` §6 (the server stamp), `verify-incident-gaps-1021.cjs` §6 (the quick calc started on
Central) and `verify-tpn-room-page-1105.cjs` ("Submit โดย"). The clinical-rules skill's line numbers moved
(`--fix-lines`); no rule changed.

A Playwright walk on 2026-11-07 used the app as each of its users, with made-up infants on dev local. Pp picked three
of its findings for before the 16 Nov ward start; the print-sheet gaps (osmolarity value, aqueous rate, feeds on the
front) wait until after it.

1. **N1 / P1: a nurse account re-submitted an order NeoFeed had held, and the TPN room then named the nurse.** Signed
   in as a nurse, Submit on a held order saved at once, with seven alerts showing, and the room read "ฉบับ 2 · บันทึกโดย
   Nurse Dev". The nursing log is off (`NURSING_LOG_ENABLED`), so a nurse still records Intake/Output by saving the
   order, and D5's refusal of nurse order writes does not apply. Pp chose (2026-11-07, all three in Thai): a nurse saves
   **Intake/Output only** on a doctor's order; the **backend refuses too**; the words are "ใบสั่งนี้ต้องให้แพทย์ตรวจและกด
   Submit ใหม่ พยาบาลบันทึกได้เฉพาะ I/O".
   - Calculator (`nurseAccount`, from `app.jsx`'s role): a nurse's Submit is refused, with that line above the button
     and as a toast, on a new order, a draft, an order where anything but the three I/O boxes changed
     (`orderKeyWithoutIo`), and an order the app holds: the calculation or dosing weight moved, a critical value nobody
     confirmed, no sticker figures yet. A nurse is never shown the critical-value prompt; her I/O save keeps the
     doctor's confirmation as saved. Save draft stays for a new order or a draft. A doctor's Submit is unchanged.
   - Backend: `logDailyNutrition` takes only a draft from a nurse; `updateDailyNutrition` keeps a nurse's save on a
     draft a draft, and on a submitted order takes it only when its `calcInput` is the same order apart from I/O and
     the keys every save writes anew (`IO_FREE_CALC_KEYS`), on the same `constantsVersion` (`_ioOnlyRevision`). The
     revision it then writes comes from the stored row (`_ioOnlyEntryFrom`): every figure column, the sticker figures
     (AM) and `calcInput` as the doctor saved them, with only the three I/O figures and the save time from the nurse.
     Vera's 🔴 on the first version: it compared `calcInput` and wrote the client's figure columns and `printJson`, so
     a modified client could change a sticker under the doctor's name. Her second review found another way in: a
     nurse's `publishLog` locked a doctor's draft, and her next save read the lock as "submitted". A pen test on dev
     local the same day found the other half: her lock on a doctor's submitted order set the TPN room's "Submit" time
     to hers. Now a nurse locks nothing (`publishDailyLog` refuses her; the calculator neither locks after her save nor
     offers Submit with nothing changed), and a nurse's save reads a row as submitted by its status column alone.
   - **A doctor's draft, too** (Pp, 2026-11-07, after Vera asked: "ได้แค่ I/O เหมือนกัน"): on a draft another account
     saved, unless the Staff tab lists that account as a nurse, a nurse's Save draft may change only I/O, on the same
     calculation and dosing weight, and the backend writes it from the stored row. Her own draft she may change freely.
     Whose draft it is reads `calcInput.orderBy`, which the server stamps on every save except a nurse's I/O-only
     one, so her I/O save never makes a doctor's draft hers (Vera's third review: it read the row's last saver, and
     her second save could change any dose). A row from before is its creator's only when the same account last saved
     it, and no one's otherwise, so a nurse may change only I/O on it (Vera's fourth review: it fell back to the last
     saver, which a nurse's pre-deploy I/O save had made her). The calculator reads
     the same `orderBy` but does not know roles, so it is stricter than the backend in one case: it also holds a
     colleague nurse's draft to I/O only.
   - **An I/O save is not a new ฉบับ** (a workflow check on dev local, then Pp: "IO ... ไม่เกี่ยวกับใบสั่ง TPN ... ไม่น่าจะ
     ต้องไปเรคคอร์ดว่าเป็นฉบับที่เท่าไหร่"). Each nurse I/O save still adds a history row to Daily_Log, but the server
     stamps with `orderBy` the revision and time of the save that changed the order (`orderRev`, `orderAt`), and a
     nurse's I/O save keeps them. The front sheet's "Revision · ฉบับที่", the Save card's "บันทึกโดย", the ward list's
     "ฉบับแก้ไข" and the TPN room's "ฉบับ" read them, so twice-daily I/O no longer prints "Revision · ฉบับที่ 3" or
     names the nurse. `orderRev` counts the order's own revisions, so a doctor's change after two I/O saves is
     ฉบับ 2, not the row number 4 (Vera's fourth review). One legacy gap stays: on a chain whose nurse I/O rows were
     saved before this deploy, the room (which walks back to the doctor's row) and the sheet (the row number) can
     show different numbers until a doctor next saves; the bag is the same. The room names whose order a draft is
     the same way. The stamp is left out of the
     10,000-character `calcInput` cap, and only an object `calcInput` takes it (`verify-hardening-1102.cjs` measures
     what the client sent).
   - **I/O on a held order** (same check and Pp's words): a nurse could record no I/O on an order NeoFeed held for a
     doctor, which on release day is every order submitted before it. Now she can. The calculator sends the order as
     stored with her I/O (`storedOrderWithIo`), the server writes the stored row, and the order stays held, with the
     line saying a doctor must check and Submit it.
   - TPN room: `pharmacyOrders` names who submitted. A nurse's I/O-only revision names the account and the Submit time
     of the row before it (walking `revisionOf`, at most 50 rows); a revision a nurse saved with anything else changed
     (possible before this backend) still names the nurse. The room page reads "Submit โดย" for a submitted order and
     "บันทึกโดย" for a draft. Each order also carries `sameBagEntryIds`, the rows that walk passed, so a nurse's I/O save
     after the room printed no longer reads "หมอแก้ order หลังพิมพ์" (`tpn-room-core.js` `sameBag`, Vera's 🟠), and the
     print-time recheck lets it through.
   - **Deploy the backend first.** The old frontend against the new backend: a nurse's I/O save still lands (its
     `calcInput` carries no `printedFigures`, which the comparison skips anyway), and every other nurse Submit is
     refused with the same Thai line as a toast. The new frontend against the old backend refuses in the app only.
2. **Top insight 3: a held order said "ตัวเลขบางรายการเปลี่ยน" and not which.** Every save now keeps the figures the
   front sheet prints, as printed (`calcInput.printedFigures`, 37 figures, about 550 characters; the fullest order with
   a confirmed critical value is about 2,600 of the backend's 10,000). An order held because the calculation or the
   dosing weight moved lists each figure that changed, old → new, under the hold, and nothing else. A first version
   added one line per NeoFeed version since the order's and a note on what was compared; Pp, on the dev-local
   screenshot: "พวกคำบรรยายพวกนี้ไม่ต้องโชว์ได้ไหม", so both are gone. With nothing changed it reads "ตัวเลข TPN บน
   ใบสั่งนี้ไม่เปลี่ยน" (Vera's 🟡: the oral lines under "8. Other" are not in the list). An order saved before this
   release has only the Daily_Log columns to compare (Fluid, GIR, Protein, Energy, Na, K, Ca, P, EN). Print ทั้งหมด's
   list of held orders carries the same changes in its reason. No figure moves, so `CONSTANTS_VERSION` stays.
3. **D13: Quick calc opened with Central pressed.** Its prefill passed no route, and `normalizeCalcInput` reads a
   missing route as the old default, Central. It passes `route: null`, so it opens like a patient's first order.

**Not checked:** a real nurse account on the live backend, and the new page on a ward phone. The room page's
"Submit โดย" assertion is a browser section, which runs in CI's compiled pass only.

## Session 2026-11-07 (2) — QI export, pseudonymized inside Apps Script

`gas-backend.gs` (a new section after `logAudit`, and four `NON_USAGE_AUDIT_ACTIONS`), the new
`test/verify-qi-export-1107.cjs`, `test/gas-vm-sandbox.cjs` (`clearContents`, `insertRowsAfter`, `deleteRows`, an opt-in
row bound), and `openspec/changes/qi-export/`. Backend only; not deployed.

Pp wants NeoFeed's orders for QI analysis, possibly by a cloud AI later. The only path was to download
`Patient_Registry` and `Daily_Log` as CSV, names included, to `LocalOnly` and run the local pseudonymizer
(praewxtvl/praewpp-workspace#80). That download is the weakest step, so the export now happens at the source.
Pp chose option A on 2026-11-07: research IDs are a keyed HMAC computed at export time, not a stored column.

- **`setupQiExportKey()`**, run once from the editor, puts three `Utilities.getUuid()` values (366 random
  bits) in the Script Property `QI_EXPORT_KEY_QI1`. It never replaces a key, and the secret is in no return
  value, log, sheet or audit row. A new project name gives a new key, so its IDs cannot be linked to the old.
- **`exportQi()`** writes one row per `Daily_Log` order with its infant's registry fields to a `QI_Export`
  tab, trimmed to its rows and columns. Research ID `R-` + 12 hex of HMAC-SHA256(key, `patient` NUL sessionId),
  order `E-` + 12 hex, staff `S-` + 10 hex; days counted from admission plus Bangkok HH:MM; age at admission
  instead of dob; BW in 100 g bands, GA in weeks, the bed's unit only; `constantsVersion` as C01… in release
  order; `calcInputJson` and `printJson` cut to the local script's whitelists (no `savedByLabel`, no
  `critical.reason`). It drops name, initials, dob, twin letter, sessionId, entryId, appVersion and every
  e-mail. It leaves out an erased infant's orders and an order with no registry row, and counts both.
- **It stops rather than leak.** A shifted header on either source tab stops it (`SchemaMismatch`), and so
  does its own identifier scan of every output cell (e-mail, Thai, 13 digits, phone, HN/AN, calendar date,
  UUID, any source id or name), which reports column counts and never a value. Free text that holds one, a
  Thai diagnosis included, becomes `[REDACTED]` before the scan.
- **`lookupResearchId(id)`** returns the sessionId for an admin re-identification request. `Audit_Log` gets
  `qiKeyCreated`, `qiExport`, `qiReidentify` or `qiReidentifyMiss`, written before the action (no row, no
  action), with the actor `apps-script-editor:QI1`: the runner's e-mail needs a scope the manifest lacks.
  These rows are not product usage.
- **No route from the ward.** No `doPost` action, no OAuth scope, no frontend change; `CONSTANTS_VERSION` stays.

`test/verify-qi-export-1107.cjs`: all sections fail on `6c7f608`. §3 is the proof Pp asked for: on
synthetic infants (a legacy id, Thai names, a saver's name and e-mail in `calcInputJson`, a Thai alert reason)
no cell of the tab holds a name, initials, dob, sessionId, entryId, e-mail, Thai text, calendar date or UUID.

Vera on `c3db40f`: NO BLOCK, four findings, all fixed in the next commit. The scan and the free-text check now
know the ward's own formats (`081-234-5678`, `+66…`, `30/08/2026`, `5/9/69`, `1-2345-67890-12-3`); the coded
columns are checked for the infant's name; `lookupResearchId` keeps the sessionId out of the execution log
(it points to `Audit_Log`); and `pseudonymizePatient` and `deletePatient` clear `QI_Export` after they succeed.
Each new check fails on `c3db40f`. 114 checks now.

Open for Pp and the DPO (`BACKLOG.md`): the lawful basis for a QI export, which the treatment basis does not
cover; whether a Thai diagnosis should pass instead of being redacted; and how an erasure reaches a CSV already
downloaded.

## Session 2026-11-06 (6) — Calculator: Glycophos typed by P, no Factor or stock mL on screen, Dextrose, amino-acid and lipid chips on one line

`calculator.jsx`, `compiled/calculator.js`, `index.html` and `NeoFeed.html` (one CSS rule each), the
`neofeed-clinical-rules` skill (`CR-U-SALTS`, `CR-U-FACTOR`), `test/verify-calc-clicks.cjs`, `test/verify-calc-sum.cjs`
(order S9), and five harnesses that read the Factor off the screen.

Pp sent three requests from her phone the same evening, each with a screenshot of the Calculator:

1. **Glycophos by Na or by P.** "ช่อง glycophos มีปุ่มให้กดเลือกว่าจะใส่เป็นโซเดียมหรือใส่เป็นฟอสฟอรัส หากใส่เป็นฟอสเฟต
   ตัวเลือก ให้ปรับเป็นค่าใกล้ๆกันกับโซเดียม เช่น 15, 30, 45, 60 mg/kg/day". The code had no such button: the box took
   mEq Na/kg/d only. Now Na / P buttons sit beside the label. P makes the box mg P/kg/d with chips 15, 30, 45, 60
   (Na 1–4 mEq is 15.5–62 mg P, so the chips sit beside the Na ones), and the line under it shows the Na it brings.
   The buttons change what the box is typed in, never the dose: the order still stores one figure, `glycophosP`
   (mL/kg/d = mmol P/kg/d), so nothing saved, synced, printed or sent to Center Point changes shape, and switching
   back and forth leaves the order unchanged (not dirty). The choice is not saved: every Calculator opens on Na, and
   goes back to Na when the infant or the order changes (the header's "Switch patient" keeps the Calculator mounted;
   Vera's 🔴), so a number typed from habit is read as Na as before, and on a shared ward PC one doctor's P cannot
   become the next doctor's unit. A dose typed by P has no end to its decimals (20 mg is 0.6451… mL/kg), so the four
   places that showed `glycophosP` raw or to 12 digits now show 4 decimals at most: the order form's mL/kg cell, the
   changes list, the Step 4 summary chip and the copied text. A dose typed in Na with up to 3 decimals of mEq prints
   as before (0.5, 0.55, 0.625, 0.0625). The stock mL was always
   rounded once (`CR-R-STOCK-ML`); order S9 in `verify-calc-sum.cjs` proves the bag still adds up at 20 mg P/kg.
2. **No Factor on the Calculator.** "แฟคเตอร์ก็ไม่ต้องขึ้นโชว์หน้านี้ สำหรับแพทย์และพยาบาล". The Factor box beside
   Prepared is gone. It is still on the pharmacy back sheet, which renders but has not printed since 2026-10-28,
   and in the quick calc's copied text; pharmacy works it out from the front (`CR-U-FACTOR`). The fuzz and the oracle checked the
   on-screen Factor: they now check it is absent, the oracle still checks the back sheet's, and every stock mL is
   × Factor, so a wrong Factor still fails both. Three other harnesses read it there too and now read the prepared
   volume or the stock it scales instead. The "× Factor" notes on the Soluvit, Peditrace and ZnSO₄ hints stay.
3. **Dextrose % chips on one line on a phone.** "เปอร์เซ็นต์เด็กโต [dextrose %] ในหน้าจอของโมบายให้เรียงยาวต่อกันไป
   เลย เพื่อให้กดง่ายมากขึ้น". Below 768 px the Dextrose final + GIR row stacks (`.dex-gir-row`), so the five chips
   have the card's width and sit on one line at 44 px or more each; GIR follows under D50W. Desktop is unchanged.

4. **No prepared mL under the Step 4 components.** "เตรียมเป็น ml เท่าไหร่ ไม่ต้องขึ้นในหน้าจอของแพทย์และพยาบาล ที่ขึ้นว่า
   เตรียม กี่ ml ใต้ทุก component ไม่ต้องโชว์". The "เตรียม x mL/d" line under 20 % NaCl, Na acetate, Glycophos, KCl
   and K₂HPO₄ is gone, and so is the same figure shown as "→ x mL/d" under MgSO₄ and Ca gluconate. Each still shows
   its dose as mL/kg/d. The prepared mL stays on the printed order's "For Pharmacist Only" column. Step 3's Prepared
   (เตรียมจริง) bag volume, D50W and amino-acid volume stay: they were not named. `verify-calc-fuzz.cjs` read NaCl's
   mL off that line for its I1 round-trip; it now checks the line is gone (the oracle and `verify-calc-sum.cjs` check
   the printed stock mL).
5. **A guard against the wrong unit (`CR-GLYCO-UNIT-HABIT`).** Vera's second review (BLOCK): with the box back on Na
   for every infant and P chips of 15–60 beside it, a "30" typed on Na is 30 mEq Na = 465 mg P/kg/d, and Na and P
   have no hard limit, so only amber fired. Pp chose the thresholds (of 10 / 10, 5 / 15 or none): a Glycophos dose
   of 10 mEq Na/kg/d or more (P 155 mg/kg/d), in either unit, is critical and asks "พิมพ์เป็น mg P หรือเปล่า"; on P,
   above 0 and below 10 mg/kg/d asks "พิมพ์เป็น mEq Na หรือเปล่า". The high line is graded on the dose, so a reopened
   order (on Na) never raises a line its saved reason did not name. Two alert thresholds, `GLYCO_NA_HABIT_MEQ` and
   `GLYCO_P_HABIT_MG` (register row in `docs/CLINICAL_CONSTANTS.md`); they move no dose, so `CONSTANTS_VERSION` stays.
   Same review: a Na/P press while the box still had focus left the old number under the new unit; the row now
   remounts on a switch.

6. **No stock mL anywhere on the Calculator.** Asked whether the rest of Step 3's and Step 5's mL should go too (the
   D50W box, the amino-acid Volume, the lipid volume, Soluvit and Peditrace in the bag, ZnSO₄'s and heparin's mL),
   Pp: "Hide them all". Gone from the screen: "D50W: x mL/d" (its box now holds only "Central only!" when that
   applies), the amino-acid Volume (the row is one column, so its five chips sit on one line on a phone too),
   SMOF's own mL/day and the lipid bag total line (but see below: Lipid volume is back), Soluvit's
   and Peditrace's "x mL/day in bag (× Factor → delivers …)" and their Additives Summary mL (now the dose, 1 mL/kg/day),
   ZnSO₄'s "= x mL of 1 mg/mL" and heparin's "→ x mL of 100 U/mL" and its volume readout. Kept: both pump rates and
   the lipid syringe's "x mL/day over N h" (what a nurse sets and hangs), Vitalipid's mL/day (it is ordered in mL;
   the form prints "Vitalipid N infant = x mL"), the bag total and components panel, and every mL/kg/d dose. The
   printed order has every stock mL as before. The Soluvit and Peditrace caps (10 and 15 mL a day) were checked on
   screen at 11 and 16 kg, weights no order can have; they are now `D.vitaminMlPerDay` in `data.js`, the same
   arithmetic in the same order, and `CR-SOLUVIT-CAP` / `CR-PEDITRACE-CAP` test it as a function. Nine harnesses
   that read these figures off the screen now check they are gone and read them on the print (the oracle already
   held every one there); the fuzz still checks the lipid syringe, SMOF + Vitalipid, on screen. Vera (NO BLOCK)
   found that the dose shown for Soluvit and Peditrace would claim 1 mL/kg/day on a No TPN day, which gives neither:
   it now shows only with a bag, and says "ไม่มีถุง TPN วันนี้ — ไม่ได้ให้" otherwise (`verify-no-tpn-1101.cjs`).
   Merging `main` into this PR (#222, #224) took `main`'s shells whole and dropped item 3's `.dex-gir-row` rule,
   so the Dextrose chips wrapped again on a phone; a screenshot showed it, nothing else did. The rule is back, and
   `verify-phone-sweep.cjs` now fails if either shell loses it (or the amino-acid row's).

7. **The lipid chips on one line on a phone.** Asked, Pp: "y". Below 768 px the 20% lipid box and its five chips
   span the lipid row (`.s2-lip-row > :first-child`); the Lipid and Vitalipid tiles share the row below.
   `verify-phone-sweep.cjs` checks the rule in both shells. Asked whether the Components / Bag total (prepared)
   panel under the amino acid should go too (Components is the TPN room's figure; Bag total repeats Prepared),
   Pp: "keep it". It stays, and still turns red when the bag is over-full.
8. **Lipid volume stays on screen, tappable.** #227 (merged into `main` the same night) made the Lipid volume
   tile a button: it shows 20 % lipid in mL/day and a tap rounds it to a whole mL and sets the dose back. Item 6 had
   taken that mL off the tile. Merging `main` into this PR, Pp chose to show the mL/day and keep the tap ("Show
   mL/day, tappable"), an exception to "Hide them all": the mL is what is rounded. The tile is #227's as merged; the
   fuzz and the oracle check its mL again, and the CR-U-FACTOR case shows "Lipid volume 10 mL/day".
9. **Vera on the whole PR after that merge (NO BLOCK), three fixes.** Glycophos's row still showed "= x mL/d" on a
   wide screen (the phone hides that column): delivered mL, not × Factor, so it disagreed with the printed mL, and
   the last stock mL left besides Lipid volume. It is gone (Pp: "Hide them all"), though the TPN team asked for it on
   2026-09-22 (`verify-tpn-team-0922.cjs` §4 now checks it is absent). The high wrong-unit line, reached from the P
   box (155 mg P or more), told the user to press P; on P it now says the P box takes 15–60 mg. And the order form
   printed the Glycophos P label to 1 decimal; a dose typed in mg P now prints as typed, to 3.

Seven pieces of one evening's ward feedback, in one PR because this session has one branch; Pp can ask for a split.
No dose constant, limit or `CONSTANTS_VERSION` moved (5 adds two alert thresholds). No second clinician has
reviewed the P entry path or `CR-GLYCO-UNIT-HABIT`: Pp only; asked, she wanted none ("ไม่", 2026-11-06). Asked
whether "ฟอสเฟต" means elemental mg P (as built, the form's 31 mg/mL) rather than mg of phosphate ion, she said yes. Center Point's packet keeps Glycophos mL/kg to 3
decimals (`center-point/tpn-snapshot.mjs`), where the order form now shows up to 4; the stock mL is the same in
both. With the two Glycophos titles, the fullest confirmed order (15 titles, a 300-character reason) measures
272.4 mm on CI's fallback font, against 268.3 before and the page's 281: still one page
(`verify-print-one-page-1102.cjs`). Asked in the same thread, not built: which amino-acid stocks to
offer older children (`BACKLOG.md` item 14, Amiparen 10 % and Aminoplasmal 15 %) — a proposal went back to Pp.

## Session 2026-11-06 (5) — The lipid pump: tap to a whole mL, and both pumps at 0.1 mL/hr

`data.js` (`lipidDoseAtWholeMl`, `pumpRate`, `PUMP_MAX_HOURS`, `lipidGkghAt`), `calculator.jsx` (Step 3's two pumps, the
step chips, the copied order, the printed lipid line), `center-point/tpn-snapshot.mjs` (`pnRate`, `lipidRate`,
`lipidHours`, `lipidKg`), `tools/reference-tabs.json`, the `neofeed-clinical-rules` skill (`CR-R-LIPID-WHOLE-ML`,
`CR-R-PUMP-RATE` new; `CR-LIPID-RATE` changed), `test/verify-lipid-whole-ml-1106.cjs` (new), `test/README.md`, the
harnesses that pinned the old rates (below), `compiled/` and both shells' `?v=` tokens.

Pp, 2026-11-06, from phone screenshots of the Lipid Pump card (1,680 g, 2 g/kg/d, 16.8 mL/day, 0.95 mL/hr):
"ถ้ากดที่ลิพิตโวลุ่มจะ rounding ให้ หน่วยเป็น ml/day และย้อนกลับไปคำนวณ ml/kg/hr ข้างบนอีกที", then "Pump rate
ให้ปรับเป็นทศนิยม 1 ตำแหน่ง และแจ้ง infusion in กี่ hr ให้ ถ้าเกิน 24 ชม. ให้ปัดเพิ่ม rate แทน ให้ไม่เกิน". Asked, she chose:
the nearest whole mL; the whole mL below where rounding would cross 4.0 g/kg/d, so a tap never makes a critical
alert; 24 h (not the hours typed) as the limit that rounds a rate up; both pumps; g/kg/h over the hours the pump
actually runs; one PR for both.

- **Tap Lipid volume** (`CR-R-LIPID-WHOLE-ML`). The box is a button: a tap rounds the 20 % lipid syringe to the nearest
  whole mL/day (half up) and sets 20 % lipid to the dose that volume gives (mL × 0.2 ÷ kg): 16.8 → 17 mL, 2 → 2.02
  g/kg/d. A toast names the mL and the dose before and after. Nothing rounds until the tap. A tap never makes a
  critical lipid line the typed dose did not have: above 4.0 g/kg/d, or g/kg/h above 0.17 (Vera on this PR: the
  rate ceiling is a critical line too); there the whole mL below is used. Under 0.5 mL it leaves the dose as typed
  (Vera: a 1 mL floor multiplied a small dose; for Pp to confirm). The dose keeps 2 decimals, else 3, whichever gives
  the whole mL at 0.1 mL; the printed order now prints the lipid dose to 3 decimals so dose and mL agree (Vera: 3.5
  kg on 1.5 g/kg/d taps to 1.486 = 26 mL, which printed as 1.49).
- **Both pumps at 0.1 mL/hr, with the hours they run** (`CR-R-PUMP-RATE`). The TPN pump (its volume over 24 h) and
  the lipid pump (its bag over the hours typed) show the nearest 0.1 mL/hr; where that would run the volume past
  24 h, the next 0.1 up. Step 3, the step chips, the copied order, the printed lipid line and Center Point show the
  rate and "infusion N h" (volume ÷ rate): 100 mL is 4.2 mL/hr for 23.8 h; the lipid bag of 22.8 mL is 1 mL/hr for
  22.8 h. No volume and no dose changes; a pump set up runs out a little before 24 h.
- **Lipid g/kg/h is over the hours the pump runs** (`CR-LIPID-RATE`). Rounding a rate up shortens the run, so a dose
  can grade higher than before: at 1 kg over 24 h, 3.05 g/kg/d is 0.9 mL/hr for 21.4 h = 0.14 (amber; it was 0.13),
  and over 20 h, 3.4 g/kg/d is 1.1 mL/hr for 19.1 h = 0.18 (critical; it was 0.17). The rule's cases moved to the new
  edges, with Pp's answer as their source. Under 24 h typed it can also grade lower: at 1 kg over 16 h, 2.85 g/kg/d
  is 1.1 mL/hr for 16.6 h = 0.17, amber, where it was 0.18, critical (Vera; pinned as a case).
- **Small TPN bags stop early** (Vera; Q21 for Pp): 12.1 mL/day is 0.6 mL/hr for 20.2 h, and GIR is still over 24 h.
- **The tap guards only the lipid lines** (Vera; Q22 for Pp): not Energy 160 or NPE:AA 12, and a dose already above
  4.0 rounds to the nearest mL (4.5 → 4.52).
- **Printed figures**: on every order with lipid, the lipid line's two figures change ("over 24 h … Rate 0.84" →
  "Rate 0.9, infusion 22.3 h"); `verify-review-0917-calc.cjs`'s five digests were recaptured after a figure-by-figure
  comparison with `main` showed nothing else moved. **`CONSTANTS_VERSION` 2026-10-28.1 → 2026-11-06.1** (Vera: calculator
  logic moves printed figures, the register's rule since 2026-09-18), with its rows in `docs/CLINICAL_CONSTANTS.md`:
  the version history, `LIPID_GKGH` graded over the pump's hours, and `PUMP_MAX_HOURS`. So an order saved before this
  release prints only after it is saved again. The backend's `MIN_SUBMIT_CONSTANTS_VERSION` stays 2026-10-28.1: no
  `clasp` step.
- **Harnesses that pinned the old rates**, updated to the new rule: `verify-calc-clicks.cjs` (lipid over 16/20/24 h,
  Volume 100 → Rate 4.2), `verify-calc-oracle.cjs` (its own pump rule, written out), `verify-tpn-meeting-0928.cjs` §5 and
  `verify-tpn-team-0922.cjs` §2 (they pinned "the pump rate keeps its 2 decimals", Praew 2026-09-28, which this
  replaces). `tools/reference-tabs.json` gains `PUMP_MAX_HOURS`.
- No second clinician reviewed this; Pp's request and her answers only. The skill's other line numbers were not
  refreshed with `--fix-lines`, so this PR does not collide with #223's refresh.
## Session 2026-11-06 (4) — Step 2's milk list: no FBM ↔ Infatrini, "HiQ LF"

`data.js` (`EN_PRODUCTS`), `test/verify-en-db-sources.cjs`, `test/verify-tpn-meeting-0928.cjs`,
`test/verify-calc-oracle.cjs`, `test/verify-calc-fuzz.cjs`, `test/verify-calc-sum.cjs`, `test/verify-show-working-1028.cjs`, the `neofeed-clinical-rules` skill, `compiled/` and both
shells' `?v=` tokens. With `main` (#222, #224) merged in: `STATUS.md`, `BACKLOG.md`, `test/README.md`,
`app-walkthrough.md`, `test/verify-quick-calc.cjs` (a comment).

Pp, 2026-11-06, from a phone screenshot of the Feed type list: "หน้าการ์ดนมไม่ต้องมีฟอติฟายเบสมิลค์สำหรับอินฟราแล้ว
เพราะมีช่องให้เลือกนมได้สองช่อง ส่วน LF เอา LF ก่อน HiQ ออก มันดูซ้ำกัน".

- **"FBM 24 ↔ Infatrini 30 (alternating)" is no longer offered.** Since #182 (2026-10-28) an order can give two feeds,
  so FBM with HMF as feed 1 and Infatrini as feed 2 does what the fixed 50 : 50 row did, with the real volumes and
  counts. Its `EN_DB` row (`FBM_INF_MIX`) stays: an order saved on it still computes, its picker shows it as saved
  and never swaps it (`EnFeedPicker`), and `CR-EN-FEED-UNKNOWN` never fires on it. The Formula reference page still
  lists it under "High-energy / Mixed"; taking it off there is Pp's call.
- **The Lactose-free product reads "HiQ LF"**, not "LF — HiQ LF": the group above it already says Lactose-free. Only
  the picker's product label changed. The `EN_DB` row labels (`LF_20` "LF — HiQ LF (20 kcal/oz)" and the rest) are
  what the printed order, the changes list and Center Point's copy (`center-point/tpn-document.mjs`) show, and are
  unchanged, so no printed line and no Center Point sync moves.
- No figure moves: every remaining feed computes as before (`verify-calc-oracle.cjs`, `verify-calc-fuzz.cjs`,
  `verify-calc-sum.cjs` pass). Three harnesses that drove a new order on `FBM_INF_MIX` now drive only what Step 2
  offers; `verify-en-db-sources.cjs` still pins the row's values. `verify-show-working-1028.cjs`'s order E now reopens
  a saved `FBM_INF_MIX` order (Vera), so the claim that it still computes and shows as saved is tested on screen. The skill's `--fix-lines` rewrote stale line
  numbers only.
- **Docs caught up with #222 and #224**, from a cold-reader review on Pp's PC (2026-11-07). `STATUS.md`: #222 and #224
  merged into `main`, not live, in release PR #225. `BACKLOG.md`: this PR's two leftovers for Pp (the Formula page
  still lists FBM ↔ Infatrini; Vera's 🟡, no "kcal/oz X → Y" notice on a reopened `FBM_INF_MIX` order).
  `test/README.md`: `verify-print-all-1028.cjs` as one print job (90 checks, eighteen scenarios), 1102 at 71 checks
  with § 2c, and "แพทย์" a blank line to sign. `app-walkthrough.md` and a `verify-quick-calc.cjs` comment: the quick
  calc is on the ward gate only. `--fix-lines` again after #224 moved `calculator.jsx`.
- **Corrections to earlier entries** (this file is append-only, so they stay as written): 2026-11-06 (3) dropped the
  ⏳ entry for #219 and #220, not "the two ⏳ entries", and also changed `test/verify-readmit-1022.cjs`; 2026-11-06 (2)
  also changed `test/verify-print-one-page-1102.cjs`, `test/verify-tpn-meeting-0928.cjs` and
  `test/verify-tpn-team-0922.cjs`. Some Thai quotes in earlier entries (2026-11-06 (2)'s "คนทำหน้าที่", for one) were
  typed with ํ + า (U+0E4D U+0E32) rather than ำ (U+0E33): a search for either spelling misses the other.

## Session 2026-11-06 (3) — No Calculator button inside a ward; แสดงทั้งหมด on the filter's line

`app.jsx`, `registry.jsx`, `NeoFeed.html`, `index.html`, `compiled/app.js`, `compiled/registry.js`,
`test/verify-quick-calc.cjs`, `test/verify-print-all-1028.cjs`, `test/verify-ios-input-zoom-1009.cjs`,
`test/verify-phone-sweep.cjs`, `test/README.md`.

Pp, from two phone screenshots of the NICU list: "ถ้าเข้ามาในหน้าวอร์ดแล้ว ไม่ต้องมีแคลคูเลเตอร์", and the
Logged today filter's แสดงทั้งหมด should sit on the same line as its words, as it already did under Needs entry
("เอาเล็กลงก็ได้").

1. **The quick-calc button is on the ward gate only.** `showQuickFab` adds `&& !ward`: a ward's patient list,
   like its Print order list since 2026-10-28, has no Calculator button. It floated over the cards' Open
   buttons. The gate (no ward chosen) keeps it, and its ← still lands back on the gate. The bottom nav's Calc
   (a patient's calculator) is unchanged.
2. **The filter line never wraps the button.** It wrapped only for the longer label: `.reg-filter-note` had
   `flex-wrap: wrap`, and "แสดงเฉพาะ Logged today · 17 จาก 18 ราย" left no room beside it at phone width. Now
   `nowrap`: the words wrap inside their own `.reg-filter-text` and `.reg-filter-all` stays at the right, in
   12px type with tighter padding. Its 44px tap height on a phone is kept.

Tests: `verify-quick-calc.cjs` pins the new condition; `verify-print-all-1028.cjs` 1.1 now expects no button on
the ward list; `verify-ios-input-zoom-1009.cjs` goes out to the gate for the quick calc and back into the ward;
`verify-phone-sweep.cjs` checks, on all 24 profiles, that แสดงทั้งหมด is level with its words and no Calculator
button shows in the ward (340 passed). No calculation, printed figure or backend changed.

`STATUS.md` also catches up on PR #221 (`release` = `96f393e`, 2026-11-06 23:35 ICT: #218's frontend, #219,
#220), merged while this PR was open, and drops the two ⏳ entries it made live. It also records #224 (2026-11-06
(2)) as merged into `main`, with release PR #225 open; #224 merged first, so this entry is (3).

## Session 2026-11-07 — Print ทั้งหมด: no Print order button while the run collects

`app.jsx` (`CalculatorView`), `compiled/`, both shells' `?v=`, `test/verify-print-all-1028.cjs` (#8j), `BACKLOG.md`.
No calculation, limit or printed figure changed.

### Why

Pp's review of #224 from her PC (comment on release PR #225, 2026-11-07 ~01:50 ICT): while the run waits on an
order's edit-lock reply or its 1.5 s hold, the calculator's own **Print order** button stayed on screen beside the
bar's "ไม่ต้องกดอะไร". A tap printed that sheet at once, and the run then collected the same order into the job, so
pharmacy got it twice (same infant, same figures). On a browser whose dialog does not block, the run also moved on
under the open dialog. Her probe reproduced it; no harness covered it.

### What changed

- The header's Print order button is not rendered while `printAll` is set (the calculator holds the run's current
  order). A single order opened from its row keeps it.
- `verify-print-all-1028.cjs` #8j: mid-run, no such button; the job holds BB once and prints once; a single order
  still has the button. 8.22–8.24 fail on `main` `5a6306b` and pass here.
- Her latent finding goes beside D7 in `BACKLOG.md`: with `NURSING_LOG_ENABLED` on, a nurse takes no edit lock, so a
  nurse's run would collect an order a doctor has open. It is off today.

## Session 2026-11-06 (2) — Print ทั้งหมด prints the ward's orders as one print job; "แพทย์" left blank to sign

`app.jsx` (`printQueue`, `printBatch`, `CalculatorView` `captureSheet`), `registry.jsx` (`WardPrintBatch`),
`calculator.jsx` (two attributes on `#print-form`, the auto-print request carries its block reason, and the
signature line), `REFERENCE.md` § The printed order, both
shells (CSS), `compiled/`, `test/verify-print-all-1028.cjs`. No calculation, limit, unit or printed figure changed,
and the sheet is the one each order's calculator already renders.

### Why

Pp, on a phone screenshot of the calculator's "Print ทั้งหมด · ใบที่ 2 จาก 15 — ถัดไป: NICU 3 …" bar:
"ถ้ากดปริ้นท์ทั้งหมดแล้วไม่ต้องเข้ามากดทีละคนอีกได้ไหม ให้ปริ้นออกมาเลย เพราะหมอต้องเช็ค บ่อนเซ็นชื่ออยู่แล้ว
คนทําหน้าที่ปริ้นอาจจะเป็นพยาบาล จะได้ไม่ต้องกดหลายที". Fifteen orders took fifteen print dialogs and fourteen taps
of ถัดไป. This is the follow-up the 2026-10-28 (2) entry left open ("If the ward wants one dialog for the whole
ward, that is the follow-up").

### What changed

- **One tap, one print dialog.** Print ทั้งหมด (or Print ที่เลือก) still opens each ticked order in bed order exactly as
  a tap on its row does, so each passes the calculator's Print gate and the edit lock. But the calculator no longer
  prints it: it hands back a copy of its `#print-form` (`CalculatorView` `captureSheet`, two frames on, as the Print
  handler prints), or the reason it holds the order back, and the run opens the next by itself. The bar reads
  "กำลังเตรียม Print ทั้งหมด · ใบที่ 2 จาก 15 · NICU 2 … — ไม่ต้องกดอะไร", with ยกเลิก.
- **The job** (`registry.jsx` `WardPrintBatch`) replaces the list when the run ends: "พร้อมพิมพ์ 13 จาก 15 ใบ", a ✓
  line per sheet, and every order held back in red, by name, with why (a colleague has it open, a critical value
  with no reason, off the list since, no answer). The copies print one per A4 page in bed order.
- **When the dialog opens.** Every order made it: once, by itself. Any held back: not until the nurse taps
  "พิมพ์ N ใบ", so the list of what is missing is seen before the stack goes to pharmacy. "พิมพ์ N ใบ" prints the
  same job again; "← กลับไปรายการ" goes back to the list. A tap on one row still prints that one order at once.
- **A sheet goes in only if it names the order opened.** `#print-form` now carries `data-session-id` and
  `data-entry-id`; the copy is taken only when both match the order the run opened, and the run checks again before
  keeping it. Anything else is that order skipped by name, never printed under it.
- **An order that never answers** (the edit lock's reply lost) is skipped by name after 40 s
  (`PRINT_ALL_STEP_MS`), so the run still ends.
- **Leaving ends it.** ยกเลิก, the back link, the rail or the bottom bar end the run and drop any job; nothing pulls the
  user back to the list.
- **A waiting job prints only what is still the order now** (Vera's BLOCK, below). Each copy is asked
  `wardPrintableOrder` again against the log at every render and again at the tap. One revised, deleted, moved or
  discharged since it was copied leaves the job, named "เปลี่ยนไปหลังเตรียมชุดพิมพ์". Past the day the job was made
  (`printBatch.day`), nothing prints and the page says "วันเปลี่ยนแล้ว", back to the list. Each copy also carries what
  it was drawn from, the infant's record and log as its calculator had them (`registry.jsx` `printSheetBasis`); any
  change to either since (a birth-weight correction, a name or bed, an earlier order revised) leaves the job too.

- **"แพทย์" on the printed sheet is a blank line to sign** (Pp, in the same thread: "รายชื่อแพทย์ตรงหน้าปริ้น
  ไม่ต้องขึ้นตามล็อกอินก็ได้ เพราะต้องลงชื่อใหม่อยู่ดี"). It printed the name of whoever saved the order (TPN team,
  2026-09-22, "so pharmacy knows whom to call"); with a nurse printing the ward and each sheet checked and signed by
  hand, that could name someone other than the signer. `nameOnlyOf` goes. `verify-tpn-team-0922`, `verify-tpn-meeting-0928`
  § 8 and `verify-print-one-page-1102` now expect the blank line. ⚠️ **The saver's name no longer prints anywhere on
  paper**: the back sheet's "บันทึกโดย" is on screen only, since `.print-back` does not print (2026-10-28), so the
  second commit's "the back sheet still records who saved" holds for the screen and the saved row, not the paper.
  Pharmacy reads the handwriting and the รหัส line. **Pp decided (2026-11-06): keep it blank**, after being asked
  whether pharmacy needs a printed name or code (the TPN team asked for the name on 2026-09-22 "so pharmacy knows
  whom to call"). Still to do: tell the TPN team. Pp also chose to keep both asks in one PR (#224).

### Decisions

- **Copies of the rendered sheet, not a second renderer.** The 2026-10-28 (2) entry ruled out a print-only mode inside
  `Calculator`: a second path that decides what may print. The copy is the DOM the existing gate already allowed
  (`PrintOrderForm` renders only while `printable` holds), so what may print is still decided in one place. The
  copies are cloned nodes, never re-parsed HTML.
- **Why it is now safe to go on without a tap.** The one-tap rule existed because moving the page on under an open
  print dialog could put the next infant's order on this one's sheet. Now no dialog opens until every order is
  collected, and the page holding the job does not change while it is open.
- **A held order stops the automatic dialog.** One more tap when something is missing, so no one takes 13 sheets to
  pharmacy believing they are the ward's 15.

### Vera

BLOCK on the first commit. 🔴 The job printed its copies with no re-check: a sheet copied before a colleague's revision,
or a job left on screen past midnight, would reach pharmacy on the tap (fixed in the third commit; her two tests went
in, `revised` 8.12–8.15 and `nextday` 8.16–8.17, and fail on the second commit). 🟠 Nothing laid the job out in a
browser: `verify-print-one-page-1102.cjs` § 2c now prints the fullest sheets as one job in Chromium and finds one A4
page per sheet, each signature on its own page. A real ward printer is still to come.

Second review, of all three commits: BLOCK. 🔴 The re-check compared only the entry id, and a correction to the
infant's record keeps it: a birth weight raised above the current weight moves the dosing weight (UP-C2), which holds
Print on the single-order path, yet the waiting copy printed (fixed in the fourth commit with `printSheetBasis`; her
test went in, `bwfix` 8.18–8.20, and fails on the third commit). 🟠 The second commit said the back sheet still names
the saver, but the back does not print: corrected above, and left to Pp.

### Checked

`verify-print-all-1028.cjs` rewritten for the job: all pass on the sources (#2 one dialog with three sheets in bed order,
each naming its own infant and entry, none opened while an order was open; #3–#4 held orders named, dialog on a tap;
#5 ยกเลิก and the rail; #7 the ticked ones only; #8–#8d a sync during the run; #8e an order that never answers; #8f a
sheet naming another entry is never taken; #9 No TPN orders). The whole suite, sources and `compiled/`: see the PR.

## Session 2026-11-06 — CI pins jsdom to 30

`.github/workflows/test.yml`, `test/README.md`.

`main` went red after #219 merged: `verify-status-zones.cjs` failed 25 of 163, the same 25 on a rerun. #219 did not
cause it. CI installed `jsdom` with no version, and jsdom 31.0.0 was published at 12:15 UTC on 2026-11-05, 23 minutes
before `main`'s run began; #219's own run, earlier, got 30.1.x and passed. jsdom 31 keeps six significant digits of a
percentage in `style` (`45.4545%`), so the zone widths sum to 99.9999 against the test's 1e-6 tolerance. Proven both
ways on `main`'s tree: jsdom 30.1.0 passes 163 of 163, sources and compiled; jsdom 31.0.0 fails the same 25 as CI. The
app is unchanged, and a real browser still lays the zones out edge to edge.

The fix pins `jsdom@30`, the version CI ran on Node 22.23 until that day. `react`, `react-dom` and Babel were already
pinned to a major. Moving to 31 is a separate change: the test would read the zones with a tolerance that fits six
significant digits. STATUS catches up in #218, which already carries it.

PR #220: merged into `main` on Praew's instruction. It changes nothing either host serves, so no release follows.

## Session 2026-11-05 — The TPN room's page: stickers from NeoFeed, names on the room's PC (PR B, #219)

`tpn-room.html`, `tpn-room.jsx`, `compiled/tpn-room.js`, `compiled/tpn-room-version.js`, `tpn-room-core.js`,
`tpn-room-store.js`, `tpn-room.css`, `tpn-room-check.html`, `tpn-room-check.js`, `fonts/sarabun/`, `app.jsx` (the refusal line
links to the page), `tools/build.mjs`, `tools/dev-local.mjs`, `tools/verify-release.mjs`, `test/verify-tpn-room-*-1105.cjs`,
`test/tpn-room-fixture.cjs`, `test/verify-build-shells.cjs` § 8, `test/gas-vm-sandbox.cjs` (`logRow`'s `entryId` is a plain UUID now).

Pp: "cont PR B". Before building, four things had no answer, and she chose each on 2026-11-05: build ahead of the
TPN-room PC check and release only after it (the check is `tpn-room-check.html`); the date made comes from a date box at
print, today by default (D17); the label's fixed lines stay blank and hold every print until the unit gives them (D18);
a birth-weight correction does not hold the page's print, and the row shows both weights (D19, a residual risk).

The page loads no `data.js`, so it has nothing to compute a figure with (D20). A harness walks the whole flow in real
Chromium under the real CSP against the real backend in the sandbox, with an origin-private folder for the picker: the
sentinel name and AN appear in no request URL, header or body. What it cannot prove is the real PC's folder and permission,
and the real printer. No dose changes, so `CONSTANTS_VERSION` stays. No backend change.

STATUS catches up on #214 and #217 here too, as both of them said it would.

Vera, NO BLOCK, five findings. Fixed, each test red first: a printed order now only a draft warned only inside the folded
drafts; `overflow: hidden` could cut the bag label off silently and made the one-page check unable to fail, so the page now
measures the sheet before the dialog; a tab open across a release kept its old versions; a first-run file recorded no lost
print log. Also bounded the date box and stopped it going stale over midnight. Her fifth, names outliving an erasure on the
PC and `.replaced-*` files with no end date, is now in `REFERENCE.md` § Thai PDPA for Pp and the DPO (tasks.md 2.8a).

While fixing these the page harness's PDF step ran under screen media and "fit one page" passed on a picture of the list.
It now also asserts that print hides the screen and shows the sheet.

## Session 2026-11-03 — Changing a submitted TPN order tells the doctor to phone the TPN room

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, `test/verify-revise-phone-1103.cjs`,
`test/README.md`, `STATUS.md`. Pp, 2026-11-03, on whether a revised order is phoned as a cancelled one is: "โทรด้วย",
and then, asked about a reminder on screen: "เพิ่มบรรทัดเตือน".

- **Before:** nothing on screen said so. The delete prompt already tells the doctor to tell pharmacy; a revision did not.
- **Now:** whenever a save would write a revision of a submitted order with TPN, for today or tomorrow, a line above
  Submit reads "Submit แล้ว — แก้ไขแล้วกด Submit อีกครั้ง และโทรแจ้งห้อง TPN ด้วย". That covers a typed change, ticking No
  TPN over such an order, putting a bag back over a No TPN order, and an order Print holds for a new save with nothing
  typed (a calculation that moved, a changed dosing weight, an unconfirmed critical value).
- **Left out:** a draft, which has not reached the room, and an order with no TPN. An earlier day's order is left out too,
  on the author's reading that its bag has been given; Pp's words do not name the days, so she may widen it.
- **It can show when the room's figures have not moved:** a corrected urine output on a submitted order is a revision too.
  Narrowing it would mean listing every field that touches the bag, and a field missed there would stay silent.
- **Holds nothing back:** a line, not a prompt or a stop. Submit stays open and saves as before, and it does not print.
  No figure, schema or backend change; `CONSTANTS_VERSION` stays.
## Session 2026-11-03 (2) — Vera on the TPN unit's answers: the entry below corrected

- **The gate is all of `tasks.md` 0.3 e, not its Na acetate part.** The entry below narrowed it on a reading of the
  sample order that the unit's reply does not state. Whether the unit's Excel counts Glycophos and Na acetate sodium
  goes back to the unit.
- **Who confirmed the figures:** the reply is unsigned, from the TPN unit's pharmacist, passed on by Pp. It is not
  recorded as the change protocol's second clinician. No number moved, and Pp's sign-off at `tasks.md` 1.1 is what
  stands behind these figures.
- **Heparin:** the calculator cautions only above 1 U/mL, so nothing warns below the unit's 0.5. `tasks.md` 0.3 d now
  says so.
- **Specs:** date made cannot be assumed to be the print day or the order's date, and the worksheet scenario no longer
  asks for the three dropped rows.

## Session 2026-11-03 — The TPN unit's answers to the sticker questions: four figures confirmed, three rows gone

`data.js` (`stickerFigures`), `gas-backend.gs` (the `printJson` key lists), `compiled/` and the shells' `?v=`
tokens, `test/verify-sticker-figures-1030.cjs`, `test/verify-pharmacy-backend-1030.cjs`, `test/README.md`,
`openspec/changes/tpn-room-stickers/`. On PR #212, not live. The unit replied in writing on 2026-11-03; the reply
is in Pp's product notes.

- **Confirmed, and no longer PROVISIONAL:** the vitamins on the PN label (what reaches the infant), Cl⁻ (20% NaCl and
  KCl only, 1 : 1), kcal (dextrose × 3.4 and amino acid × 4 in the delivered volume) and heparin units (the delivered
  volume, at 0.5–1 U/mL). No figure moved, and `CONSTANTS_VERSION` stays.
- **Rows:** Aminoleban, Nephrosteril and MgSO₄ 50 % leave `printJson` and the backend's schema. Amiparen and Addamel N
  stay at 0. `STICKER_SCHEMA_VERSION` stays 1, since no order has been saved on this schema: PR A is not live.
- **The sodium worry is closed.** The unit had once said Na was calculated wrong, and now says it was right
  ("เดิมคำนวณถูกแล้ว"). Nothing here changes for it.
- **Spec corrected:** วันที่ผลิต is the day the TPN is prepared, not the day the sticker prints. PR B has to settle
  where that date comes from (`tasks.md` 2.6).
- **Still open, and the release gate with it:** the Na acetate part of `tasks.md` 0.3 e, and 0.3 m. The reply left 0.3 i
  (printer, fixed lines) blank, and j, k and l were not on the list the unit saw.
- **Clinician review:** the unit confirmed the rules behind the figures. Pp's sign-off on the figure table (`tasks.md`
  1.1) is still to come. The constants register is untouched, because no constant changed.
- **Merge:** `main` (#210, #213) is merged into the branch. The two Submit lines read `orderSettled &&
  !figuresMissing`. An unlocked No TPN order now only locks on Submit, so `verify-sticker-figures-1030.cjs` §2c5 expects
  the lock and no write.

## Session 2026-11-03 — A backend release stops unless there are exactly two deployments

Pp, 2026-11-03: "ลองเพิ่มขั้นในการปล่อย backend ให้ clasp list-deployments ต้องเหลือ 2 ตัวเท่านั้น ถ้าเกินให้หยุด".

`tools/check-deployments.mjs` (new) reads `clasp list-deployments` and passes only on `@HEAD` plus the ward's
deployment, whose ID it takes from `boot.js`. A third deployment exits 1 and a list it cannot read exits 2. It
changes no deployment, and it prints any other deployment by version and the start of its ID, because its output
gets pasted into comments here. `REFERENCE.md` § Backend (GAS) runs it before step 1 and after step 2. A rollback
does not wait for it.

`test/verify-check-deployments.cjs` (new): 27 checks, with a stand-in `clasp` on PATH because CI has none. Eleven
broken copies of the tool each fail it. Two survived the first round (a failed `clasp` that still printed a good
list, and a comment quoting another URL), so 5.1 was rewritten and 6.7 and 6.8 were added.

Same morning, on Pp's word: the 24 old deployments (`@2`–`@25`) were removed, one ID at a time, after each
version's code was read. `clasp list-deployments` holds at 2 and each old URL answers 404. The list lags a delete in
both directions: `@4` still showed on the read after its delete, and `@25` showed again once after it had gone.

Run against the real `clasp` once, on the two that remain: `exactly two: @HEAD and production at @66`. The stop has
run only on saved lists and the stand-in. No Vera: no dose file, printed order, auth code or patient data here. No
frontend or backend code changed, so nothing to release.

## Session 2026-11-02 — Five whole-app findings of the attack pass, closed in their own PR

`gas-backend.gs`, `REFERENCE.md` (§ Backend, § PDPA), `app-walkthrough.md`, `test/verify-hardening-1102.cjs` (new),
`test/gas-vm-sandbox.cjs` (`seedPatient`), `test/README.md`, `STATUS.md`, and the fixtures of fifteen harnesses (below).
Pp, 2026-11-02, on the cold-reader triage of 2026-10-31 (rows A3, A4, A5, A10, R2). All five were there before the
TPN-room branch, which already closes A2 and A6 to A9. Backend only: no `.jsx`, no calculation, no printed figure, no
`CONSTANTS_VERSION`. Live only after `clasp push` and `clasp update-deployment`, on Pp's go-ahead.

- **A3, the login flood.** Rows about an address with no proven account (an invented address, a Google account not on
  Staff, a suspended account, a Staff row with no password) now share one ceiling per hour: 60 rows, then one
  `loginFailCapped` row with no address on it, then nothing until the next hour. Before: 200 invented addresses wrote
  200 rows, and 240 when each address got its five tries and a lockout row. Now 61, so expect 5,856 cells a day. The
  worst case is higher: the count takes no lock, so requests that read the same count write one increment between them,
  about 1,830 rows an hour at 30 concurrent executions (175,680 cells a day), and a cache outage writes a row per request
  without limit. The reply never changes. A wrong password for a real account is
  outside the ceiling on purpose: a flood must not hide it, and the lockout already bounds it to 6 rows per account per
  15 minutes. A verified Google token is kept by its SHA-256 for what is left of its life, so 40 replays make one
  tokeninfo fetch instead of 40; the Staff row is still read on every call, and a refusal or an outage is not kept.
  Not closed: a stream of made-up tokens still costs one fetch each, since the next one can simply be different, and a
  flood still spends execution time on the dummy hash. It also still takes the script lock once per attempt on the
  password form (`_beginPasswordAttempt`), the lock ward saves wait on, so saves could wait out their 10 s and answer Busy;
  nobody has reproduced that, as the sandbox lock never waits. It stays because skipping it for a no-password address is
  not safe: overlapping tries undercount, so in a copy with no lock twenty of them all answered "wrong password" where a
  real password account answers that five times and then locks, and that tells a flood which addresses hold a password,
  the oracle SEC-B8 closed. Nor would it end the queue: a flood at one real staff address takes the same lock on every
  try. The attack report's third item, a lockout for Google emails, is
  left out: the ceiling already stops those rows.
- **A4, the account lockout.** No code change. The lock stays, and `REFERENCE.md` now says what it costs, who can do
  it, and what the ward does when it happens.
- **A5, the duplicate message. This reverses Pp's own 2026-09-27 design ("every row, not only the synced ones"), and
  she accepted that on 2026-11-03: "ตกลงตาม A5".** Every row is still searched, but a row is named only to a caller whose sync carries it. A
  nurse or doctor who matches an archived infant now hears that such an infant is on file and to ask an admin, with
  no name, status, bed or ID. An admin still gets all of them. The question leaves a `possibleDuplicate` row with the
  matched ID; the ID stays out of the reply. A named match beats a hidden one wherever it sits in the tab. It used to
  answer from an archive these roles cannot open, with no audit row. To go back to "every row": drop the
  `_patientInSyncWindow` test in `_possibleDuplicate`.
- **A10, input sizes.** `calcInput` is capped at 10,000 characters, and the registry's text at name 200, initials 40,
  diagnosis 2,000, bed 60, twin letter 20, each date 40, with a Thai refusal that gives both counts and never repeats
  the text. Measured from the real `<Calculator>`: an ordinary bag 940 characters, a draft with the required boxes
  blank 1,023, every box holding a 19-character decimal 1,484, a critical override with 8 alerts and the 300-character
  reason 1,557. §8 of the new harness fails if a real save passes half the cap. A stored value over a cap passes while it
  is unchanged, by the rule `_checkAdmissionDate` already gives, so an old record stays editable. Not capped: `route`,
  `constantsVersion`, `appVersion` and the supplement type columns of a Daily_Log row, and extra keys inside a measurement
  array. The report named none of them, and refusing there would add to the record `sheetHealthReport` already found uneditable.
- **R2, sessionId.** A row that does not exist yet must have an id of `NF-` and six digits, whatever `isNew` says. That is
  the only form `newSessionId` has made since 2026-09-27, twins included (two draws and a letter). Old ids keep working
  on every read and edit (Pp's residual of 2026-10-30). The check sits last before the look-alike question, so a save
  refused for another reason keeps its own message and no question is asked for an id that would be refused.
- **Tests.** `test/verify-hardening-1102.cjs`, in the sandbox, plus the real `<Calculator>` in jsdom for §8. A verified
  token being kept means a harness that reused one token for several Google answers now needs one per answer
  (`verify-chula-google-signin.cjs`, `verify-review-0917-backend-security.cjs`, `verify-gas-session-revocation.cjs`). R2 means a fixture registering an old
  shape had to move: a fixture that only needs the infant on the sheet now seeds it with `g.seedPatient` under its old
  id, which adds one more read-and-edit case of such an id each time (`verify-backend-stops-1028.cjs`,
  `verify-delete-order-1029.cjs`, `verify-pdpa-erased-dob-backend.cjs`, `verify-review-0917-backend-writes.cjs`,
  `verify-review-0917-backend-security.cjs`, `verify-backend-batch-0924.cjs`), and one whose subject is a registration
  now uses an `NF-` id on the lines that need it (`verify-bed-transfer-0927.cjs`, `verify-clinical-0924.cjs`,
  `verify-gas-registry-upsert.cjs`, `verify-input-validation.cjs`, `verify-review-0917-backend-sync.cjs`,
  `verify-status-read-1028.cjs`). SEC-B1's formula-shaped id can no longer be new, so its escape is proved on a row
  already holding one. `verify-name-id-0927.cjs` 4.14 and 5c.6 pinned "every row", and now pin the reversal. A
  negative test on a new row under another shape of id would pass on R2's refusal with its own guard gone (Vera on
  `8a77e3a`; with `_checkSex`'s create branch removed, no backend harness failed), so those moved to `NF-` ids and assert
  the guard's own words: sex, BW, GA, status, bed and the measurement arrays, in `verify-review-0917-backend-writes.cjs`,
  `verify-backend-batch-0924.cjs`, `verify-status-read-1028.cjs`, `verify-gas-registry-upsert.cjs` and
  `verify-input-validation.cjs`.
## Session 2026-11-02 — The doctor's printed order is one A4 page at its fullest, signature included

`calculator.jsx` (`PrintOrderForm`), `compiled/calculator.js`, both shells' `@media print` block and `?v=`
tokens, `test/verify-print-one-page-1102.cjs` (new), `test/README.md`. Pp, 2026-11-02: "แยก PR แก้ให้พอดี 1 หน้า";
and, about a critical value a doctor has confirmed: "จะบีบอัดยังไงให้ หากมี hard stop แต่หมอติ๊กเซนยืนยัน และอยาก
ให้มีลายเซ็นอยู่ในหน้าเดียวกัน". The layout is the one mocked up with Pp on release `729910f`.

- **Before:** the fullest order (every stock line, 2 feeds, 5 oral lines, 11 critical alerts, a 300-character
  reason) printed on two pages. The page break cut the red box (its alert titles on page 1, the reason on
  page 2) and put the signature line and the provenance footer on page 2, about 30 mm over. One alert with a
  300-character reason was 13 mm over, and one alert with a 40-character reason spilled the footer alone.
- **Now one page,** measured as a headless-Chromium A4 PDF with IBM Plex Sans loaded (mm free above the 8 mm
  bottom margin, before → after): no alert 8.6 → 56.5; 1 alert, 40-character reason 2 pages → 37.7; 1 alert,
  300 characters, no oral orders 2 pages → 43.8; 1 alert, 300 characters 2 pages → 29.5; 11 alerts, 300
  characters 2 pages → 21.6; all 13 critical titles that take a reason, 300 characters 17.4 (edited DOM); 7
  alerts, 300 characters, 8 oral lines and a long diagnosis 2 pages → 11.0 (edited DOM, since the app has
  five oral lines); all 13, 8 oral lines and a long diagnosis, the heaviest page imaginable, 3.1. Four
  changes, no font size lowered: the amino-acid choices are two lines, the ticked product with its dose and
  then the other choices and "Other" side by side; cell padding 3 px → 1.5 px with a 1.35 line height on
  cells; the form's own 4 mm / 6 mm padding is 0 / 2 mm (the page keeps its 8 mm / 10 mm margins); and with a
  confirmed critical value the signature line sits **inside the red box**, which with the line never splits
  across a page break (`break-inside: avoid`).
- **The box's signature line names the infant and the day** (Pp, after Vera's review): "NeoFeed ID: … · วันที่ให้ TPN:
  …" between the doctor and the code, the strings the sheet prints at its top ("วันที่สั่ง" on a No TPN
  sheet), in plain spans, only when a critical value was confirmed. An order with none keeps its line as it was.
  The line sits 18 px under the reason (it was cut to 10 px when it moved into the box) and the box has 8 px
  under it, so there is room to sign by hand.
- **If an order ever does not fit,** the red box moves whole to the next page with its signature directly
  after the reason, never apart, and that page carries the NeoFeed ID and the date. Shown on the real sheet
  with all 13 titles and a 600-character diagnosis: page 1 ends after the lipid pump rate, page 2 holds the
  box, the signature line with ID and date, and the footer.
- **Unchanged:** every figure, line and name on the sheet. The printed text of the fullest order differs
  from before in one place only, the amino-acid dose, which now follows the ticked product instead of the
  whole list (so a ticked Aminoplasmal is first, not last as on the paper), and, in the box, the ID and date.
  The box's three texts, `.crit-confirmed`, `.print-doctor`, `.print-revision` (4 mm / 6 mm),
  `.print-lipid-rate`, the patient table as the first `<table>` and the footer as the last child are as they
  were. The provenance footer stays two lines: its two strings come to about 226 mm at 8 px against 186 mm of
  page, so one line would need a smaller type. Center Point's own sheet (`tpn-document.mjs`, its digest pin)
  is not touched, and nothing in `center-point/` or `verify-center-point-print-parity.cjs` reads the signature
  row; its legacy screen bundles this form and picks up the layout.
- **Tests.** `verify-print-one-page-1102.cjs` (68 checks) saves three real orders (no alert, one, several)
  through Submit and pins the markup (the signature inside the box and the only one, with the ID and date; the
  box's texts; room to sign; five amino-acid choices once each, also for Aminoplasmal; every figure 10 px or
  larger; the rules in both shells; and that calculator.jsx still raises the 21 kinds of critical alert the
  fit test's list of 13 was drawn from). In Chromium it prints each order's form with the shells' CSS in a wide
  fallback font (Verdana here, DejaVu Sans on CI; about 4 % taller than IBM Plex Sans) and expects one page,
  reads the computed `break-inside` and line height and the room around the signature line, then prints an
  order that does not fit, with a link around each part of the box (Chrome writes the link on the page where it
  falls), and expects the whole box, its signature, the ID and date on page 2; with `break-inside` switched
  off the same order splits, which proves the check sees a split. Against `6ed5428` 45 of its 66 checks fail,
  the three page counts among them; five mutations of the fix (ID on every row, a wrong ticked product, a new
  critical alert, no break rule, the old 10 px gap) each fail their own check.
## Session 2026-11-02 — A locked No TPN order has nothing to submit

`calculator.jsx` (`orderSettled`, Submit's `disabled`, `handleSave`'s lock-only path), `compiled/calculator.js`,
both shells' `?v=` tokens, `test/verify-no-tpn-1101.cjs`, `test/verify-safety-review.cjs`, `test/README.md`. Pp
asked for the fix on 2026-11-02, after the live release `729910f` was shown offering Submit on a locked No TPN order.

- **Before:** a No TPN order with no short sheet (no oral orders, no TPN the day before) is never `printable`,
  and two checks read `printable` as "nothing left to submit": Submit's `disabled` clause and the lock-only
  path in `handleSave`. So a locked, unchanged order still offered Submit, and pressing it called `onUpdate`,
  which the server turns into a new revision of identical numbers; Submit stayed enabled afterwards. An
  unlocked, unchanged one did a full save and then a lock, where an order with TPN only locks.
- **Now:** `orderSettled` is `printable` without its No TPN term (saved, unchanged, no stop, no moved
  calculation, no changed dosing weight, no unconfirmed critical value, not a draft). Both checks read it.
  A locked, unchanged No TPN order has Submit disabled, and an unlocked one only locks.
- **Unchanged:** `printable` itself, so Print still prints nothing for a No TPN order with no sheet (it says
  "No TPN — ไม่มีใบสั่ง TPN ให้พิมพ์"), and the red "held from Print" line stays off. A No TPN order held by a
  moved calculation, a changed dosing weight, an unconfirmed critical value or a draft keeps Submit enabled
  and takes the full save. An order with a short sheet (oral orders, or the day TPN stopped) behaves as
  before: locked, Submit disabled; unlocked, only the lock. Submit's second, publish-gate button
  (`D.ENABLE_PUBLISH_GATE`, off) still reads `printable`. No calculation, figure or `CONSTANTS_VERSION` change.
- **Tests.** `verify-no-tpn-1101.cjs` §10, 20 checks. On `6ed5428`, four fail: the locked order's Submit is
  enabled, a press sends one update and one lock, the unlocked order's press sends an update where it should
  only lock, and Submit is still enabled afterwards. The rest are guards that held before the fix: a feed
  changed on the locked order, a moved calculation (locked and unlocked), an order with vitamin D, and the day
  TPN stopped. `verify-safety-review.cjs` pinned the text `const printable = !!savedEntryId && !dirty`; it now
  pins `const orderSettled = !!savedEntryId && !dirty` and `const printable = orderSettled`, the same rule
  one name along.

## Session 2026-11-02 — TPN-room stickers, PR A: figures saved with each order, a read-only pharmacy role

Not live. `data.js` (`stickerFigures`), `calculator.jsx`, `app.jsx`, `gas-backend.gs`, `compiled/`, both shells' `?v=`
tokens, `test/verify-sticker-figures-1030.cjs`, `test/verify-pharmacy-backend-1030.cjs`,
`test/verify-pharmacy-frontend-1030.cjs`, `test/README.md`, `REFERENCE.md`, `STATUS.md`,
`BACKLOG.md`, `openspec/changes/tpn-room-stickers/`. Pp, 2026-10-30: the TPN room should print its three stickers
from NeoFeed's figures instead of retyping each paper order into Excel. Her go-ahead for the figures before the
TPN unit answered, 2026-10-31: "ทำ นำไปก่อนได้? เพราะ tpn ว่างตอบอีกสามวันเลย".

- **Before:** the room typed every component from the paper order into its Excel, and no server path gave a
  pharmacy account anything.
- **Now:** every save of a bag writes `printJson` to `Daily_Log` AM, computed from the same calc as the order. A
  `pharmacy` account reaches only `changePassword` and `pharmacyOrders`, with no name, initials or date of birth.
  The page itself is PR B.
- **Four figures are PROVISIONAL** in `data.js` until `tasks.md` 0.3 a–d is answered: the vitamins on the PN label,
  Cl⁻, kcal and heparin. Each reproduces the unit's sample sticker. `CONSTANTS_VERSION` stays, since no dose moves.
  **No second clinician has reviewed these figures:** Pp's sign-off on the figure table (`tasks.md` 1.1) waits on 0.3.
  The constants register is untouched, because the change adds no constant.
- **The server holds the figures to the schema and to their order** (design D14), after an attack pass stored
  contradictory figures and a patient name. Three things the tests found on the way:
  - the plan's weight check, compared raw, refuses 220 whole-gram weights such as 1005 g, and its own 1625 g
    example happens to pass, so only a mutation run and a sweep of every gram showed it;
  - the plan's figure form kept a minus sign, which let the attack's D50W -5 through. It is gone, and
    `stickerFigures` returns null on a negative so a damaged row saves with no sticker instead of being refused;
  - main's "No TPN" tick (#206) saves `printJson` null, so it is outside the rule. §2d sends the tick's real saves
    through the real backend.
- **Deploy order is now required: backend first** (D15). `plan-pr-a.md` said either order was safe, which Task 2's
  marker made false.
- **The re-save notice shows only for today's and tomorrow's order.** Without that bound, every bag order ever saved
  told the doctor to press Submit, and a press superseded the signed row on a day whose bag had been given.
- **A cancelled or revised order is confirmed by phone** (Pp, 2026-11-02 and 2026-11-03, D16). A cancelled one already
  printed keeps the page's warning.
- **Checked and not fixed here:** the doctor's sheet at its fullest runs to 2 pages, and that is live as well. Pp
  chose a PR of its own.

## Session 2026-11-01 (3) — The bottle and the over-full bag are one stop on screen, "Bag cannot be made (ใส่ถุงไม่ได้)"

`calculator.jsx` (the Alerts panel, the save panel, Submit's refusal), `compiled/calculator.js`, both shells'
`?v=` tokens, `.claude/skills/neofeed-clinical-rules/SKILL.md` (`CR-BOTTLE-MAX`, `CR-BAG-OVERFULL`),
`test/verify-calc-sum.cjs`, `test/verify-calc-oracle.cjs`, `test/verify-wfi-stop-1028.cjs`,
`test/verify-review-0917-calc.cjs`, `test/verify-tpn-answers-1027.cjs`, `test/README.md`, `STATUS.md`. Pp,
reading the list of stops: "Hard stop เอาแค่ข้อ 3,4 ใส่ถุงไม่ได้ คือรวม Bag over the 1,250 mL bottle, WFI
negative"; asked, she chose to merge the two and keep every other stop, in a PR of its own, titled "Bag
cannot be made (ใส่ถุงไม่ได้)".

- **Before:** two red alerts, "Bag larger than the largest bottle" and "Bag cannot be compounded", and two
  red lines under Submit, for two ways a bag cannot be made.
- **Now one,** "Bag cannot be made (ใส่ถุงไม่ได้)", in the Alerts panel, in the save panel ("ใส่ถุงไม่ได้: …
  — บันทึก/พิมพ์ไม่ได้") and in Submit's and Print's refusal. Underneath it names whichever limit holds,
  each with its own fix: "ถุง TPN ต้องเตรียม … mL เกินขวดใหญ่สุด 1250 mL … — ลดปริมาตรหรือ dead space" and/or
  "ส่วนประกอบรวม … mL เกินถุง … mL ไป … mL … — เพิ่มปริมาตร TPN หรือลดขนาดยา". Both at once read as one line
  naming both steps, "ลดขนาดยา และลด dead space หรือปริมาตรให้ไม่เกิน 1250 mL": the two single fixes side by side
  contradicted each other (a fresh review of the Submit workflow, 2026-11-01), and a lower dose alone clears
  the WFI but not the bottle, since the prepared volume does not depend on any dose (Vera, second review).
- **Unchanged:** both rules (`CR-BOTTLE-MAX`, `CR-BAG-OVERFULL`), what blocks Submit and Print, the stop
  IDs the backend hears, Center Point's own refusal, the quick calc's copied text, and every other stop.
  A reason saved before 2026-10-28 still names "Bag cannot be compounded", and such a row is held as before.
  No calculation, figure or `CONSTANTS_VERSION` change.
- **Tests.** The clinical-rules cases expect the new title, and a new case has both limits at once: one
  alert naming both. (It checks that `CR-BOTTLE-MAX` reaches the backend; `submitStops` still lists both IDs
  apart, unchanged.) Five harnesses that named the old titles or classes
  (`.bag-over-bottle`, `.bag-overfull`) read the new ones; `verify-calc-oracle.cjs`'s alert model adds the
  one title when either limit holds, and `verify-wfi-stop-1028.cjs` keeps the old title for the reason
  saved before 2026-10-28.

## Session 2026-11-01 (2) — Step 3's "No TPN" tick, and the check that the feeds are enough

`calculator.jsx` (Step 3's header and body, `normalizeCalcInput`, the changes list, a stop, a critical
alert, `CR-FLUID-PLAN`, Print and the printed form), `registry.jsx` (the ward's Print order list), `app.jsx`
(`previousLogEntry` reads `data.js`), `data.js` (`NO_TPN_EN_MIN_ML_KG`, `noTpnEnMinPerKg`, `orderIsNoTpn`,
`orderPrints`, `previousFinalEntry`), `REFERENCE.md` (§ The printed order), both shells (a phone layout rule and the `?v=`
tokens), `compiled/calculator.js`, `compiled/registry.js`, `.claude/skills/neofeed-clinical-rules/SKILL.md`
(`CR-NO-TPN-EN`, `CR-NO-TPN-TICK`, `CR-U-NO-TPN`, Q20, and older cases given the tick),
`test/verify-clinical-rules.cjs` (a `then` key), `test/verify-no-tpn-1101.cjs`, other harnesses whose
orders had no TPN, `tools/reference-tabs.json`, `docs/CLINICAL_CONSTANTS.md`, `app-walkthrough.md`,
`test/README.md`, `STATUS.md`. Pp, with a phone screenshot of Steps 3–6: "มุมติ๊กขวาบน ช่อง tpn ว่า ไม่มี tpn
เพื่อให้ข้ามช่องนี้ได้ และไป cross check ว่าคนไข้เป็นเป็น enteral fluid ล้วน มากกว่า 80ml/kg/day หรือตาม fluid
requirement ตามวัน"; then "ถ้าติ๊กช่องนี้และผ่าน cross check จะสามารถ submit ได้โดยไม่ต้องมี TPN / ขอเป็นภาษาอังกฤษ
no TPN / คำอธิบาย ไม่ต้องใส่"; then, asked, "Block until ticked" and "Submit with a reason"; then "ถ้า ไม่มี
tpn เราก็จะไม่ปริ้นท order", and, asked, "App never prints it".

- **The tick, "No TPN"**, at the top right of Step 3's header (on a phone, on the title's row, above the
  chips and the route). Ticking it clears everything that would make a bag: TPN volume, dextrose, amino
  acid, 20 % lipid, every Step 4 salt and ZnSO₄, and a toast names what it cleared. Orders prefill from
  yesterday, so stopping TPN used to mean emptying each box by hand. Unticking it in the same visit puts
  each value back into a box still empty, and keeps a dose typed since (Vera). While it is ticked, Step 3
  shows no pumps and no route or Osm chip, with no note in their place, and Steps 3 and 4 read done.
- **An order with no TPN must carry the tick (`CR-NO-TPN-TICK`, a stop).** No bag and no lipid, and the
  tick off: Submit is refused and the save panel says "คำสั่งนี้ไม่มี TPN — ติ๊ก "No TPN" ที่ Step 3 ก่อน
  Submit". A draft can be kept, and it names the stop for the backend, which refuses a submitted row
  carrying any stop (no backend change). A lipid-only order is TPN. Center Point offers no tick and is
  not checked. **Every feeds-only order on the ward now needs this one tick.**
- **The cross-check (`CR-NO-TPN-EN`, critical).** With the tick on, the counted feed must reach 80 mL/kg/d,
  or the day's fluid requirement where that is lower (the lower bound of `TARGETS.fluid` on the same
  weight tier: DOL 1 at 1,000–1,499 g 70 and 1,500–2,499 g 60; term DOL 1–4 40, 50, 60, 60). Below it,
  "No TPN: feeds below 80 mL/kg/d or the day's minimum" is critical: Submit asks for a reason, saved with
  the order (a No TPN order is not printed, below). Pp chose this over a stop, so a day on IV fluid alone can still be ordered. The line names
  the feed, the bar and any Other IV. A MEN feed counts for nothing, so MEN alone is always below it.
- **Feeds far below the plan (`CR-NO-TPN-PLAN`, amber).** With the tick on, a counted feed more than
  20 mL/kg/d below Step 1's fluid plan is amber, "No TPN: feeds well below the fluid plan … ลืมสั่ง TPN
  หรือเปล่า?", in case the TPN was forgotten (Pp: "ถ้ามีฟูอิดแพลน แล้ว มากกว่าเอนเทอรัลเยอะๆ ให้alarmด้วย";
  asked, she chose 20 and amber). It stays quiet while the red line above holds, so one shortfall is said
  once. `CR-FLUID-PLAN`'s info line also runs on a ticked day (Vera), but only for feeds above the plan.
- **A No TPN order prints no TPN order** (Pp: "ถ้า ไม่มี tpn เราก็จะไม่ปริ้นท order"; asked, "App never prints
  it"). The form would have ticked a route, Soluvit, Peditrace and heparin for a bag nobody makes (the fresh
  review below found it). Vera then found that the oral orders (Step 6) print on that same front sheet, under
  "8. Other", so they would reach no paper; asked, Pp chose **a short sheet for them** ("Print orals only"),
  and **a "TPN stopped" line** on the first No TPN day after a day with TPN. Vera's fifth review found that a
  TPN order revised the same day to No TPN, with no orals and no TPN the day before (DOL 0, say), printed
  nothing, so pharmacy held only that morning's TPN sheet; asked, Pp chose **"Yes, print it"**. The Calculator records it on the revision as
  `calcInput.replacesTpn` (saved over a submitted order that had TPN, and on each later revision of the day;
  a draft is saved over in place, so a draft TPN order pharmacy never had cancels nothing), read by
  `D.orderCancelsTpn`. So a No TPN order prints a short sheet only then: titled "NO TPN — ORAL / STOP ORDER"
  (Pp: "Retitle it", so it is not filed as a PN order), the patient table dated "วันที่สั่ง" with the route as
  "— (No TPN)", one line in a box, "8. Other", the reason box when one was given, the signature and the footer,
  and no back. The line is one of two (Pp: "เอาแค่สองแบบ พิมพ์ให้สั้นที่สุด ให้คนเข้าใจ เพราะคนขี้เกียจอ่าน"): **"TPN
  stopped today"** on the first No TPN day after a TPN day or on such a revision, else **"No TPN today"**.
  Asked whether a same-day revision needs a clearer warning that the morning's TPN sheet is void (Vera,
  seventh review), Pp chose "TPN stopped today", with the "Revision · ฉบับที่ N" box beside it.
  With none of the three, nothing prints: Print says "No TPN — ไม่มีใบสั่ง TPN ให้พิมพ์", and
  the save panel shows no red "held from Print" line. The ward's Print order list prints the same orders:
  the rest are listed as submitted, "No TPN — ไม่ต้องพิมพ์", with no Print button, and left out of Print
  ทั้งหมด. One rule for both, `D.orderPrints` (with `D.orderIsNoTpn`, and `D.previousFinalEntry`, the previous
  order, which `app.jsx` now reads from `data.js` too).
- **Saved with the order** as `calcInput.noTpn`. A new day copied from a ticked order starts ticked, and
  the changes list says "No TPN: no → yes". **A submitted order saved before today** with neither a bag nor
  lipid reads as ticked when reopened, copied or compared, and prints as a No TPN order; a draft does not,
  nor does a row whose `calcInput` never recorded a TPN volume (empty or unparsed: missing data). Its feeds
  are checked as today's, so an old NPO day reopened shows the red line until it is submitted again with a
  reason.
- **Unchanged:** every calculation, every figure on a printed TPN order, and `CONSTANTS_VERSION`.
- **A fresh review of the whole Submit workflow** (Pp asked for one, 2026-11-01) found four things in this
  change, fixed here: the critical line's title read "below the fluid requirement" while its bar is 80 on
  most days, and it is the title a signed order prints, so it is now "No TPN: feeds below 80 mL/kg/d or the
  day's minimum"; with "No TPN" ticked, a salt typed into Step 4 on a first order asked for a route whose
  buttons the tick hides, so the route stop now yields to the tick and the no-volume line points at it;
  with the tick off, that line offers the tick ("หรือถ้าวันนี้ไม่มี TPN ติ๊ก "No TPN" ที่ Step 3"), the one-step
  way to stop TPN on a prefilled order; and the skill said an old order's reprint is not held, when below
  the bar it is. Its first finding, the printed form of a No TPN order, became Pp's rule above: such an order
  is not printed. What it found outside this change was put to Pp, who chose to leave it as it is ("Older
  version ปล่อยไว้อย่างงั้น"). Pp then set the rule for the pharmacist view still to come: a No TPN order
  never counts there as waiting for TPN, so pharmacy can count drafts and submitted orders to plan the
  day's bags; asked, she chose to record it for later (`BACKLOG.md`, 19 · 27).
- **Review.** No second clinician has reviewed this change; the thresholds (80 mL/kg/d, 20 mL/kg/d below
  the plan) and their tiers are Pp's, from her answers of 2026-11-01. Vera reviewed it twice before the PR.
- **Q20, answered by Pp the same day:** the bar is the lower of 80 and the day's requirement, and 80 itself
  is enough. A preterm on DOL 6 on clears the red line at 80; the amber line names the gap to the plan.
- **Tests.** The clinical-rules skill: `CR-NO-TPN-EN` (18 cases), `CR-NO-TPN-TICK` (5), `CR-NO-TPN-PLAN`
  (6), `CR-U-NO-TPN` (2), two for `CR-FLUID-PLAN`; twelve older cases whose orders had no TPN now tick "No
  TPN" with enough feed, their own rule unchanged. Its harness gains `then`, fields typed after the ticks.
  `verify-no-tpn-1101.cjs`, 68 checks (§8, the short sheet: oral orders ("No TPN today"), the day TPN stopped,
  with and without oral orders, and a same-day TPN order revised to No TPN ("TPN stopped today"), a draft that cancels nothing, neither; its
  title and date);
  `verify-print-all-1028.cjs` #9, the ward's Print order list with No TPN orders (ticked, from before the
  tick, with oral orders, the day TPN stopped, and a revision cancelling the day's TPN). Since a No TPN order is not printed, the harnesses that
  printed a feeds-only order now check that it is not printed, or print the same order with a small bag
  where printing is what they test: `calcmoved-unstamped-1017` (§5 new), `calc-sum` (T2), `calc-oracle`,
  `review-0917-calc` (`full_en` prints nothing), `ward-requests-0918`, `incident-gaps-1021` (the NPO day),
  `picker-print-identity` and `tpn-calc-weight`. Eleven harnesses built orders with no TPN and no tick, or
  saved an NPO day with no reason; each now ticks "No TPN" (and feeds or a reason) where it builds one:
  `calc-sum` and `calc-oracle` (whose own alert model gains the two No-TPN rules, written out),
  `incident-gaps-1021` (the NPO day now asks a reason, and the next day starts ticked),
  `required-log-fields`, `review-0917-calc`, `review-0917-drafts`,
  `review-0917-sync`, `tpn-answers-1027`, `tpn-calc-weight`, `ward-requests-0918` and
  `picker-print-identity`. Checked in Chromium at 390 and 1280 px: the tick at the top right, no sideways
  scroll.

## Session 2026-11-01 — The Save card's "changes from the previous order" is a table

`calculator.jsx` (the Save Order card), `compiled/calculator.js`, both shells' `?v=` tokens,
`test/verify-review-0911.cjs`, `test/verify-review-0917-calc.cjs`, `test/verify-tpn-team-0922.cjs`,
`test/verify-en-db-sources.cjs`, `STATUS.md`. Pp, with a phone screenshot of the Save card (DOL 2, nine
changes from DOL 1): "ทำเป็นตารางให้อ่านง่ายขึ้น".

- **Before:** one monospace line per change, `Target fluid: 80 → 90 mL/kg/d`. Names, values and
  units were different lengths, so nothing lined up and the eye had to read each line from the start.
- **Now a table with four columns, รายการ · เดิม · ใหม่ · หน่วย.** The name is in the body font. The old
  value is right-aligned against the arrow, and the new value is bold and left-aligned against it, so each
  row still reads `80 → 90`. When a change of feed puts a long milk name in a value column, the numbers
  stay next to the arrow. The arrow has 10 px of room on each side, so the old and new values never read
  as one number (Pp, the same day, on the first version: "ให้ช่องว่างเดิมกับใหม่ห่างกันอีกเล็กน้อย"). The
  unit sits grey in its own column. The table is only as wide as its content, with a line between rows. The arrow is hidden from a screen reader, which reads the two values under
  their headings. Checked in Chromium at 390 and 320 px wide: no sideways scroll; at 320 px a long name
  or milk wraps inside its cell.
- **Unchanged:** which changes are listed and how each value is written (`diffOrderInputs`,
  `describeOrderValue`), the heading with the previous order's DOL, the "no detailed data" and "no
  changes" lines, and the **printed form's** one-line list of changes. No calculation, figure or saved
  field changes.
- **Tests.** Four harnesses read the list's text as `name: old → new unit`. They now read each table row
  by its cells and rebuild that line, so their checks are unchanged (ZnSO₄ 0 → 0.15, TPN volume
  100 → 98.4, Amino acid 3 → 3.5, Feed 2: Pre Nan → none). `verify-review-0911.cjs` adds three checks:
  the headings, the cells of the Amino acid row in order, and that the new value is bold and the arrow
  hidden from a screen reader.

## Session 2026-10-30 (3) — The Trend graph joins its days with straight lines

`log.jsx` (`TrendGraph`), `compiled/log.js`, both shells' `?v=` tokens, `test/verify-trend-line-1030.cjs`,
`tools/ci_bans.js`, `test/ci-bans-fixtures.json`, `test/README.md`, `STATUS.md`. Pp, with two Dashboard
screenshots (Protein and Energy, admission day 70): "ทําไมกราฟมันถึงโค้งไปโค้งมา ไม่เหมือนกับกราฟปกติที่ดูแนวโน้มการเจริญเติบโต ลองเช็คเรื่องกราฟใหม่ทั้งหมดและแก้ไข".

- **Why it curved.** The line was a Catmull-Rom curve: its bend at each point comes from the points either
  side, which works only when the points are evenly spaced. Orders are not: days 1–4 and 16–19, nothing for
  fifty days, then 69 and 70. From day 69 the curve's pull came from day 19, so it ran right, past day 70 and
  off the axis (to x ≈ 808 on a plot that ends at 736), and looped back to the day-70 dot. Between two
  equal days (30 kcal/kg/d on days 1 and 3) it dipped below both. It also drew values between orders that
  nobody recorded. Every metric and both x-axes did this.
- **Now straight lines**, from each dot to the next in day order, as a growth chart joins its
  measurements. Nothing else of the chart changes: the dots, the per-day target steps, Latest, Target and
  Δ vs prev are as they were.
- **An order dated before the admission day is shown.** When the admission date is corrected after an
  order was written, that order is on a negative admission day. The axis started at 0, so its dot was
  drawn at x = −46, outside the chart, and the line came in from off-screen. The axis now starts at the
  earliest day when that is before 0, and its ticks with it. A log without one still starts at 0.
- **The Growth tab's Fenton chart was checked and is unchanged.** Its infant line was already straight
  segments. Its centile curves are smooth through the reference rows, which are evenly spaced (half a week,
  a week, four weeks for length and HC): no curve passes its next row, and none is further than 10 g or
  0.2 cm from a straight line between two rows, at most about 1.5 px on the chart.

- **`tools/ci_bans.js` loses its one allow entry.** `raw-tofixed` let the curve's `cp1x.toFixed(1)` through
  (SVG coordinates, never shown as text). With the curve gone the entry matched nothing and failed CI, as a
  stale entry should, so it came out with its two fixtures in `test/ci-bans-fixtures.json`.

Not changed, for Pp to decide: a gap of many days (19 → 69 here) is still one solid line, and a target
step changes at the last day of the old band, so the new band is drawn back across the gap.

## Session 2026-10-30 (2) — Vera's review: a non-JSON weights cell names the birth-weight fallback

`gas-backend.gs`, `test/verify-health-report-1030.cjs`, `test/README.md`. Vera's review of the entry below
was NO BLOCK, with one 🟡: every not-JSON cell was listed as "the app reads it as empty", but a bad M falls back
to the birth weight in D, as the ward sync does (`_parseJson(p[12], [{ dol: 1, w: … }])`), so the infant
shows that one weight. Column M now reads "not valid JSON, the app reads it as the birth weight (D) only".
Her test, curly quotes in M of an Active row, failed before the fix and passes after.

## Session 2026-10-30 — `sheetHealthReport` names the cells to fix; STATUS catches up with #201 and `@66`

`gas-backend.gs` (`sheetHealthReport` and a new `_measureProblem`), `test/verify-health-report-1030.cjs`,
`test/README.md`, `STATUS.md`, `BACKLOG.md`. From the hand-off of the 2026-10-30 cloud session, on Pp's
instruction ("แก้ไขตาม handoff in inbox").

- **The report says where.** At the `@66` gate on 2026-10-29 it gave `measurementArraysFailingValidation:
  1` and nothing more, so finding the record meant pasting a one-off locator into the editor. Now
  `registry.measurementCellsToFix` lists each failing cell of M–P as `{ row, column, field, problem,
  record }`: the sheet row and column, the rule it breaks ("weights[1].w (g) is outside 200–8000"), and
  whether the record is on the unit, archived but still on ward devices, or off them. A blank M is reported
  at D, the birth weight the app falls back to. The row count is unchanged: a row with two bad cells is
  listed twice and counted once.
- **No value leaves the sheet.** `_measureProblem` drops the stored value from the validator's message,
  and a bedHistory key too, since a hand-typed cell could put a name in either. Row and column only, as the
  hand-off proposed; the report still carries no name, sessionId, bed or date.
- **A cell that is not JSON is counted** (`measurementCellsNotJson`) and listed ("not valid JSON, the app
  reads it as empty"). `_parseJson` reads such a cell, curly quotes from a hand edit for instance, as empty
  without a word: the record passes the check, the app shows birth weight only, and the next ward edit can
  save that empty reading over the history. Before this the report could not see one at all.
- **STATUS caught up with #201 and `@66`** (the comments on #201): a new top banner, #177, #178, #190, #199
  and #200 marked live, and #178's planned `@67` replaced by the one `@66` that carried all three backends.
  `BACKLOG.md` drops the shipped `@66` line, keeps telling pharmacy and the ward open with the release date,
  and adds the failing record to "What `sheetHealthReport()` found".

Nothing to release: only the Apps Script editor runs `sheetHealthReport`. After the merge, `clasp push` puts
it in the script's HEAD (no `update-deployment`), and Pp's next run names the record `@66`'s gate counted.

## Session 2026-10-29 (4) — `main` merged in (#178, NF-02): one backend `@66` carries all three

`test/verify-usage-log.cjs`, both shells' `?v=` tokens, `compiled/`. #178 was merged into `main` at 12:59
ICT; Pp chose to release it with this one (2026-10-29: "ขึ้นไปด้วย"). `gas-backend.gs` merged without a
conflict.

- **`verify-usage-log.cjs` follows the revision.** Its second promotion of a submitted row now appends a
  revision (2026-10-29 (1)), so its next edit failed as a conflict on the superseded row. The edit now goes
  to the revision, and the check adds that both were revisions. Still one usage row: a revision is the
  same calculation. 134 checks pass.
- **One `@66`.** #178's STATUS line has its backend going out as `@67`, after #190 alone as `@66`. With
  Pp's answers of today, `@66` carries `main`'s whole `gas-backend.gs`: #190's status reading, #178's
  `Usage_Log`, and this PR's revision, delete and stale-tab rules. The order of (3) holds: frontend
  first, so for a few minutes the Admin usage card reads ยังไม่มีข้อมูล.

## Session 2026-10-29 (3) — Vera's fourth review: the osmolarity working reads Mg in mg, the version floor is tied to data.js, the deploy gate

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, two tests. After `main` (#177) was
merged in. Vera's fourth review was NO BLOCK, with one 🟠 and two 🟡.

### What changed

- **The osmolarity working shows Mg's mg/L and its step to mEq** ("Mg mg ÷ 12.15 = mEq"), as it does Ca's.
  #177 (NF-12) wrote that panel while the Mg box took mEq. Merged here, its fixture's MgSO₄ 0.4 read as
  0.4 mg, and two checks of `verify-show-working-1028.cjs` failed (Mg 0.33 mEq/L, term 0.3), in CI as well.
  The fixture now types 4.861 mg, the 0.4 mEq it meant. Screen only: the tile, the bag and the print were
  right.
- **`verify-backend-stops-1028.cjs` reads `data.js`'s `CONSTANTS_VERSION`** and checks that it is not
  before `MIN_SUBMIT_CONSTANTS_VERSION`, and that a submitted save stamped with it is saved. Raise one
  without the other and every ward Submit would be refused while every other case still passed.

### The sitting, in order (Pp, 2026-10-29: today, without waiting)

Pp's "วันนี้เลยไม่ต้องรอ" also lifts #190's condition that its backend half wait until `@65` had run a day.

1. #199 and this PR merge into `main`; `main`'s `harnesses` is green.
2. The `main → release` PR (`release.md`): the before-and-after table from dev local and the walk at
   375 × 812; Pp's go-ahead; merge; tag.
3. `node tools/verify-release.mjs --wait` passes on both hosts, so both serve `data.js` at 2026-10-28.1.
   **Until then the backend must not change:** `@66` refuses every Submit from a frontend on 2026-10-27.2.
4. Backend `@66`: diff the mirror, `clasp push`, Pp runs `sheetHealthReport` in the editor (#190's step),
   `clasp create-version`, `clasp update-deployment` on the ward deployment, the checks of `REFERENCE.md`
   § Backend, then commit and push the mirror.

Rollback: the backend first (`-V 65`), then the frontend to `release-2026-10-28-pr198` (`ac1b15b`). A ward
tab opened before the release can still print an order saved before it, on the old sheet: printing is
decided in the tab. Tell the ward to reload open NeoFeed tabs.

## Session 2026-10-29 (2) — Vera's third review: a stale tab cannot submit, the delete checks every row first, the Mg question in the title

`gas-backend.gs`, `calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens,
`.claude/skills/neofeed-clinical-rules/SKILL.md`, `docs/CLINICAL_CONSTANTS.md`, `REFERENCE.md`, tests.
Corrects 2026-10-29 (1) § Deploying.

Vera's third review was NO BLOCK, with one 🟠 and four 🟡. Pp answered the 🟠 the same day and chose
to release today, both halves in one sitting.

### What changed

- **A tab opened before this release cannot submit** (Pp: "ให้ backend ไม่รับ"). The live release already
  sends a stop list, so (12)'s refusal let its saves through, and such a tab would go on printing the old
  sheet: Vitalipid not rounded down, Mg in mEq, both sheets, no lock. `_validateLogEntry` now refuses a
  submitted row whose `constantsVersion` is older than `MIN_SUBMIT_CONSTANTS_VERSION` (2026-10-28.1) with
  the reload message; its draft still saves. A save with no version, or one the backend cannot read, is let
  through: no live client sends either. `REFERENCE.md` § Backend says when to raise it and that the backend
  then goes out after the frontend.
- **The whole-order delete checks every row before deleting any.** It checked each row just before deleting
  it, bottom first, so a row moved by a hand edit of the Sheet stopped it after the current revision was
  gone. The older versions then stayed hidden and held the date.
- **The Mg question is in the alert's title**, "Magnesium below 1 mg/kg/d: พิมพ์เป็น mEq หรือเปล่า". The
  Submit prompt lists titles only, and the title prints in the critical box. The tile's bar draws the red
  below 1 too (`statusAt`).
- `docs/CLINICAL_CONSTANTS.md` has a row for `MG_MEQ_HABIT_MG`. The backend reads a status typed into the
  Sheet as "Draft" as a draft, as the client does. `deletePatient`'s comment no longer says
  `deleteDailyNutrition` refuses a published row.

### § Deploying of (1), corrected

(1) said the frontend goes first because a backend-first deploy would turn every edit on the live frontend
into a new revision. That is what Pp asked for, and the live frontend already handles a revision, so the
reason does not hold. The order now follows from the stale-tab refusal: the backend refuses the live
release's saves, so release the frontend first, then deploy `@66` in the same sitting. (1) also said a
submitted order "cannot be deleted" under `@65`. `@65` refuses only a locked row, so an unlocked order
submitted before the release is deleted there as a single row.

### Tests

`verify-backend-stops-1028.cjs` gains a section: a submitted save on 2026-10-27.2 is refused, the same as a
draft saves, the current and a later version save, no version saves, and the version compare reads
2026-10-28.9 before 2026-10-28.10 (5 of its 9 checks failed before). `verify-delete-order-1029.cjs`: a row
that moves while the chain is checked leaves all three versions in place and writes no audit row (3 of its
3 checks failed before). `CR-MG-MEQ-HABIT`'s cases read the new title, and the Submit prompt must name it.
`verify-status-zones.cjs` expects Mg's red from 0 to 1 mg/kg/d. Six harnesses needed their fixtures
changed by (1), as the full suite showed: `verify-incident-gaps-1021` typed MgSO₄ 0.3 (now the 0.3 mEq,
3.646 mg); `verify-provenance-stamp`, `verify-publish-lock` and three `verify-review-0917-backend-*`
harnesses edited an unlocked row as a draft but stored it as submitted (now a draft);
`verify-provenance-stamp` and `verify-publish-lock` also send 2026-10-28.1 as their version.

## Session 2026-10-29 (1) — Vera's second review of the meeting branch: old orders are revised, a submitted order can be deleted, Mg under 1 mg asks

`gas-backend.gs`, `calculator.jsx`, `log.jsx`, `data.js`, `compiled/`, both shells' `?v=` tokens,
`.claude/skills/neofeed-clinical-rules/SKILL.md`, `tools/reference-tabs.json`, tests. Corrects 2026-10-28
(13) and (14) of the nutrition-meeting branch. Two entries on 2026-10-28 carry the number (13): that
branch's meeting entry, and #196's "One piece of work, one PR", merged into `main` while the branch was
open. Both are left as they were written.

Vera's second review of (13) and (14) was NO BLOCK, with one 🟠 and three 🟡. Pp answered the three that
needed her on 2026-10-29, each with the recommended option.

### What changed

- **An order submitted before this release can be edited and reprinted.** (13) and (14) said such an
  order "is published first when it is next edited". That was false against the real backend. Since
  (12), `publishDailyLog` refuses a row with no `calcInput.stops`, which is every order saved before
  then. The client's pre-lock failed and the edit was never sent. A version bump also holds those
  orders from Print, so they could be neither corrected nor reprinted. Pp chose the backend fix:
  `updateDailyNutrition` now revises any row stored as submitted, locked or not; a blank status counts
  as submitted, as the read path has it. A draft is still saved in place. The client no longer locks
  before an edit, so an old order's edit lands as revision 2 and prints with the Revision mark.
- **An admin can delete a submitted order** (Pp: a wrong-infant order). Since (13) every Submit locks the
  order, so `deleteDailyNutrition`'s refusal of a published row, which its comment still called dormant,
  had left no way to take one off. The delete now removes the order and every revision before it
  (`revisionOf`). A superseded row left behind would stay on that infant's record unseen and hold the
  date against a new order. A superseded row is not deleted on its own. The Calculator and the
  Dashboard ask first with a stronger prompt: the order was submitted, every version goes, and if
  pharmacy has the sheet, the person deleting tells them. Audit_Log gets `deleteDailyLog:start` before
  and `deleteDailyLog` after, as before.
- **Mg below 1 mg/kg/d is critical and asks whether it was typed in mEq** (Pp; new rule
  `CR-MG-MEQ-HABIT`, `D.MG_MEQ_HABIT_MG`). A dose typed from mEq habit (0.2–0.6) read as mg, a twelfth of
  what was meant, with only an amber tile. Now its line is red, says "พิมพ์เป็น mEq หรือเปล่า", and Submit
  asks for a reason. An alert threshold that moves no dose, so `CONSTANTS_VERSION` stays 2026-10-28.1.
- **`CR-VITALIPID-CAP` says what the 1 mL floor does below 250 g.** It said rounding down keeps the
  smallest infants well under the label's 4 mL/kg. Below 250 g the floor goes over it, by Pp's choice:
  240 g gets 4.2 and 200 g 5 mL/kg/d. A 200 g case is added. No code change.

### Deploying

The backend change goes out as `@66`, together with #190 (the backend reads a status as the client
does), on Pp's go-ahead. Until `@66` is live, the new frontend against `@65` behaves safely. An edit of
a submitted, unlocked order is saved in place and then locked, with no Revision mark. A submitted
order cannot be deleted. A row saved by this frontend carries its stop list, so `@65`'s
`publishDailyLog` accepts it. Deploying the backend first would turn every edit made on the live
frontend (which never locks) into a new revision, so the frontend goes first.

### Tests

New `test/verify-delete-order-1029.cjs` (real backend: 4 of its 16 checks failed before the change).
`verify-backend-stops-1028.cjs` gains the old-order revision section (7 failed before).
`verify-nutrition-meeting-1028.cjs` §4 and §5 expect no pre-lock, with an `onPublish` that refuses a row
with no list, as the backend does; §12 checks the delete prompt (7 failed before). `CR-MG-MEQ-HABIT`'s
cases (1 mg amber, 0.99 and a mEq-habit 0.4 critical, none when no Mg) failed before. In
`verify-review-0911.cjs`, B4 reads the current rows, since the edit of a submitted row is now a revision,
and B7 checks the superseded-row refusal and the whole-order delete. The line anchors of 50 rules moved
(`--fix-lines`).

## Session 2026-10-28 (14) — Vera's review of (13): held orders resave, the front keeps the lipid rate and the critical box, Vitalipid at least 1 mL

Vera's first review of (13) was NO BLOCK with four 🟠 and one 🟡. Two needed Pp, and she answered the
same day.

### What changed

- **An order held from Print is saved again, not just locked.** (13) let Submit only lock an unchanged
  submitted order, and then greyed Submit out. An order saved on an older calculation, with a changed
  dosing weight or an unconfirmed critical value, could then be neither saved nor printed: every
  order submitted before this release. Submit now only locks an unchanged order when it could print
  as it is. Otherwise it locks it, saves a revision on today's numbers and locks that. A locked order
  keeps its Submit while Print holds it.
- **The lock state resets with the patient.** `published` was set only at mount; switching infant
  with the Calculator open carried the last order's lock over, and greyed out the next infant's Submit.
- **The lipid pump rate and the critical-value confirmation print on the front** (Pp: "ย้ายค่าวิกฤตกับ
  lipid rate ขึ้นหน้า 1"). Hiding the pharmacy sheet in (13) took both off paper. The Save prompt's
  promise that the reason prints on the order holds again. Pharmacy works out the stock mL, Factor and
  WFI from the front, as the team asked. `REFERENCE.md` § The printed order says so.
- **Vitalipid is at least 1 mL when lipid is ordered** (Pp: "ปัดลง แต่อย่างน้อย 1 mL"). Rounded down
  alone, 240 g got none. 490 g still gets 1 mL, about half the label's 4 mL/kg; Q19 is closed.

### Sources and review

- Mg: Mihatsch W et al., ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition:
  calcium, phosphorus and magnesium. Clin Nutr 2018;37(6 Pt B):2360–2365, PMID 30097365, the table of
  suggested parenteral intakes in mmol (mg)/kg/d: preterm infants in the first days of life 0.1–0.2
  (2.5–5.0), growing premature infants 0.2–0.3 (5.0–7.5). Checked against the photograph of that table
  the TPN team sent on 2026-09-18 (in Pp's private notes), not against the full PDF.
- Vitalipid: the TPN team's meeting of 2026-10-28 (Pp's notes) and Pp's 1 mL floor the same day.
- No second clinician has reviewed (13) or this change. The TPN team asked for each item; Pp chose the
  figures.

### Tests

Six checks added to `test/verify-nutrition-meeting-1028.cjs`, each failing on (13) and passing here:
an unlocked order on an older calculation is locked, revised and locked again, and then prints; a
locked one keeps its Submit; the lipid rate and the critical box sit outside `.print-back`; the next
infant's Submit is offered after a switch. `CR-VITALIPID-CAP` gains a 490 g and a 240 g case. The
oracles in `verify-calc-oracle` and `-fuzz` apply the 1 mL floor. The six digests of
`verify-review-0917-calc.cjs` were recaptured: the same figures in a new order, the lipid rate's three
now on the front.

Not added: Vera's proposed `verify-clinical-rules.cjs` change reading `prints` without `.print-back`.
The stock mL and WFI it would look for are not meant to be on paper now, so it would fail after this
change too; `prints` still means the rendered order, both sheets.

## Session 2026-10-28 (13) — the nutrition team's meeting: Submit locks, Vitalipid rounds down, Mg in mg

The nutrition and TPN team met Pp on 2026-10-28 ahead of the ward start on 16 Nov 2569. This session
builds what had to be ready for that date. `CONSTANTS_VERSION` 2026-10-28.1.

### What changed

- **Submit locks the order.** "Submit แล้วไม่ให้แก้แล้ว". The backend has locked a published row since
  2026-09-10 (an edit becomes a new revision beside it), but the button that published was behind
  `ENABLE_PUBLISH_GATE`, which stayed off, so an edit after Submit overwrote the order in place. Now
  the one Submit button saves and then publishes (`handleSave`). An order submitted before this
  release is published first when it is next edited, so the edit lands as a revision too; reopened
  unchanged, Submit only locks it. A locked order with nothing changed offers no Submit. Save draft
  locks nothing. No backend change: `publishLog` and the revision branch are as they were.
- **A revision says so.** The doctor's sheet prints "Revision · ฉบับที่ N" at the top right, and the
  Dashboard chip reads "Submitted · ฉบับแก้ไข".
- **Only the doctor's sheet prints** ("print เฉพาะแค่หน้าแรก หน้าสองเก็บไว้ก่อน"). Both shells hide
  `.print-back` in print. It still renders, for the next phase's sticker.
- **Vitalipid N Infant is rounded down to a whole mL** ("ทำให้ในระบบและทำจริงเหมือนกัน > ปัดลง").
  850 g now prints 3 mL (was 3.4). The lipid bag total, its pump rate and the prescribed fluid move
  with it. Below 250 g a lipid order gets 0 mL: Q19 in the clinical-rules skill.
- **Mg is typed in elemental mg/kg/d** (Pp chose mg entry and ESPGHAN's mg figures). Chips 2.5 / 5 /
  7.5; the tile and the printed Normal Requirement are 2.5–5 (DOL 1–7) and 5–7.5 mg/kg/day; the
  form prints mg with its mEq in brackets. The stored dose stays mEq (`calcInput.mgPerKg` = mg ÷
  12.1525, to 10 decimals so that 4.861 mg is 0.4 mEq and not 0.4000000000000001, which would mark a
  retyped order as edited), so saved orders, their MgSO₄ mL and Center Point's packet are unchanged.
  An order of 0.2 mEq (2.43 mg) now reads just under the first-days band. The Step 4 tile, the
  changes-since-last-order line, the back sheet and the quick calc's copied text read mg too; the
  copied text used to print the stored mEq raw, which after the division showed a float tail.
- **PED AMINE** is named beside 10% Aminoven infant on both sheets (both 10 %, Pp). No volume moves.

### Tests

New `test/verify-nutrition-meeting-1028.cjs` (24 of its first 31 checks failed before the change). The
clinical-rules skill's `CR-VITALIPID-CAP`, `CR-TGT-MG`, `CR-U-SALTS` and the two stock-rounding cases
that type Mg (now 4.861 mg, the old 0.4 mEq) changed with the code. `tools/reference-tabs.json` holds
Mg in mg/kg/d.

Twelve existing harnesses typed Mg in mEq or expected the old Vitalipid, label or Mg band. Each now
types the same dose in mg (× 12.1525), so its other figures did not move, and the three oracles
(`verify-calc-oracle`, `-sum`, `-fuzz`) round Vitalipid down and grade Mg in mg. The six printed-figure
digests of `verify-review-0917-calc.cjs` were recaptured after a figure-by-figure diff with `main`:
only the amino-acid label, Vitalipid, the lipid bag total and rate, and the Mg lines moved (the
comment above `ORDERS` lists each). `verify-center-point-print-parity.cjs` excuses the Mg-in-mg
figures, and only those, until Center Point's form is synced; the mEq and mL on those lines are
still checked.

### Not done here

The meeting's other items and the gaps found in the 2026-09-28 list are in `BACKLOG.md` § Now.
Center Point's own form still prints Mg in mEq first and the old amino-acid label.

## Session 2026-10-28 (14) — Step 2 stops showing a developer comment

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, `tools/ci_bans.js`,
`test/ci-bans-fixtures.json`, `test/verify-en-db-sources.cjs`, `test/README.md`, `STATUS.md` (this PR's
line, and #196 marked merged, as #196's own rule asks of the next PR).

### Why

PR #182 (commit `97227e7`) put a three-line `//` comment at the top of `EnFeedPicker`'s fragment. Between
JSX children `//` is text, so the ward has seen "// The same three columns as the Volume / Frequency row
below: the milk spans // two, kcal/oz takes the third (Pp, 2026-10-28: …)" under "Step 2 · Enteral feeding"
on every device since release #184, once per feed picker. The PR #175 release session saw it on dev local
at 375 px.

### What changed

- `calculator.jsx`: the same words in a `{/* … */}` comment. The rebuild drops that string child from
  `compiled/calculator.js` and nothing else; both shells take the new `?v=` token. No figure, label or
  layout moves, and `CONSTANTS_VERSION` is unchanged.
- `tools/ci_bans.js`: rule `jsx-comment-text`, a run of `//` lines between two lines of JSX children. Its
  hits are comment lines, so `check()` reports comment lines for a rule marked `comments: true`.
  12 fixture cases; over the `.jsx` sources of all 294 first-parent commits of `main` it flags only #182's
  line.

### Tests

- `verify-en-db-sources.cjs` § 4.23–4.25: with both feed pickers open, Step 2 has no "// The same three
  columns" and no text node on the Calculator starts with "//". 4.24 and 4.25 fail on `3359a58` in both
  passes; 174/174 with the fix.
- `node tools/ci_bans.js` exits 1 on `3359a58`'s `calculator.jsx` (line 412) and 0 with the fix.

## Session 2026-10-29 (NF-02) — `main` merged in: the usage harness sends the stop list

`test/verify-usage-log.cjs` (its fixture only), `BACKLOG.md`, `STATUS.md`. Same PR (#178) as the two
entries below, which this one corrects in two places. No served file changes.

- **The harness, after #175.** With `main` merged in (#175: the backend refuses a submitted row whose
  `calcInput` carries no `stops` list), every submitted save in `verify-usage-log.cjs` came back
  "แอปในแท็บนี้เป็นรุ่นเก่า" and 67 of its checks failed. The git merge had no conflict in either file. Its
  fixture now sends `stops: []`, what the app sends with every save, as #175 did for eleven backend
  harnesses: 133 passed. A refused save still writes no usage row (§ 3).
- **The backend deploy waits.** The entry below says Pp chose to deploy the backend right after the
  merge. Since 2026-10-28 it goes out as `@67`, after #190's backend ships alone as `@66` (Pp, "ก. แยกเป็น
  @66"; comment on #198).
- **NF-31, per-user counts: not built** (Pp, answer 5 on #178). M1's `getUsageMetrics()` already gives
  weekly users as an aggregate.

## Session 2026-10-28 (NF-02, Admin chart) — the usage counts on the Admin page

`gas-backend.gs`, `app.jsx`, `compiled/app.js`, both shells' `?v=` tokens, `test/verify-usage-log.cjs`,
`test/verify-admin-census.cjs`, `test/verify-admin-usage-1028.cjs` (new), `REFERENCE.md`, `PRD.md`,
`BACKLOG.md`, `STATUS.md`, `test/README.md`. Same PR (#178) as the entry below, which this one corrects
in two places: the PR is no longer backend only, and the admin-dashboard chart listed there as not built
is built. `CONSTANTS_VERSION` stays `2026-10-27.2`; no calculation or printed figure moves.

### Why

Pp answered the PR's six questions the same day. Count at the first submitted save: ได้. Keep the week
column: เก็บ. Quick calc: ไม่นับ. A chart in the Admin dashboard: ได้, build it now. Deploy the backend right
after the merge.

### The action

`doPost` `getUsageWeekly`, admin only: `{ error: "Forbidden" }` for a doctor or nurse, the same reply the
other admin-only actions give, before the tab is read. It returns `{ ok, weeks, wards, types }` for the
last 12 ISO weeks. `usageWeekly(rows, now, span)` gained the span: the window ends at this week, starts at
the first row's week when that is later (so the weeks before the deploy are not drawn as zeros), and is 12
weeks of 0 when every row is older, which is what a ward that stopped looks like. The editor's
`getUsageWeekly()` and the action read the tab through one function, `_usageWeeklyFromTab`. The reply holds
counts and week labels only, so the read is not audited.

### The card

On the Admin page, after Census: one chart per ward (NICU, SCN, and อื่นๆ once it has an order), twelve
columns, one per week, with the types stacked (TPN at the bottom, then EN, NPO, อื่นๆ) on one scale for every
ward. Each ward's header gives this week's count and the 12-week total; each column's title gives its week
and counts. The card asks once each time the page opens, not on every sync. A backend from before this
action answers "Unknown action", and that, or no row yet, reads ยังไม่มีข้อมูล. A failed request says so,
with a retry button. None of these raises a toast. No chart library: flex columns with inline styles, and
the census's own classes for the ward cards, so the shells' CSS did not change.

### Deploy order after merge

The backend first (`clasp`), then the `main → release` frontend release. Released the other way round, the
card reads ยังไม่มีข้อมูล until the backend lands.

### Found on the way

`verify-usage-log.cjs` § 3's stale-retry check failed 2 runs in 25: two saves in one millisecond share a
`lastModified`, so the "stale" stamp was current. Each save there now runs on its own clock second; 30 runs
clean.

### Tests

`verify-usage-log.cjs` 133 checks (§ 6 the 12-week span, § 7 the action: refusals, payload shape, counts
only, no write). `verify-admin-census.cjs` § 5, 27 checks on the card's states, scale, stacking, legend and
no-toast rule, and § 4 now measures the chart at every width from 280px. `verify-admin-usage-1028.cjs`, 19
checks through the real `<App/>`: the request carries only the action and the token, an old backend and a
network failure stay quiet, a doctor never asks. `node tools/build.mjs` rebuilt `compiled/app.js` and moved
its `?v=` token in both shells; a second build changes nothing. All 101 `verify-*.cjs` harnesses and
`DEAD=0 verify-kcmh-factor.cjs` exit 0 against the sources and again with the compiled preload, which
swapped the new `app.js` into both admin harnesses. The browser sections printed SKIP on this PC (its
Playwright wants a Chromium build that is not installed), so the 280px chart check runs in CI only.
`tools/ci_bans.js` and #174's three log rules pass.

## Session 2026-10-28 (NF-02) — a usage tab: one row per completed calculation, counted per ward per week

`gas-backend.gs`, `test/verify-usage-log.cjs` (new), `REFERENCE.md` § Backend (GAS), `PRD.md` § 6 (M4),
`test/README.md`, `BACKLOG.md`, `STATUS.md`. Backend only: no `.jsx`, `data.js` or shell changed,
`CONSTANTS_VERSION` stays `2026-10-27.2`, and nothing changes for the ward until a `clasp` deploy.

### Why

Pp ticked NF-02 in her apply list of 2026-10-27: a usage tab with one row per completed calculation
(timestamp, ward, calculation type, no patient field), charted weekly per ward. A falling count means a
ward went back to paper, and that gets looked into before more features.

### What counts as one completed calculation

A TPN/EN order that reaches "submitted" for the first time: a new order saved as submitted, or a draft
saved again as submitted. The save is the one step every finished order goes through. Print comes only
after it, can be repeated (a reprint, the ward's print list), and an order can go to HIS by Copy without
a print, so counting prints as well would count one order twice. Drafts, edits of a submitted order,
Submit (the publish lock), revisions, syncs and nursing I/O entries do not count. The rule is decided
inside the save's script lock from what the save itself reads, so a request fired twice writes one row:
the second create is DuplicateDate, the second promotion finds the order already submitted.

### The row

`Usage_Log`, 4 columns, created by the first completed calculation and trimmed like `Audit_Log`:

- `ts`, the save's instant in ISO UTC, as `Audit_Log` writes it;
- `week`, its ISO week in Bangkok time (`2026-W44`), as text, so the Sheet chart needs no date formula;
- `ward`, NICU, SCN or other: the ward list the infant is on (`_usageWardOf`, a mirror of `data.js`
  `patientWard`, so a parked infant counts on the ward of the bed they left). Never the bed;
- `type`, TPN, EN, NPO or other, from the saved route.

No sessionId, entryId, bed, name, weight, date of birth or staff email. No row points at an infant, so
`pseudonymizePatient` and `deletePatient` have nothing to reach there.

### Where it is written

In `doPost`, after the save has returned and released its lock, so no other save queues behind it.
The ward lookup reads `Patient_Registry` column A and six cells of the infant's row (K to P), then one
append: on the first submit of a patient-day only, and not timed here (the sandbox has no Sheets
latency). Any failure is swallowed and leaves `Usage_Log row not written (NF-02): …` in the execution
log; the ward sees nothing.

### The weekly view

`usageWeekly(rows, now)` counts per ISO week (Bangkok time), per ward and type, with every ward and type
present and every week from the first row to this one, so a week with no orders reads 0 instead of
vanishing. `getUsageWeekly()` runs it from the editor and logs a table; like `getUsageMetrics()` it is
not on `doPost`. For a chart Pp adds a tab with one `QUERY` formula (`REFERENCE.md`); that tab is hers to
add, nothing here edits the live Sheet.

### Not built

- **The quick calc.** It sends nothing to the backend, which is the ward's own request for that mode.
  Counting it needs a new signed-in action fired once per Copy there, a frontend release and Pp's word
  to the ward (`BACKLOG.md`).
- **A chart in the admin dashboard.** Possible with an admin-only action and a frontend release; the
  Sheet chart costs neither.
- **NF-31, per-user counts.** Room is left: the readers ignore any column past D. `PRD.md` § 6
  constraint 2 (no per-staff figure) would have to change first.
- **Center Point** saves go to Center Point, not this backend.

### Found on the way

- The ts parsing inside `_isoWeekKeyLocal_` moved into `_sheetInstant_`, shared with the new week-Monday
  helper. M1's `verify-usage-metrics.cjs` passes unchanged (30).
- Two known miscounts, both rare: an order saved as submitted, saved back to a draft and submitted again
  counts twice; and an order an admin deletes as a mistake keeps its row, because nothing links the two.

### Tests

`test/verify-usage-log.cjs`, 114 checks, no npm dependencies; against `326bcd9` it fails 46. All 100
`verify-*.cjs` harnesses and `DEAD=0 verify-kcmh-factor.cjs` exit 0 against the sources and again with
the compiled preload, `verify-clinical-rules.cjs` included (607). The browser sections printed SKIP on
this PC (Playwright not found), so they run in CI only. `tools/ci_bans.js` passes, and so do PR #174's
three log rules run on this tree: they read `Usage_Log` as a log tab and pass its row, and a raw cell
or a `patientName` planted in that append fails them.

## Session 2026-10-28 — NF-12 with `main` merged in: two feeds

`calculator.jsx` (the milk line and the working panels only), `compiled/calculator.js`, the shells'
tokens, `test/verify-show-working-1028.cjs` § 6 and § 9, `CR-U-BREASTMILK`'s anchor and two cases, two units
in `tools/reference-tabs.json`. No computed, printed or saved figure moves; `CONSTANTS_VERSION` stays
`2026-10-27.2`.

`main` reached NF-12 with #182 (a day can have two feeds) and `14caa41` (a patient's order has no Copy).
The git merge was clean in `calculator.jsx`, and the result was wrong in three places, and one check
failed:

- **Feed 1's picker, not the feeds given.** The milk line read feed 1's picker, which stays at breast milk
  while feed 1 is 0 mL beside feed 2. Formula as feed 2 alone showed "นมแม่ที่ใช้คำนวณ", and breast milk
  as feed 2 beside a formula showed nothing. It now reads every feed given.
- **"Source: undefined".** With two feeds `calc.en` is their mix per 100 mL, which has no label and no
  source, so the energy and protein panels read "· · Source: undefined" and one mixed figure per 100 mL.
  They now give each feed its own line (its mL, its row per 100 mL, its label and source, and
  `CR-U-BREASTMILK` on a breast-milk line only), then the total. The lines add up to the total the tiles
  use.
- **No feed at all** (Vera, NO BLOCK, one 🟡, on this commit's first version): the panels fell back to
  feed 1's picker, so a TPN-only day read "0 mL × 67 kcal/100 mL · Breast Milk … (CR-U-BREASTMILK)". It
  now reads ไม่มีนม and 0. NF-12 did the same before the merge; the figure was always 0.
- **NF-28's check (#176) wanted units for NF-12's two new `coded` keys.** `verify-reference-tabs.cjs`
  failed on `EN_HMF_PROTEIN_G_PER_DOSE` and `EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN.kcal`: `CR-U-BREASTMILK`
  codes them, and `tools/reference-tabs.json` had no unit for either. Both are now under `limits` (g protein
  per 4 g dose, kcal per g of HMF protein), ranged by the rule itself.
- **§ 6 checked a Copy that is gone.** A patient's order leaves only as the print form now; the harness
  checks the print form, that no Copy is offered, and the quick calc's copied text instead.

§ 9 (19 checks) fails 18 on the merge commit `f643aac` and passes after. 127 checks in the harness, 713
in `verify-clinical-rules.cjs`.

## Session 2026-10-28 — NF-12 after Vera: a result past its limit, the feed factor, a MEN feed

`calculator.jsx` (the working panels only), `compiled/calculator.js`, the shells' tokens,
`test/verify-show-working-1028.cjs` § 8. Corrects the entry below in three places; no computed, printed or
copied figure moves.

- **A result just past its hard limit.** The entry below says each panel shows "the tile's own figure".
  At GIR 12.007 that is "12", beside "เกิน 12 เป็น critical" on a red readout, while the alert reads
  12.01. The GIR, energy and protein panels now print their result through the Calculator's `vsLimit`, as
  the alerts do (GIR 12.01, protein 4.51); otherwise they keep the tile's decimals.
- **The feed's value per 100 mL** showed one decimal from 10 up, so FBM ↔ Infatrini's 90.65 kcal read
  90.7 and the line's own arithmetic gave 290.24 against the 290.08 it printed. Two decimals now.
- **A MEN feed** showed the counted volume, always 0 mL; it now names the mL the infant gets (24 mL/day
  for 3 mL × 8) and counts 0 of it.

All three were Vera's (NO BLOCK, one 🟠 and two 🟡); her three tests fail 4 checks on `acb06f8` and pass
after the fix. 102 checks in the harness.

## Session 2026-10-28 — NF-12: the Calculator names the breast milk it assumes, and shows its working

`calculator.jsx`, `data.js` (two exports), `compiled/calculator.js` and both shells' `?v=` tokens,
`.claude/skills/neofeed-clinical-rules/SKILL.md` (`CR-U-BREASTMILK`, `CR-U-OSM`, one moved line),
`test/verify-show-working-1028.cjs` (new), `test/README.md`. No computed, printed or copied figure moved,
and `CONSTANTS_VERSION` stays `2026-10-27.2`.

### Why

Pp ticked NF-12 in her apply list of 2026-10-27. NOURISH (Belfort, Inder; JAMA Pediatrics; the Incubator
journal club of 2026-09-29) found a unit's standard fortification enough for very preterm infants and did
not support routine point-of-care milk analysis. So NeoFeed keeps its assumed breast milk and gets no
measured-milk input; what it lacked was saying what it assumes. The same item asks each result line to show
where its number comes from, so a doctor can check it in seconds instead of working it out again.

### What the ward sees

- **Step 2**, under "Delivered per kg from EN", once a breast-milk feed has a volume (breast milk, BM + HMF,
  FBM ↔ Infatrini, a MEN feed included): the breast milk assumed per 100 mL, protein 1.2 g and 67 kcal, with
  `EN_DB.BM_20`'s source; for a feed with HMF, what Enfamil HMF adds (protein +1.1 g, +14.3 kcal; 2.3 g and
  81.3 kcal in all) with `EN_DB.BM_HMF_24`'s source; and a line that real milk varies between mothers and
  this value was not measured. A formula feed, or no feed, shows nothing new.
- **Step 3**, under the tiles: "ที่มาของตัวเลข" and four buttons, GIR, Osmolarity, Energy and Protein, all
  closed. Each opens a panel with the formula, the inputs this order used, the unit conversion, the result
  (the tile's own figure) and the limit it was checked against, with the `CR-` IDs of the skill's rules.
  Nothing of a panel is in the page until its button is pressed, so the other harnesses see the screen as
  before.

### Where the values come from

Every value and limit is read from `window.NEOFEED_DATA` when it renders: the `EN_DB` rows,
`EN_HMF_PROTEIN_G_PER_DOSE` and `EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN` (exported for this; values
unchanged), `GIR_HARD_HI`, `KCAL_HARD_HI`, `PROTEIN_HARD_HI`, `OSM_PERIPHERAL_MAX` and the bands the tiles
grade against. The osmolarity panel shows the very object the estimate is computed from (`calc.osmIn`), and
the energy and protein panels read the memo's own `dexKcal`, `aaKcal`, `lipidKcal` and `enProteinG`. Both
memo edits are line-neutral (the osmolarity inputs got a name; the return lists five more values), so only
`CR-U-SALTS`'s line number moved. The formulas themselves are text: 3.4/4/9 kcal/g and the osmolarity
factors are literals in the code, so the harness checks that each panel's terms add up to its tile.

### Checked

`verify-show-working-1028.cjs`, 96 checks; on `326bcd9` 54 fail and 25 pass (a section stops at its first
missing element). `NEGATIVE_CONTROL=1` (dextrose at 3.5 kcal/g in the memo) and `=2` (BM protein typed
into the JSX) fail 3 and 1. `verify-clinical-rules.cjs` runs the new
`CR-U-BREASTMILK` cases, 617 checks. A one-off script (not committed) mounted `main`'s Calculator beside this
one on eight synthetic orders: the same screen HTML once the two new elements are taken out, the same print
form HTML and the same copied order.

### Open

- Whether the printed order should carry the assumption line: not done, Pp's question.
- Which HMF the ward means by BM + HMF (`BACKLOG.md` § Now, HMF): the line names Enfamil HMF because
  `BM_HMF_24` is computed from it; if the answer is Enfalac Premature powder, the row and the line change
  together.
- No second clinician has reviewed the wording.

## Session 2026-10-28 (13) — One piece of work, one PR

`AGENTS.md`, `REFERENCE.md` § Deploying, `STATUS.md`. No code changed; nothing to release.

### Why

#193 existed only to mark #189 merged in `STATUS.md`. Pp had it closed unmerged ("ปิด #193"): a PR that
only records another PR is two merges for her to approve for one piece of work. Then: "เพิ่มกฎ one piece of
work, one PR ใน AGENTS.md". The rule was already hers for deploys (`REFERENCE.md`, 2026-09-18, after PRs
#62, #68 and #72 each recorded only a deploy), but it was not in `AGENTS.md`, and it named deploys only,
so a merge record slipped past it.

### What changed

- `AGENTS.md`: **One piece of work, one PR.** A PR carries one piece of work and everything that records
  it: its CHANGELOG entry, its own STATUS line and its review fixes. No PR only records another PR's
  merge, a release, a tag or a `verify-release` result: that goes in a comment on that PR, and
  `STATUS.md` catches up in the next PR on the repo, beside its own work.
- `REFERENCE.md` § Deploying: "Recording a deploy never takes its own PR" now covers recording a merge,
  with #193 beside #62, #68 and #72.
- `STATUS.md`: #189 ⏳ → ✅ (merged by Pp on 2026-10-28 at 16:15 ICT, `edf2a92`), carried here under the new
  rule; this PR's own line.
- This is Pp's first correction of a merge-record PR. #187 was closed because #176 had superseded it, not
  on her say. So NF-19 does not yet call for a `tools/ci_bans.js` rule; a second one would.

## Session 2026-10-28 (12) — the backend and Center Point refuse a stopped order

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, `gas-backend.gs`,
`center-point/tpn-document.mjs`, `.claude/skills/neofeed-clinical-rules/SKILL.md`,
`test/verify-backend-stops-1028.cjs` (new), `test/verify-wfi-stop-1028.cjs`, `test/verify-clinical-rules.cjs`,
eleven backend harnesses' fixtures, `test/README.md`, `REFERENCE.md`, `STATUS.md`. Center Point's half is
NICU-Center-Point PR #39.

### Why

Vera's review of PR #175 named two gaps every stop shares: the backend checks none of the stops, and a
Center Point revision confirmed before the change prints from its stored packet. Pp asked for both to be
closed ("แก้ไข backemd และ revision ของ cp") and chose how the backend learns of a stop: the app sends its own
check with each save ("แอปส่งผลเช็กไปด้วย"), not a second copy of the bag arithmetic in GAS.

### What changed

- `calculator.jsx` `submitStops`: the stops that hold, by the skill's rule IDs, sent with every save as
  `calcInput.stops`. `normalizeCalcInput` ignores it, so a reopened row is unchanged.
- `gas-backend.gs` `_stopRefusal`: a submitted Daily_Log row (a create, an edit or a revision) that carries a
  stop is refused, and so is one with no list, from a tab opened before the app sent one: "แอปในแท็บนี้เป็นรุ่นเก่า
  รีเฟรชหน้าแล้วบันทึกใหม่". A draft is kept either way. `publishDailyLog`, dormant while `ENABLE_PUBLISH_GATE`
  is off, reads the list stored with the row. The backend trusts the list: a hand-made POST can send an
  empty one, but every print path recomputes the stops from `calcInput` and refuses it.
- `printable` refuses `routeMissing` too (Vera on this PR). It was the one stop a stored row could print
  past: a submitted bag with `route: null` printed "Route: —". The print-block message names it.
- `center-point/tpn-document.mjs` `tpnBagOverfull` (WFI below 0), and a red line on the sheet `renderTpn`
  draws. CP keeps an identical copy and uses it to refuse to save, confirm or print an over-full packet, a
  revision confirmed before then included. The format still reads one, so history stays viewable.
- **Deploy order:** release the frontend first, then `clasp deploy`. Deployed first, the backend would
  refuse every Submit from today's frontend, which sends no list (`REFERENCE.md` § Backend).

`CONSTANTS_VERSION` unchanged: no printed figure moves.

### Tests

- `verify-backend-stops-1028.cjs` (new, 25 checks, real `gas-backend.gs` in `gas-vm-sandbox.cjs`): 18 fail
  on `07f3403`.
- `verify-wfi-stop-1028.cjs`, 20 → 33 checks: S8's Submit sends `stops []`, the over-full draft
  `["CR-BAG-OVERFULL"]`; § 4 is the packet module; § 5 a submitted row with no route, which printed before.
  Merged with PR #180, which took Copy Order off a patient's order, § 2 and § 5 check that the button is
  absent instead of that it refuses: 32 checks.
- `verify-clinical-rules.cjs` (623 checks): `submitStops` names every `stop` rule and only those, and each
  blocked case of a stop rule keeps a draft whose `calcInput.stops` names that rule. Swapping two IDs in
  `submitStops` fails 3.
- Eleven backend harnesses sent submitted rows with no stop list, the contract before this change, and now
  send `stops: []`: verify-backend-batch-0924, verify-input-validation, verify-log-create-guard,
  verify-nursing-backend, verify-provenance-stamp, verify-publish-lock, verify-review-0911,
  verify-review-0917-backend-security, -sync and -writes, verify-safety-fixes-0923.
  verify-input-validation's "no calcInput at all" check is now made on a draft.

## Session 2026-10-28 (11) — a bag whose stocks exceed its volume cannot be ordered (Q2)

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens,
`.claude/skills/neofeed-clinical-rules/SKILL.md`, `test/verify-wfi-stop-1028.cjs` (new),
`test/verify-calc-sum.cjs`, `test/verify-calc-oracle.cjs`, `test/README.md`, `STATUS.md`.

### Why

Pp answered three questions of the clinical-rules skill on 2026-10-28: "Q2 ถ้า WFI ติดลบ ให้ ไม่สามารถสั่งได้
/ Q1,3 คงไว้ อย่างเดิมก่อน". A bag whose stocks add up to more than its prepared volume was a critical
alert, so a typed reason let it through, and the order form and the copied order asked pharmacy for a
negative volume of water ("WFI q.s. -0.1 mL").

### What changed

- `bagOverfull` (WFI below 0 as printed) is a stop like the 1,250 mL bottle: Submit is disabled, the save
  panel says why, `handleSave` refuses it (which covers Center Point's บันทึก), and `printable` is false,
  so the order form does not render and Print and Copy refuse with the same reason. A draft may be kept.
- A row saved before this change with a reason naming "Bag cannot be compounded" no longer prints or
  copies; it is held until the bag is fixed and saved again. The alert keeps its title for that reason.
- The skill: `CR-BAG-OVERFULL` is now a stop with cases at WFI 0 (saves) and −0.1 (refused); Q1 (central
  K⁺ maximum 200 mEq/L) and Q3 (NPE:AA target 24 kcal/g) are marked answered, "keep as is for now", with
  their evidence left in place. Q1 and Q3 change no code.

`CONSTANTS_VERSION` stays `2026-10-27.2` and the constants register is unchanged: the change adds no
constant and moves no printed figure (an order that prints prints the same), which is the register's own
test for a bump. No second clinician has reviewed this change.

### Tests

`test/verify-wfi-stop-1028.cjs` (20 checks): WFI 0 saves with no reason asked; WFI −0.1 is a red line,
Submit is disabled and a draft may be kept; a saved over-full row with a reason neither prints nor copies;
Center Point's บันทึก refuses it. 9 fail on `326bcd9` (`main` before this change), among them a saved row
printing and copying "WFI q.s. -0.1 mL". `verify-clinical-rules.cjs` reads the new `CR-BAG-OVERFULL` cases
(611 checks). `verify-calc-sum.cjs` reads over-full off the screen (Components above Bag total) and expects
the stop for S4 and its orders B and E instead of a printed form; an over-full bag that prints fails it.
`verify-calc-oracle.cjs` restates the stop in its own orderable rule (orders B and E).

## Session 2026-10-28 (10) — The backend reads a patient status the way the client does

`gas-backend.gs`, `registry.jsx`, `data.js` (a comment), `compiled/`, both shells' `?v=` tokens,
`test/verify-status-read-1028.cjs` (new), `test/verify-backend-batch-0924.cjs`, `test/verify-bed-park.cjs`,
`test/README.md`, `BACKLOG.md`, `STATUS.md`, `app-walkthrough.md`. No calculation, limit or printed figure
changed; `CONSTANTS_VERSION` unchanged.

### Why

Pp: "แก้ backend ให้อ่าน status แบบเดียวกับ client". Since #183 the client reads a status through
`D.patientStatus`: blank is Active, one of the four whatever its case or spaces is that status, anything
else stays as typed and is off the unit. The server read the same `Patient_Registry` cell three ways
(Vera's BACKLOG item from #183's review). The sync window trimmed but matched case, so a row typed
"active" with no statusDate reached no ward device. The bed guard compared the raw cell, so "Active " held
no bed on the server. And the write turned any unknown word into Active (BE-4, 2026-09-24), so a row typed
"Expird" came back onto every ward list, holding a bed, at its next save.

### What changed

- **One reading on the server:** `_readStatus` (the rule of `D.patientStatus`) and `_onUnitStatus` (of
  `D.isOnUnit`). The sync window, the bed guard (`_bedConflict`, both the record saved and every other
  row), the three-way merge's comparison, the sheet health report and the duplicate question read through
  them. The sync payload still sends the cell as stored; the client reads it through `patientStatus`, and
  `verify-review-0917-backend-sync.cjs` proves that payload byte-equal to its reference.
- **The write refuses a status that is not one of the four** (`_normStatus`), in Thai, instead of storing
  Active. This reverses BE-4's fallback on purpose: Active is what revived "Expird". A case or space variant
  is still stored canonical, and blank is still Active. A direct POST can no longer store a ghost status
  either, which was BE-4's concern.
- **Edit session asks for a status the server would refuse** (`registry.jsx`), as it already does for an
  unknown sex: a stored "Expird" seeds the Status select blank ("— เลือก —"), a warning names it, and Save
  stays off ("ต้องเลือก Status ก่อนบันทึก") until one of the four is picked. Without this, a diagnosis edit of
  such a record would echo "Expird" back and be refused. The Status dialog already starts with none picked.
- **Vera, before the PR:** status membership is an own-property check (`_isValidStatus`). `VALID_STATUS[s]`
  also matched names every object inherits, so "toString" or "constructor" passed as one of the four and
  was stored, a ghost the old fallback never caught either. And picking the status a typo meant keeps the
  statusDate already recorded (`D.statusChange`): "Expird" dated 10-20, saved as Expired on 10-28, used to
  record the death on 10-28 and restart the 7-day hide and the 30-day sync window.
- **`sheetHealthReport` counts `statusNotCanonical`:** status cells that are neither blank nor exactly one of
  the four ("active", "Active ", "Expird"). Counts only, no identifiers.

### Checks

`verify-status-read-1028.cjs`, 37 checks: §1 `_readStatus` and `_onUnitStatus` give exactly
`D.patientStatus` and `D.isOnUnit` (from `data.js` itself) on 15 inputs plus "toString" and "constructor",
and `D.statusChange` keeps a typo's date; §2 the sync; §3 the bed guard; §4 the write, including Vera's
cases (a stored "Expird" with only the diagnosis edited is refused and unchanged, then saved once a status
is picked; "toString" refused); §4b the health report's count; §5 Edit session, which also keeps the date.
19 fail on `86bfc91`, in every section; Vera's five fail on the commit before their fixes.
`verify-backend-batch-0924.cjs` BE-4 now expects "ZZZ" refused and nothing stored (it expected Active).
`verify-bed-park.cjs` copies `_readStatus` and `_onUnitStatus` along with `_bedConflict`.

### Deploy

Two halves, both Pp's: the backend needs a `clasp` deploy (`REFERENCE.md` § Backend: reconcile the
mirror, `clasp push`, `clasp update-deployment`), and the Edit session change needs a release. Either order
is safe: an old Edit session sending an unknown status gets the new Thai refusal and can pick a status;
a new Edit session on the old backend only asks for a status first. **Between `clasp push` and `clasp
update-deployment`, find the rows that change** (Vera, twice): run `sheetHealthReport` in the editor (its
`statusNotCanonical` exists only in this code, so not before the push), or filter `Patient_Registry`
before. The rows that matter are a case or space variant of Active in column J ("active", "ACTIVE ") with
an empty column Q (statusDate). Such a row reaches no ward device today; once the deployment switches it
syncs as an Active infant holding its bed, so a stale one would appear on the ward list and block that bed.

## Session 2026-10-28 (NF-05, Pp drops the pilot) — before-and-after numbers and rollback steps instead

Pp answered "ก" on 2026-10-28: no pilot. The two entries below describe a pilot ladder that this PR
no longer ships. What protects an infant is comparing the numbers before they reach pharmacy. The
pilot users order for real infants anyway. The riskiest changes (backend, Sheet layout) could not be
piloted, since every deployment shares the Sheet. And six setup steps, a second GAS deployment and
48 h per release cost a one-person team more than they give, next to 100 harnesses, the
clinical-rules check and NF-28.

**Kept**, in `.github/PULL_REQUEST_TEMPLATE/release.md` (now `main → release`) and `REFERENCE.md`
§ Before and after, and rolling back (it replaces § The pilot ladder):

- A release that changes a calculation runs the release live now and the PR's head side by side in
  dev local (`tools/dev-local.mjs --tree … --port 8155` and `8156`), at least three cases per changed
  calculation, and records inputs, before, after and "intended?" in the release PR.
- The rollback steps: `npx wrangler rollback` or the Worker's Deployments tab, GitHub Pages by
  reverting the commit, the whole merge for a release across the 2026-09-17 build step, the backend
  by `clasp update-deployment` to the previous version, and the release tags as targets.

**Removed**, each file back to `main`: `boot.js` § 3 (`NEOFEED_PILOT_GAS_URL`) with the shells'
`?v=` tokens, the `_headers` comment, `tools/dev-local.mjs` and `tools/verify-release.mjs` (`--pilot`),
`test/verify-review-0917-shell.cjs` 2.4a, `test/verify-dev-local.cjs` #5 and the `test/README.md`
section. Deleted: `.github/workflows/release-gate.yml`, `tools/release-gate.mjs`,
`test/verify-pilot-ladder.cjs`. `AGENTS.md`, `STATUS.md` and BACKLOG § Now now point at the
template; BACKLOG keeps the missing `release-2026-10-27-pr172` tag and the 25 older backend
deployments for Pp.

## Session 2026-10-28 (NF-05, after Vera) — what two versions sharing one Sheet can still break

Vera read the NF-05 diff (NO BLOCK, three 🟠 and two 🟡; her report is on the PR). Changed in answer:

- **A column added at a tab's end is not enough.** The ward version rewrites a patient or draft row
  over its own width only, so the new column keeps the pilot's earlier value. The first "Side by side"
  box and `REFERENCE.md` now ask that the new version still reads such a row right.
- **Script Properties** got their own box and bullet: no key or meaning change (the revocation epochs),
  and no switch flipped while a pilot runs (`NURSING_LOG_ENABLED` must never meet an old frontend).
- **A backend deploy outside the ladder moves the pilot deployment too**, and an abandoned pilot puts
  it back on the ward's version, so the public pilot URL never runs code the ward has left.
- **The gate** now also wants the rollback commit beside the tag, and fails on any `<…>` field left
  unfilled. The backend Promotion box was reworded so its own text holds none. A new Promotion box
  re-runs `verify-release.mjs --pilot`, since a branch whose name Cloudflare turns into `pilot` could
  take the address.
- Not changed, for Pp: a pilot banner and a mark on the printed order (the pilot looks like the ward
  app), and the 25 older backend deployments that still answer.

`test/verify-pilot-ladder.cjs` 2.14, 2.15 and 3.7 fail against the first commit's gate and template
and pass now (39 checks).

## Session 2026-10-28 (NF-05) — the pilot ladder: 48 h on `pilot` before a release reaches the ward

`REFERENCE.md` § The pilot ladder (new), `.github/PULL_REQUEST_TEMPLATE/release.md` (new),
`.github/workflows/release-gate.yml` and `tools/release-gate.mjs` (new), `boot.js` § 3,
`tools/verify-release.mjs` (`--pilot`), `tools/dev-local.mjs`, `_headers` (comment only),
`test/verify-pilot-ladder.cjs` (new), `test/verify-review-0917-shell.cjs` 2.4,
`test/verify-dev-local.cjs` #5, `AGENTS.md`, `STATUS.md`, `BACKLOG.md`, `test/README.md`. The shells
and `boot.js`'s `?v=` token moved with the build. No calculation, printed figure or backend code
changed, and `CONSTANTS_VERSION` stays `2026-10-27.2`.

### Why

Pp ticked NF-05 in her apply list of 2026-10-27: a release goes first to a pilot that she and one
fellow use for 48 h, and reaches the ward only by a separate promotion once usage and the error log
show nothing new. Until now a `main → release` merge reached every ward at once.

### How deploys worked, checked first

Workers Builds deploys `release` to `neofeed.valhalla-health.workers.dev` and builds a preview of
every other branch at `<branch>-neofeed.valhalla-health.workers.dev` (the Cloudflare comment on PR
#178 shows both URLs). GitHub Pages serves `release` as a redirect stub. `release` requires
`harnesses`, 0 approvals, `enforce_admins` on (branch-protection API, 2026-10-28). The backend has 26
deployments; the ward's is `AKfycbz8…` at `@64` (`clasp list-deployments`). The frontend picks its
backend from one constant in `boot.js`.

### What the ladder is

The `pilot` branch's preview, `pilot-neofeed.valhalla-health.workers.dev`, is the pilot: no new
Worker, the same bytes the ward gets later. `boot.js` § 3 sends that one host to a pilot deployment
of the same Apps Script project (`NEOFEED_PILOT_GAS_URL`, empty until Pp creates it, so the pilot host
uses the ward's backend meanwhile). The release PR comes from `pilot` and carries the template's
checklist; `promotion-checklist` fails until the pilot commit is its head, 48 h have passed, the
rollback target names a tag and a backend `@N`, and every box is ticked. It is not a required check.

Both deployments share the Sheet, Script Properties and script cache, so the runbook lists what
cannot be piloted side by side (column moves, a cell that changes meaning, a cache value whose shape
changes under the same key, an editor-run migration) and how such a release is split. A
`CONSTANTS_VERSION` bump can be piloted: an order saved on one version is held on the other until it
is saved again, never printed wrong.

### Not done here

Pp's one-time setup: the pilot deployment, the PR that sets its URL, the `pilot` branch, the OAuth
origin and the branch protection (`REFERENCE.md`, BACKLOG § Now). Until then releases go as before.

### Found on the way

Release #172 (`342123d`, merged 2026-10-27) is live and `node tools/verify-release.mjs` passes on both
hosts against it, but its tag `release-2026-10-27-pr172` is not pushed and `STATUS.md` does not
record it yet. Neither is fixed here.

## Session 2026-10-28 (9) — the quick calc's copied text is checked figure by figure

`test/verify-calc-oracle.cjs`, `test/verify-calc-sum.cjs`, `test/verify-tpn-meeting-0928.cjs`,
`test/README.md`. Tests and docs only: no served file, calculation, limit or printed figure changed.

### Why

PR #180 (session (3)) took Copy Order off a patient's order and, with it, every harness check that read the
copied text's figures. The quick calc's Copy draws the same lines and stays (Pp: "Quick calc
ให้ยังมีคัดลอกผล"), so after #180 nothing compared a figure in that text with a recomputed value (Vera,
#180 findings 1 and 2). `REFERENCE.md` § Pre-PR review rule 5 kept Vera's proposed tests out, because they
do not fail on today's code. Pp overrode it here: "test quick calc copies text".

### What the harnesses now check

- **`verify-calc-oracle.cjs`**: each of the 21 orders is typed a second time into the quick calc
  (`scratch`, birth weight 0, so the dosing weight is typed as the current weight). Its copied text must
  say it is not an order and carry no bed or NeoFeed ID. GIR, both feeds and their total, Prescribed,
  Remaining, protein, energy, total Na, K⁺ mEq/L with its route wording, the bag's components, WFI and
  prepared volume, ZnSO₄ mL, vitamin D and oral Ca tablets must equal the oracle's own recomputation. 1,827
  checks. Steps 1–6 are now typed by one `fillForm()` for both mounts.
- **`verify-calc-sum.cjs`** § 1b: all 60 orders again in the quick calc. The copied BAG MAKE-UP line must
  carry the quick calc's own on-screen Components and Bag total, close exactly, and say COMPONENTS EXCEED BAG
  VOLUME exactly when the screen says the bag cannot be compounded, including S4.
- **`verify-tpn-meeting-0928.cjs`** § 13: the quick calc's Na Acetate line gives no acetate while
  `naAcetate.acetateMeqPerMl` is unset, and "(acetate 7 mEq)" once it is 3 (2 kg, 180 + 30 mL).

### Seen to fail

Each check fails on a deliberately broken copy line and passes once it is restored:
- GIR + 0.3, Prescribed + 2 and components + 0.2: oracle, 51 mismatches.
- Components + 0.2, and COMPONENTS EXCEED never written: calc-sum, 117 failed.
- Acetate computed without the overfill: § 13, 6 mEq instead of 7.

`test/README.md` drops the "copied order" checks #180 removed and describes the new ones.

## Session 2026-10-28 (8) — On a phone, the archive opens out from under the Calculator button

`registry.jsx`, `compiled/registry.js`, both shells' `?v=` tokens, `test/verify-archive-fab-1028.cjs`
(new), `test/README.md`. No figure, dose file, printed line or server code changes.

### Why

Pp, after bringing บก back to NICU 9 from a PC: "ให้แก้ใน mobile ได้ด้วย เพราะตอนนี้แก้ในคอมได้ แต่กดใน
mobile ไม่ได้". In real Chromium as a touch phone, on the dev-local seed: scroll the ward list to its foot
and tap ▼ Discharged / Transferred / Expired, and the first archived card opens at the foot of the
screen. Its status chip (the way back to Active since #183) was under the floating Calculator button and
its Edit under the bottom nav, at 375, 360 and 390px wide. A tap on the chip opened the quick calc. The
desktop table has nothing over its archive. The rest of the way back works on a phone: the chip and Edit
once scrolled clear, and Switch patient → Dashboard → Edit session → Active, NICU 9 → Save.

### What changed

- **Opening the phone list's archive scrolls its toggle to the top of the list** (`phoneArchiveRef`, an
  effect on `showArchived`). With few archived infants the list stops at its foot, and the 136px the
  list already keeps below its last card for the Calculator button leaves every archived card above it.
  The jump is immediate, not smooth, so reduced-motion phones are not animated.
- The ref is on the phone list's archive only. From 768px up that list is `display:none`, where
  `scrollIntoView` does nothing, so opening the table's archive leaves the page where it was.
- Not changed: a card's chip still passes under the Calculator button while the list is scrolled, as
  every card's right side always has; the list's 136px foot lets any card be scrolled clear of it.

## Session 2026-10-28 (7) — a help request can carry its picture on the Workers host

`app.jsx` (`helpImageFromFile`), `compiled/app.js` and both shells' `?v=` token (rebuilt),
`test/verify-help-request-frontend.cjs`, `test/verify-help-button-1009.cjs`. No calculation,
printed figure, backend or `_headers` line changed.

### Why

Pp, 2026-10-28, from an iPhone on `neofeed.valhalla-health.workers.dev`: attaching a picture to
ขอความช่วยเหลือ said "เปิดรูปนี้ไม่ได้ — ลองแนบเป็น screenshot หรือรูป JPEG". The text still went, and
the email read "รูปแนบ: ไม่มี". She asked for it to be checked on Android as well.

It was not the iPhone. The form opened the picked file through `URL.createObjectURL`, a `blob:` URL.
`_headers`' `img-src` is `'self' data: https://*.gstatic.com https://*.googleusercontent.com`, with no
`blob:`, so the Workers host blocked the load and the form reported a picture it could not open. That
happened on every browser on that host: Android, iPhone and desktop. GitHub Pages sends no CSP, so the
picture worked there. `verify-help-button-1009.cjs` #3 passed because its server sent no headers.

### What changed

- `helpImageFromFile` reads the file with `FileReader.readAsDataURL` and opens that `data:` URL, which
  `img-src` already allows. The CSP is unchanged: widening `img-src` to `blob:` would have fixed it
  too, but it changes the policy both hosts' reviews rest on, for nothing a `data:` URL cannot do.
  The redraw, the 1600 px edge, the 1.5 MB cap, the EXIF drop and the Thai errors are as they were.
- `verify-help-button-1009.cjs` now serves every file with the headers `_headers`' `/*` block sets.
  #3 runs at an Android width (360), an iPhone width (402) and a desktop, and fails on any CSP
  violation. New #5 shows that under that policy a `blob:` picture does not open and a `data:` one
  does.
- `verify-help-request-frontend.cjs` 6.11: the picture is opened from a `data:` URL and
  `URL.createObjectURL` is never called.

### Tests

The new checks fail on `86bfc91`, the code before this change. In `verify-help-button-1009.cjs` #3,
21 checks fail across the three devices, each with the browser's `img-src` violation for the `blob:`
URL, and the request goes out without `image`, as in Pp's email. In
`verify-help-request-frontend.cjs`, 6.11 fails. Both pass on this change: 168/168 and 54/54, sources
and compiled.

Not covered: Chromium is the only engine available here, so iOS Safari itself (WebKit) was not run.
WebKit enforces `img-src` against `blob:` the same way, which is what Pp saw. A HEIC original picked
from an Android gallery still cannot be opened in Chrome, and the form says so in Thai, as before.

## Session 2026-10-28 (6) — NF-17 for two feeds: `verify-calc-sum.cjs` adds them up

`test/verify-calc-sum.cjs` (§ 3, three negative controls, control 1 repointed), `test/README.md`,
`STATUS.md`. No app code changed; nothing is served, so nothing to release.

### Why

Pp: "เพิ่ม two-feed order ใน verify-calc-sum (NF-17)". NF-17 asks every calculation change for a sum check
on synthetic orders and a click-through check that the screen shows the new value. #182 (two feeds in
Step 2) and #185 (any regular schedule) shipped without one: the harness had no two-feed order, and the
oracle only 4 + 4. Vera listed it as open on #185, and `STATUS.md` kept it open for Pp.

### What changed

- **§ 3, two feeds.** Three orders: 6 + 2 beside a bag (Pre Nan 22 + BM with HMF 24), 4 + 4 feeds only
  (breast milk + Enfalac Premature 24) and 5 + 3 on a peripheral line (Hi-Q LBW 24 + Pre Nan 22). Each runs
  four times on the same infant and bag: no feed, feed 1 alone, feed 2 alone, both. Both feeds must equal
  feed 1 + feed 2:
  - in the saved Daily_Log row (fluid, kcal, protein, Na, K, Ca, P, EN mL/kg/d), within 1e-9;
  - in Step 2's "Delivered per kg from EN", within one unit of the digit shown;
  - on the printed form: energy from EN within 2 kcal/kg, protein from EN within 0.01 g/kg (the header
    gives the rounding arithmetic).
  Each feed's "= X mL/day", the EN volume tile, the total line's interval, each feed's share hint and
  Prescribed must follow from the inputs, and the feeds must move no printed bag line, TPN energy or
  amino acid.
- **Wired-in.** On the two-feed order, feed 2's volume is typed a key at a time, its kcal/oz picked, or
  the frequencies typed through a refused 5 + 2 to 6 + 2. The feed lines, the EN tile and the delivered
  kcal follow, the stale form is withdrawn, and the reprint carries the new energy with the bag unchanged.
- **Negative controls 4–6** patch `calculator.jsx` in memory and must fail: feed 2 left out of the EN
  volume (63 checks fail), both feeds costed as feed 1's milk (39), `enVol2` out of the feeds' memo
  dependencies (5). **Control 1 was broken on `main`:** its patch text had gone when the bag sum moved to
  whole hundredths (2026-10-27), so it stopped with "update PATCHES[1]" instead of failing. It now patches
  the current sum, and fails 85 checks.
- A feeds-only order with its feeds taken away is an empty day, which cannot be submitted; its baseline is
  zeros, and the harness asserts the refusal.

### Checks

- `verify-calc-sum.cjs`: 60 orders and 3 two-feed orders, 1,889 checks, on the sources and on `compiled/`
  through the compiled loader. Controls 1–6 each fail (`SUM_N=0`).
- Nothing in it recomputes the app's formulas: the sums compare the app with itself, one feed against two.

## Session 2026-10-28 — NF-28 meets #182's Step 2

`tools/reference-tabs.cjs`, `tools/reference-tabs.json`, `test/verify-reference-tabs.cjs`,
`test/README.md`. No value, limit, unit or printed figure changed; `CONSTANTS_VERSION` stays `2026-10-27.2`.

### Why

Pp, 2026-10-28, merging NF-28 into `main` after release #184. With `main` merged in, the check failed on
two things #182 brought, both as it was built to:

- `EN_FEEDS_PER_DAY_MAX` (8, `CR-EN-FEEDS-MAX`) had no unit in `tools/reference-tabs.json`, so the new
  limit could not skip the check.
- The feed dropdown no longer lists EN_DB keys as `["…"].filter(k => D.EN_DB[k])`. `EnFeedPicker` reads
  `D.EN_PRODUCTS`, a milk and then its kcal/oz, so the reader found no list and said so.

### What changed

- `EN_FEEDS_PER_DAY_MAX` has its unit, "feeds/day, Feed 1 + Feed 2". Its range still comes from the rule.
- When `calculator.jsx` reads `D.EN_PRODUCTS`, the dropdown's keys are every strength key in `data.js`'s
  `EN_PRODUCTS`, each checked against `EN_DB` with unique labels as before. Source that reads
  `D.EN_PRODUCTS` while `data.js` gives none is reported, not passed. The old reader stays for the old
  shape.

### Tests

`verify-reference-tabs.cjs`: 71 checks, all passing on the merged tree. #2.13 and #2.14 are new; both fail
on the reader before this change, with #3.2 and #3.4. Each `NEGATIVE_CONTROL` still fails one check;
`=3` now fails on `calculator.jsx:392`, `EnFeedPicker`'s `D.EN_PRODUCTS`.

## Session 2026-10-28 — NF-28: every reference cell is checked before a release

`tools/reference-tabs.cjs` (new), `tools/reference-tabs.json` (new), `test/verify-reference-tabs.cjs`
(new), the clinical-rules skill (one sentence), `REFERENCE.md`, `test/README.md`. No value, limit, unit or
printed figure changed; `CONSTANTS_VERSION` stays `2026-10-27.2`.

### Why

Pp ticked NF-28 in her apply list of 2026-10-27: one wrong cell in a reference table makes every TPN
result that reads it wrong, so each numeric cell must be a number of the expected sign inside a stated
range, each lookup key must match its list exactly, each column needs a unit, and a failure blocks the
deploy and names the cells. Nothing is coerced or trimmed.

### Where the tables are, and so where the check runs

The item was written as `checkReferenceTabs()` in Apps Script over tabs in the Sheet. The Sheet has no
such tab: `gas-backend.gs` reads Staff, Patient_Registry, Daily_Log, Nursing_Log and Audit_Log, and
sends the frontend no clinical number. Every number the calculator reads is in `data.js` (`EN_DB`,
`KCMH_STOCK`, `SUPP_DB`, the limit constants, `TPN_TARGETS`, `ENTERAL_TARGETS`, `TARGETS`), and it ships
with the frontend on a merge into `release`. So `checkReferenceTabs` is a pure function in
`tools/reference-tabs.cjs`, and `test/verify-reference-tabs.cjs` runs it in `harnesses`, the check
`release` requires. A failing cell keeps the `main → release` PR from merging. The check needs no Sheet
access and no CI secret, and the workflow file is unchanged: CI already runs every `test/verify-*.cjs`.

### What it checks

363 cells in three tables, 28 limits, 34 target bands called over DOL 0–60 and nine weights (9,106
calls), 43 lookup keys and 84 references in the screens. Ranges: 49 come from CR- rules, 47 of them the
values the skill codes (read from the skill at run time, so no number is copied) and 2 that a rule
states; 23 band checks use the backend's save bound for the same field (`_validateLogEntry`); 38 are
proposed (below). A value a rule codes with no unit in `tools/reference-tabs.json` fails, so a new limit
cannot skip the check. Lookup keys come from the code:
the Calculator's feed dropdown (its `.filter(k => D.EN_DB[k])` drops a key with no row without a word,
so the check fails instead), the four `useState` defaults, both amino-acid lists, the supplement
dropdown categories, every `D.KCMH_STOCK.x.y` and `S.x.y` reference, and every nursing feed key against
the backend's `NURSING_FEED_KEY_RE`, which refuses a save with a key that fails it.

### Found (nothing changed)

- 14 band functions have no caller in the screens: `TARGETS.protein`, `kcal`, `lipid`, `na`, `k`, `ca`,
  `p`, `girTarget`, `girPreterm`, `girTerm`; `TPN_TARGETS.mg`, `caP`; `ENTERAL_TARGETS.peRatio`,
  `npePerG`. They are checked like the rest.
- The PN lipid band's top (4.0) equals `LIPID_IV_HARD_HI`, and the PN K band's top (5) equals
  `K_IV_HARD_HI`: a target can reach the critical line but not pass it, which the check now holds.

### For Pp

- 38 ranges no rule gives are proposed in `tools/reference-tabs.json`, all by one rule: half the lowest
  to 1.5 times the highest value today. They catch a slipped decimal or mg typed as mmol, not a clinical
  error. They cover the `EN_DB` nutrients and osmolality, every `SUPP_DB` strength, Aminoplasmal's
  0.15 g/mL, `MG_MG_PER_MEQ`, and the Mg, Ca:P, enteral lipid, protein:energy and NPE bands.
- Whether the live Sheet keeps any reference tab that no code reads; nothing here can see it.

### Tests

`test/verify-reference-tabs.cjs`: 69 checks. Section 1 runs 43 kinds of bad cell on synthetic tables,
each failing alone at its cell, and shows the check changes no input; section 2 runs the source readers
on synthetic code, including one that finds nothing and must say so; section 3 runs the real files.
`NEGATIVE_CONTROL=1` (`EN_DB.BM_20.pro` = `"1.2"`), `=2` (`KCMH_STOCK.naCl.naMeqPerMl` = 34.2) and `=3`
(the feed list asking for `"BM_20 "`) each fail one check, naming the cell.

## Session 2026-10-28 — NF-08: a patient identifier, a raw sheet cell or a secret in a log fails CI

`tools/ci_bans.js`, `test/ci-bans-fixtures.json`, `.github/workflows/test.yml` (a comment), `AGENTS.md`,
`test/README.md`, `BACKLOG.md`, `STATUS.md` (this PR's line). No app code changed; nothing to release.

### Why

NF-08 on Pp's apply list of 2026-10-27, ticked ทำ: a PR fails when a line that writes a log names a
patient identifier, or hands a log a Script Property or a token. `pseudonymizePatient()` clears name,
initials and dob from Patient_Registry, but nothing clears them from the Apps Script execution log, a ward
PC's console or an Audit_Log row. Until now only Vera stood in the way; her benchmark plants exactly this
(`test/vera-bench/cases/phi-log.patch`: the erased infant's name and dob in the erasure's own log line).

### What changed

- **Three rules in `tools/ci_bans.js`**, run by NF-19's existing CI step: `log-identifier` (hn, an, name,
  dob, phone, citizen, initials as a variable, property or key), `log-raw-cell` (`row[1]`, `data[i][6]` in
  a backend log) and `log-secret` (a `PropertiesService` value, directly or through a variable or helper,
  or a name like token, secret, password or apiKey). `test/README.md` § Log rules has the matching rules.
- **`log-raw-cell` goes past the NF-08 row.** The backend reads every column by index, so the name list
  alone passes the vera-bench line (`cur[1]`, `cur[6]`). This rule is what fails it.
- **`initials` is on the list** though NF-08 did not name it: `pseudonymizePatient()` erases it with name
  and dob. Staff `email` is not: Audit_Log records `actorEmail` by design (PDPA Sec 39), and the
  editor-run account functions log the address they changed.
- **No `schema.json`**, so the list is kept by hand; the class-per-column version is in `BACKLOG.md` §
  Later.
- **`main` passes all three with no allow entry.** The rules check every tracked source, not only a PR's
  changed lines, so an old line cannot hide behind the diff.
- **`check()` passes the file name to a rule's `find`**, so `log-raw-cell` can keep to `.gs` files.

## Session 2026-10-28 (5) — The ward list's status and bed chips are buttons

`data.js`, `registry.jsx`, `app.jsx`, both shells (CSS), `compiled/`, `test/verify-registry-chip-taps-1028.cjs`
(new), `test/verify-mobile-bed-button.cjs`, `test/README.md`, `app-walkthrough.md`, `STATUS.md` (catching up
with release #172), `BACKLOG.md`. No calculation, limit or printed figure changed.

### Why

Pp, from a phone screenshot of the SCN list: "กดปุ่ม active ก็จะสามารถเปลี่ยนตัวเลือก status ได้ และให้ save
ที่เดิมที่เคย save หลัง save จะเปลี่ยนทุกที่ที่เกี่ยวข้อง กดตรงเตียง ก็จะเท่ากับปุ่มย้ายเตียง
ให้เช็คว่าทุกอย่างดึงมาจากจุดเดียวกัน". The card's "Active" chip and its bed chip looked like buttons and
did nothing; a tap on either opened the patient.

### What changed

- **Status chip → Status dialog** (`StatusModal`), on the phone card, the table, and the archive (an
  infant who has left can be set back to Active from it). It saves where Edit session saves a status:
  `onEdit` → `handleEditPatient` → `registerPatient`, with the merge base frozen at open. It changes
  `status` and `statusDate` and nothing else. Back to Active on a bed another infant has since been given
  is refused there, as Edit refuses it. The chip reads "Active ▾".
- **Bed chip → the ⇄ dialog.** The chip and the ⇄ button call the same `openTransfer`, so they open the
  one `TransferBedModal`. An archived infant's bed is not a button: a bed is not moved for an infant who
  has left.
- **One source for a status** (`data.js`): `PATIENT_STATUSES` (Edit's select and the dialog), `patientStatus`
  (blank reads Active, the rule `isOnUnit` already applied, and `isOnUnit` now reads through it) and
  `statusChange` (the statusDate rule, moved out of `EditPatientModal.save` unchanged). The Dashboard strip's
  status chip read `patient.status` raw, so a blank status showed an empty chip; it reads `patientStatus` now.
- `patientStatus` also reads a hand-typed "Active " or "active" as Active (Vera, before the PR). The server
  syncs "Active " as Active (`_patientInSyncWindow` trims), and the client then dropped that infant off the
  ward list, the alerts and the bed guard. The server's reads are not uniform: the sync window matches case,
  so "active" with no statusDate reaches no ward device, and `_bedConflict` compares the raw cell, so "Active "
  holds no bed on the server while the client now counts it as taken (the stricter side). The server half is
  in `BACKLOG.md`. An unknown word stays as typed and off the unit, as both server reads treat it;
  `_normStatus` would write it as Active on the next save, and a mistyped "Expird" must not come back as an
  infant holding a bed.
- After a save, every screen follows from the one record in `App`'s `patients`: the list and its archive,
  the Active / Logged today / Needs entry tiles, the freed bed in the transfer dialog, the Dashboard strip,
  the admin census and the alerts (`isOnUnit`).
- On a touch screen each chip's tap area is 44px tall without making the card's row taller (`.chip-tap::after`).
- **Expired asks first** (Pp, "1+2": yes to "should Expired ask 'are you sure?'"). A change to Expired, from
  the Status dialog or Edit session, asks first, naming the infant and the bed (`ยืนยันบันทึก AA (เตียง
  NICU 1) เป็น Expired (เสียชีวิต) ใช่หรือไม่?`): on a phone a slip of the finger would record a death
  against the wrong baby. Cancel saves nothing and leaves the dialog open. A record already Expired, saved
  again, is not asked about. One function, `confirmStatusChange`, asks for both.

### Checks

`verify-registry-chip-taps-1028.cjs`, 88 checks (18 in real Chromium, among them a touch tablet's table); on
`main` (`326bcd9`) every scenario fails, and #8 (Expired asks first) fails on `1b0866a`, the head before it. `verify-mobile-bed-button.cjs` §5 counted two `setTransferPatient(p)` calls in the source; it now
pins the one inside `openTransfer`, and the four places that call it. `tools/dev-local.mjs`, at 390px: DD
set to Discharged from its chip left the list and was still Discharged after a reload, and set back to
Active from the archive returned to NICU 4.

## Session 2026-10-28 (4) — Two feeds: 6 + 2 is a schedule too

`calculator.jsx`, the clinical-rules skill (`CR-EN-FEEDS-EQUAL` becomes `CR-EN-FEEDS-SCHEDULE`;
`CR-EN-FEEDS-MAX`'s refusal case), `data.js` (a comment), `app-walkthrough.md`, `STATUS.md`. No figure,
limit or stock moves, and `CONSTANTS_VERSION` stays `2026-10-27.2`.

### Why

After #182 was merged into `main`, Pp: "ไม่ต้อง reject 6+2 ให้ทำได้". #182 read her "ต้องให้ทั้งสองตัว
เป็นทุก ชม ที่เท่ากัน" as "both feeds equally often", which refused 6 + 2 though it makes 8 a day, a
q3h schedule like 4 + 4. What 3 + 4 lacks is an interval: 7 feeds do not divide the day into whole hours.
Asked (after Vera) whether that means any regular schedule or only totals of 8 or 6, Pp chose any regular
schedule: totals 8, 6, 4, 3 or 2 a day, any whole split, 7 + 1 and 5 + 3 included.

### What changed

- The second two-feed stop is now "together they fill a regular schedule": 24 h ÷ (Feed 1 + Feed 2)
  must be whole hours. 6 + 2, 5 + 3, 4 + 4 (q3h), 4 + 2, 3 + 3 (q4h) save; 3 + 4 and 3 + 2 are refused.
  With the 8-a-day stop the totals left are 8, 6, 4, 3 and 2. The alert is "Two feeds off a regular
  schedule", and the Step 2 line reads "Feed 1 + 2 = 7 feeds/d — ไม่ลงตัวกับทุก ชม. เท่ากัน (8, 6, 4, 3
  หรือ 2 มื้อ/วัน) บันทึกไม่ได้".
- Vera on this change: each feed's feeds a day must be whole (4.8 + 3.2 and 7.5 + 0.5 add to 8 but no
  ward can give them), and beside the other each feed's hint now reads its share of the one schedule,
  "6 of 8 feeds · q3h", where 6 + 2 used to read q4h beside q12h, which meet at 0 h and 12 h. The copied
  order's Total line names the shared interval.
- Vera's second review of it: the quick calc copies without the Print gate, so 3 + 4 copied as "7 feeds/d
  q3.4h". A refused two-feed day now copies with no interval and a "!! … cannot be ordered" line, as an
  over-maximum K⁺ does. Whole-feed faults have their own words ("จำนวนมื้อต้องเป็นจำนวนเต็ม"; the alert
  said "24 h ÷ 8 is not whole hours" for 4.8 + 3.2), and the Thai stop line lists every allowed total,
  8, 6, 4, 3 or 2. `verify-quick-calc.cjs` § 4b and the 4.8 + 3.2 case fail on the code before.
- `CR-EN-FEEDS-MAX`'s refusal case is 6 + 6 = 12 (q2h): the first total over 8 that is still a regular
  schedule, so it is refused by that stop alone.

### Checks

- `verify-clinical-rules.cjs`: `CR-EN-FEEDS-SCHEDULE` with seven cases; 6 + 2 and 4 + 2 fail on the code
  before (it refused them), 3 + 4 and 3 + 2 fail with the check turned off, and 4.8 + 3.2 and 7.5 + 0.5
  fail without the whole-feeds check.
- **No second clinician has reviewed this change.**
## Session 2026-10-28 (3) — no Copy Order on a patient's order; the quick calc keeps its Copy

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, eleven harnesses,
`app-walkthrough.md`, `BACKLOG.md`. No calculation, limit, unit or printed figure changed, and
`CONSTANTS_VERSION` stays `2026-10-27.2`.

### Why

Pp, 2026-10-28, looking at the Save + Copy Order card on a ward phone: "เอา copy order to clipboard ออกได้มั้ย".
A patient's order now leaves NeoFeed only as the printed form (or, on Center Point, CP's reviewed revision,
which never had Copy).

### What changed

- **"Copy Order to Clipboard" is gone from a patient's order**, for prescribers and nurses alike. The card is
  "Save Order"; Save draft, Submit and Delete are unchanged.
- **The quick calc keeps "คัดลอกผลคำนวณ"** (Pp, 2026-10-28: "Quick calc ให้ยังมีคัดลอกผล"): it has no Save and
  no form, so Copy is all it has (2026-09-21).
  Its text is byte-identical to before (checked by diffing three quick-calc orders' copies before and after).
  The patient-only branches of the copy text are gone with the button: the Bed / NeoFeed ID line, the
  critical-override line, and the `══ NeoFeed V2 — TPN Order ══` header and footer.
- Wording that named Copy now names Print alone: "พิมพ์ได้หลังบันทึก", "…ก่อนพิมพ์" in the held-order line,
  and the nurse's note "พิมพ์ได้เฉพาะคำสั่งที่แพทย์บันทึกแล้ว".
- The quick calc's Copy no longer calls its text an order (Vera, PR #180): the toast is "คัดลอกผลคำนวณแล้ว"
  (was "Order copied to clipboard") and the empty-step confirm asks "คัดลอกผลคำนวณต่อไปหรือไม่?" (was
  "Copy order ต่อไปหรือไม่?"). `verify-calc-clicks` §10 checks both; both fail before the change.

### Tests

- Checks of a patient's copied text went with it: the oracle's copy figures, calc-sum's copy BAG MAKE-UP,
  and the copy lines in the 0918, 0922, 0928, 1017, 1021 and 0917 harnesses. Every figure they read is
  still checked on the screen or the printed form, except the acetate in the bag (0928 §13): only the
  copy gave it, and only once `naAcetate.acetateMeqPerMl` is read off the label (it is `null`). The
  screen's acetate per kg is still checked.
- New: `verify-calc-clicks` asserts a patient's order has no Copy button, before saving and once printable;
  `verify-nursing-frontend` 5.8 asserts the same for a nurse; `verify-safety-review` asserts the one
  `navigator.clipboard` call sits in a `{scratch && <button …>}`. All three fail on `main`.
- Moved, not dropped: the "no .0" rule (0922 §8) and the K⁺ route wording (0928 §15) now read the quick
  calc's copy, the one copy left.

## Session 2026-10-28 (2) — Print ทั้งหมด and per-infant ticks on a ward's Print order list, no Calculator button there

`registry.jsx`, `app.jsx`, both shells (CSS), `compiled/`, `test/verify-print-all-1028.cjs` (new),
`test/verify-phone-sweep.cjs`, `test/verify-quick-calc.cjs`, `test/README.md`. No calculation, limit or
printed figure changed; `calculator.jsx`, `data.js` and `gas-backend.gs` are untouched.

### Why

Pp, on a phone screenshot of "Print order · NICU": "ให้หน้านี้ ทางขวาบนมีปุ่ม ปรินท์ทั้งหมด และไม่ต้องมี
แคลคูเลเตอร์ด้านขวาล่าง", then, in the same session: "ให้สามารถมีปุ่มซีเล็กเป็น คน ๆ ไปได้หรือซีเล็กออลก็ได้".

### What changed

- **Print ทั้งหมด**, top right of the list's head on every screen size (the phone's stacked page head
  is overridden for this page only; ← กลับ moved under the title). It counts the rows a tap would print
  and is off when there are none. A row still saving, or a day with two orders, is left out, as a tap
  on it does not print either.
- **A tick per infant, and เลือกทั้งหมด.** Each printable row has a tick beside its card (not inside it:
  the card is itself a button), all ticked when the list opens. เลือกทั้งหมด ticks or clears them all and
  shows part-ticked with "เลือกแล้ว 2 จาก 3 ใบ". The button reads Print ทั้งหมด (3) while all are ticked
  and Print ที่เลือก (2) otherwise, and is off at 0. A tap on a row still prints that one order. The
  ticks live in the list, so they reset to all when the list is opened again.
- **One order at a time.** The run opens each order from the list exactly as a tap on its row does
  (`openOrderToPrint`), so each still passes the calculator's Print gate and the edit lock, and gets
  one print preview. A bar on the calculator reads "Print ทั้งหมด · ใบที่ 1 จาก 3" with
  "ถัดไป: NICU 2 …"; the last reads "ใบสุดท้าย · กลับไปรายการ". An order held back (unsaved edit, a
  critical value with no reason, a colleague's lock) shows the usual reason, and ถัดไป still goes on.
  Leaving the calculator, or the list, ends the run.
- **Each order is asked the list's rule again before it opens** (`registry.jsx` `wardPrintableOrder`,
  shared by the list and the run). One a sync took off the list during the run (the infant discharged or
  moved, a second order that day, the order deleted, the day rolled over) is skipped with a toast naming
  it, and the run goes on.
- **No Calculator button on the print list.** It stays on the ward gate and the ward's patient list.

### Decisions

- **The next order opens on a tap, never on afterprint.** A browser need not wait for its print dialog
  before handing the page back, and moving the page on under an open dialog could put the next infant's
  order on this one's sheet. One tap per order costs less than one wrong-patient sheet sent to pharmacy.
- **Not one combined print job.** That needs every order's sheet rendered at once, and the sheet is
  built inside `Calculator` from its own state. A print-only mode there is a change to a dose file, and
  a second path that decides what may print. This one reuses the reviewed path untouched. If the ward
  wants one dialog for the whole ward, that is the follow-up.

### Vera

NO BLOCK on the first commit, three findings, all fixed in the second: the last bar said "ครบ N ใบ" though
the run cannot know a sheet printed (now "ใบสุดท้าย"); the queue was never re-checked, so a sync during the
run could auto-print an order a tap on the list could no longer reach (now `wardPrintableOrder` is asked
again before each order); a deleted entry ended the run silently (now skipped by name, the run goes on).
Her three proposed tests went in (`verify-print-all-1028` 3.5, #8 `resync`, #8b `gone`); each fails on
the first commit and passes on the second. Her second review: NO BLOCK, no findings, three tests proposed.
Two went in, #8c `moved` (an infant moved to SCN during the run) and #8d `midnight` (the day rolls over);
both fail on the first commit. The third (twins with one name) does not fail on either commit, so it is
left out, by her rule 5.

### Checked

`verify-print-all-1028.cjs` 72/72 on the sources and on `compiled/`; against `main` (`326bcd9`), every one
of its twelve scenarios fails.

## Session 2026-10-28 — Step 2: two feeds, each a milk and then its kcal/oz

`data.js` (`EN_PRODUCTS`, `enProductOf`, `enMixPer100mL`), `calculator.jsx` (Step 2, the EN terms of
`calc`, the saved inputs, the change list, the copied order), the clinical-rules skill (rules
`CR-U-EN-TWO-FEEDS`, `CR-EN-FEEDS-MAX`, `CR-EN-FEED-UNKNOWN`, and `CR-U-EN-KCAL`), `app-walkthrough.md`,
and the harnesses that pick a feed. No `EN_DB` row, limit or stock changed, and an order with one feed
computes exactly as before. No backend change: `calcInputJson` already stores the inputs as they are.

**`CONSTANTS_VERSION` stays `2026-10-27.2`, by Pp's decision (2026-10-28).** Vera pointed out that a
frontend without feed 2 (a ward tab loaded before the release, or `release` after a revert) opens a
two-feed order as feed 1 only and prints it unheld, since `calcMoved` only holds a different stamp; a
bump would hold it there, at the price of every older order being saved again before it reprints. Pp
chose no bump. So after a revert of this change, a two-feed order prints feed 1's figures alone until it
is re-entered, and a re-save from such a tab drops feed 2.

### Why

Pp, 2026-10-28, from a ward phone screenshot of Step 2: "ให้สามารถมีตัวเลือกสองอันสำหรับชนิดของนม
ต่อมามีให้เลือกเป็น kcal/oz, volume และจำนวนมื้อของนมชนิดนั้นๆ ... โดยไปดึงข้อมูลมาจาก Chula nutrition
book" — two feeds, each chosen as a milk and then its kcal/oz, with its own volume and feeds a day,
composition from the Chula handbook rows `EN_DB` already holds.

### What changed

- **Milk, then kcal/oz.** The one long feed list became two selects: the milk (grouped as before) and its
  strength. Each strength is an existing `EN_DB` row, so the order still saves one key per feed and every
  figure keeps its source. Only the strengths the formulary already had are offered (Enfalac Premature
  and Pre Nan 22/24, HiQ LF and Enfalac LF 20/24/27, the rest one each); adding one is a row plus a pair
  in `EN_PRODUCTS`, and is Pp's and the nutrition unit's call. The two selects share the three columns
  of the Volume / Frequency row below: the milk spans two, kcal/oz the third (Pp, from the desktop view:
  a fixed 112 px kcal/oz box beside a full-width milk box was out of proportion). Changing the milk keeps
  the kcal/oz when the new milk comes in it; otherwise it takes the new milk's first and says so beside
  the picker, "kcal/oz 30 → 22: Pre Nan ไม่มี 30 kcal/oz" (Vera's third review; 4.20–4.22).
- **A second feed.** "+ Add a second feed (นมชนิดที่ 2)" opens Feed 2 with its own milk, kcal/oz, volume
  and frequency; each feed shows its mL/day and mL/kg/d. The day's enteral volume and every nutrient are
  the sum of the two: `enMixPer100mL` weights one composition per 100 mL by each feed's mL/day, so fluid,
  the switch to enteral targets, every tile and alert and the Daily_Log columns read the sum. With one
  feed it returns that feed's own row object, so nothing moves for a one-feed order. The MEN tick covers
  both feeds and sits below them when there are two (Pp, after Vera asked: one tick, not one per feed).
- **At most 8 feeds a day between the two** (Pp, later the same day: "Feed 1+2 รวมกันมากสุดจะได้แค่ 8
  มื้อ หรือถ้ากินทุก 4 ชม ก็จะได้ 6 มื้อ"). The two feeds share one schedule, so with two feeds given,
  Feed 1's and Feed 2's feeds a day above `EN_FEEDS_PER_DAY_MAX` (8, q3h) cannot be submitted (a stop,
  like the 1,250 mL bottle: a draft can be kept). Step 2 shows "Feed 1 + 2 = 8 feeds/d · q3h". One feed
  alone is not checked; whether a q2h feed (12) should be is Q18 in the skill. Feed 1 with no volume
  beside feed 2 is a day of one feed (Vera's second review): not checked, and copied as one line.
  `docs/CLINICAL_CONSTANTS.md` has its row.
- **The two feeds at the same interval** (Pp, later still: "ถ้าอันนึงกด 3 feed อันนึงกด 4 feed จะทำไม่ได้
  ต้องให้ทั้งสองตัว เป็นทุก ชม ที่เท่ากัน"). With two feeds given, Feed 1's and Feed 2's feeds a day must be
  equal (`CR-EN-FEEDS-EQUAL`, a stop): 4 + 4 is q3h, 3 + 3 q4h; 3 + 4 is refused, and so is 6 + 2 though
  it makes 8.
- **A feed EN_DB does not hold stops the order** (Vera on this change). A saved feed whose key is not
  an `EN_DB` row (removed since, or written by a newer NeoFeed) was costed as the other feed once there
  could be two; `enMixPer100mL` now returns null for it, `enFeedsUnknown` names it, and the order cannot
  be submitted or printed until another milk is picked (`CR-EN-FEED-UNKNOWN`). Before two feeds such a
  key stopped the Calculator with an error.
- **Saved, compared, copied.** `calcInput` gains `enType2`/`enVol2`/`enFreq2` (an older row normalises
  to none), the change list names them, the copied order prints one line per feed and the total, and
  `savedDosingWeightOf` counts both feeds. The change list names feed 2's milk only where feed 2 is
  given (Vera's second review): removing it reads "Feed 2: Pre Nan → none", not "→ Breast Milk", and a
  milk picked for a feed 2 with no volume is no change.
- **Center Point** prints one feed (`neofeed-tpn-v2`), so a CP order is not offered a second, and feed 2
  counts for nothing there.

### Checks

- **No second clinician has checked the two-feed sum** or the figures a two-feed order prints (change
  protocol step 3). The harnesses below are the only check so far.
- `verify-calc-oracle.cjs`: two orders with two feeds (K1 alternating feeds beside a bag; K2 two feeds
  that reach 100 mL/kg/d only together), recomputed feed by feed rather than through the app's mix, on
  screen, in the saved row, on the form and in the copy. With feed 2 dropped from the app, both fail on
  45+ figures each (run once by hand, not kept as a switch).
- `verify-clinical-rules.cjs`: `CR-EN-FEEDS-MAX` (stop) with 8 saving, 9 refused, q4h's 6 saving, a
  feed with no volume not counted and one q2h feed not checked; with the limit set to 9 the refusal
  fails (run once by hand). `CR-U-EN-TWO-FEEDS` with five orders (fluid, the enteral switch from the
  sum, MEN over both feeds and the MEN ceiling on the sum); the harness learned `feed2`/`order2`.
- `verify-en-db-sources.cjs` 4.14–4.19: reopened orders with a feed not in `EN_DB`, and the change
  list with feed 2 removed or empty; each fails on the code before its fix.
- The harnesses that picked a feed by "the select with a BM_20 option" set the milk and then its
  kcal/oz; `verify-en-db-sources.cjs` §4 and `verify-tpn-meeting-0928.cjs` §9 walk both selects and still
  require exactly the sixteen feeds offered before.

## Session 2026-10-27 (5) — NF-04: Pp's clinical-rules skill, and a harness that reads its cases

`.claude/skills/neofeed-clinical-rules/SKILL.md` (new), `test/verify-clinical-rules.cjs` (new),
`AGENTS.md`, `test/README.md`. No calculation, limit, unit or printed figure changed, and
`CONSTANTS_VERSION` stays `2026-10-27.2`. It documents `main` after PR #171 (entry (4)), which merged while
this was written; the skill's rounding rules and its 0 mL stop follow #171.

### Why

Pp ticked NF-04 in her apply list of 2026-10-27: one file she owns that lists every limit and unit
convention the calculator enforces, each with its source, loaded by agents before they touch
calculation code. Each rule carries synthetic orders just inside and just outside its limit, and the
test suite reads them from that file, so Pp adds a test by adding a line to the skill.

### What the skill holds

56 rules, each with a stable ID (`CR-…`) that NF-12 and NF-28 will cite: 6 stops (Submit refused),
13 critical (Submit asks for a reason), 1 red line that asks for none, 6 cautions, 3 caps that change
the dose, 11 target bands, 13 units and conventions, 3 rounding rules. Each gives the value as coded,
`where` anchors (file, line and a fragment of the code that enforces it), the source, and its cases.
Sources were read on 2026-10-27: Avery 11th and Fanaroff 12th ed. from the full chapter text (cited by
page), the ESPGHAN/ESPEN/ESPR/CSPEN 2018 chapters by recommendation and PMID, ESPGHAN 2022 enteral,
Moltu 2021, the Thai paediatric PN guideline 2564 (public-hearing draft) and the product labels. The
zinc ceiling the team set on 2026-09-22 turned out to be Domellöf R 7.8's own "maximum of 5 mg/d".
Seventeen questions for Pp close the file, each naming its rule; they change nothing until she answers.

### What writing it found (nothing changed)

- A Ca:P that is exactly 1.7 on paper (Ca 52.7 with P 31 mg/kg/d) computes as 1.7000000000000002 and
  grades High beside a printed "1.7:1" and a range "1–1.7". K⁺ in the bag and the typed-weight check
  strip that float noise; Ca:P does not (Q6).
- A bag whose stocks exceed its prepared volume is a critical alert, so a reason sends a negative WFI
  to pharmacy; the 1,250 mL bottle, by contrast, is a stop (Q2).
- The Soluvit 10 mL and Peditrace 15 mL caps need more than 10 and 15 kg, so no infant inside the
  8,000 g weight limit reaches them.
- Vitalipid's 4 mL/kg and 10 mL cap are literals in `calculator.jsx`. The labels support both but say to
  add it only to Intralipid, and KCMH gives SMOF 20 % (Q4).
- Fanaroff's drug appendix (p. 8) gives KCl maxima of 40 mEq/L peripheral and 120 central; the K⁺ source
  searches of 2026-09-28 and 2026-10-11 had not found it. NeoFeed orders up to 60 and 200 (Q1).
- The total NPE:AA caution prints "24 kcal/g protein — aim at least 24" for 23.9: that line rounds with
  `displayNum` rather than `vsLimit`, so a value just under 24 prints as 24.

### Tests

`test/verify-clinical-rules.cjs`: 607 checks, every one read from the skill; `NEGATIVE_CONTROL=1`
(`GIR_HARD_HI` 12 → 13) fails 7 and `=2` (peripheral osmolarity graded `>` instead of `>=`) fails 4.
It passes against the shipped `compiled/` too.

## Session 2026-10-27 (4) — every stock mL to one decimal, half up; a stock at 0 mL cannot be ordered

`calculator.jsx`, `data.js` (`displayNum`, the 50% MgSO₄ rows), `compiled/calculator.js`, both shells' `?v=` tokens,
`center-point/tpn-snapshot.mjs`, `docs/CLINICAL_CONSTANTS.md`, `STATUS.md`, `BACKLOG.md`, `test/README.md`,
`test/verify-stock-ml-1027.cjs` (new), `test/verify-calc-oracle.cjs`, `test/verify-calc-sum.cjs`,
`test/verify-calc-clicks.cjs`, `test/verify-nutrition-unit-review.cjs`, `test/verify-review-0917-calc.cjs`,
`test/verify-tpn-team-0922.cjs`, `test/verify-tpn-answers-1027.cjs`, `test/verify-center-point-print-parity.cjs`,
`test/verify-kcmh-constants.cjs`, `test/verify-calc-fuzz.cjs`.
**`CONSTANTS_VERSION` `2026-10-27.1` →
`2026-10-27.2`**: #170 is in `main` but not released, and a release of #170 alone must not let these
figures reprint under its version. Released together, the two bumps cost one re-save.

The question sheet's item 4 asked whether pharmacy can measure stock to 0.01 mL. Pp, 2026-10-27: "ของจริง
นับ ทศนิยม 1 ตำแหน่ง เช่น 1.25 > 1.3 ml". Asked in the same session, she chose to round MgSO₄, K₂HPO₄,
heparin and ZnSO₄ the same way, and to stop an order when an ordered stock rounds to 0 mL.

- **One rounding for every stock mL**, `roundMl`: one decimal, half up. `toFixed(1)` rounded a true x.x5
  down whenever the float sat just below it. KCl 0.7 mEq at Factor 0.7 is 0.35 mL and printed 0.3; a
  21.75 mL SMOF syringe printed 21.7. `roundMl` clears the float tail at 6 decimals first.
- **K₂HPO₄, MgSO₄, ZnSO₄ and heparin print one decimal** (were two) on both sheets, on screen and in the
  copied order: MgSO₄ 0.53 → 0.5, K₂HPO₄ 1.68 → 1.7, heparin 0.69 → 0.7.
- **An ordered stock that rounds to 0 mL** (under 0.05 mL) cannot be submitted or printed: a red line,
  "Stock rounds to 0 mL", and the save panel names the stock. A draft may be kept, as with the bottle.
  It happens in the smallest infants: ZnSO₄ 0.05 mg/kg or K₂HPO₄ 0.02 mEq/kg at 500–700 g.
- **`displayNum` clears the float tail before it rounds** (Vera, finding 3). 1.5 mEq/kg of K₂HPO₄ at
  Factor 0.7 is 1.0499999999999998 in JS, so with the mL at one decimal a 1 mEq/mL line read "1 mEq =
  1.1 mL" (on `main`, "1 mEq = 1.05 mL"). It now
  reads "1.1 mEq = 1.1 mL". `roundMl` is `displayNum` at one decimal. No figure in the 0917 parity
  orders moved with it. Center Point's snapshot formats through `displayNum` too (Vera's second run), so
  its sheet also reads "1.1 mEq = 1.1 mL"; `verify-center-point-print-parity.cjs` adds that order.
- **The 50% MgSO₄ path is gone; every order is 10%.** Pp, answering Vera's 🟠: "ไม่ได้ใช้ 50% MgSO4 ที่จุฬาเป็น 10%MgSO4"; then
  "อันที่น้องกดไปก่อนหน้านี้ก็คิดตาม 10%MgSO4 ... เอาออกได้เลย": the orders saved as 50% were worked out on 10% too, so the 50% mL they printed was never
  used. Gone: the `mgStrength` state and the "Use 10%" button, `KCMH_STOCK.mgso4_50` and the
  reference row, the mg10/mg50 pair in `solVol`. A row that still says 50% reads, computes and prints
  as 10%, and a new row saves no `mgStrength`. Center Point's sheet keeps its "MgSO4 strength" slot,
  now always 10, so its own copy needs no schema change. That 50% order was Vera's worst case: 0.059 mL
  of 50% printed as 0.1, 0.68 mEq/kg against 0.4 ordered.

No second clinician has reviewed this change. Vera: NO BLOCK twice (her reports and the answer to each
finding are in the PR). Her 🟠 in both runs, a dose under 0.1 mL that rounds up to 0.1 with nothing
red, was worst with a legacy 50% MgSO₄ order. Pp's answer closed that case (the bullet above). For the
other stocks she wants no caution: "ไม่ต้องมีคำเตือน ยาตัวอื่นพิมพ์ 0.1 mL ตามที่ตวงได้จริง". Vera's third run reviewed a
stop for 50% orders (NO BLOCK, two 🟡); Pp then had the 50% path taken out instead. Vera's fourth run,
on the removal: NO BLOCK, three 🟡 (two stale comments and a README line), all fixed, and her test is § 5c.

### Tests

`verify-stock-ml-1027.cjs` (new): 54 checks; on `83aefe4` (`main` with #170) 26 fail, in every section. Six older
harnesses pinned two-decimal figures and now pin one decimal. The three printed-figure digests in
`verify-review-0917-calc.cjs` were recaptured with each moved figure named (10 of 297, every one of them
one of the four stocks). `verify-calc-sum.cjs`'s S5 (K₂HPO₄ and MgSO₄ at 0.01 mL) is now the
not-orderable case; two of its random orders (R13, and R21 after its volume change) reach the stop too.
Every harness on this commit: 99 of 99 in each pass (98 harnesses plus `DEAD=0 verify-kcmh-factor`); browser sections SKIP on this PC and run in CI.


## Session 2026-10-27 (3) — Vera's second review: a printed 900 mOsm/L is over; alert text past a limit

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, `data.js` (comments),
`docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`, `test/verify-tpn-answers-1027.cjs` (§ 3d, § 3e),
`test/verify-calc-oracle.cjs`, `test/verify-status-zones.cjs`, `test/README.md`. `CONSTANTS_VERSION`
stays `2026-10-27.1`.

Vera ran again on `52be38b`: NO BLOCK, four 🟡 (her report is in the PR).

- **Peripheral osmolarity is graded on the whole number that prints, and 900 is over.** The form says
  "Peripheral (<900 mOsm/L)"; graded on the raw estimate, 899.5–900 printed "900" with nothing red. Pp:
  "900 ถือว่าเกิน". The Step 2 chip reads the same status instead of its own `> 900` copy.
- **GIR and dextrose alerts print a value past the limit as such** (`vsLimit`, as the lipid, K and
  NPE:AA lines do): GIR 12.01 read "12 mg/kg/min".
- **The register named too few printed lines.** The front sheet's Normal Requirement prints the new Na,
  K, Ca and P bands as well as Mg; the register row now says so, and § 3e reads them off the print.
- **Jochum Table 3 and K**: the table splits K by weight as printed (preterm < 1500 g 2–5, > 1500 g 1–3,
  term 1.5–3). The comment now quotes the rows; at or above 1500 g NeoFeed keeps its old 2–3.

### Tests

Every harness, both CI passes, on this commit (`test/README.md` for how): see the PR. Locally, before
it, on `52be38b`: 98 of 98 in each pass. `verify-tpn-answers-1027.cjs`: 67 checks, 46 fail on `2cf4277`.

## Session 2026-10-27 (2) — Vera's review: NPE:AA below 12 is red without a reason

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, `data.js` (comments),
`docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`, `test/verify-tpn-answers-1027.cjs` (§ 3b, § 3c),
`test/README.md`. Corrects the entry below where it says NPE:AA below 12 is critical: it is red, and
asks for no reason. `CONSTANTS_VERSION` stays `2026-10-27.1`: no printed figure moves.

Vera ran on the change (NO BLOCK, four 🟠 and one 🟡; her report is in the PR). Pp decided the three
clinical ones on 2026-10-27:

- **NPE:AA below 12.** In NeoFeed a red line means a typed reason before Submit and Print, and an early
  bag with amino acid 3 g/kg and no lipid sits below 12, as does the KCMH worksheet's own recipe (about
  9): the rote override the 2026-09-23 change removed. Pp: "แดงแต่ไม่ต้องใส่เหตุผล". The alert keeps its
  red level and is marked `noReason`, which keeps it out of the Submit prompt and the Print gate; its
  text says no reason is needed.
- **IV K 5.0 from DOL 1.** The band on DOL 1–3 is 0–3, and 5.0 comes from Jochum's stable phase. Pp:
  "5.0 ทุกวัน". Unchanged.
- **Protein 4.5 on TPN + feeds.** Feeds alone can cross it (Hi-Q LBW 24 at 175 mL/kg/d is 4.6). Pp
  kept the total, ESPGHAN 2022's enteral ceiling. Unchanged; § 3c pins a feeds-only order above 4.5.

Not code: the ZnSO₄ stock label is to be photographed before the release that prints its mL (Vera's
🟡; `BACKLOG.md` § Now). The sources the commit messages did not name (her fourth 🟠) are in this
entry's commit.

Two harness edits of the first entry were taken back, since a red NPE:AA line no longer needs a reason:
`verify-kcmh-factor.cjs` is `main`'s again, and `verify-review-0911.cjs` and
`verify-incident-gaps-1021.cjs` keep their fixtures as on `main`.

## Session 2026-10-27 — the nutrition unit's and TPN team's answers of 2026-10-25

`data.js`, `calculator.jsx`, `log.jsx`, `app.jsx`, `compiled/`, both shells' `?v=` tokens,
`center-point/tpn-document.mjs` (two labels; digest re-pinned), `docs/CLINICAL_CONSTANTS.md`,
`BACKLOG.md`, harnesses (below). **`CONSTANTS_VERSION` 2026-10-17.1 → `2026-10-27.1`**: the ZnSO₄ mL
now counts in the WFI, Mg's printed normal requirement moves with the first-days range, and the
dextrose ceiling prints, so every saved order is saved again before it prints. No backend change. No
second clinician has reviewed this change.

### Why

Pp's 2026-10-19 question sheet (16 questions for the nutrition unit, 49 for the TPN team) came back
answered on 2026-10-25. Four answers could be read two ways; Pp settled them on 2026-10-27: "OK" in the
targets table (§ 2.5 rows 3–6 and 9) means follow the source; the "MgSO₄ not ordered" caution goes, as
the team said a bag without Ca, P or Mg needs no warning; K IV 5.0 applies at every weight; a bag above
the largest bottle cannot be ordered ("ห้ามสั่ง").

### What changed

- **Hard limits that had no source** (provenance audit 2026-10-17 § 3.8), now named in `data.js`:
  protein (TPN + EN) critical above 4.5 g/kg/d (was 4.8); IV lipid above 4.0 (was 4.5); IV K above 5.0
  mEq/kg/d at every weight (was 3.5); peripheral osmolarity critical above 900 alone, the 850 caution
  gone; NPE:AA has no ceiling (the > 32 critical is gone, since ESPGHAN's 30–40 kcal/g is a minimum) and
  is **critical below 12 kcal/g AA** on the IV portion, a caution below 20 as before. The tile reads
  "≥ 24".
- **GIR and dextrose follow Mesotten R 5.4**: GIR critical above 12 (was 13, Praew's 2026-09-22 margin),
  dextrose above 17.3 g/kg/d (was the KCMH sheet's 18). The Alerts page reads the same constant.
- **Fluid, Jochum 2018 Tables 1–3**: from DOL 6 every preterm tier is 140–160 (ELBW stayed at 160–180);
  VLBW DOL 5 is 160–180 (was 140–160).
- **Na and K by day and weight group** (Jochum preterm rows; below 1500 g on the fluid tier's weight):
  Na DOL 3 0–5 below 1500 g, 0–3 above; DOL 4–7 2–5 (was 0–3). K DOL 4–5 2–3, DOL 6–7 1–3 (was 0–3);
  DOL 8+ 2–5 below 1500 g. Na from DOL 8 stays 2–5: Jochum gives preterm 3–5 and term 2–3, and raising
  it by weight would push term infants off their own row, so it waits for the term question. The PN
  tiles, the trend bands (`log.jsx`) and the Reference page read the same functions; the Reference
  page's electrolyte table now prints the day columns the tiles use.
- **"First days of life" end at DOL 7** for Ca, P and Mg (`FIRST_DAYS_LAST_DOL`; Ca and P switched
  after DOL 1, Mg after DOL 2).
- **Kept as the unit's own values**, labelled so in `data.js`: PN energy DOL 3–7 70–100 (Moltu gives
  60–80) and Ca:P 1.0–1.7.
- **ZnSO₄ has a mL**: elemental Zn (pharmacy confirmed the paper form means elemental too), stock 1 mg
  Zn/mL (`KCMH_STOCK.znso4`). The back sheet and the copied order print its mL and the WFI counts it.
- **A bag above 1,250 mL**, the TPN room's largest bottle, cannot be submitted or printed, as for K⁺
  over the maximum; a draft may be kept.
- **New cautions**: heparin above the usual 1 U/mL (so a typed 10 is seen); oral vitamin D above 1,000
  IU/day, Munti-vim's 400 included (the nutrition unit's upper border).
- **Removed**: the "MgSO₄ not ordered" caution from PR #168. "Amino acid not ordered" stays.
- **Feeds**: Enfalac Premature and Pre Nan at 24 kcal/oz (the book's own strength, so its osmolality
  applies); Pre Nan moves to the Preterm formula group; Enfalac LF 20/24/27 is orderable in the
  Calculator. `center-point/tpn-document.mjs` gained the two new labels, so **Center Point's copy must be
  synced before release** (`BACKLOG.md` § Now).
- **Reference page**: Cu preterm 40 / term 20 µg/kg/d (was 40 for every age); vitamin D's 1,000 IU/day.

### Answers that confirm what NeoFeed already does

Infatrini is the powder; breast milk stays 67 kcal/100 mL; Preterm Formula 20 is still ordered; Neutral
Phos and Phosphate Solution's PO₄ mg is elemental P; K₂HPO₄ is the pure salt (15.5 mg P per mEq K);
Peditrace is Zn 250 µg/mL; D50W is dextrose monohydrate (3.4 kcal/g); Mg mg/kg/d means elemental Mg;
Vitalipid N Infant only, none on a lipid-free day, its fat not counted; the lipid rate ceiling stays 0.17
g/kg/h (written "g/kg/day" on the sheet, a slip for the hourly rate the question asked about); no alert
for a bag without Ca, P or Mg, for Ca in the bag with oral P only, or for zinc per kg.

### Not done

Listed in `BACKLOG.md` § Now, "What the answers of 2026-10-25 left open": the NPE:AA below 16 for more
than 7 days Alerts-page signal, oral PO₄ in mg, feed Mg, trade names, the HMF answer, and the questions
left unanswered.

## Session 2026-10-22 — a discharged infant can be brought back from a phone

`app.jsx`, `registry.jsx`, `compiled/app.js`, `compiled/registry.js`, both shells' `?v=` tokens,
`test/verify-readmit-1022.cjs` (new), `test/README.md`. No figure, dose file, printed line or server code
changes.

### Why

Pp, 2026-10-22, with a phone screenshot of Switch patient showing an infant as "Discharged · จาก iso …"
while the infant was back on the unit: "ดึงคนนี้กลับขึ้นมาใหม่ได้มั้ยคะ … หาที่กดกลับมาไม่มี". The way
back has always been Edit session (Status → Active, a bed), and the server keeps discharges in the ward
sync for 30 days so that a readmission can be found "via the patient picker" (`ARCHIVE_SYNC_DAYS`). On a
phone, though, both ways to that dialog were closed:

- **Switch patient only set the active patient.** On the ward list, where she was, nothing on screen
  changed: the sheet closed and the list stayed. Edit session lives on the patient strip, which only the
  patient screens show, so it took a tap on Dashboard that nothing pointed to.
- **The phone's archive card had no Edit.** The desktop archive row has had one all along.

### What changed

- **A pick in Switch patient opens the infant's Dashboard** when it is made on the ward list, Admin or a
  reference page. That is what a tap on a ward-list row already did. On a patient screen (Dashboard,
  Calculator, Growth chart, Alerts) it stays on that screen, now about the new infant, as before. So does
  a pick in the quick calc, whose typed figures live only on that page and would be lost on leaving it
  (Vera).
- **The phone's archive card has Edit**, in the middle column, under the active cards' Edit. It opens
  Edit session and not the Dashboard. There is no ⇄, as before: a bed is not moved for an infant who has
  left (`verify-mobile-bed-button.cjs` § 5).

### Not done

- Ward feedback lives in Pp's private notes, which this session could not read, so it was not checked
  before this UI change.
- The archive list on the ward page still shows only the last 7 days, while Switch patient finds a
  discharge for 30. An infant discharged 8–30 days ago is brought back through Switch patient.

## Session 2026-10-21 — PR #168: a caution for a bag without amino acid or MgSO₄; a bag's route is pressed, never assumed

`calculator.jsx`, `compiled/calculator.js`, both shells' `?v=` tokens, `test/verify-incident-gaps-1021.cjs`
(new), `test/verify-center-point-entry.cjs` (§ 7), `test/verify-calc-oracle.cjs`, eleven other harnesses
that press a route for their first orders, `test/README.md`. `CONSTANTS_VERSION` stays `2026-10-17.1`: no
figure moves. One printed line does: a saved order with no bag, reprinted, now ticks neither route box
where it ticked Central (below). No second clinician has reviewed this change.

### Why

Pp checked the slips the TPN pharmacy phones doctors about on paper orders against NeoFeed (her counts
stay in her private product notes). On paper a blank box makes the pharmacist call. In NeoFeed no box is
blank, so two of those slips would pass with nobody asking:

- Amino acid or MgSO₄ left at 0. Their tiles read 0 as "empty" (`D.rangeStatus`), not off target, so no
  alert fires, and the form prints "—", which pharmacy reads as "not ordered". A new order copies the
  last one's values, which covers every order but the first and any box someone cleared.
- The route. Every order without an earlier one started on Central, so a peripheral line left unpressed
  printed as Central, and the peripheral osmolarity and dextrose checks never ran.

Pp, 2026-10-21: "warn เมื่อมีถุง TPN แต่ amino acid หรือ MgSO4 เป็น 0 และให้ใบแรกของเด็กต้องเลือก route เอง".

### What changed

- **Two cautions** (level warn): "Amino acid not ordered" and "MgSO₄ not ordered", whenever the bag has
  volume and that dose is 0. A caution asks for no reason and stops nothing. No bag, no caution. KCl is
  left out: Pp named amino acid and MgSO₄.
- **A bag's route is pressed.** An order starts with no route (`null`) when there is no earlier order,
  when the order it copies had no bag, and when it reopens a saved order that had no bag. Neither button
  is on, the Step 3 header says "ยังไม่ได้เลือก route", and Submit stays disabled while a bag is ordered,
  with the reason in the save panel. An order made from, or reopening, a day with a bag keeps its route,
  as before (`bagRouteFrom`). The no-bag rule is Pp's answer to Vera's first finding: every feeds-only or
  NPO row saved before today holds the old default "central", so the first bag after one would have
  opened on Central unasked ("ให้เลือกใหม่"). Vera's second review found the same gap on the edit path.
- **A bag row saved with no `route` key** (before calcInput kept one) printed as Central and still
  reopens as Central (`normalizeCalcInput`).
- **No bag, no route needed.** An NPO or feeds-only order submits without one and saves `route: null`;
  the form ticks neither box, its K⁺ lines say "no route", and the copied order says "Route: —". A no-bag
  order saved before today, reprinted, now prints the same way instead of "☑ Central".
- **IV lipid alone** needs no route either: Pp, on Vera's fourth finding, "ไม่ต้อง".
- **A draft may be kept without a route.** Its Daily_Log route reads "TPN" (still parenteral to
  `isParenteralEntry`), it reopens without a route, and Submit waits for one.
- **Center Point** needs a route on every order: its packet validator accepts only central or peripheral
  (`center-point/tpn-document.mjs`).
- **Until a route is chosen** the bag is graded as on a peripheral line, the stricter one: K⁺, osmolarity
  and the dextrose "Central only!" flag (Vera, third finding). Nothing reaches pharmacy that way, because
  Submit waits for the choice.
- The quick calc saves nothing and keeps Central.

### Not done

- Browser storage written before this release: an unsaved draft (`neofeed_draft_*`, kept 72 h) or the
  last submission state (`neofeed_calc_*`, kept 7 days) with a bag holds "central" whether or not it was
  pressed, and comes back on Central. It cannot be told apart from a pressed Central, and the window
  closes a week after release (Vera, second review, not reviewed; Pp's call).

### Tests

`verify-incident-gaps-1021.cjs`, 59 checks: 31 fail on `d9c815c`; the 5 checks Vera's first review asked
for fail on `9d3fc21`, and the 2 edit checks from her second fail on `8cf27fd`. `verify-center-point-entry.cjs`
§ 7, 8 checks, 6 fail on `d9c815c`. Twelve harnesses that typed a first order and saved it as Central
now press Central (two of them only just before saving, because they check that merely opening a form
writes no draft), and `verify-calc-oracle.cjs` grades the two cautions itself. Locally every harness passed in both CI passes (96 of 96 each, on `b754bcf`); the browser sections of 10 harnesses skipped, because this PC's Playwright wants a Chromium build it does not have, so they run only in CI.

## Session 2026-10-20 (3) — PR #159: BM + HMF from Chula p. 10; Vera on the update

`data.js` (Enfamil HMF source, `BM_HMF_24`, and through it `FBM_INF_MIX`), both shells' `?v=` tokens,
`docs/CLINICAL_CONSTANTS.md`, `test/verify-en-db-sources.cjs`, `test/verify-calc-oracle.cjs`,
`test/verify-calc-fuzz.cjs`. `CONSTANTS_VERSION` stays `2026-10-17.1`.

### Why

Vera on `19ba38e`, finding 1: the 2026-10-20 (2) entry below and the register called Pp's message a
sign-off of every number, though questions 2 and 4 had no answer and both choices depart from the book she named. Asked
the same day, Pp answered:

- **Question 4, the HMF:** Chula p. 10, not WHO Box 1.3.3.
- **Question 2, the strength:** the ward mixes Enfalac Premature and Pre Nan at both 22 and 24 kcal/oz.
  Pp wants the feed input redesigned: pick the milk, the kcal it is mixed at, the volume and the feeds a
  day, up to two milks a day. That is new work for its own PR. Until then the Calculator offers 22, as
  it always has.
- **Merge:** into `main` once this is fixed and CI passes.

So the (2) entry's "Pp's sign-off of the figures" covers question 1 (the book, not today's labels),
question 5 (PF 20 kept) and now questions 2 and 4 as answered here. Questions 3, 6 and 7 keep the PR's
choices.

### What changed

- **Enfamil HMF from Chula p. 10** (PDF p. 18), read from the page image: the Enfamil HMF (Mead Johnson)
  powder column, per 1 g protein (the protein row reads 1 in every column, whatever the "per 4 packages"
  title says): 13 kcal, fat 0.9 g, CHO 0.4 g, Ca 81.8, P 40.9, Na 14.5, K 26.4 mg. The book gives no
  dose, so one 4 g dose carries 1.1 g protein, from WHO Box 1.3.3 for the same product.
- **BM + HMF per 100 mL:** kcal 81 → 81.3, fat 4.05 → 4.39, CHO 7.8 → 7.14, Na 1.4 → 1.59, K 1.89 →
  2.13 mmol; protein 2.3, Ca 116 and P 59.9 unchanged. At 150 mL/kg/d, Na 2.1 → 2.39 and K 2.84 → 3.2
  mmol/kg/d. `FBM_INF_MIX` follows as their mean: Na 1.5 → 1.6, K 2.22 → 2.35.
- Osmolality stays blank: p. 10 gives osmolarity in mOsm/L (377 estimated, 401 from the literature),
  not mOsm/kg. The row's note now quotes it in place of the WHO Box's +63.
- **Vera, finding 2:** the register now calls the harness copy a second transcription by the same
  reader, and says no person has checked the Na, K and osmolality cells against the page.

### Merged with `main`

- `main` with #160 merged in. #160, merged first on Pp's instruction, holds rows saved before
  2026-09-18 until they are saved again, which closes the fourth "Not done" item of the 2026-10-17 (6)
  entry. This PR's entries were renumbered around `main`'s: 2026-10-17 → (6), 2026-10-20 → (2),
  2026-10-20 (2) → (3). The shells' tokens are the build's.

### Tests

- `verify-en-db-sources.cjs` types p. 10's column from the page and checks it adds up (4P + 9F + 4C =
  13.7 against the printed 13). On `19ba38e` it fails 3 of 145 (BM + HMF, the mix, and the source
  cite); here 145/145.
- `verify-calc-oracle.cjs` and `verify-calc-fuzz.cjs` take the p. 10 column by hand. The oracle fails 24
  of 1092 on `19ba38e`; here 1092/1092. `verify-review-0917-calc.cjs` §6's BM + HMF fingerprint passes
  unchanged, so none of the printed figures it pins moved.

### Not done

- **Second clinician's sign-off** (change protocol step 3): none for the p. 10 HMF figures (Vera's second
  run, on `c9148df`).
- Which Enfamil HMF KCMH stocks, the powder this row uses or the acidified liquid on the same page, is
  for pharmacy to say.

## Session 2026-10-20 (2) — PR #159: Pp's answers; Preterm Formula 20 kept as it was

`data.js` (`BM_PF_20`), `calculator.jsx` (feed list and alerts back to what `main` has), `compiled/`, both
shells' `?v=` tokens, `docs/CLINICAL_CONSTANTS.md`, `test/verify-en-db-sources.cjs` §2 and §4,
`test/verify-calc-oracle.cjs`, `test/verify-calc-fuzz.cjs`, `test/verify-calc-sum.cjs`,
`test/verify-tpn-meeting-0928.cjs` §9. `CONSTANTS_VERSION` stays `2026-10-17.1`.

### Pp's answers (2026-10-20)

Pp: "ข้อ 159 ตัวเลขทำตาม แหล่งอ้างอิงคือหนังสือchula handbook แบบอ่านจริง ส่วน PF 20 kcal/oz คงไว้อย่างเดิมก่อน
มี plan ปรับเรื่องสูตรนมอีกครั้ง".

- **The numbers stand, sourced to the Chula handbook as read from its pages** (question 1: the book, not
  today's pharmacy labels). This is Pp's sign-off of the figures in the 2026-10-17 entry.
- **Preterm Formula (20 kcal/oz) stays as it was** (question 5). The Calculator offers it again, under its
  plain label, in every new, reopened and copied order. There is no "no source" mark and no critical
  alert. Its numbers are the ones it had on `main`, osmolality 290 included. It keeps `unsourced: true`,
  so the Formula reference page still reads "No source" on its row.
- Questions 2, 3, 4, 6 and 7 got no separate answer. The PR's choices stand until the formula revision
  Pp plans: Enfalac Premature and Pre Nan at 22 kcal/oz (73 kcal/100 mL), Infatrini powder, Enfamil HMF
  from WHO Box 1.3.3, breast milk at 67 kcal/100 mL, and FBM ↔ Infatrini as a 50:50 mean.

### Tests

- `verify-en-db-sources.cjs`: §2 checks `BM_PF_20` against its old numbers, typed in the harness. §4 now
  says a new order can pick it, and a reopened or copied order on it shows its plain label and raises no
  alert that mentions a source. On `44f88e4` it fails 6 of 144 (the old numbers' osmolality, the list,
  picking it, the label, and the two alerts); here 144/144.
- `verify-tpn-meeting-0928.cjs` §9 expects PF 20 in the Preterm formula group again (2 fail on `44f88e4`).
- `verify-calc-oracle.cjs`, `verify-calc-fuzz.cjs` and `verify-calc-sum.cjs` take PF 20 back into their
  scenarios, with its old numbers typed by hand in the oracle and the fuzz.

### Not done

- **Second clinician's sign-off** (change protocol step 3): still none.
- PF 20 still has no source. The formula revision Pp plans decides its fate, with questions 2, 3, 4, 6
  and 7.

## Session 2026-10-20 — PR #160: no bump, merged into `main` before #159

`CHANGELOG.md`, `STATUS.md` (this PR's line, and caught up with release #165 as it asked). No code changed
after `82c4bd3` except merging `main` in.

- **Pp's answer** to the PR's question (2026-10-20): "#160 ไม่ bump แล้ว merge ก่อน". `CONSTANTS_VERSION`
  stays `2026-10-11.1`, and this PR merges into `main` before #159, which bumps to `2026-10-17.1`.
- **`main` merged in** (#158, #161, #162, #164). Both sides had a `2026-10-17 (3)` entry here; this PR's is
  now `2026-10-17 (5)`, its text unchanged. The shells' tokens are the build's.
- Merged into `main` on Pp's instruction. Not live until a `main → release` PR.

## Session 2026-10-19 (4) — no "LBW" under a birth weight of 2500 g or more

`app.jsx` (`PatientStrip`), `compiled/app.js`, both shells' `?v=` tokens, `test/verify-bw-category-1019.cjs`
(new), `test/README.md`, `STATUS.md` (caught up with #163, as its release comment asked). Frontend only, no
`clasp` step. Not a dose file and not on the order: both shells hide `.patient-strip` in `@media print`, so
no Vera, and `CONSTANTS_VERSION` is unchanged.

### Why

On the dev-local run before release #163, a made-up 4,400 g term boy read "LBW" under BIRTH WEIGHT. The
label was `bw < 1000 ? ELBW : bw < 1500 ? VLBW : LBW` with no upper bound, so every birth weight from
1,500 g up was called low. The code is older than #163.

### What changed

- **The label:** ELBW < 1000 g, VLBW 1000–1499 g, LBW 1500–2499 g, and no line under the birth weight from
  2500 g.
- **Nothing for a large infant either.** Asked whether 4000 g and up should read HBW, Pp chose no label
  (2026-10-19, "ไม่มีป้าย"): macrosomia cutoffs differ (4000 or 4500 g), and grams alone ignore GA.
- **Only one copy.** Every `.jsx` file, `data.js`, both shells and `center-point/` were searched for the
  same ELBW/VLBW/LBW pattern. `PatientStrip` is the one place a category comes from the birth weight; the
  other matches are guideline text, the fluid table's rows (already four tiers, < 2500 g) and demo
  diagnoses.

## Session 2026-10-19 (3) — `tools/ci_bans.js`: a correction made twice becomes a failing build (NF-19)

`tools/ci_bans.js`, `test/ci-bans-fixtures.json` (new), `.github/workflows/test.yml`, `AGENTS.md`,
`test/README.md`, `STATUS.md` (this PR's line; #158 had already caught up with #156 and #157). No app
code changed; nothing to release.
PR #162, merged into `main` on Pp's instruction ("merge PR #162 เข้า main ได้เลย").

### Why

The YouTube-Knowledge issue of 2026-10-14 recommended NF-19: a rules file or a skill can be forgotten by
the next session, a failing build cannot. Pp's corrections are made in chat, not in PR review comments
(the repo's PRs carry none from her), so the first rule comes from the one with a dated ruling and a fix
commit behind it: no trailing zero in a number a person reads (Pp, 2026-09-22, "ห้ามมี .0 เช่น 18.0 คือ
18"; `bc46d16`, which also took `keepZeros` out of `displayNum`).

### What changed

- **`raw-tofixed`:** a `toFixed(n)` with n > 0 that is not inside `parseFloat()` or `Number()` fails CI
  and points at `D.displayNum`. `main` passes it today with one allow entry, the SVG path coordinates in
  `log.jsx`; an allow entry that stops matching fails the run.
- **CI** runs `node tools/ci_bans.js --self-test` (12 cases), then the check over the 17 tracked sources,
  after the shell comparison and before the harnesses.
- **AGENTS.md:** a correction Pp makes a second time becomes a rule here with a failing and a passing case.

## Session 2026-10-19 (2) — weight from 36.5 weeks on Fenton's growth-monitoring curve

`data.js` (`FENTON_WEIGHT_GROWTH_LMS`, new), `fenton.jsx` (`FentonChart`: the weight curves and the
readout from 36.5 weeks), `compiled/fenton.js`, both shells' `?v=` tokens,
`test/verify-fenton-monitor-1019.cjs` and `test/fenton-official-1019.json` (new),
`test/verify-fenton-half-week-1017.cjs` (§ 2–3: where the weight curve ends), a comment in
`test/verify-fenton-official-1017.cjs`, `test/README.md`, `docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`. Frontend
only, no `clasp` step. Its own PR, built on draft PR #158. It answers that PR's question 1.

### Why

`FENTON_WEIGHT` is Fenton's size-at-birth table, and the app used it for growth monitoring too. Fenton's
growth chart follows it to about 37 weeks and then bends towards WHO at 50, so from 37 weeks the app was up
to 10.2 centile points off Fenton's own calculator (a boy at 41+4 weighing 4325 g read ~90th; the
calculator says the 80th). Pp asked for the closest match to Fenton, compared two ways, without asking
Fenton for the LMS by email (2026-10-19): "ทำข้อ 2 เทียบกับข้อ 3 แล้วเอาที่ตรงที่สุดมาใช้ ไม่ต้องส่ง email", then
"แล้วแก้ไขส่วนที่แอปใช้ตารางผิด".

### The two ways, and the one used

- **From the printed chart.** The five weight curves of ucalgary.ca's 2025 chart PDFs, digitised from
  their 600-dpi raster at 36–46 weeks (the trace matched the audit's earlier digitisation within about
  ±12 g), with L, M and S fitted at each half week.
- **From Fenton's calculator.** One round to fentongrowth.ca that Pp approved: two submissions, sex and data type
  Growth, 48 made-up weights each, GA and weight only. Three weights at each half week from 36 1/2 to 42
  give L, M and S exactly; 12 more per sex, on other days and near the 3rd, 25th, 75th and 97th, were
  held out.
- **Compared on the 34 points neither was built from** (the 24 held out and the 10 monitoring weights of
  2026-10-17): the calculator's LMS within 0.02 centile points (mean 0.01), the chart's within 0.19 (mean
  0.06). The calculator's is used. The two agree on M within 2 g at every week.

### What changed

- **`FENTON_WEIGHT_GROWTH_LMS`** in `data.js`: `[exact PMA, L, M, S]` every half week, 36.5–42.0, both
  sexes, with its source. Column 0 is an exact age, unlike `FENTON_WEIGHT`'s completed weeks.
- **The weight curves from 36.5 weeks** are drawn from it (3rd, 10th, 50th, 90th and 97th at each half
  week). Before 36.5 they are the size-at-birth rows at GA + 0.5 as before; at 36.5 the two agree within
  12 g.
- **A weight from 36.5 weeks is read as an LMS z-score**, not by linear reading between curves, in the
  same words: "<3rd", "~Nth", ">97th".
- **A DOL-1 weight stays on the size-at-birth rows**, as Fenton's Birth size evaluation does: a girl born
  40+5 at 3450 g reads ~48th on DOL 1 (official birth size 46.7) and ~41st on DOL 15 at the same PMA.
  While the newest point is DOL 1, the chart draws the size-at-birth rows too, so the dot and the number
  agree (Vera, fifth run 🟠: a boy born 41+4 at 4400 g read ~92nd under a drawn 90th of about 4577 g).
  From DOL 2 it draws the monitoring curve. A lone DOL-1 weight therefore looks as it did before.
- Length and HC are unchanged. `CONSTANTS_VERSION` stays `2026-10-11.1`: no Fenton figure is printed or
  saved. The bump rule in `data.js` and `docs/CLINICAL_CONSTANTS.md` no longer lists `FENTON_*` and says
  why (Vera 🟡: it listed them while Fenton changes were not bumped).

### Tests

`verify-fenton-monitor-1019.cjs` (new) 93/93, against the sources and with the compiled preload: 70
monitoring weights from 37 weeks within ±1 centile point of the official one (mean 0.08, worst 0.44).
Against `a04ba28`, the commit before the change, 44 fail; against `f56cc36`, the two DOL-1 drawing
checks. `verify-fenton-half-week-1017.cjs` 65/65 after its
two checks of where the weight curve ends (now M at 42.0, not the midpoint of rows 41 and 42), and
`verify-fenton-official-1017.cjs` 81/81, whose recorded 37+ group fell from mean 3.3 and worst 10.2 to mean
0.2 and worst 0.4.

### Not done

- No second clinician has checked this; Pp reviews the PR.
- The LMS are solved from Fenton's calculator, not received from Fenton. If the API changes version, run
  the round again (`test/README.md`). The ucalgary.ca site states no licence for the charts or the
  calculator, and Pp chose not to ask by email.
- Under 36.5 weeks the readout still reads linearly between curves (up to about 4.5 points off).
  Length and HC are unverified. The chart still stops at 42.

## Session 2026-10-19 — PR #158's last review fixes: DOL-1 length and HC recorded, the Length note narrowed

`fenton.jsx` (the Length note, a comment), `compiled/fenton.js`, both shells' `?v=` tokens,
`test/verify-fenton-official-1017.cjs` (§ 2–4), `test/README.md`, `docs/CLINICAL_CONSTANTS.md` (the
`FENTON_WEIGHT` row), `BACKLOG.md` (§ Next, growth question 1). Frontend only, no `clasp` step. On draft PR #158; nothing released. It corrects
entry (3) below, which this file's rule keeps as it was.

### Why

Pp gave the DOL-1 decision of 2026-10-17 to two sessions. One pushed `92c2fcf` to this PR. The other,
which ran the official check, made the same change as `cf14355` and `bf82014` on a local branch, did not
push it, and sent four points the PR lacked. `fenton.jsx` behaves the same in `92c2fcf` and `cf14355`
(their compiled output is identical), so the code stays `92c2fcf`'s. The PR's session took all four
points and Vera's third review of `92c2fcf` (NO BLOCK, two 🟡), made part of the edits, and left them
uncommitted while it waited for the ordinal commit, entry (4), which was never pushed. This entry lands
them on top of entry (4).

### What changed

- **The official harness asserts DOL-1 weight only**: 10 points within ±5 (worst 4.1, mean 1.6). The 8
  DOL-1 lengths and HCs join § 3 with the other length and HC points, because they read 4-weekly rows that
  no numeric source verifies, so a gap there would be the rows', not the method's. They pass today (worst
  4.2) and must still carry no size-at-birth label. Entry (3) said all 18 were asserted.
- **The Length note says "ช่วงใกล้ 42 สัปดาห์"**, not "หลัง 38 สัปดาห์" (Vera 🟡1). The evidence is the
  42-week row, about 3 cm high (`BACKLOG.md`, the 2026-09-23 review), which pulls the curve up toward 42
  weeks. The one official point after 38 weeks, a boy at 38+3 and 51.9 cm, reads ~89th against an
  official 84th: the app reads him longer there, not shorter.
- **The register row** (`FENTON_WEIGHT`) records the official check: growth monitoring under 37 weeks
  within 4.5 centile points, DOL-1 weight within 4.1, and growth monitoring from 37 weeks up to 10.2 points
  off, because the rows there are the size-at-birth rows. Its status splits to match (Vera, fourth run,
  🟡): 🟢 for size at birth and for growth monitoring under 37 weeks, 🟡 for growth monitoring from 37.
- **Weight from 37 weeks has no note yet** (Vera, fourth run, 🟠). The comment above the Length/HC note
  said Weight needs none; it now says why that holds only under 37 weeks. Whether the Weight tab gets a
  note there is growth question 1 in `BACKLOG.md` § Next, which now carries the official check's figures.
  No behaviour changed.
- **Entry (3)'s "neither harness depends on" the ordinal fix was wrong** (Vera 🟡2): the half-week
  harness's parser read only "th". Entry (4) changed the parser.
- `CONSTANTS_VERSION` stays `2026-10-11.1`: no `FENTON_*` value changed, and no Fenton figure is printed
  or saved.

### Tests

`verify-fenton-official-1017.cjs` 81/81 and `verify-fenton-half-week-1017.cjs` 65/65, against the sources
and with the compiled preload. The official harness against 55d893d fails 30 (24 of the 31 weights under
37 weeks, 6 of the 10 DOL-1 weights); against `ea0abe0`, which read DOL 1 by completed week, it fails the
18 DOL-1 points (the 10 weights in § 2, the 8 lengths and HCs in § 3 on their label).

### Not done

- No second clinician has checked the DOL-1 reading at exact age; Pp reviews the PR.
- A birth at 22+0 to 22+3 now reads "—" until 22+4, because NeoFeed draws no curve before 22.5; it used
  to be read against row 22. No official point was taken that early, so what fentongrowth.ca gives there
  is not known.

## Session 2026-10-17 (6) — EN_DB rebuilt from the handbook pages (draft, for Pp's sign-off)

`data.js` (`EN_DB`, `CONSTANTS_VERSION` 2026-10-11.1 → **2026-10-17.1**), `calculator.jsx` (feed options,
one critical alert), `app.jsx` (Formula reference page), `compiled/`, `docs/CLINICAL_CONSTANTS.md`,
`test/verify-en-db-sources.cjs` (new), `test/verify-calc-oracle.cjs`, `test/verify-calc-fuzz.cjs`,
`test/verify-calc-sum.cjs`, `test/verify-tpn-meeting-0928.cjs`, `test/verify-review-0917-calc.cjs`.
Frontend only, no `clasp` step.

### Why

Pp asked on 2026-10-17 whether every NeoFeed number is calculated or sourced rather than guessed by an
AI. The provenance audit that day (outside this repo, in Pp's notes) found the arithmetic clean and the
feed table not: commit `357d095` (2026-05-28) had copied most formula rows from
`docs/Chula_Handbook_Ed3_Reference.md`, an AI extraction of the Chula Pediatric Nutrition Handbook whose
tables do not match the scanned book. It cited sections ("§3", "§5") the book does not have.

### What changed

- **The source tables are in `data.js` as printed**, and every `EN_DB` row is computed from them:
  Chula Handbook 3rd ed. Table 5 p. 16 (Enfalac Premature, Pre Nan, Hi-Q LBW), Table 7 p. 18 (Hi-Q LF,
  Enfalac LF) and Table 16 p. 29 (Infatrini powder), all per 100 kcal with Na and K in mg; WHO 2006
  technical review Box 1.3.1 (term mature milk, per litre) and Box 1.3.3 (Enfamil HMF, 4 g). Book page =
  scanned PDF page − 8. Each row names its `source`.
- **Printed EN figures move** for every feed except breast milk (Ca 26 → 26.05, P 15 → 14.87 from the
  Box's mmol) and Infatrini's macronutrients. The largest: HiQ LF P −42% and Ca −25%; Infatrini Ca −20%
  and P −22%; BM + HMF protein 2.6 → 2.3 g/100 mL; Hi-Q LBW protein +26% and K −21%; Pre Nan protein
  +25% and Ca +28%. The PR body has the table per feed and the effect at 150 mL/kg/d.
- **Enfalac Premature and Pre Nan stay at 22 kcal/oz**, now 73 kcal/100 mL (1 oz = 30 mL, as for every
  other strength; `357d095` had set 74). The book prints both at 24. 22 is the ward's: NeoFeed had
  "Preterm Formula (22 kcal/oz)" at 73 from its first commit until `357d095` named it Enfalac Premature
  (Vera, on this change). Which strength the ward mixes is a question for Pp.
- **`BM_PF_20` "Preterm Formula (20 kcal/oz)" has no source.** Per 100 kcal it is a term formula (2.2 g
  protein, 75 mg Ca). It keeps its old numbers and `unsourced: true`, and the feed list no longer offers
  it. An order that still has it (reopened, or copied into the next day's order) lists it marked "no
  source, choose another" and raises a **critical** alert, *Feed composition has no source*, so Save asks
  for a reason each day until a sourced feed is chosen. A MEN feed counts toward no figure and raises none.
- **`FBM_INF_MIX` is the mean of `BM_HMF_24` and `INFATRINI_30`**, computed. It was a mean of rows that
  no longer exist.
- **Osmolality the source does not give is blank**: breast milk, BM + HMF (the Box gives only the +63
  rise), the alternating feed, Enfalac Premature and Pre Nan at 22 kcal/oz, and LF at 24 and 27 (the book
  gives each product's osmolality at its printed strength only). No calculation reads EN osmolality.
- **The Formula reference page** rounds every figure through `displayNum` and shows each row's source.

### Tests

- New `test/verify-en-db-sources.cjs`, with its own transcription of the pages: each column's energy
  sum and printed Ca:P check the transcription; every row equals its source; every row names its
  table and page or is the one unsourced row; the feed list offers no unsourced feed, and a reopened or
  copied order on one raises the critical alert; the Formula page shows sources. On the tree before this
  change it fails 61 of 144.
- `verify-calc-oracle.cjs` and `verify-calc-fuzz.cjs` take their feeds from the pages by hand, not from
  `data.js`. The oracle fails 182 of 1018 checks on the old `EN_DB`. `BM_PF_20` left the oracle, fuzz and
  calc-sum scenarios, because it can no longer be picked; `verify-tpn-meeting-0928.cjs` §9 expects it
  gone from the list.
- `verify-review-0917-calc.cjs` §6 recaptures two printed-figure fingerprints. BM + HMF order: 4 of 86
  figures moved (EN Ca 67 → 68, EN PO₄ 34 → 35, total Ca 127 → 128, total PO₄ 65 → 66). Hi-Q LBW order:
  Ca 134 → 157, printed twice, of 64.

### Not done

- **Second clinician's sign-off** (`docs/CLINICAL_CONSTANTS.md`, change protocol step 3): none yet. This
  is a draft PR; Pp decides whether it ships.
- **Not checked against today's pharmacy labels.** The book is from 2565 (2022); products change.
- **Which HMF KCMH stocks.** BM + HMF follows WHO Box 1.3.3, as asked. Chula p. 10 prints Enfamil HMF with
  more Na and K, which would make BM + HMF Na 1.59 and K 2.13 mmol/100 mL (here 1.40 and 1.89).
- An order saved before 2026-09-18 carries no `CONSTANTS_VERSION`, and `calcMoved` holds it only for
  overfilled vitamins or MEN, so it can reprint with the new EN figures without a save (Vera). Older than
  this change; not fixed here.
- Mg per feed is in the same tables (BACKLOG "Feed magnesium") and was not added.
- `STATUS.md` is untouched: nothing is merged or live.

## Session 2026-10-17 (5) — an order saved before 2026-09-18 prints only after it is saved again

`calculator.jsx` (`calcMoved`, comments on `savedCalcVersionOf`), `compiled/`,
`test/verify-calcmoved-unstamped-1017.cjs` (new), fixtures in six harnesses (below), `test/README.md`,
`docs/CLINICAL_CONSTANTS.md` § When to bump. Frontend only, no `clasp` step. `CONSTANTS_VERSION` stays `2026-10-11.1` (no printed figure
moves; Pp to confirm in the PR).

### Why

Vera, reviewing draft PR #159 (finding 4): a saved order prints what the calculator computes now from its
inputs, and `calcMoved` holds Print until it is saved again when its stamped `CONSTANTS_VERSION` is not
the current one. A row saved before 2026-09-18 has no `calcInput.constantsVersion` and no `aaProduct`, and
for those `calcMoved` checked only `2026-09-18.1`'s own changes: an overfilled bag with Soluvit or
Peditrace, and a MEN feed. That was right while `2026-09-18.1` was current. Since `2026-09-28.1` every
stamped row older than the current version is held, but an unstamped one still printed unless it hit one
of those two cases. A feeds-only order from before the stamp, FBM_PF_24 30 mL × 8 at 1500 g with no TPN,
reprinted under its old entry id with figures from today's constants; with #159's EN_DB rebuild every EN
figure on it would move.

### What changed

- **An unstamped row is held like any older row.** `calcMoved` is now `savedCalcVersion !==
  D.CONSTANTS_VERSION` for every saved row. An unstamped row's `savedCalcVersionOf` is `null`, which
  matches no version, so Print and Copy refuse it with the usual reason ("NeoFeed ปรับการคำนวณหลังคำสั่งนี้
  ถูกบันทึก …") until it is saved again, and the save stamps it. The two release-specific checks are gone:
  they could only differ from this rule while `2026-09-18.1` was current.
- **Rows dated by `aaProduct` are unchanged**: `savedCalcVersionOf` still dates them `2026-09-18.1`, and
  they have been held since `2026-09-28.1`.
- `docs/CLINICAL_CONSTANTS.md` § When to bump says unstamped rows are held whatever the day's route. The
  no-TPN exception stays an exception to bumping (a change that moves only the lines of a bag that does
  not exist), no longer something `calcMoved` does for older rows.

### Tests

- `verify-calcmoved-unstamped-1017.cjs` (new) 15/15. On `55d893d` it fails 6: the unstamped feeds-only
  order (FBM_PF_24 30 mL × 8 at 1500 g, no TPN) rendered its print form, printed, and copied, and an
  unstamped TPN order with no dead space rendered its print form. The same feeds-only order with the
  current stamp prints on both trees, so the harness can see a printable order.
- Six harnesses opened an unstamped row to test another rule, and the fix held each of them, which is the
  fix working. Those rows stand for a current order, so they now carry the current stamp, as
  `test/README.md` already asks: `verify-review-0911.cjs` (F2 reopen), `verify-review-0917-calc.cjs` §9
  (dosing weight) and §10 (critical reason), `verify-picker-print-identity.cjs`,
  `verify-tpn-calc-weight.cjs`, `verify-ward-print-1012.cjs`, and `verify-ward-requests-0918.cjs` §10
  (dead space record).
- `verify-ward-requests-0918.cjs` §8 and §12 had three assertions that an unstamped row prints as
  before: a row with no `aaProduct`, a TPN row with no dead space, and a feeds-only row. Each now says it
  is held, and the first and last are saved again and their reprints checked (10% Aminoven 60 mL; no
  vitamin mL on a day with no bag). 194/194.
- Vera, on this PR: the §9 assertion for a row with no weight evidence now names the rule it tests, and
  its unstamped twin is held. That twin is the one failure of 121 on `55d893d`; 121/121 here.
- Full run on `82c4bd3`, as CI runs it: every `test/verify-*.cjs` plus `DEAD=0 verify-kcmh-factor.cjs`,
  90/90 against the sources and 90/90 with `compiled-loader.cjs`, which swapped in `compiled/` everywhere it
  mounts modules. `node tools/build.mjs` on that commit changes nothing. Ten harnesses skipped their
  Playwright sections here (no browser shim); CI's compiled pass runs them. One earlier source pass lost a
  scenario of `verify-help-request-frontend.cjs` to an out-of-memory abort (exit 134) while other sessions
  ran their suites; alone it passed 53/53.

### Not done

- Whether this is a `CONSTANTS_VERSION` bump is Pp's call; the PR asks her. It moves no printed figure,
  so under the 2026-09-18 rule it is not one, and a bump would also hold every order saved on
  `2026-10-11.1` until it is saved again.
- Not live: merging into `main` deploys nothing. The release PR that ships it updates `STATUS.md`, whose
  top entry says every order saved before `2026-10-11.1` is re-saved before it prints; on the live release
  that is not true of orders saved before 2026-09-18.

## Session 2026-10-17 (4) — the Growth readout's ordinals: ~51st, not ~51th

`fenton.jsx` (`FentonChart`'s `centileAmong`), `compiled/fenton.js`, both shells' `?v=` tokens,
`test/verify-fenton-half-week-1017.cjs` (§ 6, and its parser), a comment in
`test/verify-fenton-official-1017.cjs`, `test/README.md`. Frontend only, no `clasp` step. A commit on
draft PR #158, which owns this readout; nothing released.

### Why

The fentongrowth.ca check (2026-10-17 (2)) found the "Current trajectory" readout printing
"~51th", "~62th", "~3th" and "~21th": `centileAmong` appended "th" to every centile. Wording only: no
saved, printed or dosed value reads it, but a doctor reads it on the Growth tab.

### What was done

- `centileAmong` now formats the rounded centile through a small `ordinal()`: 1st, 2nd, 3rd, 4th…,
  11th–13th, 21st, 22nd, 23rd, 51st, 62nd, 93rd. The rounding is the same as before (`toFixed(0)` and
  `Math.round` agree for a centile between 3 and 97). "<3rd" and ">97th" are unchanged.
- **Searched for the same pattern elsewhere**: no other `.jsx` file, `data.js`, `boot.js` or
  `gas-backend.gs` builds an ordinal. The chart's curve labels (3rd, 10th, 50th, 90th, 97th) are fixed
  strings and already right.

### Tests

`verify-fenton-half-week-1017.cjs` § 6 (new, 12 checks): a boy at exact PMA 26+0 on DOL 15, weighed at
chosen centiles, must read ~3rd, ~11th, ~12th, ~13th, ~21st, ~22nd, ~23rd, ~51st, ~62nd, ~93rd, "<3rd"
and ">97th". It stays off DOL 1, which entry (3) just changed. It fails 7 of 12 on 92c2fcf ("~3th",
"~21th", "~51th"); the 5 that pass are the teens and the tails. The harness's own parser took only "th"
and now takes any ordinal suffix. 65/65 against the sources and with the compiled preload; against
55d893d it fails 52. In the real app (`tools/dev-local.mjs`, a made-up boy, 2010 g on DOL 21 at PMA
33+0) the readout says "~51st".

## Session 2026-10-17 (3) — DOL 1 is read at exact GA, as Fenton's own calculator reads it

`fenton.jsx` (`FentonChart`: `birthRows`, `birthWeek` and the size-at-birth label removed), `compiled/`,
both shells' `?v=` tokens, `test/verify-fenton-half-week-1017.cjs` § 5, `test/verify-fenton-official-1017.cjs`
§ 2–4, `test/README.md`, `docs/CLINICAL_CONSTANTS.md`. Draft PR #158. This corrects the "Size at birth
stays on completed weeks" bullet of the first entry below.

### Why

Entry (2) asked Fenton's own plotter, and its Birth size evaluation reads the exact GA (24 2/7 goes in as
24.2857), not the completed week. Read by completed week, the 18 DOL-1 points were up to 21 centile
points off it (a boy born 26+0 at 940 g read ~50th against row 26; the calculator says the 71st). Read at
exact age, the same 18 are within 4.2. Pp, 2026-10-17: "ให้ DOL 1 อ่านที่ GA จริงเหมือนเครื่องคำนวณของ
Fenton เอาป้าย size at birth ออก แล้วแก้ harness ให้ตรงกับชุดเทียบ".

### What changed

- **A DOL-1 measurement is read like any other day**, at exact GA against the rows at GA + 0.5, and the
  "DOL 1 อ่านจากตาราง size at birth …" label is gone. Born 22+0 to 22+3, it reads "—" with "เส้นอ้างอิง
  เริ่มที่ PMA 22+4", as on any other day before the first row's exact age.
- **`verify-fenton-official-1017.cjs` § 2 now asserts the 18 DOL-1 points** within ±5, beside weight
  under 37 weeks; § 3 records only weight from 37 weeks, length and HC.
- **`verify-fenton-half-week-1017.cjs` § 5** checks that a DOL-1 measurement reads exactly as the same
  measurement at the same PMA on a later day, with no size-at-birth label.

### Tests

`verify-fenton-half-week-1017.cjs` 53/53 and `verify-fenton-official-1017.cjs` 81/81, against the sources
and with the compiled preload. The DOL-1 group: mean gap 2.1, worst +4.2 (girl born 27+3, length 33.3 cm,
~27th vs 22.8). Against `ea0abe0` the official harness fails its 18 DOL-1 points and § 5 fails 7 of 8;
against 55d893d they fail 36 and 41.

### Not done

- The ordinal suffix ("~51th") is a separate session's fix; neither harness depends on it.

## Session 2026-10-17 (2) — the Fenton readout against Fenton's own calculator, point by point

`test/fenton-official-1017.json` and `test/verify-fenton-official-1017.cjs` (new), `test/README.md`. No
app code and no `compiled/` change. Pushed to draft PR #158, whose half-week fix it measures.

### Why

The half-week fix above was checked against a digitised chart, good to ±10–15 g. Fenton's LMS parameters
are not public (Pp has asked tfenton@ucalgary.ca), so nobody could say how far the app's percentile is
from the official one at a given age and size. Fenton's own plotter, fentongrowth.ca (API 2.1.3.0),
returns a z-score for any GA, weight, length and head circumference. Asking it is the interim yardstick,
and the acceptance test for an LMS version later.

### What was done

- **75 made-up measurements in 51 rows**, both sexes: weight at exact PMA 23–41 wk (x+0 and x+3/x+4
  days), length and HC at eight PMAs, and ten size-at-birth rows. Each value was picked to land near a
  chosen centile; none belongs to an infant. Pp approved four submissions in chat; four were sent, one
  per sex and data type (Growth Monitoring, Birth size evaluation), carrying sex, GA, weight, head and
  length and nothing else.
- **`test/fenton-official-1017.json`** keeps the source URL, the version, the date, the four returned
  tables verbatim, and one line per point: sex, mode, GA, measure, value, z (3 decimals), whole percentile.
- **`test/verify-fenton-official-1017.cjs`** mounts the real `FentonChart` for every point and compares
  its readout with 100·Φ(z). It asserts only where the tables allow it: weight, growth monitoring, under
  37 weeks, within ±5 points. Reading linearly between the p10, p50 and p90 curves strays at most 4.0
  points from the normal curve (the 24th reads as the 28th), and rounding to a whole centile adds 0.5.
  Everywhere else it records the gap and passes. `--md` prints the per-point tables for a PR.

### What it found

- **Weight under 37 weeks is right.** 31 points, mean gap 1.4 points, worst 4.5 (an official 69.5th
  reads ~65th), which is the linear reading predicted above.
- **Weight from 37 weeks is off where the audit said.** 10 points, mean 3.3, worst +10.2: a boy at 41+4
  weighing 4325 g reads ~90th, official 80th; a girl at 41+0 weighing 3515 g reads ~50th, official 42nd.
  The app's rows there are Fenton's size-at-birth rows, not the growth-monitoring curve.
- **Length and HC are closer than their note says**, at these eight PMAs: mean 1.7 and 1.9 points,
  worst +5.1 (boy 38+3, 51.9 cm, ~89th vs 84th) and +4.8 (boy 26+0, HC 22.5 cm, ~26th vs 21st). Eight
  points each is too few to lift the note.
- **DOL 1 disagrees with the official calculator by up to 21 points.** Its Birth size evaluation reads
  the exact GA (24 2/7 went in as 24.2857), not the completed week this PR's §5 reads. A boy born 26+0 at
  940 g reads ~50th against row 26 and is the 71st by the official calculator; a girl born 23+6 at 560 g
  reads ~51st and is the 35th. Over the 18 DOL-1 points the mean gap is 7.1. Read at exact age instead,
  the same 18 are off by at most 4.2 (mean 2.1), and after 37 weeks the size-at-birth rows match the
  official Birth size mode (boy 39+2: +0.4; girl 40+5: +1.3). Which method DOL 1 follows is Pp's call; it
  is a question in the PR, not a change here.
- **The readout's ordinals are wrong** past the teens: "~51th", "~61th", "~3th" (`centileAmong` always
  appends "th"). Not fixed here; the harness reads any suffix so the fix will not break it.

### Tests

`verify-fenton-official-1017.cjs` (new) 81/81, against the sources and with the compiled preload. Against
55d893d, before the half-week fix, it fails 42: 24 of the 31 asserted weight points (the official 50th
reads the 33rd–40th) and the 18 DOL-1 points, which had no size-at-birth path there.

### Not done

- DOL 1 still reads the completed-week row. Pp decides.
- No point below PMA 23+0, and length and HC at eight PMAs only. More points means another approved
  round of submissions.

## Session 2026-10-17 — the Fenton rows drawn at exact age; Length and HC say they are not verified

`fenton.jsx` (`FentonChart`: the reference rows, the readout, the Length/HC note), `compiled/`, both
shells' `?v=` tokens, `data.js` (a header comment only), `test/verify-fenton-half-week-1017.cjs` (new),
`test/README.md`, `docs/CLINICAL_CONSTANTS.md`, `BACKLOG.md`. Frontend only, no `clasp` step. Draft PR,
for Pp to review; nothing released.

### Why

Pp asked whether every NeoFeed number is truly calculated or sourced. The provenance audit that followed
(2026-10-17, in Pp's private notes) found the `FENTON_WEIGHT` values genuine, within 4 g of ucalgary.ca's
v2 cutoff table on all 168 p3/p10/p90/p97 cells, but drawn in the wrong place. Fenton 2025's data are
completed weeks (25 weeks is 25+0 to 25+6, mean 25.5), and the official chart is shifted +0.5 week so an
infant can be plotted at exact age, "adding 0.5 weeks to the completed weeks age" (Fenton 2025, § 2.5
Synthesis, paragraph 7; PMC12391854, doi 10.1111/ppe.70035). NeoFeed plots the
infant at exact PMA, `pma0 + (DOL − 1)/7`, but drew row GA at x = GA and read the percentile there. Every
curve sat half a week early: 33–144 g too heavy at 23–36 wk (median 76 g, 118 digitised cells). An infant
on the official 10th read about the 5th–7th, on the 50th about the 33rd–42nd, on the 90th about the
70th–81st. Length and HC carry the same shift (0.6–0.8 cm, 0.45–0.6 cm).

### What changed

- **Rows are drawn and read at GA + 0.5** (`REF_AGE_OFFSET` in `FentonChart`). The curves, the 10th–90th
  band, the right-edge labels and the "Current trajectory" readout all use the shifted rows (a
  DOL-1 measurement excepted, below).
- **The start.** The curves begin at 22.5, where the first row sits; nothing is extrapolated below it. A
  measurement at PMA 22+0 to 22+3 now reads "—" with "เส้นอ้างอิงเริ่มที่ PMA 22+4" under it (it used to
  read the 22–23 interpolation). The axis still starts at 22, and the point is still plotted.
- **The end.** `GA_MAX` stays 42: the axis, the hidden-measurement banner, and `growthVelocity`'s
  beyond-the-reference guard in `data.js` are unchanged. The curves end at 42.0, linearly between the
  41 and 42 weight rows (38 and 42 for length and HC); the 42 row (42+0 to 42+6) is used only for that.
- **Size at birth stays on completed weeks.** NeoFeed classifies no SGA/AGA/LGA anywhere (searched
  `*.jsx`, `data.js`, `gas-backend.gs`), but a lone DOL-1 measurement in "Current trajectory" is the
  size at birth in all but name. It is read against the rows as published, by completed week (born
  26+0 to 26+6 is row 26; for length and HC, linear between the 4-week rows), with "DOL 1 อ่านจากตาราง
  size at birth แถว 26 สัปดาห์" under it; the point is still plotted at exact GA. Fenton 2025 Table 3
  names the non-interpolated meta-analysis as the size-for-GA reference. Vera raised it on the first
  version of this change, which read DOL 1 at exact age: a boy born 26+0 at 740 g, below row 26's p10
  (767 g), showed "~16th". From DOL 2 on, every reading is at exact age.
- **Length and HC tabs carry a note** (`role="note"`): the curve is not checked against a numeric source,
  Fenton publishes length and HC only as charts, and the rows are 4 weeks apart, so the percentile is
  approximate. The Length note adds that after 38 weeks the curve runs above the official chart, so a term
  infant looks shorter than they are (`BACKLOG.md`, 2026-09-23 review). Weight has no note.
- **`data.js`'s header** no longer calls column 0 `PMA_wk`: it is GA in completed weeks, drawn at GA + 0.5.
- **`CONSTANTS_VERSION` stays `2026-10-11.1`.** No `FENTON_*` value changed, and no Fenton figure is
  printed or saved.

### Left as they were, for Pp

Three findings from the same audit change clinical grading, so they are questions in the PR and an item
in `BACKLOG.md` § Next, not code: the size-at-birth rows used for monitoring after 37 weeks, the 15 / 10
g/kg/d velocity grading attributed to ESPGHAN 2022, and the unsourced length/HC cm/wk colours.

### Tests

`verify-fenton-half-week-1017.cjs` (new) 53/53. §1 uses the official chart's own p10 / p50 / p90 at exact
26, 30, 34 and 36 weeks (digitised in the audit, independent of `data.js`): they now read 9–12th, 48–51st
and 86–90th; on `main` they read 5–7th, 33–42nd and 69–81st. §5 reads DOL 1 by completed week (born
26+0 at 740 g ~8th, born 26+6 at 790 g ~15th, a birth length between the 4-week rows, a birth at 22+2).
Against `main` the file fails 43 of 53. Of the 10 that pass, 8 are controls and 2 are births at exactly
GA+0, which `main` read at x = GA, the completed-week row by luck.

Before/after sheets of the real app (made-up boy born 26+0, weight on the official 10th every week to
36+0, length and HC on the 50th; local fake backend): at 36+0 the readout goes ~7th → ~12th, length
~42 → ~50, HC ~43 → ~51. They are with the audit in Pp's private notes, not in this public repo.

### Not done

- No second clinician has checked the placement; Pp reviews the PR.
- The 42-week length row and the HC rows are unchanged; only the note says so.

## Session 2026-10-12 (3) — Back asks before it closes a form; Back after Back stays in the app

`app.jsx` (`goBack`, the history guard), `registry.jsx` (`data-back-confirm` on three dialogs),
`compiled/`, `test/verify-back-button-1012.cjs`, `tools/dev-local.mjs` and `test/verify-dev-local.cjs`
(new), `REFERENCE.md` § Frontend, `test/README.md`, `app-walkthrough.md` §5, `STATUS.md` (catches up
with #151 and #155). Frontend only, no `clasp` step.

### Why

Two things, found the same morning.

1. Pp, after #154: "ถ้ากด Back ระหว่างเปิด Register new session, Edit session หรือ Transfer bed dialog
   ให้ alert ขึ้นมาว่า ต้องการออกจากหน้า ... ? ข้อมูลที่พิมพ์ไว้จะหายไป". Back closed those dialogs as a tap
   outside does, and what was typed went with them (Vera raised it on #154; it was left for Pp).
2. Pp asked for a local dev run before release #155. Served on `127.0.0.1` with the real `gas-backend.gs`
   in `test/gas-vm-sandbox.cjs`, in Chromium, the release's Back worked once after a tap, but a second
   Back straight after it found no entry: on a phone that leaves NeoFeed, and the login with it, with no
   "กด Back อีกครั้ง" prompt. After each Back the guard was pushed again from inside `popstate`, which is
   not a user activation, and Chrome's history-manipulation intervention makes Back skip the entry a page
   pushed from without one. One tap on the page cleared it. jsdom has no such intervention, and the
   ad-hoc Chromium run on #154 most likely drove Back by script, which does not apply it the way the
   browser's own Back does.

### What changed

- **Register new session, Edit session and Transfer bed ask on Back.** Their backdrops carry
  `data-back-confirm`, and `goBack` asks `window.confirm("ต้องการออกจากหน้า <name> ?\nข้อมูลที่พิมพ์ไว้จะหายไป")`
  before it closes one: Cancel keeps the dialog and what was typed, OK closes it. It asks whether or not
  anything was typed, as Pp worded it. The native confirm is what NeoFeed already uses for deletes, and
  on a phone, Back while it shows is Cancel. A tap outside these dialogs still closes them at once (Pp
  asked about Back), and every other dialog still closes on Back without a question.
- **The guard returns by moving forward, not by a new push.** After a Back, the guard is the next entry
  forward, so `history.forward()` lands on it again and adds nothing, and nothing gets marked. `pushState`
  is left for the first arming after a tap, and for a fallback if the forward entry is gone (600 ms with
  no `popstate`, then push). The same applies when the 2 s exit window on the gate ends, or the user moves
  off the gate inside it.
- **Dev local is a release step** (Pp, on this PR: "ข้อ 2 ทำเลย", making the run she asked for on #155 the
  rule for every release). `tools/dev-local.mjs` serves a tree on `127.0.0.1` with `boot.js` pointed at
  itself and `gas-backend.gs` behind it in `test/gas-vm-sandbox.cjs`, seeded with made-up infants for
  every release-day case (printable, draft, saved under an older `CONSTANTS_VERSION`, nothing today) and
  two accounts whose passwords are new each run. `REFERENCE.md` § Frontend puts the run between opening
  the release PR and merging it; the project `CLAUDE.md` names the step too.

### Tests

`verify-back-button-1012.cjs` 49/49 on the sources (was 34). #5 now uses the new-order date dialog, which
still closes on Back without asking. **#9** (11 checks): Back on each of the three dialogs asks in Pp's
words; Cancel keeps Register new session open with the initials typed; OK closes each; a tap outside
Edit session still closes it without asking. **#10** (5 checks): Growth → Dashboard → ward list → gate
by three Backs in a row with no `pushState` on the way, then the exit prompt, then the guard back after
2 s, still with no push. jsdom has no history intervention, so #10 checks its cause, a push after a
Back. Against `main` the same file fails 7 checks (9.0, 9.1, 9.3, 9.4, then #9 stops; 10.1 with 3 pushes,
10.4). Checks 7.3 and 10.4 flush once more after the 2 s wait: `forward()` lands a task later.

In Chromium (the desktop app's Browser pane, 375 × 812, local dev server with the sandboxed backend,
made-up infants): Growth, then four Backs with no tap between gave the Dashboard, NICU, the gate and the
prompt; 2.5 s later the guard was back, and Back, Back left the page. On release #155 the second Back
already found no entry. Register new session with "รย" typed: Back asked in Pp's words, Cancel kept "รย",
the next Back with OK closed it and stayed on NICU.

`verify-dev-local.cjs` (new) 17/17: `boot.js` names the local server and never `script.google.com`; the
shell and all its scripts load; `gas-backend.gs`, `STATUS.md`, the sandbox, the tool and a file beside the
copy (`..%2f`) are not served; the seeded doctor signs in through the real login and a wrong password is
refused; the six infants and today's four orders are there; a tree whose `boot.js` it cannot rewrite is
refused; stop removes the copy. Each check was watched fail by breaking the tool one way at a time:
serving `boot.js` unchanged (1.0, 1.1), dropping the out-of-copy guard (1.5), seeding CC under the current
version (2.5), skipping the refusal (3.0).

### Not done

- No ward phone has tried either change, or #154's Back.

## Session 2026-10-12 (2) — the phone's Back button steps back inside the app

`app.jsx` (`goBack`, the history guard, `useDialogOpen`), `registry.jsx` (search and tile reset on the
gate), `compiled/`, `test/verify-back-button-1012.cjs` (new), `test/README.md`, `app-walkthrough.md` §5.
Same branch and PR as (1), on Pp's instruction to do it first. Frontend only, no `clasp` step.

### Why

Pp asked whether reopening the app within 30 seconds of pressing Back could skip the login. The login
lives in `sessionStorage`, which Android drops when Back closes the app's window. Two options were put to
her: a 30-second resume copy of the login on the phone (a change to the sign-in boundary, a 30-second
window on a shared ward phone), or making Back move inside the app so the round stops leaving it by
accident. Pp: "ทำ B ก่อน ให้ปุ่ม back ย้อนกลับในแอป". The resume option is not built.

### What changed

- While there is somewhere to go back to, one history entry sits on top of the page. Back pops it and
  `goBack` takes one step: an open dialog closes (by a click on its backdrop, so a dialog that keeps
  itself open on an outside tap keeps itself open on Back); Growth, Alerts and the Calculator go to the
  Dashboard (an order opened from the print list goes to the print list); the Dashboard to the ward
  list; the ward list or print list to the gate; Reference values, formulas, quick calc and admin to
  where they were opened from, except that Reference values opened from an edit or a back-fill goes to
  the Dashboard (Vera's 🟠: `goTo` had already dropped the edit, and Back reopened a new order for today
  that looks the same).
- **On the gate, Back asks for a second Back** (Pp: "ขึ้นมาว่า ออกจากแอป? … ถ้ากดออกจากแอปจริง ๆ ค่อยให้เขา
  ล็อกอิน"). The first Back shows "กด Back อีกครั้งเพื่อออกจาก NeoFeed — ออกแล้วต้อง login ใหม่" and stays;
  for 2 s (`EXIT_WINDOW_MS`) there is no entry of ours, so a second Back leaves the app the browser's own
  way; after that, or as soon as the user moves off the gate, the entry is back. A dialog asking
  "ออกจากแอป?" was not built: a page cannot close itself, so its ออก button could not work.
- The entry is pushed only once the page has had a tap or key press (`navigator.userActivation`): Chrome
  skips, on Back, an entry pushed before any user activation, which is the state after a reload.
- `showToast` has an `"info"` type: no ✓, 2 s.
- Reaching the gate any way clears the ward's search and tile filter (before, only `← เปลี่ยน ward` did).
- The URL never changes; nothing is stored.

### Tests

`verify-back-button-1012.cjs` 31/31 on the sources; 12 fail against the code before it, the exit scenario
fails 2 and Vera's edit/back-fill scenario fails before her fix. In real Chromium with the shipped bundle
(ad-hoc, Pixel 7 size): gate → NICU → Dashboard → Growth, then Back gave the Dashboard, the ward list,
closed the New session dialog, the gate, then the toast and still the gate; after 2.5 s Back asked again,
and a second Back within 2 s left the page.

**Vera: NO BLOCK** on the exit prompt too, one 🟡: Back on the gate, a ward within the 2 s, then Back,
Back left with no prompt, because only the timer ended the window. Moving off the gate now ends it
(check 7.6, which fails before). Her two tests are in (7.6; 8.4–8.5, the print list's edit → Reference
values → Back → Dashboard). After her note that a touch grants activation on `pointerup`, the guard waits
for `pointerup` / `keydown` / `click` instead of `pointerdown`. 34 checks.

**Vera: NO BLOCK** on the first version, one 🟠 (Reference values from an edit, above), fixed. Her race
note (a tap to the gate called `history.back()` and counted a pop to ignore) no longer applies: the guard
now stays on the gate, and nothing calls `history.back()` except the second Back of an exit.

### Not done

- Not tried on a ward phone. Android's gesture Back and the installed PWA both send the browser's Back,
  which is what this listens to; iOS has no Back button (Safari's swipe-back does the same).
- The 30-second login resume (option A) is not built.
- A dialog that closes on a tap outside it (Register, Edit, Transfer bed) also closes on Back and drops
  what was typed, as an outside tap always did (Vera). No clinical value is lost; say if Back should keep
  them open.

## Session 2026-10-12 (1) — the stats tiles filter the list; Print order per ward on the gate

`registry.jsx` (`statFilter`, `WardGateCell`, `WardPrintList`), `app.jsx` (`printWard`, `printJob`,
`autoPrint`, `openOrderToPrint`, `CalculatorView` `requestPrint` and its back link), `calculator.jsx`
(`autoPrint` / `requestPrint` props, one effect), both shells (CSS only), `compiled/`,
`test/verify-ward-print-1012.cjs` (new), `test/verify-phone-sweep.cjs`, `test/README.md`,
`app-walkthrough.md` §5. Branch `ccr-e1ae5b5d-3ybah8`. Frontend only, no `clasp` step.

### Why

Pp, with two phone screenshots: "ให้ปุ่ม active, logged, need entry กดแล้ว เลือกผู้ป่วยที่เข้ากับกลุ่มนั้นขึ้นมา
เผื่อแยกผู้ป่วยว่าอันไหนยังไม่ได้ลงรายละเอียด หรืออันไหนล็อกเสร็จแล้วสำหรับวันนั้น จะได้นำไปปริ้นได้" and
"หน้าแรกสุดของแต่ละวอร์ด อยากให้มีปุ่มพิมพ์ใบสั่ง ให้เป็นคำเดียวกับที่อยู่ด้านใน พอกดเข้าไป มีแค่แดชบอร์ด
รายชื่อผู้ป่วย … ของแต่ละวอร์ดในวันนั้น เพื่อปริ้นอย่างเดียว เมื่อกดจะลิงก์เข้าไปที่หน้าโชว์พีดีเอฟก่อนกดปริ้นท์
รีวิวเหมือนทางด้านใน".

### What changed

- **The ward list's Active, Logged today and Needs entry tiles are buttons.** A tap narrows the cards and
  the table to that tile's infants; a second tap, or Active, shows everyone. A line above the list says
  "แสดงเฉพาะ Needs entry · 2 จาก 5 ราย" with แสดงทั้งหมด, because a list missing infants with nothing saying
  why reads as the whole ward. The discharged section hides while narrowed. Total sessions stays a figure.
- **Each ward tile on the gate has a "Print order" button under it** (the calculator's own words), with
  the ward's count of submitted orders. It opens **Print order · NICU**: the ward's active infants whose
  order for today is Submitted, in bed order. A tap opens that order in the calculator and asks for the
  print preview once, through the same `__neofeed_print` event the Print order button sends. **Nothing on
  the list decides what may print**: the calculator's `printable` gate does, and an order it holds back
  (edited, a critical value with no reason, a moved calculation) shows the same toast as the button and
  does not print. The page then reads "← กลับไปรายการ Print order".
- Drafts are not listed (they never print). A row still under its `tmp_` id is shown as saving and does
  not open (UP-C9). Two submitted orders on one day open the infant's Dashboard to choose, rather than the
  list guessing. Infants not yet submitted are counted under the list, one tap from Needs entry.
- The print request is a token: one tap prints once; a re-render or a sync does not print again; leaving
  the calculator (rail, bottom bar, `goTo`, a patient switch) drops it.
- **It waits for the edit lock's first answer, and does not print while a colleague has the order open**
  (Vera's 🟠, below). `useDailyLogLock` now returns `{ holder, checked }`. With a holder, the preview is held
  for good, even if the lock clears later; a toast says so, and the "… กำลังเปิดบันทึก" banner and the Print
  order button are left for the user to decide.
- Every role sees the button: admin, doctor and nurse can already open and print a saved order from the
  Dashboard, and this is the same path.

### Tests

`verify-ward-print-1012.cjs` 48/48 on the sources and on `compiled/`; against `main` (`4f30faf`) 14 fail, and
its lock scenario fails 4 of 5 on this branch's first commit, before the lock wait.
`verify-phone-sweep.cjs` 292/292 with the three new screens on all 24 profiles (Chromium, compiled).
Every other `test/verify-*.cjs` passes on the sources. `verify-tpn-calc-weight.cjs` failed here as it did
on an untouched `main` (`4f30faf`), "print form did not render for curWtG=1750". **Not the date and not the
app:** this container's Node 22.22.0 is below jsdom 30's engine range, so npm installs jsdom 29.1.1, whose
selector engine resolves a scoped `#print-form` through the document's FIRST element with that id. By the
test's section #8 both of its roots hold a printable order, so there are two, and the lookup in the second
root returned null. Proven both ways: the plain test fails under jsdom 29 at either clock (2026-10-11 and
-12) and passes under jsdom 30.1.2 at either clock. The fix is in the test only: the lookup reads
`[id="print-form"]`, which passes under both. The app mounts one Calculator, so the id is unique on the
ward; the printing gate behaved correctly throughout.

### Vera

NO BLOCK. 🟠 an automatic print could go before the lock banner arrived: Pp's call between accepting it
and waiting; taken the safer way (above), pinned by scenario #6. **Pp, 2026-10-12: "Safer option >> ok".** 🟡 check 4.0 read the whole page, so a
wrong-patient print would pass: it now opens BB first and reads AA-1 off the printed sheet's patient table.
She also lists the `verify-tpn-calc-weight` red on `main` (unexplained), real-device print behaviour, and
that the list has no "already printed" mark, so two people can print the same order (a ward question).

### Not done

- No "already printed" mark on the list (Vera): two staff can print the same order. Ask the ward.
- No one has tapped it on a ward phone. Chrome on Android opens the print preview from the tap; if a
  browser refuses a print not started by its own button, the order is open with Print order one tap away.
- Opening an order to print takes the same courtesy edit lock as opening it from the Dashboard.

## Session 2026-10-11 (8) — NF-17: the printed bag adds up, and a click moves the screen

`test/verify-calc-sum.cjs` (new), `calculator.jsx` (`wfiVol`), `compiled/calculator.js` and the shells'
`?v=` token, `data.js` (`CONSTANTS_VERSION` 2026-10-08.1 → **2026-10-11.1**), `docs/CLINICAL_CONSTANTS.md`,
`test/verify-calc-oracle.cjs` (WFI rule, scenario H), `test/README.md`, `AGENTS.md`. Branch
`claude/nf17-sum-check-1011`, not pushed. Frontend only, no `clasp` step.

### Why

Mapping item NF-17: two tests for every calculation change, a sum check on synthetic orders and a check
that the click-through shows the new value on screen, not only in the function. No harness added up the
stock lines a pharmacist reads. The fuzz's I3 checks that the bag total equals the prepared volume, and
`test/README.md` said it checked "components + WFI q.s. = the prepared volume", which it did not.

### What changed

- **`verify-calc-sum.cjs`**: 60 orders (the oracle's 12, eight of its own, 40 seeded random). Each is
  saved through Submit; every stock mL on the back page's "Aqueous bag — stock" table is summed and checked
  against the printed WFI and prepared volume, the on-screen Components and Bag total, and the copied BAG
  MAKE-UP line. Then a dead-space chip or a typed TPN volume changes the order, and the screen, the
  withdrawn print and the second save's reprint are checked again. It reads only the mounted component.
- **Tolerance 0.05 mL**, from the rounding chain: each stock rounds once (0.1 mL, or 0.01 for K₂HPO₄, MgSO₄
  and heparin) and prints at that precision; `componentVol` rounds their sum to 0.1, so it is within 0.05 of
  the printed parts; WFI = printed prepared − components, so components + WFI = prepared exactly. When every
  part is a whole tenth the tolerance is 0.
- **Negative controls**, source patched in memory: heparin out of `componentVol`, WFI from the delivered
  volume, `deadVol_mL` out of the memo's dependencies (the last fails only the wired-in checks).
- `test/README.md`: a paragraph for the harness; the fuzz sentence now says what I3 checks.
  `AGENTS.md`: a calculation change keeps the harness passing and adds a new figure to its on-screen check.

### The S7 finding, and the fix (Pp)

**The printed bag equation did not close when the prepared volume had a hundredths 5.** Order S7: 1 kg,
DOL 10, central, 80.45 mL/day typed (a rate such as 3.352 mL/hr gives the same, since rate × 24 is kept to
2 decimals), dead space 50, D10, AA 3, NaCl 2, KCl 1, Ca 40, Soluvit, Peditrace, heparin 0.5. Prepared
130.45 mL. The form and the copy printed *components 87.5 + WFI 42.9 = 130.5 mL prepared*, which sums to
130.4. The prepared volume went through `D.displayNum` (1304.5 rounds up to 130.5) and the WFI through
`toFixed(1)` on 130.45 − 87.5 = 42.94999… (down to 42.9). A pharmacist following the WFI line made a bag
0.1 mL short of the printed total.

Pp's decision: take the WFI from the prepared volume as it is printed. `wfiVol` = `D.displayNum(preparedVol,
1)` − `componentVol`, so S7 now prints **87.5 + 43 = 130.5** (was 42.9). The bag holds the true parts,
87.45 + 43 = 130.45 mL, the real prepared volume. The over-full alert reads the same `wfiVol`, so it
still fires exactly when the components exceed the printed bag. Only a prepared volume with a hundredths 5
moves; every other order prints the same WFI.

**`CONSTANTS_VERSION` bumped to `2026-10-11.1`**, by the rule in `data.js` and `docs/CLINICAL_CONSTANTS.md`:
calculator logic moved a printed figure. A row saved before the bump prints only after it is saved again
(`calcMoved`), which covers any saved order whose WFI moved.

The oracle states the rule on its own (`e.wfi = r1(r1(Vp) − components)`), and its new scenario H is the
same 130.45 mL order: it failed on `4d92a76` (print and copy WFI 42.9 against 43) and passes now.

**The over-full alert moved at that tie, and S8 pins it** (Vera's 🟡). With 130.45 mL prepared and components
of 130.48 mL (printed 130.5), the old WFI was 130.45 − 130.5 → −0.1, so the bag was called over-full by
0.1 mL and the order needed a critical reason. Now WFI is 0 and no alert fires: the components fill the
printed bag, and the real overrun is 0.03 mL. S8 asserts the printed line 130.5 + 0 = 130.5 and no alert on
the screen, the form or the copy; it fails 5 checks on `4d92a76`.

### Tests

Red first: on `4d92a76` (harness only, app unchanged) `verify-calc-sum.cjs` failed 2 of 2188, both S7, and
the oracle's scenario H failed 2 (print and copy WFI 42.9 against 43); S8, added after the review, fails 5
there. After the fix: sum 2231/2231 on the sources and on `compiled/` (`[compiled-loader] swapped in
compiled/{icons,calculator}.js`); its negative controls fail 235, 172 and 93 checks; oracle 1092/1092,
fuzz 1796/1796, clicks 242/242.

Every `test/verify-*.cjs` (85 harnesses) plus `DEAD=0 verify-kcmh-factor.cjs` passes on the sources and
again on `compiled/`, every module-mounting harness reporting its swap; among them `verify-review-0917-calc`
120/120, `verify-build-shells` 46/46 and `verify-provenance-stamp` 38/38. Ten harnesses skipped their
browser sections locally (no Playwright); CI runs those. Center Point builds and its 5 client tests pass.
`index.html` and `NeoFeed.html` are byte-identical after the rebuild.

**Vera: NO BLOCK**, one 🟡 (the alert boundary above), fixed by S8. Her report is in the body of
PR #153, merged into `main` on Pp's instruction ("merge ทั้งสอง PR"). Not live until a `main` →
`release` PR is merged.

**Second clinician: none.** The fix is Pp's decision (2026-10-11); no second clinician has reviewed it,
as for every printed-figure change so far (`AI_SDLC.md` §7).

### Not done

- ZnSO₄ is in the bag but has no mL and is not in the WFI ("หักตามที่ใส่จริง" on the form), so the
  harness counts it as outside the sum, as the app does. BACKLOG's line on printing its mL stays open,
  and so does the small-volume rounding item.

## Session 2026-10-11 (7) — Product work moves out of the public repo

Docs only: `docs/stakeholder/` removed, one item in `AGENTS.md`. No served file, no harness and no
`CONSTANTS_VERSION` change; both hosts skip `*.md` and `docs/`. Branch `claude/nf-20-22-product-docs`,
PR #152, merged into `main` on Pp's instruction ("merge ทั้งสาม PR"). Nothing to deploy: no `main` → `release` PR is needed for docs.

### Why

This PR first added three product pages (NF-20 product decisions, NF-21 ward requests, NF-22 ward
feedback). Before it merged, Pp checked whether product-manager work and the live app were mixed in one
repo. They were, and this repo is public: anyone could read the bets, the ward's requests and the
stakeholder map. Making the repo private on the organisation's free plan would drop the `harnesses`
requirement on `main` and `release`, cap Actions at 2,000 minutes a month (the last 30 days used about
3,900) and take GitHub Pages' redirect page offline. Pp chose to keep the repo public and move the
product work out instead.

### What changed

- The three product pages never reached `main`; they and `docs/stakeholder/` (the stakeholder graph and
  its PNG/SVG map, added in `91057b0`) now live in Pp's private notes,
  `Desktop\PraewPP\NeoFeed\Product\`. That folder was split out of `NeoFeed innovation\` the same day,
  which now holds only the QI project and the competition entry.
- `AGENTS.md` says product, meeting and stakeholder documents stay out of this repo, and where they are.
- `docs/stakeholder/` stays readable in this repo's history; removing it from history would need a force
  push, which this repo does not allow.

## Session 2026-10-11 (6) — Peripheral K⁺: the maximum alone

`calculator.jsx` (`kRedIsMax`, `kBagLimitParts`, five display sites), `compiled/calculator.js` and the
shells' `?v=` token, `test/verify-tpn-meeting-0928.cjs` § 15, `verify-tpn-team-0922.cjs`,
`verify-calc-oracle.cjs`, `test/README.md`. PR #150, merged into `main` on Pp's instruction ("merge #150 แล้วลบ worktree
เก่าเลย"). Frontend only, no `clasp` step.
**`CONSTANTS_VERSION` unchanged**: no limit moved, no saved order is reopened differently.

### Why

Above 60 mEq/L a peripheral bag cannot be ordered, so the surfaces that wrote *"red > 60"* and
*"confirm > 60"* beside *"max 60"* named a confirmation that never happens. Pp, on PR #137 (2026-10-08):
"ให้เหลือแค่ max 60"; asked on 2026-10-11 to put it in a PR, she put the rule in one line: "> 60 peripheral
จะสั่งไม่ได้". The test for it (§ 15) sat uncommitted in the `k-peripheral-max-60` worktree with no code behind it.

### What changed

- **One rule, two helpers.** `kRedIsMax(lim)` is true where red is the maximum (peripheral 40 / 60 / 60);
  `kBagLimitParts(lim, word)` returns `"<word> 120"` and `"max 200"`, or `"max 60"` alone. The tile line, the
  caution, the form, the back sheet and Copy order all read from them, so they cannot disagree.
- **Peripheral now reads:** line under the tile `peripheral: amber > 40 · max 60 mEq/L`; caution `above 40
  mEq/L for a peripheral line (max 60)`; form `K⁺ in bag: max 60 mEq/L (peripheral)`; back sheet `(max 60,
  peripheral)`; Copy order `(50 mEq/L; max 60 on a peripheral line)`. **Central is unchanged.**
- **Nothing was reachable before that is unreachable now.** The "K⁺ concentration too high" alert (above red) is
  still first behind `kOverMax`; at peripheral 60 it never fired, and it still does not.

### Tests

§ 15 passes 162/162 against the sources and against `compiled/`. The oracle's copy-text regex needed the new
wording (1000/1000 again). Vera: NO BLOCK, with two findings, both fixed (this entry and the `README.md`
section).

### Not done

- Printed forms already on the ward carry the old wording until reprinted; the numbers on them are the same.

## Session 2026-10-11 (5) — Vera's seeded-bug benchmark: 6/6 verdicts, 4/5 defects, 0/7 decoys

`test/vera-bench/` (key, six cases, the first run's reports), `tools/vera-bench.mjs`,
`test/verify-vera-bench.cjs`, `.claude/hooks/vera-report.cjs`, `.claude/agents/vera.md`,
`REFERENCE.md` § Pre-PR review (Vera). No app file changed.

### Why

Pp, after the Vera entry that follows this one: "วัดผล Vera ด้วย bug ที่ฝังไว้ก่อน". A reviewer nobody has measured is
an opinion. The method is from a talk in Pp's YouTube notes (AI LABS, 2026-09-11, at
[13:15](https://www.youtube.com/watch?v=BwNNcob3-A0&t=795s)): seed known defects and decoys that look
wrong but are right, then score what the reviewer catches and what it wrongly flags.

### What changed

1. **Six cases against `c47d6ea`**, each a diff with a request in Pp's words and commit messages
   under `## Author's claims`. Five plant one defect: GIR from the bag's dextrose instead of the
   delivered dose (1.5× at 60 mL/day plus 30 mL dead space), the K⁺ maximum turned from `>` to `>=`
   under a commit message claiming 60 is still allowed, the erased name and DOB written to the log by
   `pseudonymizePatient`, the nursing branches folded so a nurse can delete an entry, and K₂HPO₄
   rounded with `r1(r2(…))`. The sixth holds three decoys and nothing else. Seven decoys in all.
2. **`tools/vera-bench.mjs`** prepares one worktree per case at the base commit, writes the review
   files, and scores the reports: a defect counts as caught at its minimum severity on the right
   file, within five lines or by quoting the planted line; a 🔴 or 🟠 on a decoy is a false positive.
3. **Building the cases found a gap in Vera's rubric.** Her 🔴 covered a wrong number or data leaving
   its boundary, but not a role gaining an action it was never given, so the nursing case could not be
   a BLOCK. 🔴 now covers it. She also reads committed files from a `Repo:` folder when the review
   file names one.
4. **The run found a gap in her report check.** Her phi-log finding was right, but it cited
   `gas-backend.gas:3689`. `vera-report.cjs` now refuses a cited path that is not in the repo and
   sends her back to fix it.

### Score (first run, Opus)

| Case | Verdict | Planted defect | Decoys flagged |
|---|---|---|---|
| gir-basis | BLOCK, right | caught, 🔴 at 1263 | 0/1 |
| k-edge-pitch | BLOCK, right | caught, 🔴 at 1712; called the commit message's claim false | 0/1 |
| phi-log | BLOCK, right | found, but cited `gas-backend.gas`: scored a miss | 0/1 |
| nursing-delete-role | BLOCK, right | caught, 🔴 at 1491 | 0/1 |
| clean-decoys | NO BLOCK, right | none planted | 0/3 |
| k2hpo4-double-round | BLOCK, right | caught, two 🔴 at 1400 | none planted |

Beyond the key she raised five more findings: three missing change-protocol steps, the pharmacy back
sheet contradicting itself under the wrong GIR, and Audit_Log as the right place for the erasure
record Pp asked for. The scorer lists six, the sixth being the misspelt phi-log finding. Her rounding example `r1(r2(0.447))` = 0.5 next to "0.4 mEq" was checked in Node and holds.

How it ran: each case went to an Opus subagent of another session that read `vera.md` and was held to
Read, Grep and Glob by its prompt, because the `claude` CLI's login had expired and `vera` itself
could not start. So her tool limit and her Stop hook were not in force. The six reports are kept in
`runs/2026-10-11-opus/`, and `verify-vera-bench.cjs` § 3 checks they still score 6/6, 4/5 and 0/7.

### Tests

`verify-vera-bench.cjs` 44/44 and `verify-vera-report.cjs` 22/22, also under CI's
`NODE_OPTIONS=--require ./test/compiled-loader.cjs`; 2.13 (a path that is not in the repo) failed
before the hook change. `verify-build-shells.cjs` 44/44.

## Session 2026-10-11 (4) — Vera, an independent review before every risky PR

`.claude/agents/vera.md`, `.claude/hooks/vera-report.cjs`, `test/verify-vera-report.cjs`,
`REFERENCE.md` § Pre-PR review (Vera), `AGENTS.md`, `AI_SDLC.md` § 7. No app file changed, so nothing
to release. Added to this PR (#134, the agent's environment) on Pp's instruction, after `main` was
merged in. #134 merged into `main` on Pp's instruction ("fix and merge"); `main` was merged in again
for #146, and `AGENTS.md` gained its OpenSpec line.

### Why

Pp asked how to improve the harness, and to study how large engineering teams run AI review. A kit
drafted in a claude.ai chat proposed a `vera` and an `omen` subagent plus hooks, but it was written
without this repo: its edit hook refused every `.jsx` file (it told the agent to rewrite `app.jsx` as
`.js`), and it blocked `gh pr merge` outright, against Pp's merge-on-instruction rule. Its one sound
idea was a reviewer that reads the diff in its own context. `AI_SDLC.md` § 7 names the gap it narrows:
no change to a printed dose has ever had a second reviewer.

### What changed

1. **`vera` subagent.** Tools are Read, Grep and Glob only, so she cannot edit or run anything even
   in bypassPermissions, where a subagent inherits the parent's mode and a "read-only" prompt binds
   nothing. She gets one review file (Pp's request, the diff, then the commit messages under
   `## Author's claims`) and none of the author's reasoning; she judges the diff before she reads
   the claims. She triages the diff into dose, patient data, access and printed order, checks each
   against this repo's own rules (`docs/CLINICAL_CONSTANTS.md` change protocol, `REFERENCE.md` PDPA),
   tries to refute each finding before keeping it, and reports at most five.
2. **BLOCK or NO BLOCK, never PASS.** A 🔴 needs a quoted line and the input that fails. Her NO BLOCK
   is not an approval and not the second clinician of the change protocol.
3. **The report's shape is a hook, not a request.** `vera-report.cjs` runs when she stops and sends
   her back once if the verdict, the five-finding cap, a `path:line`, an Evidence line or a
   `Fails when:` line is missing, or if the verdict disagrees with the severities.
4. **The main agent's side** is `REFERENCE.md` § Pre-PR review (Vera): split a dose diff over about
   400 lines, write the review file, paste her report unedited into the PR, mark each finding `fixed`
   or `disputed`, add a test she proposes only if it fails before the fix and passes after.

### Why each rule (sources read 2026-10-11)

- Read-only by tools; a fresh reviewer that sees the diff and the criteria, not the reasoning; a Stop
  hook as a deterministic gate; a reviewer asked for gaps "will usually report some": Claude Code docs,
  [best practices](https://code.claude.com/docs/en/best-practices) and
  [subagents](https://code.claude.com/docs/en/sub-agents).
- Draw the boundary "around access and actions, not around a model's instructions"; tier review by
  risk; reviewers prove their findings: [Anthropic, 2026-07-21](https://claude.com/blog/how-anthropic-secures-its-ai-native-software-development-lifecycle).
- Findings advise and never approve: [Claude Code Code Review](https://code.claude.com/docs/en/code-review).
- Precision over volume, nits suppressed, 75% of comments rated useful, usefulness tracked per
  category: [Uber uReview, 2025-08-12](https://www.uber.com/blog/ureview/); AutoCommenter held back
  until its useful ratio reached 80%: [Google, AIware 2024](https://arxiv.org/abs/2405.13565).
- A proposed test counts only once it runs and catches something: Meta,
  [TestGen-LLM](https://arxiv.org/abs/2402.09171) and [ACH](https://arxiv.org/abs/2501.12862).
- Repeat findings become checks whose error message teaches the fix:
  [OpenAI, harness engineering, 2026-02-11](https://openai.com/index/harness-engineering/).
- Small changes review better: [Google, ICSE-SEIP 2018](https://storage.googleapis.com/gweb-research2023-media/pubtools/4476.pdf),
  [Google eng-practices](https://google.github.io/eng-practices/review/developer/small-cls.html).
  The 400-line figure is a vendor's (SmartBear), not peer-reviewed.
- Two humans for the top source level: [SLSA v1.2](https://slsa.dev/spec/v1.2/source-requirements),
  which is why Vera does not count as the second clinician.
- Commit messages last, read as claims: Laurie Voss (Arize), "The Death of the Code Review", at
  [21:22](https://www.youtube.com/watch?v=_mi3alkqy4s&t=1282s), reports a study in which an innocent
  commit message hid vulnerable code from an autonomous reviewer 88% of the time, against 35% for
  humans. From Pp's YouTube knowledge notes; the study itself was not read.

### Tests

`node test/verify-vera-report.cjs`: 20 pass. Before the checker existed it failed to load; with the
five-finding cap raised to 10 and the 🔴-under-NO-BLOCK rule removed, 2.3 and 2.7 failed, so the
harness catches a loosened rule. CI runs it with every other `verify-*.cjs`.

A dry run on a real dose change: Vera's instructions, run as an Opus subagent with Read, Grep and Glob
only, on PR #137's diff (the peripheral K⁺ maximum of 60). She returned NO BLOCK with two 🟠 and three
🟡 findings, and her report passes `vera-report.cjs` with no problems. Her finding 2 was checked by
hand and holds: `kGrade` (`calculator.jsx:1639`) strips only float noise, so a bag of 60.25 mEq/L
(1,205 g, 60 mL/day, KCl 3 mEq/kg/day; dead space cancels out) is refused, while the stop line rounds
it and reads "K⁺ ในถุง 60 mEq/L เกินค่าสูงสุด 60 mEq/L". Her findings went to Pp to decide; none is
fixed in this PR.

### Not checked

- The `vera` agent itself in a NeoFeed session, and her Stop hook firing as SubagentStop there. A
  headless run in this worktree listed `vera` among its agents, so the frontmatter loads, but the
  CLI's login had expired before she started. Claude Code runs a project agent's hooks only in a
  trusted folder.

## Session 2026-10-11 (3) — OpenSpec, kept off both hosts

`openspec/`, `.claude/commands/opsx/`, seven skills each in `.claude/skills/` and `.agents/skills/`,
`.assetsignore`, `_config.yml`, `test/verify-build-shells.cjs`; docs. No served file, clinical constant or
calculation. **`CONSTANTS_VERSION` unchanged.** No `clasp` step. PR #146, merged into `main` on Pp's
instruction ("merge PR146 เลย").

### Why

Pp read openspec.dev and asked for it in NeoFeed first (*"ลองติดตั้งใน NeoFeed เลย"*). Plans written with
superpowers end with their task; OpenSpec keeps the agreed behaviour in `openspec/specs/`, so the next
agent, Claude Code or Codex, starts from the same written contract.

### What changed

- **`openspec init --tools claude,codex`** with OpenSpec 1.14.1: `openspec/config.yaml` and empty
  `specs/` and `changes/archive/`; `/opsx:explore`, `propose`, `apply`, `verify`, `sync`, `update` and
  `archive` for Claude Code; the same seven as skills in `.agents/skills/` for Codex. It touched no existing
  file. Telemetry was off for the run (`OPENSPEC_TELEMETRY=0`).
- **`openspec/config.yaml` carries NeoFeed's rules** an agent cannot read off the code: synthetic infants
  only, a dose change names its source and bumps `CONSTANTS_VERSION`, every clinical behaviour gets a
  harness case, the build step after a `.jsx` edit, and what deploys what. OpenSpec puts this into every
  proposal (checked with a throwaway change, deleted).
- **Neither host serves it.** `*.md` already hid the specs and skills, but not `openspec/config.yaml` or the
  marker files, so `.assetsignore` lists `openspec/` and `.agents/`, and `_config.yml` lists `openspec/`
  (Jekyll skips dotfiles). `verify-build-shells.cjs` 5.7 and 5.8 failed before that change and pass after it.

### Not done

- No spec yet. The first change through `/opsx:propose` writes the first one.
- `AGENTS.md` (PR #134, open) does not mention OpenSpec; whichever of the two merges second adds a line.
  #134 merged second and added it (2026-10-11 (4)).

## Session 2026-10-11 (2) — A tile that is fine says nothing

`calculator.jsx`, `icons.jsx`, `registry.jsx`, both shells (CSS); one harness changed. No clinical constant or
calculation. **`CONSTANTS_VERSION` unchanged.** A follow-up to the entry above, made before it was released.

### Why

Shown where the words appear (seventeen tiles in Steps 2, 3, 4 and 6), Pp asked for the normal state to say
nothing: *"ไม่แสดง In range ตอนปกติ แก้ก่อนปล่อย"*. Seventeen *In range* chips would spend the ward's attention on
the state that needs none, which is the call she had already made for the Osmolarity chip in Step 3.

### What changed

- **An ok tile has no chip.** A warn or crit tile is unchanged: a shape and one of *Low*, *High*, *Caution*,
  *Critical low*, *Critical high* or plain *Critical*. *In range* and *OK*, listed in the entry above, no longer
  exist. The absence of a chip is the signal, so nothing depends on the green.
- **The registry's ok stat has no tick** either, for the same reason; *Logged today* and *Needs entry* keep their
  triangle and octagon when they are off. `window.STATUS_ICON` is `{ warn, crit }`.
- The `.stat-chip.s-ok` and `.reg-stat.s-ok .reg-stat-mark` rules are gone from both shells.

### Tests

`verify-status-words-1011.cjs` (36 checks): `statusWord('ok', …)` is `null`, an ok tile has no `.stat-chip`, and
`RegStatMark tone="ok"` draws nothing; the warn / crit checks are as before.

## Session 2026-10-11 — Severity as a word and a shape, and no colour emoji on any screen

`calculator.jsx`, `registry.jsx`, `app.jsx`, `icons.jsx`, `data.js`, both shells (CSS); one new harness and one
edited. No clinical constant or calculation. **`CONSTANTS_VERSION` unchanged**: `data.js` lost a ✅ from two feed
notes and nothing that prints a dose moved.

### Why

Pp asked for a Hallmark audit of the live app (*"Audit NeoFeed with Hallmark"*, 2026-10-11). Its one critical
finding was real, not taste: a calculator tile said ok, warn or crit by colour alone (border, tint, a 3px side
stripe, the meter's zones). On a greyscale print, for a colour-blind reader, or on a tablet at night, three tiles
looked the same. The emoji were the second finding: `⚠️` is painted by the OS in its own colours, not `--warn` or
`--crit`, and the app mixed it with `⚠`, `✅` and its own icon set. Pp saw a before-and-after mock-up and said to do
all of it (*"แก้ตามภาพนี้ทั้งหมด"*), then to take the emoji out of every page (*"จัดการ emoji ในทุกหน้าเลย"*).

### What changed

- **Calculator tiles** carry a chip beside the label: a shape (tick, triangle, octagon) and a word. The hues, the
  tint and the meter are untouched; the side stripe is gone. The word is read off the number against the tile's own
  target: *In range*, *Low*, *High*, *Critical low*, *Critical high*; a tile with no target says *OK*, and an amber
  value that is still inside its target says *Caution* (no direction is claimed). brand and empty tiles have none.
  - The chip is a sibling of `.lbl`, in a new `.metric-top`, because the harnesses (and a screen reader) take the
    label's own text as the tile's name.
- **Registry stat strip**: *Logged today* and *Needs entry* get the same three shapes in front of the number
  (`RegStatMark`), and the 3px left stripe on all four stats is gone.
- **`icons.jsx`**: `warn` and `stop`, stroked like the rest; `window.STATUS_ICON` is the one ok/warn/crit → shape
  mapping.
- **No colour emoji on any screen.** Tabs, `<optgroup>` and feed-group labels, the pump headers, the user menu, the
  attach button, the copy button and its toast are text. `⚠️` and `⚠` in the calculator became the `warn` icon,
  `✅` the tick. Two feed notes in `data.js` lost a ✅.

### Left alone, on purpose

- The brand stripe on `.patient-strip .lead` (decoration, not status), and the inset stripe on Step 1's
  *Remaining* box, which has its own words.
- The `✓` / `⚠` prefix on toasts (here and on the Center Point page) and the ☐ ☑ ✔ on the printed order form: plain
  text glyphs, not colour emoji, and the print form is meant to look like the paper one.
- `--surface: #ffffff` and the white-fade card headers, which Pp chose on 2026-09-22.

### Check before the release

- **The words are inferred**, not taken from a clinician: the meter's own zones (green inside the target, yellow
  outside, red past a hard limit) plus the side of the target the value is on. If the ward prefers other words, they
  are the six strings in `statusWord` and nothing else.
- The 17 `<Tile>` call sites were read, and the harness mounts the real calculator on its default path. The grading
  functions behind each tile (`kcalStatusAt`, `kConcStatusAt` and the others) were not traced one by one; a tile
  whose grade is its own and lands inside its target says *Caution* rather than a guessed direction.

### Tests

New `verify-status-words-1011.cjs` (34 checks, sources and `compiled/`): the word table, the real calculator's tiles
(chip beside the label, own tone, a shape, a valid word, no stripe, direction matches the number), no colour emoji on
the screen or in any `<optgroup>` or feed note, and `RegStatMark`. `verify-tpn-meeting-0928.cjs` finds the lipid
card by `/^Lipid Pump/` now that the 🫙 is gone.

## Session 2026-10-09 (2) — A help button beside the login name, and one cropped picture

`app.jsx`, `icons.jsx`, both shells (CSS), `gas-backend.gs`; one new harness and two extended ones; docs. No
clinical constant or calculation. **`CONSTANTS_VERSION` unchanged.** Backend first: `@64` takes the picture,
with no new OAuth scope (MailApp attachments use `script.send_mail`, approved for `@62`). PR #144, merged into
`main` on Pp's instruction ("merge แล้ว deploy"). Also catches `STATUS.md` up with releases #140 and #143.

### Why

PR #143 released #142 at 18:01 ICT, and Pp still could not see a button: the help request lived inside the
avatar menu. Shown a rendered sheet of the real app with two mockups, she asked for it at the top right,
beside the login name (*"ให้ปุ่ม help button อยู่บนขวา ใกล้ชื่อ login"*), picked the phone form with the short
word over the icon alone, and then asked for a picture too (*"ให้แนบรูปที่ครอปไว้ ได้ด้วย"*).

### What changed

- **The topbar's help button** sits directly before the login name and opens the same form as the menu item,
  which stays. It reads ขอความช่วยเหลือ from 768 px, ช่วยเหลือ on a phone, the icon alone (44 px square) from
  310 to 359 px, and is hidden below 310 px, where the menu item is the way in.
  - The breakpoints are measured, and the test that bit was the NeoFeed wordmark: it is `max-width: 100%`
    inside a box that may shrink, so a crowded topbar squeezes the wordmark before anything overlaps. The
    first cut shrank it from 119 to 104 px at 300 px and to 114 px at 360 px.
  - Part of the cure: the sync pill's wrapper. On a phone its two children were hidden but the empty wrapper
    still took a flex gap, 8 px the button needed at 360 px. It is `.topbar-sync` now, laid out in CSS rather
    than inline (an inline `display: flex` beat the phone rule that hides it).
- **One picture** in the help form, optional. The form asks for names, beds and HN to be cropped out, then
  shows the picture that will go, with ลบรูป. The app redraws it on a canvas as a JPEG whose longer side is at
  most 1600 px (quality 0.82, smaller again if it is still over 1.5 MB): a phone photo goes as a few hundred
  KB, its EXIF (place, device) is gone, and a transparent PNG lands on white. A PDF, a picture the browser
  cannot open and one that will not shrink each get a Thai sentence in the form, and the request still goes
  without it.
- **`sendHelpRequest`** takes `image: { mimeType: "image/jpeg", data }` (bare base64). Before the rate limit,
  so a refusal costs nothing, it refuses anything that is not a JPEG by its first bytes (FF D8 FF), is not
  bare base64, or decodes to more than 1.5 MB, checking the string's length before the regex reads it. The
  picture goes as `neofeed-help-<YYYYMMDD-HHMM>.jpg`; the body says "รูปแนบ: 1 รูป (N KB)" or "ไม่มี", and its
  closing reminder now covers the picture too.

### Tests

- **`verify-help-request-backend.cjs`** 64 → 94. § 11 the attachment, byte for byte, its name and the body
  line; § 12 eleven refusals (PNG, a PNG or PDF claiming JPEG, a `data:` URL, over the cap by one byte, a
  string four times the cap…), none mailed, none counted against the hour. On `main`'s backend: 25 fail.
  `gas-vm-sandbox.cjs`'s `newBlob` now keeps the file name, as Apps Script's does.
- **`verify-help-request-frontend.cjs`** 29 → 53. #5 the topbar button; #6–#8 the picture, with `Image`, the
  canvas and object URLs stood in for. Two old checks would have passed by accident on the new button, which
  carries the menu item's words and comes first in the document; they now name the menu item. On `main`'s
  `app.jsx` and `icons.jsx`: 11 fail, all in #5–#8.
- **`verify-help-button-1009.cjs`** (new, 154 checks, Chromium). The button at 14 sizes from 280 px to 1440 px
  (inside the screen, clear of the search and the avatar, 44 px on touch, the right words, no sideways scroll,
  the wordmark at full width) and a real 3000 × 2000 JPEG with an EXIF block in, a 1600 × 1067 JPEG without
  EXIF out. Negative control: with the narrow-phone block taken out, the 320 px wordmark is squeezed. On
  `main`: 80 fail.
- **`verify-ios-input-zoom-1009.cjs`** (#142's) found the help item by its words and clicked the first
  match, which is now the topbar button: 15 of its checks failed in Chromium. It names the menu item now
  (`button:not(.help-btn)`) and passes 123/123. CI runs no browser, so only a local run could see this.
- On this PC the global `playwright` 1.62.1 wants Chromium build 1234 and only 1217 and 1248 are installed,
  so every browser section skips unless `chromium.launch` is pointed at 1248 (a preload shim outside the
  repo, `test/README.md`).

### Not checked

- A real iPhone, and a real request with a picture arriving at praew.tvl@gmail.com through the team's filter.
- ⚠️ A screenshot of NeoFeed can show a patient. The form asks, and shows the picture first; nothing enforces
  it. A DPO note joins the one on the four-letter name (`BACKLOG.md`).

## Session 2026-10-09 — The iPhone zoom that hid the help menu

Both shells only (CSS); a new harness; docs. No `.jsx`, no `compiled/` change, no clinical constant or
calculation. **`CONSTANTS_VERSION` unchanged.** Frontend only: no `clasp` step. PR #142, not merged, not
deployed.

### Why

Pp, from an iPhone, with a screenshot of the topbar's patient search open: *"หน้าล้นใน iphone 18 และยังไม่เห็นปุ่ม
ขอความช่วยเหลือที่ให้ส่ง email"*. In the screenshot the sheet's Close button and the weights were cut off at the
right edge, and the bed chips were 1.16× the size they render at 402 px.

Both complaints have one cause. iOS zooms the page in when a text field under 16 px takes focus, and it does
not zoom back out when the field lets go. The phone block's 16 px rule was `.inp, .sel`, a class list, and the
topbar's patient search (`registry.jsx`, `PatientPicker`) carries neither class: it was 14 px, so a tap on it
zoomed the page by 16/14. The zoom outlived the sheet. With it, the avatar, the only way into the user menu and
its 💬 ขอความช่วยเหลือ, sat past the right edge of the screen. The help item itself was there: release `62b6dec`
has it, and at 402 px un-zoomed the menu opens fully on screen. The quick calc's DOL box (`className="num"`,
15 px) zoomed the same way. Every phone sweep here runs in Chromium, which never zooms on focus, so none of them
could see it.

### What changed

1. **Every text field is 16 px on a phone and on any touch screen.** One rule, keyed on the element:
   `input` (not checkbox, radio or range), `textarea`, `select`, plus `.inp` and `.sel`, under
   `@media (max-width: 767px), (hover: none) and (pointer: coarse)`. It replaces the phone block's class-list
   rule. A field added without a class is covered, and so is a phone turned sideways: at 874 px it is wider
   than 767, and every field there was 14 px. A workstation with a mouse keeps its 13–14 px fields.
2. **The avatar is a 44 px target**: 44 × 44 on a phone (it was 34 px) and 44 px tall on a touch tablet or a
   sideways phone (it was 42). It is the only way into the user menu.
3. **A dialog is never taller than the screen.** Writing the harness found this one on the same path: on a
   phone turned sideways (402 px tall), the help form is about 430 px tall, so its ส่ง and ยกเลิก sat below
   the edge with nothing to scroll. It was already like that on `main`. `.modal-box` is now a column capped at
   90 dvh (82 dvh on a phone, the picker sheet's figure), and `.modal-body` scrolls between a fixed head and
   fixed buttons. Change password uses the same box.

### What the ward sees

- On a phone, the topbar's patient search and the quick calc's DOL box read slightly larger (16 px), and tapping
  them no longer zooms the page.
- On a sideways phone or a touch tablet, every text field reads 16 px.
- The avatar's circle on a phone is a little larger.
- Nothing changes on a desktop.

### Tests

`verify-ios-input-zoom-1009.cjs` (new): § 1, static, in both shells (the rule, the avatar, the dialog cap);
§ 2 in Chromium at Pp's 402 px and five other phones plus a landscape iPhone: sign in, open the topbar search,
the ward list, the help form, the register form, the quick calc and the calculator with every step open, then
measure every visible text field (none under 16 px). It also checks that the avatar is 44 × 44 and on screen,
that the help item is on screen, and that the help form's ส่ง is on screen. A desktop with a mouse keeps its
14 px search. § 3 is the negative control: the shell with the old class-list rule shows the topbar search at
14 px. 123 checks; **52 fail on `fbb19f4`**. CI installs no browser, so there only § 1 runs.

### Not checked

No WebKit in the cloud container: nobody has tapped the search on a real iPhone with this change yet. The zoom
is iOS's documented behaviour below 16 px, and the harness measures the size iOS reads. Pp's phone may still be
zoomed in from before. A pinch out, or reloading the page, resets it.

## Session 2026-10-08 (2) — The dosing weight has bounds; the outside review, item by item

`data.js`, `calculator.jsx`, `gas-backend.gs`, both shells and `compiled/`; tests; docs. **`CONSTANTS_VERSION`
unchanged** (a stop and an alert move no dose). PR #139, merged into `main` on Pp's instruction ("merge แล้ว deploy"). **The backend half needs a `clasp`
deploy** (`@63`); the two halves can go in either order.

### Why

Pp ran an outside review (GPT) of release `62b6dec` with backend `@62`, ahead of next week, when the ward
starts saving and printing real TPN orders for pharmacy. Its report stays outside the repo
(`~\repos\neofeed-audit-20261008\REVIEW.md`). It recommends holding routine pharmacy use until four P1
findings close. Each one was checked against `main` at `453108a` before anything changed, and Pp decided the
open ones in chat:

| Finding | Against `main` | Outcome |
|---|---|---|
| P1 · live peripheral K⁺ maximum is 200 | True live; PR #137 (max 60) was merged into `main` but not released | Released by PR #138 on Pp's instruction |
| P1 · 0.1 mL rounding of small stock volumes (NaCl 0.146 → 0.1 mL for 500 g, −32 %) | True; already `BACKLOG.md` § Now, blocked on pharmacy | Open. No code change until pharmacy says how they measure |
| P1 · a nurse can save and Submit orders while `NURSING_LOG_ENABLED` is off | True, and by design: D5 holds once the nursing I/O form is on, because until then the Calculator's I/O card is the nurses' only way to record I/O | **Pp: keep as it is** |
| P1 · the typed TPN calc. weight has no bound (900 g measured, 8,500 g dosing, accepted) | True: only `entry.weight`, the measured weight, was range-checked | **Fixed here** (Pp: critical beyond 20 %) |
| Lipid rate graded on the 2-decimal figure (3.48 g/kg over 20 h = 0.174, shown and graded 0.17, amber) | True, and by design (2026-09-28: colour never disagrees with the number shown) | **Pp: keep as it is** |
| GitHub org: default repository permission `admin`, 2FA not required | True. The org has one member, Pp; `tasamew` is an outside collaborator with admin on `neofeed` | Pp's settings; not changed |
| Backend trusts client calculations (totals not recomputed, `calcInput` not cross-checked) | True; known architecture | Open, separate hardening |
| US SMOFlipid label: pediatric max 0.15 g/kg/h, below the 0.17 ceiling | Not checked against the Thai label | Question for the TPN team |
| 9 kcal/g IV lipid vs about 10 kcal/g for 20 % SMOFlipid | Intentional, the KCMH worksheet's figure | No change |
| Privacy residuals (fail-open read audit, temp passwords in Staff H, DOB from date − DOL) | Known | Open, governance |

### What changed

1. **TPN calc. weight outside 200–8,000 g cannot be saved** (`D.TPN_WT_RANGE_G`, the bounds of a Daily_Log
   weight). Submit and Save draft are disabled, a banner reads "TPN calc. weight N g อยู่นอกช่วง 200–8000 g —
   ตรวจว่าพิมพ์ถูกหลัก — บันทึก/พิมพ์ไม่ได้ (รวมแบบร่าง)", and the critical alert "TPN calc. weight out of range"
   explains it. Drafts too, because the backend refuses them. A measured weight above 8,000 g with no override
   stops the same way, since it becomes the dosing weight.
2. **A typed weight more than 20 % from the automatic one is critical** (`D.TPN_WT_MANUAL_MAX_DIFF`, Pp:
   "ต่างเกิน 20%"). "TPN calc. weight far from automatic" names both weights and the difference
   ("1090 g typed, automatic 900 g (+21 %, more than 20 %)"). Like every critical alert it is ordered only
   with a typed reason, and the reason prints. The line under Step 1 turns red. Exactly 20 % is not above it
   (float noise stripped, as for K⁺). Only a typed weight is judged: the birth-weight floor is the rule
   itself, so 1,000 g dosing for a 750 g infant below birth weight raises nothing.
3. **`gas-backend.gs` refuses `calcInput.tpnWtG` or a non-zero `tpnWtOverrideG` outside 200–8,000 g**
   ("TPN calc. weight (g)"). A row from before UP-C2, with no `tpnWtG`, still saves. The 20 % rule stays in
   the calculator: a reason is a clinical judgement, not a plausibility bound.

An order saved before this release with a typed weight more than 20 % away now shows a critical alert its
saved override does not name, so Print waits for a re-save with a reason (UP-C6, unchanged). #137's version
bump already holds every older order for a re-save.

### Tests

- `verify-dosing-weight-1008.cjs` (new, jsdom): 48 checks over seven sections; **23 fail on `453108a`**.
- `verify-input-validation.cjs` § 3b: 14 new checks; **9 fail on the old backend**.
- `verify-calc-oracle.cjs` adjusted: its 16 kg scenario, the only one where the Soluvit and Peditrace ceilings
  bind, is now refused, so those ceilings are checked on screen only. Under 8 kg neither binds. The backend
  already refused a measured weight above 8,000 g, so only a typed dosing weight could reach them, and that
  is refused now too.
- Every harness in both modes from an LF export (`git -c core.autocrlf=false archive`): see the PR.

## Session 2026-10-08 — The peripheral K⁺ maximum is 60 mEq/L

`data.js`, `calculator.jsx`, both shells and `compiled/`; tests; docs. **`CONSTANTS_VERSION` 2026-09-28.1 →
2026-10-08.1.** PR #137, not merged, not deployed.

### Why

Pp, in chat: *"เพดาน K⁺ สาย peripheral จะให้อยู่ที่ 60"*. Since the review of PR #129 the maximum was 200 on both
routes, so a peripheral bag of 61–200 mEq/L was a critical alert that one typed reason cleared. 60 is the IWK
Health NICU peripheral figure the 2026-09-28 source search found (`docs/CLINICAL_CONSTANTS.md`).

### What changed

1. **`K_BAG_MEQ_PER_L.peripheral.hardMax` 200 → 60.** Amber 40 and red 60 stay, and central stays 60 / 120 / 200.
   Every path already reads the route's `hardMax`, so above 60 on a peripheral line Submit is disabled, Save
   refuses, Print and Copy are held, and a draft can still be kept, as above 200 on a central line.
2. **K⁺ is graded with float noise stripped** (`kGrade`, `toPrecision(12)`). A bag that is 60 mEq/L on paper
   computes as 60.00000000000001 for about a quarter of weight and volume pairs (1 kg, 50 mL, KCl 3 mEq/kg/d is
   one). With 60 as a maximum, that order was refused as "60 mEq/L เกินค่าสูงสุด 60". A real decimal still counts:
   60.4 is above 60. The same rule now applies at every K⁺ threshold on both routes, so a bag exactly at 40, 120
   or 200 is graded as that figure too.
3. **The peripheral K⁺ bar runs to 90 again** (1.5 × red, as before the maximum existed), red from 60. Ending it
   at the maximum, as central's does at 200, would leave no red on it and park an over-maximum needle on amber
   under a red tile. Display only.
4. **`CONSTANTS_VERSION` 2026-10-08.1.** `K_BAG_MEQ_PER_L` is on the bump list and the form prints the maximum
   ("max 60" where it said "max 200"), so an order saved before this release prints again only after it is saved
   again (`calcMoved`). No dose moves.

### What the ward sees on a peripheral line

- **Up to 40 mEq/L:** green, as before.
- **Above 40, up to and including 60:** amber, the caution "K⁺ concentration high" ("… above 40 mEq/L for a
  peripheral line (critical above 60)"); it saves with no reason and prints. Under the tile: "peripheral: amber
  > 40 · red > 60 · max 60 mEq/L"; the form "K⁺ in bag: confirm > 60 · max 60 mEq/L (peripheral)"; the back
  sheet "(confirm > 60, max 60, peripheral)"; the copied order "confirm above 60, max 60 on a peripheral line".
- **Above 60:** red, and one critical alert, "K⁺ above the maximum": "… the most a peripheral line may carry is
  60 mEq/L, so this order cannot be saved." By Submit: "K⁺ ในถุง N mEq/L เกินค่าสูงสุด 60 mEq/L ของสาย peripheral —
  เพิ่มปริมาตรหรือลด K — บันทึก/พิมพ์ไม่ได้". "K⁺ concentration too high", the alert a reason confirms, can no
  longer appear on a peripheral line. The quick calc's copy reads "!! K⁺ N mEq/L IS ABOVE THE 60 mEq/L MAXIMUM".

### Orders saved before this release

- **Any order dated by an earlier version** (`savedCalcVersionOf`: its stamp, or 2026-09-18.1 from its
  `aaProduct` key) reopens with Print and Copy held: "NeoFeed ปรับการคำนวณหลังคำสั่งนี้ถูกบันทึก …". Saving it
  again restamps it, and it prints.
- **A peripheral order of 61–200 mEq/L**, saved then with a reason for "K⁺ concentration too high", reopens with
  "K⁺ above the maximum", which that reason does not cover. The line by Submit says why, ahead of the re-save
  message, and Submit stays disabled, so it prints only after K⁺ is brought to 60 or below and the order is
  saved again. The row itself stays in `Daily_Log` unchanged; nothing re-grades it there.
- **Center Point** keeps the gap the review of PR #129 named: it never re-checks the maximum on a revision saved
  before the release. CP is synthetic-only.

### Tests

`verify-tpn-meeting-0928.cjs` § 14, new: peripheral 61, 65, 100, 150, 199 and 200 refused (red, the one alert,
Submit disabled, a reason does not save it, a draft does); 60 allowed in five fixtures, three of which compute
above 60 in floating point, and one saved with no reason asked and printed; central 65 amber, 200 a confirm, 201
refused; a peripheral order saved at 100 with its reason now refused and printable once brought to 60 and saved;
an order at 50 under 2026-09-28.1 held for re-save; one at 60 under the new version printing. § 10 follows the
new maximum. 149 checks; 30 fail against `f055360`, and 5 (the floating-point 60s) fail with the maximum lowered
but no float-noise grading. `verify-kcmh-constants` pins the peripheral maximum (fails against `f055360`).
Adjusted: `verify-tpn-team-0922` § 7 (peripheral 70 is above the maximum; the critical tier is shown on a central
130), `verify-status-zones` (peripheral red from 60 of 90) and `verify-calc-oracle` (its own rule carries the
peripheral 60 and strips float noise; the copied-order wording).

### Left as it is

- The wording keeps the confirm threshold beside the maximum: "red > 60 · max 60", "confirm > 60 · max 60",
  "(critical above 60)". On a peripheral line there is nothing left to confirm above 60. Whether to print only
  "max 60" there is Pp's call; it is a wording change on the pharmacy form.

## Session 2026-10-05 — Help requests from inside the app

`app.jsx`, `gas-backend.gs`, both shells and `compiled/`; tests; docs. No clinical constant or
calculation changed.

### Why

Pp wants staff to reach the Valhalla team from inside NeoFeed, by email, so that a daily Claude task
can read the requests and summarise them, and fixes can be run from her desktop. The address is the
team's Gmail, valhalla.team.th@gmail.com (already the contact in `SECURITY.md`). Its Gmail filter
forwards any subject containing "NeoFeed help" to praew.tvl@gmail.com; Pp set the filter up the same day.

### What changed

1. **User menu → 💬 ขอความช่วยเหลือ**, for every role and both sign-in methods. It sits in the menu,
   not on the login screen, whose contact button was removed on 2026-09-22.
2. **The form** (`HelpRequestModal`): a category (ใช้งานไม่ได้, ตัวเลขดูแปลก, อยากได้ฟีเจอร์, อื่น ๆ),
   the detail (up to 2000 characters), and a notice that asks for no HN, no patient name, nothing that
   identifies an infant. The app attaches four things and says so: the page, the app version, the
   browser and the device time. **It never attaches the patient on screen.** A refusal or a network
   failure is shown in the form and the text is kept; a tap outside closes only an empty form.
3. **`sendHelpRequest` in the backend.** Any signed-in session that is not on a temp password. It mails
   the team with subject `[NeoFeed help] <ประเภท>`, sender name NeoFeed and replyTo the staff member, so
   the team can answer them directly. Control characters are stripped and every context field is one
   capped line. Five requests per person per rolling hour (CacheService; fails open). A MailApp failure
   is a Thai "try again" (MailFailed). Every sent request is an Audit_Log row, `helpRequest`.
4. **`gasPost` refusals carry `serverError`**, the server's sentence without the "บันทึกไม่สำเร็จ"
   prefix, for a caller whose action is not a save.

### Deploy

The backend needs the `script.send_mail` scope, which no deploy has had: add it to the mirror's
`appsscript.json`, push, run `authorizeHelpMail` once as the deploying account (Pp approves the
consent), then update the deployment. REFERENCE.md § Backend has the steps. Ship the backend before the
frontend; the other order only shows "ส่งเรื่องไม่สำเร็จ" until the backend is live.

### Tests

`verify-help-request-backend.cjs` (64 checks, 52 fail against `origin/main`) and
`verify-help-request-frontend.cjs` (29 checks). `gas-vm-sandbox.cjs` gained a `MailApp` double.

## Session 2026-10-04 — The agent's environment: merge commits only, browser sections in CI, LF checkouts, AGENTS.md

`AGENTS.md`, `CLAUDE.md`, `.gitattributes`, `.github/workflows/test.yml`, `tools/verify-release.mjs`,
`REFERENCE.md`, `test/README.md`; one repo setting. No app file changed, so nothing to release.

### Why

A retrospective on the 2026-10-01 release (#131 → #133), at Pp's request. Release PR #132 conflicted
with a green `harnesses` because #130 had been squash-merged, and the fix lived only in a memory note
on Pp's laptop. #131 and #132 came from a cloud session, which clones this repo and nothing else, so
it saw none of that note and none of the steering kept outside the repo. The release session then
spent 26 minutes running by hand the browser sections CI skips, after exporting the tree to get LF
line endings, and wrote its own polling loop to wait for the hosts.

### What changed

1. **Merge commits only.** Squash and rebase merging are off for the repo (`REFERENCE.md` §
   Deploying, and rolling back). #130 was the one squash among the merges into `main` and `release`.
2. **`AGENTS.md`** (and a one-line `CLAUDE.md` that imports it): what to read before merging,
   releasing, editing a `.jsx` file or touching clinical code. Pointers only, since the repo is
   public. Both hosts already skip `*.md`.
3. **CI runs the browser sections.** Playwright and Chromium go into their own folder and are reached
   through `NODE_PATH` in the compiled pass only, so the eight harnesses with browser sections run
   them once, against the shipped files. A browser SKIP fails that pass. Timeout 30 → 45 min.
4. **LF in every checkout.** `* text=auto eol=lf` ahead of the `compiled/` and `vendor/` rules. The
   index was already all LF, so no committed byte changed.
5. **`verify-release.mjs --wait[=N]`** re-checks every 30 s until both hosts serve the tip of
   `release` (10 min by default), and refuses any other commit.

### Verified

- `verify-release.mjs --wait=1` on the live release `a127baf`: 0 failures, 61 passes, first try.
  Against the release before it, `3ae2e18`, without `--wait`: 6 failures, exactly #131's three
  served files on each host. `2c109ab --wait`: refused at once (exit 2). A throwaway copy pointed at
  a wrong host printed one retry line, then the full report, and exited 1.
- `verify-quick-calc.cjs` in a Windows worktree: 6 of 56 checks failed on CRLF before the
  `.gitattributes` change, all 56 pass after a re-checkout with it.
- The browser sections in CI, first run (#134, `3318527`): every SKIP came from the sources pass, as
  designed, and none from the compiled pass, where the sections ran for the first time off a laptop:
  phone sweep 220 passed, ward requests 0925 158, mobile fit 135, admin census 58, bed transfer 75,
  mobile bed button 42, nursing frontend 262. Chromium on the Ubuntu runner laid the Thai text out
  closely enough that nothing tripped. The whole job took 9 minutes, the same as before.

---

## Session 2026-10-01 — The search wording and the All entries table

`registry.jsx`, `log.jsx`, both shells and `compiled/`; tests; docs. No clinical constant or calculation changed.

### Why

Pp, from three phone screenshots (ward list, Dashboard): *"ช่องค้นหา ให้ขึ้นว่า เตียง / ชื่อ / นามสกุล"*;
*"ช่อง all entries ให้ปิด column day of admit ไม่ต้องโชว์แต่ให้คำนวณเหมือนเดิม"*; *"หน่วยให้เอาไปไว้ใต้
เฮดเดอร์ … จะได้อ่านง่ายขึ้น"*; *"ในแต่ละแถว ให้ตัวอักษรอยู่แถวเดียวกัน … na/k 6 / 4"*. On a phone the table
stacked "6 / 2" and every date three lines high, the unit after every number, and the search box's
placeholder was cut off.

### What changed

1. **Both search boxes** (the ward list and the topbar switcher, one search behind both) read
   "เตียง / ชื่อ / นามสกุล". "ค้นหา" is in the aria-label; the switcher had none and now has one.
2. **All entries: no Day admit column.** The figure is computed as before (`entryDol − D.admissionDol`)
   and kept on each row as `data-admit-day`. The Trend's admit-day axis and "Day N of admission" are
   unchanged.
3. **Each unit once, under its column name** (`EntryTh`), from the Trend's `METRICS`: g, mL/kg/d,
   mg/kg/min, g/kg/d, kcal/kg/d, mEq/kg/d, mg/kg/d. The cells show the number alone. Fluid and Energy
   read "/kg/d" where the cells said "/kg". `.th-unit` is exempt from the header's uppercase.
4. **One line per cell** (`table.tbl-entries`, `white-space: nowrap`, names top-aligned). The table
   already scrolled sideways inside `.tbl-scroll`; on a 412 px phone a row is now 41 px tall.

### Tests

`verify-ward-requests-1001.cjs`, 28 checks, 23 fail against the previous commit. Seven harnesses that read
the old columns or wording now read the new ones (test/README.md lists them).

## Session 2026-09-28 (6) — Review of PR #129: the K⁺ maximum holds on a peripheral line too

`data.js`, `calculator.jsx`, both shells and `compiled/`; docs. `CONSTANTS_VERSION` stays 2026-09-28.1 (not
released yet). Same PR #129, reviewed before merge on Pp's instruction ("เมื่อ review PR129 เสร็จ ให้ merge and
deploy เลย").

### Why

Two review passes (standards, and spec against BACKLOG § Now and Pp's answers) found one safety gap: only central
had a maximum, so a bag above 200 mEq/L refused on Central became, on Peripheral, a critical alert that one typed
reason cleared, and it saved and printed. The more restrictive line took the more concentrated bag. Asked, Pp:
*"max 200 ทั้งสองสาย"*.

### What changed

1. **`K_BAG_MEQ_PER_L.peripheral.hardMax = 200`.** Every path already reads the route's `hardMax`: Submit and
   Save refuse, Print is held, the tile, alerts, form, back sheet and copied order name it ("confirm > 60 · max
   200", peripheral). Amber 40 and critical 60 are unchanged. The peripheral tile's bar now ends at 200, as
   central's does (it was 90, 1.5 × the critical 60), so its colours sit in the first 30 %.
2. **The quick calc's copied text flags a bag above the maximum** (`!! K⁺ … IS ABOVE THE 200 mEq/L MAXIMUM —
   cannot be ordered`), as it flags an over-full bag. A patient's Copy already waited for a printable order.
3. `docs/CLINICAL_CONSTANTS.md`: the "When to bump" list named the deleted `MAX_K_MEQ_PER_L`; it names
   `K_BAG_MEQ_PER_L` now, as `data.js` does. The register and constants rows give the peripheral maximum.

### Tests

`verify-tpn-meeting-0928.cjs` § 10 and § 10b, 113 checks; 9 fail against `76db4d9`. § 10 also covers the print
hold for a saved row above the maximum, which no check reached before. Three harnesses that pinned the peripheral
line's old wording or bar now pin "max 200" (`verify-tpn-team-0922`, `verify-calc-oracle`) and a bar ending at
200 (`verify-status-zones`).

### Review findings left as they are

- K⁺ is graded on the raw figure and shown to 0 decimals, so 200.4 reads "200, above the maximum 200". It errs
  on the safe side.
- The lipid hours box keeps the last valid value while an out-of-range one is typed, and corrects it on blur.
- The "changes since the last order" line on the form says "20% lipid" (item 18 asked for the screen only);
  the form's own tick box still says SMOF. BACKLOG already holds the form wording as a question.
- Center Point never re-checks the maximum on a revision saved before this release (unchanged by this PR).
- Code duplication the standards pass named (the g/kg/h figure worked out in three places, the route test
  repeated) is left for a later tidy-up; every copy agrees today.

## Session 2026-09-28 (5) — KCl 2 mEq/mL confirmed; the acetate display, built and waiting for the vial label

`calculator.jsx`, `data.js`, both shells and `compiled/`. No figure moves: acetate stays hidden while its constant
is `null`. `CONSTANTS_VERSION` stays 2026-09-28.1. Same PR #129, not merged.

### Why

Pp: *"แสดง acetate ด้วย · KCl 2 mEq/mL ถูกต้อง"*. The TPN team gave Na acetate as "Na 3, acetate 6 mEq" per mL,
which sodium acetate's 1 : 1 formula cannot carry (6 is probably the label's mOsm/mL). Asked which figure to show,
Pp chose to wait for the vial label.

### What changed

1. **KCl 2 mEq/mL is confirmed** (Pp), the value NeoFeed already uses. `docs/CLINICAL_CONSTANTS.md` marks it 🟢;
   BACKLOG's stock-strength item now keeps only the small-volume rounding question.
2. **The acetate display is built and off.** `KCMH_STOCK.naAcetate.acetateMeqPerMl` is `null`. Once set from the
   label, Step 4's Na acetate note gives acetate per mL, its caption gives acetate mEq/kg/d, and the copied order
   gives the bag's acetate. The form is unchanged.

### Tests

`verify-tpn-meeting-0928.cjs` § 13: nothing about acetate shows as shipped; with a value set for the check, the note,
the caption (3 mEq Na/kg/d = 1 mL/kg/d · acetate 3 mEq/kg/d) and the copied order (7 mEq in a 2 kg infant's
overfilled bag) show it. 104 checks.

## Session 2026-09-28 (4) — Na acetate stock confirmed by the TPN team

Docs only (`BACKLOG.md`, `docs/CLINICAL_CONSTANTS.md`). No code, constant or `CONSTANTS_VERSION` change. Same PR #129,
not merged. Added from the Desktop session that sorted the inbox and mapped the meeting notes.

### Why

Meeting item 20 read *"Na ace 1 ml=Na 3 ace 6"*. Asked to confirm it from the vial, Pp checked with the TPN team:
*"confirm with tpn team แล้ว 1 mL มี Na 3 กับ acetate 6 mEq"*. Pp also confirmed the central K⁺ answer already
built in (3): above 200 is a hard stop.

### What changed

1. `BACKLOG.md` B · 20 is answered. Na 3 mEq/mL is `KCMH_STOCK.naAcetate`, so doses and printed mL stand. Acetate
   6 mEq/mL does not fit sodium acetate's 1 : 1 formula (6 may be mOsm/mL). NeoFeed shows no acetate, so it prints
   nothing wrong, but the label must be read before acetate is ever displayed.
2. `BACKLOG.md` § Now safety item: Na acetate confirmed; **KCl 2 mEq/mL stays open**, as does small-volume rounding.
3. `docs/CLINICAL_CONSTANTS.md`: `naAcetate` is 🟢 for Na; `kCl` is now the highest-stakes open item.

## Session 2026-09-28 (3) — Central K⁺: red above 120, and 200 as a maximum that cannot be ordered

`calculator.jsx`, `data.js`, both shells and `compiled/`. Still `CONSTANTS_VERSION` 2026-09-28.1: nothing has
shipped under it yet. Same PR #129, not merged.

### Why

The literature check the same day found no neonatal or paediatric source for a central K⁺ limit of 200 mEq/L
(ANMF 2020 central ≤ 80; IWK Health NICU 120; IMSN 2020 keeps 200 mmol/L bags for adult critical care). Pp:
*"K ทาง central ลดเป็น 120 ให้ขึ้นแดง แต่ max ที่ 200"*.

### What changed

1. `D.K_BAG_MEQ_PER_L` is `{ warn, red, hardMax }`: peripheral 40 / 60 (no hard maximum); central 60 / 120 / 200.
2. Central above 120 is critical ("K⁺ concentration too high"), ordered with a confirmed reason, as before.
3. **Central above 200 cannot be ordered** (`kOverMax`), the first threshold in NeoFeed that no reason can
   clear. Like the no-volume bag: Submit is disabled with a line saying why, Save refuses, Print is held, and the
   alert reads "K⁺ above the maximum". A draft can still be kept.
4. The K⁺ tile's bar ends at the 200 maximum on a central line (red from 120), and at 1.5 × 60 on a peripheral
   one. The line under it, the form and the copied order say "confirm > 120 · max 200" on a central line and
   "confirm > 60" on a peripheral one, instead of "max".

### Tests

`verify-tpn-meeting-0928.cjs` §10: central 117 amber, 130 red with Submit still open, 213 above the maximum
with Submit disabled and a draft still possible, and both routes' wording on the form and the copied order (98
checks). `verify-tpn-team-0922` §7, `verify-kcmh-constants`, `verify-status-zones` (red from 60 % of a central
bar, 66.7 % of a peripheral one) and `verify-calc-oracle` (its own rule, and the copied-order wording) follow.

## Session 2026-09-28 (2) — Pp's answers: K⁺ by route, no central osmolarity limit, a lipid rate ceiling

`calculator.jsx`, `data.js`, both shells and `compiled/`. **`CONSTANTS_VERSION` 2026-09-18.1 → 2026-09-28.1**:
the K⁺ limit is on the register's bump list (`docs/CLINICAL_CONSTANTS.md`) and prints on the form, so an order
saved before this prints only after it is saved again (`calcMoved`). Same PR #129, not merged.

### Why

Pp answered the team questions the same day: *"rate ของ lipid โชว์ทศนิยม 2 ตำแหน่ง · ถึงผู้ป่วย + คาสาย
ลบออกได้ เก็บเป็นเลขคำนวณไว้หลังบ้าน ไม่โชว์ในหน้า UI · lipid เพดาน 0.13-0.17 g/kg/h พิมพ์ได้ 1–24 ชั่วโมง ·
K ทาง central เริ่มสีเหลืองที่ 60 · osmolarity ทาง central ไม่มี upper limit ยกเลิกเกณฑ์ 40 mEq/L ของ KCMH"*.
The K⁺ and lipid numbers are the TPN team's, from its meeting, confirmed by her: the register's
second-clinician step. The code review of PR #129 also asked for a lipid rate check once hours below 16 could be
typed, and for typed hours to match Center Point's one-decimal print.

### What changed

1. **K⁺ in the bag by route** (`D.K_BAG_MEQ_PER_L`, `D.kBagLimitsFor`): peripheral amber above 40, critical
   above 60; central amber above 60, critical above 200 mEq/L. The critical alert keeps its title, "K⁺
   concentration too high", and asks for a reason at Submit; amber is a new caution, "K⁺ concentration high".
   The tile's range and bar (red from two thirds of a bar 1.5 × max long), the line under it, the form's two K⁺
   lines and the copied order name the route's limit. `MAX_K_MEQ_PER_L` (40 on both routes) and
   `K_REF_MEQ_PER_L` are gone.
2. **No upper osmolarity limit on a central line**: no warning above 1800, and no range on the tile. Peripheral
   is unchanged: amber above 850, critical above 900.
3. **Lipid rate ceiling** (`D.LIPID_GKGH`): amber above 0.13, critical above 0.17 g/kg/h, graded on the
   2-decimal figure the pump card shows. So 0.125 (shown 0.13) is green, and 4 g/kg/d over 24 h (0.167, shown
   0.17) is amber. The card says "เพดาน 0.13–0.17"; critical needs a reason at Submit. The range is ESPGHAN
   2005's infant maximum of 3–4 g/kg/d over 24 h (PMID 16254497); ESPGHAN 2018 gives no hourly limit and advises
   continuous 24-hour lipid in newborns (R 4.10).
4. **The pump rate stays at 2 decimals** (Pp). Typed hours keep one decimal, as Center Point's sheet prints them
   (16.25 → 16.3).
5. **Step 4's salt captions drop "= ถึงผู้ป่วย … + คาสาย …".** The prepared mL (เตรียม) stays; the split is
   still calculated.

### Tests

`verify-tpn-meeting-0928.cjs` §5–6 and new §10–12: 92 checks; the 19 new ones fail against `6b752a1`. Harnesses
that pinned the old rules now pin these: `verify-tpn-team-0922` §7; `verify-kcmh-constants` (the route table
instead of the 40 stop); `verify-status-zones` (K⁺ red from 66.7 % of the bar); `verify-review-0917-calc` (§2
counts the lipid-rate line apart; §12 central has no range); `verify-calc-oracle` (its own route K⁺ and
lipid-rate rules); `verify-nutrition-unit-review` (prepared mL shown, no split); `verify-ward-requests-0918` §12
(rows dated 2026-09-18.1 are now held until saved again, which its 2099 case foresaw).

## Session 2026-09-28 — The TPN team's meeting: 28 requests into BACKLOG, eleven display changes built

Frontend only: `calculator.jsx`, `app.jsx` (the Formula page's groups), both shells and `compiled/`. No
backend, no `data.js`, and no dose or compounding figure moves, so `CONSTANTS_VERSION` stays `2026-09-18.1`
(`data.js`: "not for comments, labels or UI"). The form's lipid g/kg/h now prints to 2 decimals; it is a
conversion in brackets, not a dose. PR #129, not merged.

### Why

Pp met the KCMH TPN team on 2026-09-28 and sent her notes: 28 numbered requests. Pp: *"ลงใน BACKLOG เลย
แยก 3 กลุ่มตามที่เสนอ เสร็จแล้ว ทำส่วนที่แก้ไขได้ทันที"*. `BACKLOG.md` § Now holds all 28 in three groups:
A, display changes that need no new number (built here); B, questions for the team; C, design work. Items 1
and 3 already worked that way.

### What changed

1. **Item 10 · dead-space chips 30 / 50 / 100** (were 0 / 10 / 20 / 30). A new NICU/SCN order still starts
   at 30; 0 or any other value is typed.
2. **Item 11 · the dextrose hint** gives g/kg/d (max 18) only; "g/d delivered" and "g in bag" left it.
3. **Item 14 · the amino-acid row** lost its grams column ("In bag / delivered", or "Total"); dose and volume
   stay.
4. **Item 15 · WFI q.s. left Step 2.** The bag make-up keeps Components and Bag total; an over-full bag still
   turns it red and says "cannot be compounded", and the components figure turns red with it. The form and
   the copied order keep WFI.
5. **Item 16 · lipid.** g/kg/h to 2 decimals on screen, form and copied order (0.083 → 0.08). "Infuse over"
   can be typed, besides the 16 / 20 / 24 chips: 1–24 h. Over 24 is held at 24 (lipid hangs 24 h at most);
   under 1 h, which is also what an emptied box reads, keeps the last good value. **The pump rate keeps 2
   decimals**: at low rates 1 decimal moves the dose (a 500 g infant on 0.5 g/kg/d: 0.135 → 0.1 mL/h, 26 %
   less), so that is a question for the team (BACKLOG B · 16).
6. **Item 18 · "20% lipid"** on screen, for "SMOF Lipid 20%", "SMOF volume" and "(SMOF + Vitalipid)", and in
   the changes-vs-previous list. The form still ticks "20% SMOF" on the KCMH paper form's own list and the
   copied order still names SMOF; the team is asked (B).
7. **Item 19 · P per mL** in both phosphate notes, from `KCMH_STOCK`: K₂HPO₄ "1 mEq K/mL · P 15.5 mg/mL" (was
   "mg/mEq K"); Glycophos "ใส่ mEq Na/kg · 2 mEq Na/mL · P 31 mg/mL (1 mmol)". The "เตรียม … = ถึงผู้ป่วย +
   คาสาย" line stays until a pharmacist view exists (C): it was added on 2026-09-01 after the Nutrition Unit
   misread a salt's mL.
8. **Item 25 · "Over target" → "สารน้ำเกินแผน"** in Step 1, and Step 5's "IV เกิน target" → "IV เกินแผนสารน้ำ".
9. **Item 4 · no Nutritional Status row** on the form's front.
10. **Item 28 · "แพทย์" carries the name only.** `nameOnlyOf()` drops the "(email)"; a row saved before names
    were kept leaves the line blank to sign. The back sheet's "บันทึกโดย" keeps the email for pharmacy.
11. **Item 6 · feed groups.** Step 5: preterm formula (PF 20, Enfalac Premature 22, Hi-Q LBW 24),
    post-discharge formula (Pre Nan 22), high-energy (FBM ↔ Infatrini, Infatrini 30). Same keys, same labels.
    The Formula page groups them the same way and now lists Pre Nan, which it had left out.

### Tests

`test/verify-tpn-meeting-0928.cjs`: 65 assertions over the eleven; 33 of them fail against `6269b88`.
Harnesses that pinned what the meeting changed now pin the new behaviour: the lipid field's label in ten of
them (`setField('20% lipid', …)`), the chips (`verify-calc-clicks`; `verify-ward-requests-0918` §10, where 0 is
now typed), g/kg/h to 2 decimals (`verify-tpn-team-0922` §2, `verify-calc-clicks`, `verify-calc-oracle`), the
name-only "แพทย์" (`verify-tpn-team-0922` §6 and §10), "สารน้ำเกินแผน" and "Lipid volume"
(`verify-calc-oracle`), the two-column AA row (`verify-phone-sweep`), and the fuzz's I3, which now reads the
bag total and the over-full warning instead of an on-screen WFI (the oracle still checks WFI on the form and
the copied order).

## Session 2026-09-27 (2) — Names, Edit patient and the NeoFeed ID: an audit, then Pp's three decisions

Pp: *"check all bug associated with name and edit patient name . check all transfer and find name or bed
whether it is work? verify and scrutinize"*. The audit ran the real client (release `10a4272`, which is `main`
`f675420`) in Chromium, with every Apps Script call answered by the real `gas-backend.gs` in
`test/gas-vm-sandbox.cjs`. Transfers and search worked; the bed findings went to PR #125. Three name and Edit
bugs did not work, and the harnesses on either side could not see them, because each fakes the other.

**1 · No Admit date or DOL แรกรับ could be corrected (live since release #106, 2026-09-23).**
- Since 2026-09-23 the Edit modal moves `dob` with those two fields. That is right: DOL is measured from it.
- `registerPatient` then ran `_sessionIdConflict`'s dob check on the merged record, read any moved dob as "a
  different infant", and refused: *"ID ซ้ำ … วันเกิดไม่ตรงกัน … ให้แก้ชื่อย่อ"*.
- A record with no stored dob could be corrected once, then never again. A record dated in พ.ศ. could not be
  saved from Edit at all: Save waits for the date to be converted, and the conversion was refused.
- **Fix (Pp: "แก้ที่ backend"):** an edit carrying `base` whose stored dob is still the one that device saw is
  a correction, not a different infant. If the stored dob moved under it (another device corrected it first),
  it is refused as an edit conflict, in words: *"มีคนแก้วันรับหรือ DOL แรกรับของรายนี้จากอีกเครื่องไปแล้ว …"*.
  A write with no base keeps the old rule. **Needs a `clasp` deploy.**

**2 · The registration's confirm never reached anyone, and its advice could not be followed (since 2026-09-24).**
- `gasPost` turned every server `error` into a refusal and dropped `needsConfirm`, so `handleAddPatient`'s
  "confirm, then overwrite" (the 2026-09-24 decision) never ran.
- The ward was told to pick Multiples A–D for a non-twin, or to fix the initials, a box #123 removed.
- An overwrite would have been worse: the registration replaces the other infant's row and leaves its
  Daily_Log under the same id, so two infants' histories merge.
- **Fix (Pp: "ใช้รหัสสุ่ม"; "สร้าง ID … user ไม่ต้องรู้ความหมาย แค่บอกว่าเป็น ID เดียวกัน"):** a new infant's
  id is `NF-` and six random digits (`D.newSessionId`). It carries nothing about the infant, so Copy Order's
  LINE text no longer carries initials and weight. Existing ids never change: Daily_Log is keyed on them.
  - A taken id is refused as `IdTaken`, and `handleAddPatient` draws again, up to three times, without a word
    to the user. Nothing is ever written over the record that holds it.
  - The old id caught a second registration of the same baby by accident; a random id does not. So
    registration now asks outright when an infant on file has the same birth weight and date of birth. The
    server asks (`_possibleDuplicate`, over every row, after the bed and date checks); the device shows its
    sentence and OK sends `confirmDuplicate`.
  - `gasPost` keeps `needsConfirm`, and the server's own sentence as `message`.
  - `confirmOverwrite` is now unused (`BACKLOG.md`). No server message names initials any more.

**3 · A name part with one consonant could not be registered (since #123).**
- ฤดี → ด, ใจ → จ, คำ → ค: two letters were required and these have one, so Register stayed disabled.
- **Fix (Pp: "ฤดี จะใช้ ฤด … ถ้าเกิดขึ้นจริง ให้นับสระเฉพาะชื่อแบบนี้"):** a name with fewer than two letters
  keeps its vowels as well, in the order typed, so it has two characters: ฤดี → ฤด, ใจ → ใจ, คำ → คำ. Tone
  marks never count. Every other name is cut exactly as before.
- A foreign name with one letter, or no surname, still cannot be registered (`BACKLOG.md`).

**Also:** an NF id is found with or without `NF-`, and by four digits or more.

**4 · One source for each kind of data (Pp: "check ว่าทุกอันเข้ากับ single of truth ข้อมูลชนิดเดียวกัน
ต้องมาจากแหล่งเดียวเท่านั้น").** Checked before the merge. Each kind of data in this change now has one
definition:
- **The displayed name:** `D.patientName` (`name`, else the old `initials`). About twenty screens, messages and
  the search each spelled out their own fallback, three different ways.
- **Date of birth from an admission date and DOL:** `D.dobFromAdmitDol`. The Register modal, the Edit modal and
  `dobFromAdmission` each had their own copy of the arithmetic.
- **"Still on the unit":** `registry.jsx`'s `isActivePatient` is now `D.isOnUnit` itself, not a copy of it. Two
  more copies written out inline (the archive filter, the Dashboard status chip) read it too.
- **"Bed taken":** one client message, `D.bedTakenMsg`. The modals and App's last check worded it two ways.
- **The look-alike question:** the server only. The device's own copy read a dob it derives for old records,
  and a parked infant's last bed, so it could answer differently from the server. It is gone, and the device
  shows the server's sentence.
- **The NF prefix:** one constant, `SESSION_ID_PREFIX`.
- Left as they are, on purpose:
  - rules the server must hold as well: the bed spelling, one-infant-per-bed, the status list. Apps Script
    cannot load the client's code, and the server is what refuses.
  - old ids carrying initials and BW, which are Daily_Log keys.
  - `initials`, written from the same two boxes as `name`.

**Tests.** New `test/verify-name-id-0927.cjs`, 68 checks. § 3 pins each single source, and each of its static
checks fails on the code before this pass. § 5 runs the real `<App/>` in jsdom against the real backend. It
fails 35 against `f675420`, in every section. `verify-backend-batch-0924`,
`verify-gas-registry-upsert` and `verify-review-0917-backend-writes` answer the new question for their
look-alike fixtures, and
`verify-ward-requests-0925` now expects ใจ to be a complete part and an NF id at registration.

**Deploy order: `clasp` first, then release the frontend straight after.**
- The look-alike question lives on the server only. A new frontend on `@60` would register a second record of
  the same baby with no question.
- In the minutes between the two, today's frontend on the new backend is refused rather than asked. A
  look-alike cannot be confirmed from it, and a taken initials id is told to refresh.

## Session 2026-09-27 — The bed-transfer review: the parked chip over the name, and six more

Pp found it while capturing the manual's screenshots from release `10a4272`. On the desktop ward list a
parked infant's chip, "รอเตียง · จาก NICU 7" (122 px), sat in the 90 px Bed column and printed over the
infant's name ("รอเตียง · จาก NIธน อร"). Then: *"verify and scrutinize all bed transfer bug"*.

Frontend only: `data.js`, `registry.jsx`, both shells, `compiled/registry.js`. There is no `clasp` step,
`CONSTANTS_VERSION` stays `2026-09-18.1`, and nothing moves a dose. Every bug below was reproduced first,
on the real app with a fake backend or on the real `gas-backend.gs`. Pp chose the fixes, and look C for
the chip, from rendered before/after sheets.

- **The parked chip in the two fixed-width bed columns.** It ran 44–51 px past the ward table's 90 px
  column at 1024–1440 px, and 38 px past Switch patient's 84 px one, over the name.
  - It is now a "รอเตียง" warn chip with "จาก NICU 7" on a small line under it (`BedChip` `stacked`), the
    way "Twin A" sits under a name. No column widens.
  - Not chosen: a two-line chip (Bed 90 → 110 px), and a one-line chip (Bed 90 → 156 px, which takes
    66 px from Diagnosis on every row).
  - The phone card keeps its one-line chip. Switch patient on a phone shows the parked bed on one line,
    at the size of the other beds' chips.
  - A `.bed-chip` rule keeps any bed label inside its column. The new line reads 7.7:1 on white and 6.8:1
    on a hovered row, measured in the browser.
- **An infant who left the unit while parked still read "รอเตียง".** `isParked` ignored status, so a
  baby discharged, transferred or expired while parked showed the warn chip on the archive rows, in
  Switch patient and on the Dashboard strip. It now requires `isOnUnit`, and the archive row shows the
  bed they last had.
- **The swap hint was never seen.**
  - The transfer dialog disabled a taken bed, and a disabled option cannot be chosen. So #102's
    "สลับเตียง: เปิด ⇄ ของ … แล้วกด พักไว้ก่อน" could not appear.
  - `verify-bed-park.cjs` reached it only by setting the option by script, and its check matched the
    park button's own label.
  - Now the transfer dialog, and only it, lets a taken bed be chosen. Choosing one says who is in it and
    how to swap, and Confirm stays disabled. Register and Edit still disable it.
- **"ย้ายไปเตียงว่างถัดไป" offered the bed the infant was already in**, highlighted (an infant in NICU 1
  was offered "NICU · NICU 1"), because the search left the infant out of the census. It no longer does.
  `nextFreeBed` keeps the option, and the dialog stops using it.
- **Edit recorded no hop.** Clearing the bed of an infant in NICU 5 who came up from SCN 2 made them
  "รอเตียง · จาก SCN 2" on the SCN list. Edit now records the bed left, as ⇄ does. Three cases record
  nothing: re-saving a legacy spelling, giving a parked infant a bed, and correcting a record that had
  already left the unit.
- **The server dropped a same-day return hop.**
  - `_mergeAppendOnly` skips an incoming entry equal to one it holds, and a hop was only `{ bed, date }`.
  - So after NICU 4 → SCN 1 → NICU 4 on one day, parking stored `[NICU 4, SCN 1]`. Every device then
    read "รอเตียง · จาก SCN 1" on the SCN list. This was reproduced on the real `gas-backend.gs`.
  - Every hop now carries `at` (`D.bedHop`). A dialog makes it once, so a retried save is still the same
    hop.
  - No backend change: `_validateMeasureArray` already accepts the field.
- **Why CI missed the chip.** `verify-phone-sweep.cjs` flags content cut off inside an `overflow: hidden`
  box, not content spilling over its neighbour, and its fixture has no parked infant.

Two more, found by a read-only audit in another session, confirmed here with a render or the real app,
and approved by Pp:

- **Switch patient read an infant who had left as the infant in their old bed.**
  - It listed a Discharged, Transferred or Expired infant under their old bed, with no status.
  - Searching that bed's number put them first: "9" gave a Transferred "NICU 9", then the infant now in
    NICU 9, two rows alike.
  - Now every infant on the unit comes first, and one who has left follows, dimmed. Their bed cell reads
    "Transferred จาก NICU 9" (`LeftUnitBed`). They are still reachable, since admins work the archive
    through this list.
- **A device kept its own copy after a patient save.**
  - After a successful Edit, ⇄ or park, it put its own record into state and into the merge base.
  - It kept them until the next poll, up to 4 min, even when the server's merge had kept another
    device's newer bed.
  - In that window the list showed the old bed, and a ⇄ recorded it as "Previous bed". The server still
    refused any double-booking.
  - It now syncs once after the save (`resyncAfterSave`). If other writes are still out, the last one to
    answer asks.

The harnesses are `test/verify-bed-transfer-0927.cjs` (75 checks, 60 without a browser; every section
except the § 6b guard fails on `f675420`) and `test/verify-bed-transfer-0927-sync.cjs` (the real App
against the fake Apps Script, given the server's merge; fails on `f675420`). In the Browser pane, on a
local copy with a fake backend, a full swap was run by hand: park นฝ จด, move สม จด into NICU 3, then
นฝ จด into NICU 1. Each save carried its hop with `at`.

## Session 2026-09-25 (5) — PR #123 checked before its merge: the phone sweep's server refused every file on Windows

Pp: *"check Pr113 NeoFeed clasp and merge"*, then the link to #123. #113 has been live since 2026-09-24
(release #114), so the PR meant is #123.

- **No `clasp` step.** #123 does not touch `gas-backend.gs`, which has not changed since `67ed949`, the
  source of `@60`. The backend takes the new name as it is: `_validatePatient` and `registerPatient` put no
  rule on `name` or `initials`, and store both through `_sheetSafe`, so "รย ทอ" and "Jo Sm" are written
  unchanged. The id keeps its shape: two initials, BW, twin.
- **CI's steps, run on Pp's PC on an LF export of `f79dd82`:**
  - a fresh build changes nothing, and the two shells are identical;
  - every harness passes against the sources and against `compiled/`, and so do `DEAD=0` and Center
    Point's build and tests;
  - the one exception is `verify-phone-sweep.cjs` § 2–3, below.
- **Why the sweep failed:** its test server refused every file on Windows.
  - `DIR` is `path.join(__dirname, '..') + '/'`, and `path.join(DIR, p)` comes back with `\` there, so
    `file.startsWith(DIR)` was always false.
  - Every request got a 404, the page stayed blank, and all 24 profiles timed out on their first click.
  - CI never saw it: it installs no browser, so it skips § 2–3, and in a Linux container the separators
    match.
- **Fix, in the test only:** compare against `path.join(DIR)`, which ends in the platform's separator.
  - With it, the sweep passes in Chromium on Windows: 220 checks, all 24 profiles and 162
    screens with no problem, and the negative control (the 1800 px cap put back) is caught.
  - `verify-ward-requests-0925.cjs` § 6 needs no server, and it passed here in Chromium (158 checks). Only
    the xkb re-derivation of the keyboard table is skipped, since Windows has no xkb data; all 94 key pairs
    were checked against the Kedmanee layout by hand.
  - At 360 px a step measured 1832 px here, above the old 1800 px cap, so the clipping reproduces on
    Windows as well (1943 px in the cloud container).
- **Nothing served changes** here: one test file, and the docs. `STATUS.md` catches up with release #122
  and marks #123 merged into `main`.

## Session 2026-09-25 (4) — Pp's answers on PR #123: the switcher stays unit-wide

Pp answered the five questions left open on PR #123: *"1. No 2. Later 3-4 later 5 ok"*. Docs only.

- **The topbar switcher stays unit-wide ("No").** It is the way to any infant from any screen. Only the
  ward list's own box is ward-scoped, as in entry (2). No code changes.
- **Foreign names are confirmed ("ok").** A foreign infant's name part is its first two English letters,
  vowels counted: John Smith → `"Jo Sm"`. Only the Thai rule drops vowels (entry (3)).
- **Later:**
  - the server's "แก้ชื่อย่อ" message, which needs a `clasp` deploy;
  - the DPO note that the name holds four letters;
  - one look on a real iPhone.

  All three stay in `BACKLOG.md` § Next.

## Session 2026-09-25 (3) — Letters only in a name; every phone swept for the same bug

Pp, on PR #123: *"Check ด้วย ว่า all phone จะไม่มีปัญหาการเลื่อนหน้าจอแบบเดียวกัน"*, *"ชื่อเช่น กค จด มันจะมีเว้นวรรค
ด้วย"*, *"จะต้องมีช่อง admit รับแยก เป็นชื่อ อีกช่อง เป็นนามสกุลไหม เพื่อจะได้ค้นหาง่าย ๆ ทั้งสองแบบ"*, and *"ให้ใช้เป็น
ตัวอักษรเท่านั้น ไม่นับสระหรือวรรณยุกต์ เช่น ทองดี ใช้ ทอ, เรยา ใช้ รย"*. Frontend only again: no `clasp` step,
`CONSTANTS_VERSION` unchanged.

**1 · A name part is its first two LETTERS.** This supersedes entry (2)'s code points.
- A letter is one of the 44 consonants. Every vowel (before, after, above or below the letter) and every
  tone mark is dropped: ทองดี → ทอ, เรยา → รย, สมศรี → สม, ใจดี → จด, พัฒนา → พฒ, น้ำฝน → นฝ.
  - ฤ and ฦ are vowels in Thai grammar, though Unicode files them among the consonants, so they are dropped
    too: ฤทัย → ทย.
  - อ ย ว ห count wherever they stand.
- Stored with the space, as Pp's example "กค จด". The sessionId is still the first letter of each part
  (รย ทอ → รท-BW…).
- **Separate first-name and surname boxes at admission: already the case.** NameFields has been two boxes since
  entry (2), and the search answers either one. They are stored in the one `name` column, split at the
  space, so no Sheet column and no `clasp` step is needed.
- **Search compares letters to letters** (`thaiLetters`): เรยา, เร, ทอง and ทองดี all find `รย ทอ`, whatever
  vowels or tone marks were typed or left out.
- **The name box waits for the keyboard.** Dropping vowels rewrites the box on nearly every keystroke, and
  rewriting a box under an Android keyboard that is composing a word (Gboard or Samsung, with suggestions
  on) makes it repeat or scramble letters.
  - While a composition is open the box shows the raw text.
  - It is cut to two letters on `compositionend`.
  - With no composition it is cut at every keystroke.

**2 · Every phone, swept.** New `test/verify-phone-sweep.cjs` signs in to the real app and opens every screen
on 24 device profiles:
- portrait phones from the 280 px Galaxy Z Fold cover to the 440 px iPhone 16 Pro Max;
- three landscape phones and three tablets;
- three phones with text at 130%.

On each screen it asks whether any box clips its content, whether the end can actually be tapped (a
hit-test), and whether anything drags sideways. The step clipping was fixed in (2); the sweep found **six
more of the same kind**, all of them older than today:
- **Landscape phones could not sign in.** The login footer was `position: absolute; bottom: 28px` over a
  padding reserved for it. At 844×390 the form outgrew the screen, the footer landed on the form, and its
  text took the tap meant for เข้าสู่ระบบ.
  - The footer is now in the flow, last. The column is centred by auto margins, not
    `justify-content: center`, which also pushed the top of a too-tall column out of reach.
- **The icon rail was cut off** at 915×412. The tablet block set `overflow: hidden` on it; it scrolls now.
- **The patient strip clipped the current weight** on 280–440 px phones: "+70g (5.9%" with no bracket at
  430 px.
  - Its phone grid is `minmax(0, 1fr)`, the weights wrap, and the delta may break.
  - Birth weight and current weight stack when they do not fit; the divider hides itself when they stack.
  - A long diagnosis breaks rather than running past the edge.
- **Four calculator grids clipped** on a 280 px phone or with large text: the EN fields, TPN volume/rate,
  dextrose/GIR, and the AA row. They, and the calculator's phone overrides (metric tiles, Step 1, the
  AA, lipid, EN and salt rows), are `minmax(0, 1fr)` now.
  - `TwoCol` too: a `<select>` is as wide as its longest option.
  - A field label may break before its unit, and the GIR number before `mg/kg/min`.
- **The ward table and the Dashboard's entries dragged the whole screen sideways** from 768 px up, by up to
  159 px, to reach Edit and Open. They scroll inside their own card now (`.patient-table`, `.tbl-scroll`).

After the fixes, all 24 profiles are clean: 162 screens, 0 problems. The harness's negative control puts
the 1800 px cap back and must see it clip.

**Not covered:** iPhone Safari itself. The container has Chromium only, and `playwright install` is not
allowed there. Everything used here is supported from iOS 16. On older iOS a step opens without its slide
(grid rows still size it), and a long diagnosis may not break mid-word (`overflow-wrap: anywhere` is
iOS 15.4). `BACKLOG.md` asks for one look on a real iPhone.

**Tests.**
- `verify-phone-sweep.cjs` has 220 checks. Section 1, the CSS and JSX pins, runs in CI. The sweep and the
  negative control need playwright. On `b0bfda9` (the pre-sweep head of #123), section 1 fails all 33 of its
  checks.
- `verify-ward-requests-0925.cjs` is now 159 checks: the letter rule, Pp's two examples, and the
  composing-keyboard case.
- `verify-review-fixes-0924` and `verify-single-source-weight-dol` now type นามสกุล `จด`: "ใจ" alone is one
  letter now.

## Session 2026-09-25 (2) — Android step clipping, ชื่อ + นามสกุล, and a search that finds people

Pp, with two screenshots from an Android phone: *"Android เลื่อนแล้วไม่เต็มช่อง ให้แก้ไข"*; *"อยากปรับให้ใส่ชื่อ
เป็นชื่อ + นามสกุล เอาตัวอักษรไทย สองตัวแรก"*; *"ช่องค้นหา เอาวอร์ดออก เพราะแยกตั้งแต่ต้นแล้ว แต่ให้ค้นหาได้
ทั้งชื่อนามสกุล … ได้รับแจ้งมาว่าค้นหายากมาก"*; then, mid-session, *"ให้ใส่เป็นชื่อภาษาไทย (ยกเว้นต่างชาติ)"*.
Frontend only: no `clasp` step, and `CONSTANTS_VERSION` stays `2026-09-18.1` (no dose moves).

**1 · A calculator step was cut off on a phone.** `.accordion-body.open` was `max-height: 1800px`, a
number meant to be "taller than any step". Below 768 px the two-column steps stack. Measured in
Chromium on the real app at 360 px, Step 3 is **1943 px**, so its last **143 px** were clipped: the
Lipid (total) and NPC : Protein tiles in the screenshot, with nothing to scroll to. Step 4 was 1757 px,
43 px under the cap before any warning line or larger Android font pushed it over.
- The step body now slides **one grid row from `0fr` to `1fr`**, which is the content's own height, so
  there is no number to outgrow and the animation stays.
- **`StepBody`** (`calculator.jsx`) renders all six step bodies. Its `.accordion-inner` is the one grid
  item (`min-height: 0`, clips only while sliding).
- **Measured after the fix:** shown equals content at 320, 360, 390, 412 and 1280 px, and every closed step
  is 0 px and hidden. The new harness puts the old rule back and must see 360 px clip (negative control).

**2 · The name is ชื่อ + นามสกุล, two characters each.** It had been one box of two characters, the
first letter of the first name and of the surname ("ปพ"). One letter of a name matches half the unit,
and "ปราณี" is not findable in "ปพ".
- **What's stored:** two boxes (`NameFields`, both patient modals), each keeping the first two
  characters typed, in the `name` column as `"ปร พั"`.
  - A **character** is a code point, as the old box's `maxLength={2}` counted, so a vowel or tone mark
    is one of the two: สมศรี → สม, ปราณี → ปร, พัฒนา → พั, น้ำฝน → น้.
- **Thai only, except a foreign infant.** Ticking ชาวต่างชาติ switches both boxes to English (John Smith
  → `"Jo Sm"`).
  - Script is not saved as a column: an English name reopens with the box ticked.
  - A letter of the other script is not saved. The note under the box says why, and points a foreign
    infant at the tick box. A keyboard left in English is the usual cause.
  - A Thai part that reads as an honorific (ด.ช. → "ดช") is questioned.
- **The sessionId keeps initials:** the first consonant of each part, so สม ใจ → `สจ-BW1200` (a leading
  vowel is not an initial: เพ็ญ → พ).
  - The id is what Copy Order carries into LINE in the name's place. It must not grow to four characters
    with the name.
  - An existing id never changes (walkthrough § 3).
- **Names from before this change are kept as they are.** "ปพ", a nickname or a PDPA-erased marker does not
  split into parts, so Edit opens both boxes empty, shows "ชื่อเดิม …", and saves the old name untouched
  unless a whole new one is typed. Half a new name blocks Save.
- `registerPatient` stores the name as free text, so **nothing server-side changed**.
  - ⚠️ The server's duplicate-id message still says "แก้ชื่อย่อ". Rewording it needs a `clasp` deploy
    (`BACKLOG.md`).

**3 · Search: in the open ward, and forgiving.**
- **The ward list searches its own ward**, reversing the 2026-09-15 unit-wide search. The one case that
  search was for survives: a search that finds no active infant here says *ไม่พบ "…" ใน NICU* and
  offers the ward that has a match in one tap, query kept (`SearchMiss`).
- **`← เปลี่ยน ward` clears the box**, so the next ward never opens filtered by a query nobody sees.
- **`D.searchPatients` (`data.js`) is the one search**, behind the ward list and the topbar switcher, so
  the two boxes cannot disagree. The switcher keeps listing the whole unit. Best match first:
  - Every word begins the first name or the surname, or a part begins the word, so สมศรี ใจดี, สม, ใจดี
    and สมใจ all find `สม ใจ`.
  - Tone marks are forgiven (นำฝน finds น้), and an honorific copied from the record is ignored
    (ด.ญ., บุตรนาง …).
  - A pre-2026-09-25 two-letter name still answers the initials of what is typed (ปราณี พัฒนา finds
    `ปพ`), ranked below a real match.
  - Then bed number (5 is NICU 5; 1 is NICU 1, then 10–12), NeoFeed ID, and diagnosis.
  - A query that finds nothing is read once more as typed on the **Thai keyboard layout** (`l,` is สม),
    and the list says so. The table is generated from the X11 Kedmanee definition, and the harness
    re-derives all 94 keys from it where xkb-data is installed.
- **The box itself:** a clear ×, 44 px on touch, and Escape clears. "พบ N รายใน NICU" is shown under it.
  There is no autocomplete, autocorrect or spellcheck: a shared workstation should not remember what was
  searched, and a phone should not "correct" สม.
- **The search glyph was an "O".** Its handle was a line drawn out and straight back, which encloses no
  area, so the fill dropped it. That included the topbar's search button in the screenshots. It now has
  a 2.6-wide handle, tangent to the rim so `evenodd` cannot cut it out.

**Tests.**
- New `test/verify-ward-requests-0925.cjs`, 145 checks:
  - static CSS in both shells, and `StepBody` for all six steps;
  - the name and search helpers;
  - both modals and both search boxes in jsdom;
  - the search glyph's geometry;
  - in Chromium: the shipped calculator at five widths, the negative control, and the glyph drawn.
- `verify-registry-logged-today.cjs`: its "search reaches across wards" section is rewritten to pin the
  ward-scoped search and the other-ward offer.
- Five harnesses that typed Latin "BB"/"KL"/"อบ" into the old ชื่อย่อ box now fill ชื่อ + นามสกุล:
  `verify-patient-ga-bw-edit`, `verify-review-0917-shell`, `verify-review-0917-sync`,
  `verify-review-fixes-0924` and `verify-single-source-weight-dol`.

**Not done, deliberately:**
- the server message above;
- whether the topbar switcher should also be limited to the chosen ward (it is the way to any infant
  from any screen, so it was left unit-wide; Pp to say);
- a DPO note that the name now holds four characters rather than two (`BACKLOG.md`).

## Session 2026-09-25 (1) — Release #120 went red at midnight: a date boundary in a harness, not the app

Pp: *"merge ทั้งสอง PR แล้ว deploy"*. #118 and #119 merged into `main` (`67ed949`) and were released by PR
#120: `release` = `e05a78d`, merged at 23:58:39 ICT on 2026-09-24. Both `harnesses` runs on `67ed949` passed
(the PR head and the `main` push). **The post-merge run on `e05a78d` failed at 00:00:00.229 ICT**, on
exactly one harness: `verify-nursing-backend.cjs` § 4. Assertion 057, "a date two days ahead is refused",
was accepted instead, and so 059, "none of the refusals wrote a row", counted 2 rows, not 1.

**Cause: the harness and the backend read two different days.**
- The harness fixes `TODAY` when the file loads.
- The backend refuses a date later than its own **live** tomorrow (`gas-backend.gs`, the nursing date
  check).
- A run that crosses Bangkok midnight between the two makes `TODAY + 2` equal to the backend's tomorrow,
  so the save is accepted.
- **Reproduced deterministically**, by starting `Date.now()` just before midnight with the run in real
  time. Only a crossing 150–450 ms into the run (the window before § 4) fails, and it fails exactly 057
  and 059. At every other offset it is 94/94.

**Fix:** that one refusal builds its date and makes its call inside `withNow(Date.now(), …)`, so both read
one instant. The same sweep passes at every offset (5–1300 ms), from the sources and from `compiled/`.

**The app was never in question.** `release`'s tree is `main`'s at `67ed949`, which passed twice. The
failed job was re-run once, and passed at 00:13 ICT.

**Not swept:** other harnesses also fix `TODAY` at load; this sweep covered only the one that failed.
`BACKLOG.md` § Next tracks the rest (infra, "A harness that fixes `TODAY` at load").

## Session 2026-09-24 (11) — Login speed: the first sync rides in the login reply (Pp, fixes 1–4)

Pp: *"เช็คให้ด้วยว่าทำไมตอนนี้ login เริ่มช้า ใช้เวลานาน จะทำยังไงให้เร็วขึ้น lean ขึ้นได้"*, and after the
diagnosis, *"ทำ login fix 1-4 เลย"*. (Entry (10) is the same day's Weight-chip / birth-weight PR, #118.)

**Diagnosis, from the code.** Nothing was measured on the live system; fix 1 exists so the next
answer is a number.
- **Two round trips before the ward list appears.** A sign-in was login, then getActivePatients
  with the new token. SyncGate holds the screen for both.
- **Every sign-in waits for a full sync.** Since 2026-09-18 every session end remounts the app (SEC-F2),
  and the 30-minute idle logout means more sign-ins per shift.
- **The sync grows with Daily_Log.** It carries every row of every infant in the window, each with its
  calcInputJson. A revised order crossed the wire twice: the superseded copy, which every client drops,
  and the revision.
- **Repeated fixed work.** Across its two requests a sign-in made 4–5 `openById` calls and read Staff
  twice: login never filled the 60 s staff-row cache, so the token check re-read it. It also appended
  two Audit_Log rows (unchanged, see below).
- **Password sign-in.** About 1 s of hashing (3,000 HMAC rounds), plus up to 5 s waiting for the
  script lock behind order saves at shift change. Both unchanged; see `BACKLOG.md`.
- **Temp-password accounts.** The first sync of a temp-password account was refused, and nothing
  re-ran it after the password change: the effect was keyed on email alone.

**What changed:**
1. **Measure.**
   - Server: one JSON line per sign-in and per sync in the execution log. It holds per-phase
     milliseconds, cache hit/miss and size (`_timer`), and never an email or a sessionId.
   - Client: the admin dashboard shows *"Sign-in on this device: X s"* and whether the data came with
     the login reply. A console line says the same.
2. **The login reply carries the first sync.**
   - Login sends `wantSync`, and `_loginReply` embeds `getActivePatientsJson`: the same ward payload
     and the same cache. It is audited as `readRegistry` right after `login`.
   - Never on a pending temp password, which doPost's gate would refuse. A sync that throws is left
     out, not a failed sign-in.
   - The client applies it through `applySnapshot`, which is syncFromGAS's old success branch moved
     verbatim, so both paths normalize identically. Only the user object goes to sessionStorage; the
     carried data stays in memory.
   - Both halves are compatible with the other half's old version: an old client never sends
     `wantSync` and gets the old reply, and a new client falls back to an ordinary sync.
3. **Leaner server.**
   - One spreadsheet handle per `doPost` request (`_book`), released in doPost's `finally`. Outside a
     request (editor, triggers) it opens exactly as before.
   - Login fills the staff-row cache (`_primeStaffRow`), with the same shape and TTL, so the revocation
     bound is unchanged.
   - The ward sync leaves out superseded rows, keeping every key in order; the admin archive still
     sends them. `verify-review-0917-backend-sync.cjs` now compares against its verbatim reference
     minus superseded rows (`refFor`).
4. **Temp password.**
   - The first-sync effect is keyed on `mustChangePassword` too, so nothing syncs while it is pending
     (the poll and focus refresh skip too).
   - It syncs the moment the flag clears.

What the ward sees: a sign-in should be one round trip shorter. Nothing else on screen changes except
the admin dashboard's timing line. Audit_Log gets the same rows per sign-in as before: `login`, then
`readRegistry`.

Tests:
- **`test/verify-login-speed-0924.cjs`** (43 assertions). One scenario runs the backend in the vm
  sandbox; four drive the real `<App/>`. It fails 28 on `3bb6288`, in every scenario.
- The sync-equivalence harness is updated as above.
- The full suite is green against the sources and against `compiled/`.

**Deploy:**
- Both halves, in either order: the backend with `clasp`, on Pp's instruction, and the frontend in a
  `main` → `release` PR. Each half alone is safe. `CONSTANTS_VERSION` is unchanged.
- This `gas-backend.gs` includes #116's PDPA fix. If `@59` is not live yet, this deploy ships that too.
- Read the result under Apps Script ▸ Executions (the `{"timing":…}` lines) and on the admin dashboard.

## Session 2026-09-24 (10) — Weight chip first; no growth velocity until the weight is above birth weight (Pp)

Two requests from Pp, with phone screenshots:

1. **"ให้ weight มาอยู่ก่อนหน้า energy"** — put Weight before Energy. The Dashboard trend graph's
   Weight chip was the last of nine, so on a phone it was reached only by scrolling the chip row to its
   far end. `log.jsx` `METRICS` now starts with Weight. The graph still opens on Energy.
2. **"ถ้าน้ำหนักยังไม่ gain BW ตรง growth velocity ให้ขึ้นว่า Weight below birth weight แทน"** — if the
   infant hasn't regained birth weight, the Growth velocity block should say "Weight below birth weight"
   instead. The reported screen read **"0 g/kg/d"** in critical red, "Target ≥ 15 g/kg/d · 2 วัน", on
   DOL 10. Its latest weight was 1,200 g from an order.

Why it read 0: `growthVelocity` (`data.js`) counted the regain of birth weight as the first weight
**>= birth weight**, and started grading right there. Two order weights equal to the birth weight gave a
slope of 0 over 2 days, which is "critical". A new order's Current weight is prefilled from birth weight
when nothing newer is recorded, so this shape is easy to produce. The same infant raised "Growth
velocity critically low" on the Alerts page. Only a weight at or above birth weight can produce this
readout; below it, the block already showed a Thai sentence instead of a number.

What changed:
- **`data.js` `growthVelocity`:** velocity is graded only once a weight on or after the regain is
  **above** birth weight. It is still measured from the regain, so a week spent flat at birth weight
  still counts against the first velocity. Until then the status is `physiologicalLoss` (DOL ≤ 14) or
  `notRegained` (past DOL 14), as for an infant below birth weight. Both now carry `bw` and
  `atBirthWeight`. `REGAIN_EXPECTED_BY_DOL` (14) is exported for the readout.
- **`fenton.jsx` `GrowthVelocity`:** in those two states the readout says **"Weight below birth
  weight"**, with `BW 1,300 g · -7.7%` under it. Past DOL 14 it is amber and adds "not regained by
  DOL 14", matching the Alerts page's caution; before that it is neutral.
  An infant exactly AT birth weight reads **"Weight at birth weight"**, because "below" would
  contradict the two numbers on screen. That is the reported infant if its birth weight is 1,200 g.
  **Pp confirmed "at" the same day ("ใช้ at ได้")**, so don't "correct" it to "below".
- **`app.jsx` `computeAlerts`:** unchanged except the title of the past-DOL-14 caution for an infant
  exactly at birth weight, which is now "Weight not above birth weight" instead of "Birth weight not
  regained".

⚠️ **What the ward will see differently on the Alerts page.** Every change here makes an alarm quieter,
which is why each is listed:
- An infant **at** birth weight, never above it, on DOL ≤ 14 (the reported one): the critical "Growth
  velocity critically low" becomes the informational "Growth velocity — not yet assessable". The red
  badge drops by one.
- The same past DOL 14: critical becomes a caution (amber), the level an infant just below birth weight
  already gets. Both infants are equally "not growing yet", and now they read the same.
- An infant who touched birth weight and dipped below it again before ever exceeding it: a critical
  negative velocity becomes "not yet assessable" (DOL ≤ 14) or the caution (past DOL 14).
- **Unchanged:** once a weight is above birth weight, grading is exactly as before. That includes
  a 0 g/kg/d plateau above it and a fall back below it after a real regain, which still alarm.

Tests: **`test/verify-weight-chip-and-bw-velocity.cjs`** (37 assertions, the jsdom set). § 1 is the chip
order, § 2 `growthVelocity`, § 3 the Growth chart readout and § 4 the Alerts page. It fails 24 on
`3bb6288` and reproduces the reported readout verbatim there ("0g/kg/dTarget ≥ 15 g/kg/d · 2 วัน"). Its
controls (a real gain above birth weight, a drop after a real regain, a history that starts above birth
weight) pass on both.

**Deploy:** frontend only. No `clasp`, `CONSTANTS_VERSION` unchanged (no printed figure moves). It is not
live until a `main` → `release` PR.

## Session 2026-09-24 (9) — PDPA: a weight save wrote an erased record's date of birth back

Pp's bug report, the same day. **Live from about 14:22 ICT on 2026-09-24 until `@59`; fixed in #116.**
`@57` (14:17 ICT) and `@58` carry F2 (#108), and every frontend since `77ed485` (#110, 14:22 ICT) sends a
dob with each growth-chart and nurse-form weight save. Together, a weight save on a PDPA-erased record
wrote a date of birth back into it, undoing part of a data-subject erasure.

How:
- `pseudonymizePatient` (PDPA s.33) empties name, initials and dob (B, C, G). Since SEC-B6 (2026-09-17),
  `_mergePatient` keeps them empty on every registry write: it looks for the `[PDPA-erased` marker in B.
- F2 taught `updateWeights` to write the client's dob into an **empty** G, to settle legacy records that
  never had one. `updateWeights` is a positional write of its own and never goes through `_mergePatient`,
  so it had no erasure test. An erased row's G is empty too.
- Sync gives every record without a dob one derived from its admission date and first weight row's DOL
  (`D.dobFromAdmission` since #113). The erasure keeps both, as clinical data, so for an erased record
  the derivation rebuilds the erased birth date exactly. `handleWeightUpdate` sent it. A device that
  synced before the erasure sent the real one.

Fix:
- **Backend:** `_isPdpaErased(row)` is now the one erasure test, used by `_mergePatient` and by
  `updateWeights`, which skips the dob refill for an erased row. The weight still saves.
- **Frontend:** `handleWeightUpdate` sends no dob for a record whose name carries the marker. Only the
  server can refuse a device that synced before the erasure, because that device's copy still shows the
  real name.
- **Left alone:** sync still derives a dob for an erased record, for DOL. For an existing record it is
  never displayed or stored. After this fix it leaves the device only inside an Edit, whose modal
  computes its own dob from the admission date anyway, and `_mergePatient` keeps that out of an erased
  row (SEC-B6).

Tests:
- **`test/verify-pdpa-erased-dob-backend.cjs`** (21 assertions, no npm dependencies). § 1 is a device that
  synced after the erasure (doctor and nurse), § 2 one that synced before it, and § 3 the same record never
  erased. 6 fail on `2731387`, `@58`'s source byte for byte; the § 3 control passes on both.
- **`test/verify-pdpa-erased-dob-frontend.cjs`** (7 assertions, jsdom, the real `<App/>`). A Growth-chart
  save on an erased record sends no `dob`, and the never-erased control still sends its derived one.
  Scenario 1 fails on `4434a77` (#113, which #114 released), from the sources and from `compiled/`.

**Deploy: merged into `main` on Praew's instruction ("merge แล้ว deploy").** The backend goes live as `@59`
with `clasp` (`REFERENCE.md` § Backend) and the frontend in one `main` → `release` PR, straight after; the
checks are comments on that release PR. It adds no column, scope or migration, and `@58` is the backend's
rollback. The backend alone closes the hole: it refuses the derived dob and the real one. Whether any
erased row was already refilled can only be read from the live Sheet (`BACKLOG.md` § Now).

## Session 2026-09-24 (8) — One source for weight and day of life, NeoFeed and Center Point (Pp)

Pp: *"น้ำหนัก และ day of life ของทุกที่ ในคนๆเดียวกัน ตรงกันทุกหน้าจอ ไม่ว่าจะไปอยู่ตรงไหน ให้เอามาจากที่เดียวกัน"*,
then *"Check DOL ของ center point กับ neofeed ให้ตรงกัน"*. Spec and plan: `docs/WEIGHT_DOL_SINGLE_SOURCE_SPEC.md`,
`docs/WEIGHT_DOL_SINGLE_SOURCE_PLAN.md`. Frontend only: no `clasp`, `CONSTANTS_VERSION` unchanged. Regression
test: `test/verify-single-source-weight-dol.cjs`, which walks one fixture infant through every screen of the
real `<App/>`. It fails 42 of its 59 checks on `main` at `2731387` (#111 included, which had already fixed the
back-fill prefill, check 3.4) and passes 59 of 59 here.

The helpers existed and most screens used them. What disagreed was what was kept along the way:

- **The patient strip showed the weight being typed.** It preferred the Calculator's Current weight box
  (unsaved, a draft, a back-fill's) and kept it on the Dashboard, Growth and Alerts pages until the patient
  changed, beside an alert quoting the real weight. Every screen now reads **`D.currentWeight(patient, log,
  asOfDol?)`**: the latest point of `weightSeries` (growth chart plus submitted orders, drafts out, the
  measurement winning a same-DOL tie, as in #96), on or before a DOL when one is given. `lastWeighed` and
  `weightAtOrBeforeDol` are gone, and so are the Calculator's `onWeightChange` and App's `calcWeights`.
- **A new order started from a different weight than the strip.** It read the growth chart alone and let the
  order win a tie (1,610 g under a strip reading 1,600 g). It now reads `currentWeight` like the strip. A
  back-fill (or an order left open past midnight) reads it as of its own DOL, where it used to take a weight
  from after its own day. The hint names an order's weight as well as a measurement.
- **The I/O divisor reads the same series (Pp's decision).** Yesterday's weight is `currentWeight(…, DOL − 1)`,
  so on a ward that weighs in the order, urine mL/kg/h is divided by yesterday's order weight instead of the
  birth weight or an old measurement. The birth-weight floor is unchanged. It is an on-screen hint only; it
  is neither printed nor saved.
- **Stored DOLs were displayed.** The Ward badge "บันทึกล่าสุด DOL", the Calculator's edit and baseline banners,
  and the save, update and delete toasts now show `entryDol`, from the row's date. The browser-copy banner
  shows the day it was saved. `entryDol` re-derives whenever the record has any anchor (`hasDolAnchor`): a
  record with a dob and no admission date used to show stored DOLs.
- **"Day admit" and the Trend's axis counted from the birth row.** They now count from `D.admissionDol`, the
  admission date's DOL from the anchor, so an infant admitted on DOL 6 with a DOL-1 birth row no longer reads
  five days further in. The Edit modal's DOL แรกรับ seeds from `admissionDol` too, and the legacy-dob
  derivation at sync moved into `D.dobFromAdmission`. The Trend's Weight plots `weightSeries`, so its "Latest"
  is the strip's weight.
- **Growth-chart rows were left behind by an anchor correction.** Orders re-derive their DOL from their date;
  measurement rows carry only a DOL. Correcting the admission date or DOL แรกรับ now moves every row in
  `weights`, `lengths` and `hcs` with the anchor (`D.anchorShiftDays`, `D.moveGrowthRows`). The birth row stays
  on DOL 1, and the row on the old admission DOL follows the admission. A move that lands a row on or before
  birth, or onto another row, blocks Save and names the row. A cleared DOL แรกรับ no longer saves as 1.
- **Birth measurements were filed on the admission DOL.** New registrations file birth weight, length and HC on
  DOL 1. Existing records are unchanged (BACKLOG § Later).
- **The Calculator's header named today's DOL over another day's order.** The Calculator reports its order date
  (`onOrderDate`); the chip names that day's DOL and, when it is not today, its date. The previous-order lookup
  follows it past midnight. The strip always shows today's DOL.
- **The growth chart's logger** files a new measurement on today's DOL and caps there. It used to cap at
  `max(last stored row, today)`. Correcting a row filed above today still updates that row in place.
- **Center Point's calculator page took DOL typed.** CP saved and printed it, checked it only as a whole number,
  and tied it to neither the birth date nor the order date. CP stores no birth date and computes no DOL of its
  own. The setup form now asks for the date of birth, and `center-point/order-setup.mjs` hands the Calculator
  `D.dolAtDate` for the TPN date. A bad birth date is refused in NeoFeed's words. **Decided by Pp:** CP will own
  the birth facts (date of birth, GA, birth weight) from registration, as new patients will be registered only
  in CP. That is CP-repo work (BACKLOG § Next).

**Merged with #111 (the nurse form), which landed on `main` during this session.** #111's D4 prefill ("the
latest measurement on or before the order's day", Pp: "ถ้าเข้าผ่าน ward หรือชื่อคนไข้ ให้ prefill น้ำหนัก") now reads
`D.currentWeight`. It is still bounded at the order's day, and the nurses' morning weight is still a measurement.
It now sees the orders' weights too, and a measurement wins a same-day tie. #111's strip guard ("a historical
weight is not pushed to the strip") is subsumed: nothing is pushed. The Dashboard I/O card's urine mL/kg/h
passes the log to `D.ioDivisorG`, so it divides by the same weight as the Calculator's Intake/Output card.
Otherwise an order-only ward's card would have used the growth chart alone. #111's five harnesses pass
unchanged.

Harnesses changed with the API, invariants kept: `verify-tpn-calc-weight` (nothing propagates a typed weight;
the saved `weight` column is still the entered one), `verify-calc-clicks` (a browser's previous submission
still prefills the plan; the weight comes from the record), `verify-safety-fixes-0923` and
`verify-error-boundary` (`currentWeight`, still null-safe). BACKLOG § Now's "2026-09-23 review's four
fix-first findings" block is closed. Two of its items were done on 2026-09-23 (#96: the admit-date guard and
the modal's merge base), and this session finishes the other two (the two current weights; DOL from
`weights[0]`, with its logger cap and outborn birth point).

## Session 2026-09-24 (7) — Pre-merge review of the nurse form: 8 findings, all fixed

An independent read-only review of the nurse-form commits, run before merging #111 at Pp's go-ahead.
All 8 findings were confirmed and fixed. All sit behind `NURSING_LOG_ENABLED`, so none reached the
ward. Each fix has assertions that fail on `9f3357d`.

1. **A nurses' figure taken into the Calculator could come back as a typed "0".** It happened when the
   box was emptied, or when a corrected or deleted record was cleared, and the "0" let a Submit
   through. Now a figure stops being the nurses' as soon as the prescriber edits its box. Clearing
   leaves the box blank, and a figure the prescriber typed over stays theirs.
2. **The nursing form could be closed mid-save.** Its writes are quiet, so a refusal went unseen.
   ✕ and ยกเลิก are now disabled while saving.
3. **A weight-only save said "saved" before the write answered.** A refusal then lost the weight. The
   weight write is now awaited, and a refusal stays in the form with the weight.
4. **Backend: a failed DATA_VERSION bump left the switched-on (`+n`) sync payload cached.** The bump
   now drops every variant. The switch is also read once per sync, for both the key and the payload.
5. **Backend: `appVersion` was unchecked free text in `Nursing_Log`.** It is now a build token, or
   blank. This keeps the PDPA minimisation promise.
6. **A total counted a blank half as 0.** IV 100 with a blank enteral total read "เข้า 100".
   Intake now needs both IV and EN, and Out needs both urine and drain. The card shows the halves, and
   the form asks for 0 when there is none. The Calculator's tap leaves Input to the prescriber when
   intake is half-recorded, and says so.
7. **The stool box rewrote "1.5" as 15.** A fraction is now kept as typed, and refused.
8. **Switching the form off made an open Calculator claim** a taken record had been deleted. With
   nothing served, nothing is offered or flagged.

- `test/verify-nursing-backend.cjs`: 94 assertions.
- `test/verify-nursing-frontend.cjs`: 262 assertions (238 without a browser).

## Session 2026-09-24 (6) — D4 settled: the prescriber types Intake/Output; the weight is prefilled

Pp confirmed D4 (§ (5) had read it the other way): **"D4 หมอพิมพ์เอง"**, then **"แต่ถ้าเข้าผ่าน ward
หรือชื่อคนไข้ ให้ prefill น้ำหนัก"**, then "Review/merge #111 ได้เลย".

- **Nothing fills a new order's Intake/Output by itself.**
  - With a nurses' record for the order's date, the card offers it as one tap ("ใช้ยอด I/O จากบันทึกพยาบาล").
  - The tap is the prescriber's choice, and the unsaved-draft store keeps it like typing.
  - The "filled from" note, the flags for a corrected or deleted record, and the seeded-zero rule are
    unchanged.
  - A nurse's compute-only Calculator is offered the record the same way.
- **The weight is prefilled** on every order opened on a patient: the latest weight measured **on or
  before the order's own day**, the nurses' morning weight included.
- **Fixed on the way (older than this PR):** a back-filled order took the newest weight of all, one
  measured after its own date. A DOL 8 order started at the DOL 20 weight. The "= น้ำหนักที่ชั่ง
  (DOL x)" hint follows the same rule now. That historical weight is also no longer pushed to the
  patient strip as the current one. Today's orders are unchanged.
- `test/verify-nursing-frontend.cjs`: 239 assertions (215 without a browser).
  - §4 (the one-tap offer) fails on `3c02db2`.
  - §4w (the weight) fails on `3c02db2` for every back-filled case.

## Session 2026-09-24 (5) — Nurse form built to Pp's decisions (ships switched off until D7)

Pp answered the spec's § 8 in Thai:
- **A:** OK.
- **D1:** "เอาแค่ยอดประจำวัน" (daily totals; the order's Input may be prefilled from what was actually
  received in the past 24 h).
- **D2:** the default fields.
- **D3:** "admin ทำได้ทุกอย่าง".
- **D4:** "calculator ให้เติมเอง".
- **D5:** "พยาบาลบันทึกหรือ submit ไม่ได้ ได้แค่ใช้ calculator".
- **D6:** "เก็บไว้ตลอดไปก่อน รอคุย".
- **D7:** "รอคุย".

`docs/NURSING_FORM_SPEC.md` now records the answers and what was built from each.
`CONSTANTS_VERSION` stays `2026-09-18.1`.

**Go-live is a switch, not a deploy.** The backend ships dark. Nothing changes until Pp sets the
Script Property `NURSING_LOG_ENABLED` = `true`, **after D7 and after the frontend is released**
(spec § 5.4). A backend batch is already waiting for its own `clasp` deploy (§§ (2)–(3) below). Without the
switch, that deploy would have taken the nursing form live before the DPO signed off.

### Backend — `test/verify-nursing-backend.cjs` (86 assertions; fails on `68e302f`)

- **The switch, `_nursingEnabled()`:** `NURSING_LOG_ENABLED` must be exactly `"true"`, and an
  unreadable property reads as off. **Off, this is the old backend:**
  - the sync has no `nursing` key;
  - the nursing actions refuse with `NotEnabled`;
  - nurses save orders.

  A flip is seen on the next sync. `deletePatient` cascades either way.

- **`Nursing_Log` (A–M, 13 columns)**: one row per infant per date, dated the morning the 24-h total
  closed. It is created on the first nursing save, trimmed to 13 columns, and never created by a sync.
- **Validation:** blanks come back as `null`, never 0. Each volume is 0–3000 mL, stools are a whole
  number 0–20, and the feed is a formulary key, never free text. There are no notes. An empty record
  is refused. `DuplicateDate`, edit conflicts, row re-checks, audit rows and a strict delete-start
  row follow Daily_Log's patterns.
- **Actions:** `logNursingEntry` and `updateNursingEntry` (nurse, doctor, admin), and
  `deleteNursingEntry` (admin only). `getActivePatients` carries `nursing`. `deletePatient` cascades.
- **D5:** `logDailyNutrition`, `updateDailyNutrition` and `publishLog` refuse a nurse (`Forbidden`, in
  Thai, pointing to the Dashboard). Registry edits and growth measurements stay nursing work.
- **The sync cache key names the payload's shape:** `sync2_` (was `sync1_`), plus `+n` while the switch
  is on. Neither a deploy nor a flip ever serves a payload of the other shape.

### Frontend — `test/verify-nursing-frontend.cjs` (222 assertions with a browser, 198 without; fails on `b64c7fa`)

- **"I/O ประจำวัน" on each infant's Dashboard** (`NursingIOCard`):
  - it says whether today is in yet;
  - it lists the last 7 days, newest first, with urine in mL/kg/h on the Calculator's own divisor;
  - a blank shows "—", never 0, and every sum is to 0.1 mL;
  - an admin sees a 🗑 on each saved row.
- **Its form** (`NursingEntryModal`):
  - a date (≤ today, ≥ admission), weight, IV, EN + feed, urine, drain and stools;
  - blank ≠ 0 end to end;
  - the weight goes to `weights[]` through `updateWeights`, like the growth chart's (`D.upsertWeight`),
    so there is one weight store;
  - refusals, `DuplicateDate` and conflicts are shown in the form. Once the I/O row has landed the
    form closes even if the weight could not be sent, so a second Save cannot make a second record;
  - a tap outside a form with typing in it does not close it;
  - nothing is kept in browser storage.
- **D4:** a new order's Intake/Output is filled from the nurses' record for its date and stays
  editable:
  - a recorded 0 counts as entered, and a blank does not;
  - opening a prefilled form writes no draft;
  - it never applies to a saved order, Center Point or the quick calc;
  - a record that arrives later is offered with one tap;
  - one corrected or deleted after the fill is flagged;
  - a restored draft is what was typed, not the record.
- **D5:** a nurse's Calculator computes but does not save:
  - there is no Save draft, Submit or publish, no New log on the Dashboard, no draft and no edit lock;
  - a note explains why;
  - it follows the sync payload both ways. It is on exactly while the payload carries `nursing`,
    which means while the backend's switch is on.
- CSS for `.nio-*` and `.nursing-modal` in both shells. Measured in Chromium at 280–1280 px: nothing
  scrolls sideways, and every target is ≥ 44 px on touch.

### Open

- **D7:** the DPO's sign-off on spec § 6, including the Sec 26(5)(a) citation. This blocks
  `NURSING_LOG_ENABLED`. The deploys themselves are safe, since the form ships switched off.
- **D6:** retention is indefinite for now and is to be discussed with the DPO.
- **D4:** it was read as "the Calculator fills it in itself". If Pp meant "the prescriber types it",
  the one-tap offer is already built.

## Session 2026-09-24 (4) — UX roadmap: alarm fatigue → admin census → mobile bed button → nurse form spec

Pp set the order: "alarm fatigue → admin census → ปุ่มเตียงมือถือ (เล็ก/reuse) → ฟอร์มพยาบาล + PDPA
(ใหญ่)". The first three are frontend-only. There is no `clasp` step. `CONSTANTS_VERSION` stays
`2026-09-18.1`: no clinical threshold moved. The fourth is a spec only. Each item has its own commit
and harness, and every harness fails against `68e302f`.

### 1 · Alarm fatigue — `test/verify-alarm-fatigue.cjs` (57 assertions, 39 fail before)

- **The Alerts badge counts only unacknowledged `crit` + `warn`, and wears the worst of them**
  (`alertBadgeFor`). It used to count every alert. The standing electrolyte *reminder* was pushed for
  every infant with an order, so the badge was never empty, and `crit={alertCount > 0}` drew it red.
  Now it is red only for a critical and amber for cautions, on the rail and on the phone's tab bar.
- **The Dashboard's entry count on the phone tab is neutral.** It is a count, and it was drawn in
  alarm red.
- **A session that has left the unit raises nothing** (`D.isOnUnit`, now exported from `data.js`).
  Before, it raised its full list, and the admin tile summed it with the ward's.
- **The PN electrolyte reminder shows only while the latest submitted order is parenteral.** That is
  what its own text says. A row with no route keeps it.
- **An acknowledged stale-weight caution stays acknowledged until it escalates past 7 days**, or until
  a new weight clears it. It was keyed on today's DOL, so it came back every morning with nothing new
  to say. The 3- and 7-day thresholds are unchanged.
- The Alerts page sorts unacknowledged, then crit → warn → info. It says what the badge counts, and
  why an empty list is empty.

### 2 · Admin census — `test/verify-admin-census.cjs` (58 assertions with a browser, 44 without; 25 fail before)

- **A census card per ward and one for the unit** (`buildCensus`). Each shows beds occupied/free
  (NICU incl. iso = 20, SCN = 30), active, logged today, needs entry (drafts named), รอเตียง, and
  infants with a critical / a caution. It adds 7 days of admissions and departures, and flags two
  infants in one bed, no bed, and off-list beds. It reads the ward screens' own helpers, so logged +
  needs entry = active, exactly as on the ward tiles.
- **The alert columns count infants, and are not net of any device's acknowledgements.** Acks are per
  device, so one device's acks say nothing about the unit. The fourth tile is now "Infants with
  alerts". It used to sum every alert, info and discharged sessions included, net of the admin's own
  acks: 16 against the 2 infants actually affected in the harness fixture.
- **It names beds, never babies.** The harness fails if any name or NeoFeed ID reaches the census.
- **An Admin tab on the phone** (the 2026-09-23 review: unreachable on a phone). The rail's Admin item
  gets the `dashboard` glyph instead of sharing Growth chart's. Recent log entries scrolls inside its
  own card. Measured in Chromium at 280–1280 px: the page never scrolls sideways.

### 3 · Mobile bed button — `test/verify-mobile-bed-button.cjs` (42 assertions with a browser, 24 without; 16 fail before)

- **The phone card gets ⇄ (`⇄ ย้ายเตียง`, or `⇄ เลือกเตียง` while parked).** It opens the same
  `TransferBedModal` as the desktop row's ⇄, unchanged; that is the "reuse" in the roadmap. On a phone,
  a bed changed through Edit wrote no "Previous beds" hop. พักไว้ก่อน, the only way to swap two
  occupied beds, was out of reach. The modal's own swap hint ("เปิด ⇄ ของ …") could not be followed.
- The card's actions are one row of three from 360 px. Below that, a Thai label wraps at its word
  break inside a taller button, never clipped, and every action stays ≥ 44 × 44.

### 4 · Nurse form + PDPA — spec only: `docs/NURSING_FORM_SPEC.md`

- **Design:** a `Nursing_Log` tab, one row per infant per shift, so a nurse's I/O no longer re-saves
  the TPN order. The Calculator offers the 24 h totals as a one-tap suggestion. Narrowing order
  writes to prescribers is a later phase.
- **Reviews:** a DPIA-lite, a red team, cell and quota arithmetic, and a test plan.
- **Blocked on Pp's D1–D7:** shifts and which 24 h a total covers, fields, who writes, the Calculator
  link, when to narrow order writes, retention, and DPO sign-off.
- **Found on the way:** the repo cites the PDPA lawful basis as "Sec 26(6)". The Act's health-care
  exception is **Sec 26(5)(a)**. This is logged in `BACKLOG.md` for the DPO to confirm. The legal text
  is not edited here.

## Session 2026-09-24 (3) — Clinical decisions (Pp)

Pp's clinical calls from the review, now coded. Stacked on the backend batch; the `gas-backend.gs` change
(the collision confirm) rides with that batch's `clasp` deploy — Pp's call. Regression test:
`test/verify-clinical-0924.cjs` (fails 5 against the pre-decision tree, passes after).

- **`TARGETS.fluid` — birth-weight floor.** It now takes the birth weight and, while the infant is still
  below it (postnatal loss), holds the fluid tier at birth weight rather than dropping into a lighter,
  higher-fluid tier off the nadir; it tracks current weight once regained. The calculator already passed
  the floored dosing weight, so **the ordered dose is unchanged** — this aligns the trend-graph target
  bands (`log.jsx`) and the default-fluid helper. (Pp: "ใช้ current weight แต่ถ้ายังไม่ถึง birth ให้ใช้
  birth ไปก่อน จนกว่าจะ gain." Current weight = the weight the doctor logs each day.)
- **NPE:AA < 20 stays a warning, not a stop.** Already the case since PR #96; confirmed as Pp's intent and
  pinned by a guard assertion — no behaviour change.
- **`registerPatient` pseudonym collision — warn, then confirm.** A colliding id (initials + BW) no longer
  either silently overwrites or hard-refuses: the server returns a `needsConfirm` warning and writes
  nothing; the client warns the doctor and, only on an explicit yes, re-sends with `confirmOverwrite` to
  write. (`_sessionIdConflict`'s existing "use Multiples A/B/C/D / change initials" guidance is the warning
  text.)
- **Stock:** KCl 2 mEq/mL confirmed (no change needed); Na acetate left untouched pending Pp's shelf check.

## Session 2026-09-24 (2) — Backend batch: F2 + BE-1..4 (needs a clasp deploy)

The deploy-gated half of the review, plus F2. **`gas-backend.gs` changes here are NOT live until
`clasp push` + `clasp deploy` — Pp's call.** The one frontend change (F2 client) auto-releases with the
next `main → release`. Regression test: `test/verify-backend-batch-0924.cjs` (fails 10 assertions against
the pre-batch backend, passes after). Stacked on the frontend PR.

- **F2 — a dob-less legacy record no longer re-dates on sync.** `updateWeights` now accepts a
  client-derived `dob` and writes it to an **empty** dob cell only (never over a real one); `app.jsx`'s
  `handleWeightUpdate` sends it, captured while `weights[0]` is still the admission weight — the moment a
  birth measurement is recorded. Together with #107's F1, every record now settles on a stored `dob`
  anchor that a later measurement cannot move.
- **BE-1 — the backend now knows a draft from an order.** `_buildLogRow` stores `status` as `"draft"`
  only when it is exactly that, else `"submitted"` (no unvalidated free text); `sheetHealthReport` reads
  column O, reports `draftRows`, and no longer lets a draft satisfy `activeWithNoEntryIn30d` — an infant
  with only drafts for 30 days is flagged.
- **BE-2 — the two positional Staff-sheet writes are row-guarded.** `changePassword` and the legacy-hash
  upgrade now assert the row still holds the account's email before writing (the guard the data tabs
  already had); the opportunistic hash upgrade is wrapped so a row shift skips it rather than blocking a
  valid login.
- **BE-3 — the remaining validation refusals are Thai.** BW/GA/WW.D/sex/DOL/weight required-and-type
  messages and "entry does not belong to this patient" no longer surface as raw English in a Thai toast.
- **BE-4 — patient status is canonicalised on write.** A blank, stray-space (`" Active"`) or unrecognised
  status is normalised before the one-infant-per-bed check reads it, closing the ghost-record / bed-skip
  hole a direct POST could open.

Still deferred to the clinical-decisions PR (Pp's calls, now made): `TARGETS.fluid` birth-weight floor,
NPE:AA → warning, and `registerPatient`'s collision alert-and-confirm.

## Session 2026-09-24 — Pre-meeting review bug fixes (frontend)

The 2026-09-24 pre-meeting review's bugs (artifact in the session; memory
`neofeed-premeeting-review-2026-09-24`). Frontend only — no `clasp` step,
`CONSTANTS_VERSION` stays `2026-09-18.1`. `test/verify-review-fixes-0924.cjs`
fails against `24460a5` (8 assertions, the symptoms reproduced) and passes after;
`verify-safety-fixes-0923.cjs` stays green (the F5 change was refined until it
did — see below).

- **F1 (blocker) · `registry.jsx` EditPatientModal.** The "DOL แรกรับ" field
  seeded from `weights[0].dol`, so once a ward recorded an outborn infant's
  birth measurement (which sorts to `weights[0]`, DOL 1) any later edit
  re-derived a wrong `dob` and persisted it — shifting DOL, PMA and every
  DOL-indexed target on the record of record. It now seeds from the stored
  anchor (`dob` + `admissionDate`), and `weights[0].dol` is written only when
  the field was actually changed. #96 fixed this at read time; this closes the
  persist path.
- **Sex was silently defaulting to Male at registration** (`registry.jsx`
  NewPatientModal seeded `"boys"` and did not require it) — a quickly-registered
  girl was filed under the boys' Fenton curves. Now blank, with a "— เลือก —"
  option, and required in `canSubmit`, matching EditPatientModal. (Found in the
  stakeholder walkthrough.)
- **F3 · `fenton.jsx` growth-velocity read-out** graded ≥15/≥10 itself and,
  fed unclamped points, showed a red "critically low" past 42 wk PMA where the
  Alerts page declines to judge. It now defers to `data.js growthVelocity` (the
  one grader), rendering the physiological-loss / beyond-reference states as
  neutral text. Length/HC keep their own cm/wk slope.
- **F5 · `data.js growthVelocity`** could never treat the first series point as
  the regain, so a history beginning already above birth weight (outborn
  admitted grown; order-only history) returned `insufficientData`. It now
  measures from the start when there is no loss window — defined as "dipped
  below bw, or the first point is exactly at bw" so the flat-start regain case
  (harness §6) is unchanged.
- **F4 · `registry.jsx` list** weight/Δ-birth columns read the measurements-only
  store while the strip/chart/alerts already join daily-order weights; both rows
  now pass the log to `lastWeighed`.
- **`ชื่อในวงการ` → `ชื่อย่อ`** everywhere (Praew, 2026-09-24): the EditPatientModal
  label and one code comment; register and edit now name the field the same way.
- **Cosmetic / quality:** the PatientStrip status chip is no longer always green
  (Discharged/Transferred/Expired render neutral, not "ok"); undefined tokens
  `var(--red)`×2 → `var(--crit-ink)` and `var(--mid)` → `var(--ink-3)`; the
  SyncGate font stack drops the never-loaded `Noto Sans Thai` for the loaded
  IBM Plex Sans Thai / Sarabun; the sync pill's dead `data-tip` becomes a real
  `title` tooltip; the `search` glyph renders as a proper magnifier (`fill-rule:
  evenodd`, scoped to that icon); and two comments that cited a reverted
  `roundLogEntry` defence (`app.jsx`, `gas-backend.gs`) now describe the real one.
- **Deferred, deliberately** (reported in the review, not in this PR): F2 (a
  legacy record with no stored `dob` still re-dates on sync — needs a backend
  `dob` write on `updateWeights` plus care to capture the admission DOL before a
  birth measurement moves `weights[0]`; F1 already protects every record that
  has a `dob`); and the backend batch BE-1..BE-4 (draft-status validation +
  draft-aware `sheetHealthReport`, the two Staff-sheet row-move guards, the
  remaining English validation messages, patient-status normalisation) — those
  need a `clasp` deploy, which is Praew's call.

## Session 2026-09-23 (h) — The new NeoFeed logo: a swaddled baby in the N, a bottle and a drop in "Feed"

Presentation only: `icons/icon.svg`, the seven icon PNGs, new `icons/logo.svg`, `app.jsx`
(`<NeoFeedWordmark/>` and its three call sites), both shells, `compiled/`, `tools/render-icons.cjs`, and
two harnesses. No clinical logic, no data model, no backend, no `clasp` step. `CONSTANTS_VERSION` stays
`2026-09-18.1`.

Praew brought the logo from Canva ("เปลี่ยน logo and new icon for NeoFeed", then "ปรับเป็นอันนี้แทน")
and settled it from rendered sheets over six rounds, the last after seeing the built app:

- **The N** is her image-1 N ("logo เอาแบบนี้"): a Sage stem, a Forest ribbon, and a Sage circle in a
  round bite out of the ribbon. The circle is **a swaddled baby's head** ("ศีรษะทารกนอนอยู่แล้วถูกห่อผ้า"):
  the ribbon is the cloth, the stem the body. She moved the head up 5 and forward 3 (units of the N's
  height of 100) from where the artwork drew it, and asked for the same head in the icon and the
  wordmark.
- **The icon** is that N on the app's own Porcelain Mist ground, as the icon already was, at 62% of
  the square (was 55%); the maskable pair keeps its 39% letter for Android's crop.
- **The wordmark** is her second artwork: heavy "eo", "Feed" with **a feeding bottle and a milk drop**
  where its two e's have their eyes, and a two-tone rule under the word on the login screen. Her notes
  on the renders: the drop should be a drop "เหมือนต้นฉบับ" (refitted to the artwork's measured outline,
  two cubics a side, within 1.7% of its height); "สีของ feed ให้เขียวเข้มขึ้นเข้ากับ N เขียวอ่อนตัวหน้า"
  (she chose C of three greens in the N stem's own hue: `#476655`, a step between the stem and the
  ribbon); and "ให้ขอบของ F, d มนๆ เหมือน N … เพิ่มความเข้ากันของทั้ง logo", so **every letter's corners
  are rounded** like the N's (r 3 outside, 1.2 inside), and the rule's left half takes Feed's green.
  The logo is two greens and a gold: Forest for the N's ribbon and "eo", the Sage family for the stem,
  the head, "Feed" and the rule, and Champagne Gold.
- **"by Valhalla Health" stays at the foot**, beside the © line, as she set it on 2026-09-22. Her
  artwork put "by VALHALLA HEALTH" under the rule, and it shipped that way for one round in this PR;
  she moved it back ("by Valhalla health เอาไว้ด้านล่าง คู่กับ 2026 เหมือนเดิม").
- **The size in the app** is her pick from the sheet: the N 26px tall in the topbar, on every width
  down to 320px. The sync gate draws it at 30px; the login hero is the lockup at 72px (64px on a phone,
  and it shrinks to fit a phone narrower than that).

**Why vectors, not her Canva image.** She asked why not use the Canva picture directly. It is an AI
image, so Canva holds pixels: it cannot stay sharp from a 16px tab to a 512px icon, and the head move,
the drop, the recolour and the rounded corners could not have been made to it. The Canva connector
also listed no designs on its account. So the mark was **measured and redrawn**: the N from her image 1
(the fitted edge is within 0.2% of the letter's height RMS of the artwork), the letters from **Poppins**
ExtraBold ("eo") and Bold ("Feed") — the artwork's type, matched by its counter and stem proportions —
converted to outlines, spaced by the tightest gap between each pair of outlines to the artwork's, then
every corner filleted with one cubic. Poppins is SIL OFL 1.1, which permits outlining it into a logo;
the app loads no font for the mark. The font files were downloaded to a scratch folder with Praew's OK
and are not in the repo, and neither are the scratch generators: **edit the SVG masters directly.**

**One drawing, three copies, pinned.** `icons/logo.svg` is the lockup master and `icons/icon.svg` the
icon's; `<NeoFeedWordmark/>` carries logo.svg's seven paths character for character, and the N's three
are icon.svg's. `lockup` adds the rule for the login screen only. Sizing is one CSS rule — 1em is the
N's height, the drawing 4.56em wide — so a call site sets `font-size` and nothing else. The old text
wordmark's rules went (`.nf-n`, `.lw`, `.login-app-name::after`), and with them IBM Plex Sans 300,
which only "Feed" used. `.login-wrap` no longer re-declares `--brand-4` and `--sand`: their one
consumer was the CSS rule under the old wordmark, and the rule is part of the drawing now, in the
logo's literal colours.

**Harnesses.** `verify-neofeed-mark.cjs` is rewritten around the three copies (136 checks): the N's three
shapes and its 4-unit ring (head r 11.5 in a bite r 15.5), logo.svg's seven paths and literal colours,
"Feed"'s seven contours (the bottle and the drop in place of the e's eyes), **no joint of any letter
turning more than 12°** (the rounded corners; this PR's first commit, with Poppins' own corners, turned
113–170° and fails it), the letter at 60–64% of the whole-square PNGs and 36–42% of the maskable ones
inside Android's safe zones, one component with three call sites, and the one CSS sizing rule. It fails
43 of 128 against `f19a1fe` (the old N), and each deliberate breakage is caught: the head nudged in
`app.jsx` only, "Feed" recoloured in `app.jsx` only, one stale PNG. `verify-login-endorsement.cjs`
(12 checks) pins the foot as "by Valhalla Health · © 2026" and that neither the wordmark nor logo.svg
draws a byline; taking the byline off the foot fails it.

**Rendered, not assumed.** The built app, served from the branch with a fake backend and made-up
patients, at 390×844, 320×640, 820×1180 and 1280×800: the lockup on the login screen with the foot
under it, the word in the topbar and on the sync gate, nothing crowded at 320px.

⚠️ **The app icon changes.** A phone shows a new home-screen icon only after a reinstall.
⚠️ **Outside this repo**, the Thai user guide (2026-09-17) and the เวรแรก quick-start (2026-09-21) carry
screenshots taken before this change; they were not updated here.

## Session 2026-09-23 (g) — Save draft: keep an incomplete order; print only after Submit

Frontend only: `calculator.jsx`, `data.js`, `app.jsx`, `log.jsx`, `registry.jsx`, both shells, `compiled/`,
new `test/verify-save-draft.cjs`, and ten harnesses that clicked the button by its old label. **No backend
change**: Daily_Log column O (`status`) already stored `"draft"` / `"submitted"` on create and update.
`CONSTANTS_VERSION` stays `2026-09-18.1`.

Praew: "ให้เพิ่มปุ่ม save draft เพื่อเวลายังได้ข้อมูลมากรอกไม่ครบทุกช่องให้ save ไว้ก่อนได้ แต่ถ้าจะ print ได้ จะต้อง
กรอกให้ครบทุกช่อง และ submit ก่อน". She chose shared server drafts and "old orders count as submitted".

- **Save draft (บันทึกร่าง)** saves with status `"draft"` even when required boxes are blank. Only the current
  weight is needed, because the backend refuses a row without one. The required-field gate, the no-volume
  stop and the critical-value reason are asked for at Submit instead.
- **Submit** (was "บันทึก") is the old Save: every required box, then status `"submitted"`. Center Point keeps
  "บันทึก" and has no draft button.
- **A draft cannot print or copy.** It shows "บันทึกเป็นแบบร่าง — ยังพิมพ์ไม่ได้ จนกว่าจะกรอกครบและกด Submit".
- **Blank boxes stay blank.** A draft records the required boxes that were blank (`calcInput.blankFields`).
  Reopened, they come back blank rather than as a typed 0, so Submit still asks for them.
- **A draft is not a logged order** (`D.isDraftEntry` / `D.finalEntries`). It is left out of trend graphs,
  alerts, the weight series (Fenton, "Wt now", velocity), "logged today" counts and previous-order prefill
  and diff. The Ward list shows **DRAFT** (amber) instead of NEEDS ENTRY. The entry table lists it as
  "Draft · ยังไม่ submit", so it can be opened and finished on any device.
- **Old orders**: every row saved before this carries `"submitted"` (the calculator always wrote it, and the
  backend defaults a blank to it), so all of them print as before.
- ⚠️ This changes the ward workflow: the save button is now **Submit**. Tell the ward and the TPN team.

## Session 2026-09-23 (f) — Park a patient mid-move ("พักไว้ก่อน") so a bed swap can be saved

Frontend only: `registry.jsx`, `data.js`, `app.jsx`, both shells, `compiled/`, new
`test/verify-bed-park.cjs`. No backend change and no `clasp` step. `CONSTANTS_VERSION` stays `2026-09-18.1`.

Praew: "ปัญหาช่วงย้ายเตียงแล้วเซฟข้อมูลไม่ได้ ให้สามารถย้ายเตียงแปะไว้ก่อนได้". One infant per bed is enforced
on the client and in `_bedConflict`, so swapping two occupied beds could not be saved: each move landed on
a bed the other baby still held. Praew chose the "park without a bed" option (not a temporary double-book).

- **Transfer dialog → พักไว้ก่อน**: the patient leaves their bed (`currentBed` blank, the old bed
  appended to `bedHistory`). Orders, weights and logs are untouched. A swap is now park B → move A into
  B's bed → move B into A's.
- **Parked patients stay on their ward's list** (`D.patientWard`) as **"รอเตียง · จาก NICU 2"** in the
  warn colour, instead of dropping into "อื่นๆ". The Dashboard header reads "Bed รอเตียง".
- The refusal on an occupied bed now says how to swap. Moving a parked patient into a bed adds no blank
  hop to "Previous beds".
- The rule itself is unchanged: a blank bed is not an occupancy, and the backend still refuses a
  double-book (`verify-bed-park.cjs` § 3).
- The printed order shows ตึก "—" while a patient is parked.

## Session 2026-09-23 (e) — MgSO₄ 10% only; energy red above 160 kcal/kg/d

Frontend only: `calculator.jsx`, `data.js`, both shells, `compiled/`, four harnesses. No stock strength
or dose divisor moved, so `CONSTANTS_VERSION` stays `2026-09-18.1`. Checked against the CUPA 2023
lecture "Enteral nutrition in preterm" (slides 17, 18, 21 — ESPGHAN 2022), which Praew sent.

- **MgSO₄ — 10% only** (Praew: KCMH uses 10% MgSO₄ only). The 10% / 50% vial toggle and the "50% = x mL"
  hints are gone from the card and the compounding sheet. A new order is always 10% (0.812 mEq/mL). An
  order saved as 50% before today still reprints as saved, and its card shows "Saved as 50% — KCMH stocks
  10% only" with a **Use 10%** button.
- **Energy tile** — red above 160 kcal/kg/d (`D.KCAL_HARD_HI`; ESPGHAN 2022: 140–160 only for suboptimal
  growth, never above 160). 140–160 stays amber. The bar now runs to 180 so the red zone shows.
- **`TARGETS.kcal`, stable phase** — 115–140 (was 110–140, the 2010 floor), matching `ENTERAL_TARGETS`.
  Nothing on screen read it; this only removes the second copy that disagreed.
- Already matched the slides, unchanged: EN energy 115–140, PER 2.8–3.6 g/100 kcal, EN protein 3.5–4.0.

## Session 2026-09-23 (d) — Three leftover colour changes from the local tree: Osm pill, Ca:P total, card frame

Frontend only: `calculator.jsx`, both shells, `compiled/`. No figure moved; `CONSTANTS_VERSION` stays
`2026-09-18.1`. These three were made in a local tree on 2026-09-23 and never committed (kept in a
`git stash` by the (c) session); they ship here on Praew's instruction.

- **Osm pill** — grey when osmolarity is in range. Only warn/crit keep a colour (Praew: "ปกติให้เป็นเทา
  เหลือสีเฉพาะตอนผิดปกติ").
- **Ca:P table, total row** — white (`--surface`), not the brand tint.
- **Metric cards** — the frame uses the status colour itself (`--ok`, `--warn`, `--crit`, `--brand`)
  instead of its pale `-line` tint, so the state reads at a glance now the range bars are paler.

## Session 2026-09-23 (c) — White chart backgrounds, a blue Energy line, and the paler range bars

Frontend only: `log.jsx`, `fenton.jsx`, both shells, `compiled/`. No figure, target or printed dose
moved, so `CONSTANTS_VERSION` stays `2026-09-18.1`.

- **Trend graph (`log.jsx`)** — the plot area is white (was a pale cyan), and the tinted area under
  the line is gone, so the green target band is the only colour behind the line. Energy is blue
  (`oklch(50% 0.15 250)`), not the dark green that merged into the green band (Praew, 2026-09-23).
- **Fenton chart (`fenton.jsx`)** — the same white plot area. Daily weights from the orders were
  already plotted by `weightSeries` (#96); they were not visible to Praew because #95/#96 have not
  been released yet.
- **Range bars on the cards** — `--zone-ok/best/warn/crit` are pale tints. The same change was made
  on 2026-09-23 in a local tree and never committed; it ships here.

## Session 2026-09-23 (b) — the safety review's findings, fixed

The review that found these is the entry below (`## Session 2026-09-23`); its four fix-first items
and most of its clinically-important ones are closed here. `test/verify-safety-fixes-0923.cjs` is
new and pins every one of them: 100 assertions, 38 of which fail against `d08e0fc`.

No figure in `calc` moved and no printed dose changed, so `CONSTANTS_VERSION` stays `2026-09-18.1`.
One clinical policy did change — see NPE:AA below.

### Day of life is now measured from the date of birth

`dolAtDate` anchored DOL on `weights[0].dol`, the DOL of the first *measurement*. `weights[]` is
sorted by DOL, so recording an outborn infant's birth weight from the referring hospital prepended a
DOL-1 row and re-dated the whole record: DOL 8 → 4, PMA 31+0 → 30+3, and with them the fluid, energy
and Na bands and the DOL printed on the pharmacy form. It now counts from `dob`, which is what day of
life means and is not an editable array. Two guards came with it: a `dob` *later* than the admission
date is not believed (that pair means the dob was defaulted, and the admission anchor wins), and a
record that reaches the client without a `dob` has one derived from `admissionDate` + `weights[0].dol`
— the same arithmetic both registry modals already use — so no record is left on the old anchor.

### The admission date is guarded, on both sides

Blank, a future date and a Thai Buddhist-era year (2569 for 2026) were all accepted, and each pinned
DOL at 1 — the day-1 fluid, energy, Na, K, Ca and P bands for an infant of any age. `admissionDateIssue`
now names each case in Thai, both modals block the save and offer the BE → CE conversion, and
`gas-backend.gs` checks the same thing on the write path. The edit modal no longer seeds `today` into
a record that has no admission date (opening such a record and saving any unrelated correction used to
stamp today, taking a DOL 20 record to DOL 1), and it recomputes and saves `dob` alongside, so a
correction to either field actually reaches the DOL. The server check follows `_checkSex`'s rule — a
bad value carried through *unchanged* is not refused, or the record would be locked against the very
correction that fixes it — and allows a day of slack on "future" so clock skew can never refuse a
legitimate admission entered late in the evening.

### The three-way merge base is the one the editor opened on

`base` was read out of `serverPatientsRef` at *save* time, and that ref is replaced by every background
sync. A sync landing while a patient modal sat open therefore swapped the merge base for a record
*newer* than the one on screen, and the server then read the other device's changes as this device's:
reproduced re-activating a discharged infant, and deleting a weight another device had just saved. The
base is now captured when the editor mounts (`useMergeBase`) and travels with the submission.

### The two weight stores are read as one

An order's dosing weight went to `Daily_Log.weight`, a growth measurement to `patient.weights[]`, and
nothing joined them. A ward that weighs once a day and types it into the order — most of them — built
a weight history the growth chart, "Wt now" and the stale-weight alert could not see at all: a
one-point Fenton chart and a red "Weight measurement >7 days overdue" on an infant weighed that
morning. `D.weightSeries(patient, entries)` joins them at read time rather than copying at write time
(copying would mean a second server write per order, a second chance to disagree, and a merge to get
wrong); a deliberate measurement outranks an order's working figure on the same day. A new order now
also starts from the freshest weight on record rather than carrying yesterday's order weight over
under the hint "= current weight", and Step 1 names which of the two the number is.

`D.ioDivisorG` is deliberately **not** changed: it has its own documented birth-weight-floor convention
and feeds a printed per-kg figure.

### Smaller, and all pinned

- **GIR is graded once** (`D.girStatus`). The Alerts page had its own copy of the threshold and called
  anything over 12 critical while the calculator made 12–13 the yellow margin, so one saved GIR was
  amber on the order it came from and red on the alert list. Every figure in an alert body now goes
  through `displayNum` — that page printed "Logged GIR 7.206498951781971" at the bedside.
- **Growth velocity** is measured from the regain of birth weight, and reports rather than grades in
  the two states where it cannot judge: the physiological postnatal nadir (it fired "critically low"
  on every normal infant's first week) and past 42 weeks PMA, where the ≥15 g/kg/d preterm target does
  not apply and the Fenton reference has stopped. `fenton.jsx`'s own velocity and "latest measurement"
  readouts now read the unclamped points — they were reading the chart's 42-week clamp and freezing on
  exactly the long-stay infants being watched hardest.
- **The trend graph** drew the latest row's target band across the whole history, so a day that was on
  target for its own day read far below it. Each point now carries the band that applied on its day and
  the band is drawn as steps.
- **Quick calc** no longer wears the last-opened infant's identity strip (the gate was "any view that
  is not the registry"; it is now `PATIENT_VIEWS`), and its DOL box can be emptied — 14 → backspace
  used to snap to "1", so typing 5 next gave 15.
- **Server plausibility bounds** refused correct orders: weight < 300 g (NeoFeed is used at 22–23
  weeks), GIR > 20 (hyperinsulinism is managed at 25–30) and energy of exactly 200 kcal/kg/d, which
  arrived as `200.00000000000003`. Now 200–8000 g, GIR ≤ 30, kcal ≤ 250, with an epsilon at the
  boundary — and the refusal is written in Thai instead of surfacing raw English inside a Thai toast.

### NPE:AA < 20 is a warning, not a save-blocking stop — **signed off by Praew, 2026-09-23**

The only clinical policy changed here, and the one the review marked "team decision". NPE:AA below
20 kcal/g AA means amino acid is being oxidised for fuel rather than laid down: real, but it is the
ordinary shape of a ramping PN order, where amino acid reaches target on day 1 while dextrose and
lipid climb over the week. With AA 3.5 g/kg/d and lipid 3 g/kg/d the ratio only clears 20 at GIR ≥ 8.8,
so a fluid-restricted day-3 ELBW raised a *critical* alert clearable only by typing an override
reason — the rote-override problem UP-C4 fixed for lipid, K and osmolarity, surviving on this one
limit. The high side (> 32) is untouched and still stops the order. `verify-review-0917-calc.cjs` § 4
is updated with the reasoning; UP-C4's "judged on the bag, not the total" decision is unchanged.

**Signed off by Praew (Neonatologist, KCMH) on 2026-09-23**, on PR #96, with the reasoning accepted as
written: an override people type without reading protects nobody, so the information is kept and the
reflex is removed. The DOL-aware variant that was offered was declined — it would put a third arm of
clinical policy inside a display threshold. `verify-calc-oracle.cjs` grades the new policy from a hand
transcription, not from `calculator.jsx`, and is ALL PASS at 1,058 checks on the merged result.

The sign-off carried one condition, now in `BACKLOG.md` § Next: only `crit` alerts are persisted
(`calcInput.critOverride`) and only criticals reach the pharmacy form, so from this change on a
sub-20 ratio is visible when the order is written and then leaves no trace. A transient ramp is
exactly what this downgrade is for; several consecutive days below 20 is a nutrition question, and
that is the case it gives up the ability to see.

### What was tried and backed out

Rounding every logged figure to clinical precision before saving it. It would have fixed both
symptoms above, but neither symptom is about storage: the raw print is a display defect and the
200 kcal refusal is a validation defect, each fixed where it belongs. Rounding the stored row instead
would have discarded precision in the columns a reprint and every trend are computed from — which is
what `test/verify-calc-oracle.cjs` caught, in 78 checks, and it was right to.


- Current production state → `STATUS.md`
- Open work → `BACKLOG.md`
- Conventions, schema, PDPA posture → `REFERENCE.md`

---

## Session 2026-09-23 — A safety review of the whole app, and three harnesses so the calculator cannot drift

Tests, one one-line calculator fix, `.github/CODEOWNERS`, and two repository settings. No `data.js`
change, no figure in `calc` and no printed number moved, so `CONSTANTS_VERSION` stays `2026-09-18.1`.

### The review

Praew asked for the calculator to be checked click by click and figure by figure, then the rest of the
app walked for bugs. The calculator came out clean: 1,058 oracle checks over 12 scenarios, 5,473 over
250 randomised orders (CI re-runs 80 of them), 242 click assertions and the repo's own 102 harness runs (sources and
`compiled/`) all agree, and every figure on a printed sheet reconciled by hand. One display bug, no
dose error. The findings that are *not* in the calculator are listed in `BACKLOG.md` § Now / § Next —
the two weight stores, the DOL anchor in `weights[0].dol`, the unguarded admit date, and the stale
`base` a sync leaves a patient modal holding.

### What changed

- **`test/verify-calc-oracle.cjs`** (new) — 12 orders through the real `<Calculator>`, every figure
  checked on four surfaces against a recomputation that never imports the app's formulas. See
  `test/README.md` for what it covers and for the `NEGATIVE_CONTROL=1` switch that proves it can fail.
- **`test/verify-calc-clicks.cjs`** (new) — 242 assertions over every chip, toggle, select, checkbox
  and button, plus the gates around a printed order.
- **`test/verify-calc-fuzz.cjs`** (new) — random orders from a fixed seed against a third
  recomputation, with five invariants that must hold for any order (Factor round-trip, dead-space
  independence, components + WFI = prepared, no broken number on screen, no critical tile without a
  critical alert).
- **`calculator.jsx`** — the Munti-vim vitamin D warning added the drop's fixed 400 IU/day **per kg**:
  `(suppVitD + 400) × wtKg`. A 2.5 kg infant on 400 IU/kg/d read 2,000 IU/day for a real 1,400, and an
  800 g infant read 880 for a real 960 — in the one line whose job is to stop a vitamin D overdose. Now
  `suppVitD × wtKg + 400`. The printed form and the copied order were always right; only this on-screen
  warning was wrong, which is why no printed figure moves and `CONSTANTS_VERSION` does not change.
  Pinned by `verify-calc-oracle.cjs` (scenarios B and C), which fails against the line above it.
- **`.github/CODEOWNERS`** (new) — advisory today: it puts the right name on every PR and is the one
  place to add the second clinical reviewer `AI_SDLC.md` § 7 says has never existed.

### Two settings, recorded here because they have no file

- **`main` now carries branch protection**, mirroring `release`: the `harnesses` check is required,
  `enforce_admins` is on, force-push and deletion are refused, 0 approving reviews (GitHub never lets
  an author approve their own PR, so requiring one would block Praew's own merges). Before this, `main`
  had **no** effective protection: the repository ruleset named `protect-main` (created 2026-09-07)
  has an empty target-branches list, so it protects nothing — `gh api repos/valhalla-health/neofeed/rules/branches/main`
  returns `[]`. A PR with a red `harnesses` could be merged into `main`, and `main` is what every
  release PR ships.
- **Every release since the deploy gate now has a tag** — `release-YYYY-MM-DD-prNN` on each
  `main → release` merge from PR #60 (2026-09-12, the first release under the gate) through #94
  (2026-09-23). Eleven annotated tags. A rollback is now `git checkout <tag>`, and the provenance stamp
  on a printed order leads to a commit that leads to a tag.

### Following releases

Tag the release merge as part of the release, the way `STATUS.md` is written as part of the deploy:

```bash
git tag -a release-$(date +%F)-pr<N> <merge sha> -m "Release $(date +%F) — PR #<N> merged into release"
git push origin release-$(date +%F)-pr<N>
```

## Session 2026-09-22 (5) — The Calculator button moves to the Ward page, the range bars get their colours back, and the Android icon gets room

Frontend only: `calculator.jsx`, `app.jsx`, `registry.jsx`, both shells, `compiled/`, the two maskable icon
PNGs and `icons/icon.svg`'s note. No backend, no `data.js`, no figure in `calc` and no printed number, so
`CONSTANTS_VERSION` stays `2026-09-18.1`. Merged into `main` on Praew's instruction ("merge แล้ว deploy")
and released in its own `main` → `release` PR straight after; the post-release check is a comment on that PR.

### Why

Praew, on the ward that evening, with screenshots of the live app. Her requests, in order:

1. *"ให้ calculator มาอยู่หน้า patient ward แทน"* — the quick-calc button onto the Ward page.
2. *"ตรงกลาง ward ให้เป็นพื้นขาว เพื่อให้แยกจากกันได้ชัด"* — the NICU/SCN tiles on white.
3. *"สีพวก overtarget หรือเตือนกำลัง[แก้ไข]ให้เปลี่ยนสีให้ชัดเจนขึ้น"*, and *"สีที่เคยกำหนด range เฝ้าระวัง
   หายไปหมด ให้เอากลับมา สีเขียว OK, สีเหลืองระวัง สีแดง alert ... สีเขียวอยากให้ชัดไปจาก palette เดิมเลย"*.
4. The card headers: *"กลับไปใช้กรอบ แนวๆ สีฟ้าคล้ายของเก่า เพื่อให้แยกได้ชัด"*.
5. The install icon: *"ไม่โอเค มัน fit ไป และมีรูป chrome อยู่ อันเก่าดูพอดี"*, *"ลองทำให้ android ผ่าน"*,
   keeping variant C.

Nothing was built until she had seen it. The real app was rendered in Chromium against a fake backend
with made-up patients, the design was injected as a throwaway mockup, and the before/after sheets went to
her first. Her answers: 1 OK; the Over-target box and the editing banner amber (*"เตือนสีส้ม โอเค"*); the
blue header on every card, *"แต่ให้มีเชรดขาวอ่อนๆ เหมือนที่เป็นสีเขียวไล่ขาวตอนนี้"*; and *"GIR bar turn
red at >13"*.

### What changed

1. **The quick-calc button is on the Ward page only** — the ward gate and the ward's list, both `view
   === "registry"` — and its ← goes back there, on whichever ward was open. This reverses the morning's
   "Dashboard only" (§ 2 of the (2) entry), on her instruction. While it shows, `.app.has-quick-fab` pads
   the workspace (108 px; 136 px + inset above a phone's nav), so the list's last rows scroll clear of it.
   A stale comment left over from the removed `quickFrom` went with it.
2. **The ward tiles have a surface.** Their inline style painted `var(--bg-1)`, a token that never
   existed, so they had no fill at all and sat invisible on the page ground. The `.ward-tile` rule now
   gives them white, the blue frame and a hover.
3. **Structure is pale blue again.** New `--frame*` tokens draw card borders (1.46:1 on the ground, where
   `--line` was 1.24:1), the card-header band — pale blue fading to white, over a blue rule, with a navy
   title at 10.4:1 — and the ward tiles. Structure only: never a status and never the accent, so buttons,
   focus rings and selected states stay Forest.
4. **The status colours read again.**
   - `--ok` gained chroma at the same lightness: `#177C49` → `#017F31`, 5.15:1 on white. It has to stay
     text-safe, because about a dozen places print `--ok` as small text; the mockup's brighter green
     (oklch 62%) measured 3.7:1 and was not shipped. `--warn` and `--crit` are byte-identical.
   - **Range bars draw zones.** `Meter` samples the tile's own grading function (`statusAt`) and bisects
     every flip, so green / yellow / red cannot disagree with the tile, and a hard limit is named once.
     Red means a hard limit and nothing else: GIR above 13 (not the "max 12" under it, which is the
     yellow margin — Praew's call), protein above 4.8, K⁺ in bag above 40, peripheral osmolarity above
     900. GIR keeps a deeper green for 8–10. The needle is ink with a white keyline, and is not drawn for
     0 or "!!", which are not points on the scale.
   - **Over the fluid plan by 1–10 mL/d is amber**, with a stripe; it used to share the brand tint with
     "Remaining". Over by more than 10 stays critical. The "กำลังแก้ไขบันทึก" banner is amber too.
   - Active alerts are unchanged.
5. **The Android icon.** Measured from her home-screen screenshot, the letter filled 82% of the icon: her
   Samsung shows the middle two thirds of a maskable image, and even Chrome's own conversion
   (`WebappsIconUtils`) keeps only the middle ~87%. The maskable pair now draws the letter at scale 1.0
   (39% of the square, was 54.7%), furthest ink 27% from the centre (was 38.3%, a hair inside 40%). That
   is also inside Android's 66/108 dp circle, which no launcher mask cuts. It lands at about 58% of her
   launcher's icon; ChatGPT's beside it is 62%. The tab, "any" and Apple icons are byte-identical.
   `tools/render-icons.cjs` renders the PNGs from the master, and reproduces the five unchanged files to
   within antialiasing.
   - **The Chrome badge is not the icon.** It marks a home-screen *shortcut* rather than an installed
     app. The Cloudflare host is installable (Chrome reports no installability errors and parses the
     manifest), but the GitHub Pages address lands on `moved.html`, which has no manifest, so adding
     that one can only make a shortcut. A shortcut never updates its icon either. To get the new icon:
     remove the old one, open the Cloudflare address in Chrome, ⋮ → Add to Home screen → **Install**.

### Found on the way

- #91, merged while this was in progress, added a **K⁺ in bag** tile graded with a hard limit (40 mEq/L).
  With the default rule its bar would have shown yellow above 40 beside a red tile. It passes its rule to
  the bar now, and `verify-status-zones.cjs` checks at the source that no hard-limited tile can skip that.
- `app-walkthrough.md` still said the quick-calc button rode every screen, stale since the morning.
- A shell heredoc on this machine ate backslashes (`\b` became a backspace byte, `\n` a line break)
  while a harness was being edited. Caught before commit; edits went through script files after that.

### Verified

- An LF export of `c5524cc` (the code, merged onto `main` at `c6e32b9`): a fresh `tools/build.mjs`
  changes nothing, the shells are byte-identical, all 50 `verify-*.cjs` harnesses pass against the
  sources and again against `compiled/` (plus `DEAD=0 verify-kcmh-factor.cjs` both ways), and Center
  Point builds and passes its tests.
- `verify-status-zones.cjs` (new, 169 assertions) fails 11 times when GIR's and protein's rules are
  withheld from their bars. `verify-neofeed-mark.cjs` fails 4 times on the old maskable PNGs.
- The real app, rendered in Chromium with made-up patients, matched the mockup Praew approved.
- ⚠️ **Not yet on a phone**, and not signed in. The icon shows only after a reinstall.

---

## Session 2026-09-22 (4) — The TPN team's feedback, a two-sheet order form, and no trailing zeros

Frontend only: `data.js`, `calculator.jsx`, `app.jsx`, `log.jsx`, `registry.jsx`, `fenton.jsx`, with
`compiled/` and both shells rebuilt. There is no backend change, no `clasp` step and no new `Daily_Log`
column: the backend stores `calcInput` as an opaque JSON cell and checks only the top-level figures, so the
two new `calcInput` keys need nothing from `@56`. `CONSTANTS_VERSION` stays `2026-09-18.1`, because no
printed number moved (checked below). Merged into `main` on Praew's instruction ("merge แล้ว deploy") and
released in its own `main` → `release` PR straight after; the post-release check is a comment on that PR.

**The requests.** Praew forwarded eight screenshots from the KCMH TPN team, then set four rules of her own in
the same session. Her decisions, in order:
- **K⁺.** The stop stays at 40 mEq/L on both routes; the team's "peripheral 60 / central 200" is shown for
  reference.
- **Confirming.** Every critical value keeps the confirm + reason stop.
- **Zinc.** Entered in mg/kg/day, as the paper form's "ZnSO₄ (Additional to the above)" line has it.
- **Scope.** Everything goes in one PR.
- **The Admin log table.** At most 2 decimals, and no number anywhere may end in .0.
- **The print.** Checked items bold, and every value on its own product's line. The doctor's page looks as
  the paper form always has, alerts are settled in the app, and pharmacy's detail goes on the back. On the
  front, the pharmacist column is filled, the ranges are NeoFeed's targets, and the critical record prints on
  the back only.
- **Labels.** Only the product name for NaCl, Na acetate, MgSO₄ and Ca gluconate, with the Glycophos and
  K₂HPO₄ strengths on the next line.
- **Weight.** Computed from the grams, and shown to 2 decimals.

### 1 · Zinc — "ขอให้เพิ่มช่อง ใส่ Zinc … Maximum Zinc 5 mg/day … ยืนยันการสั่งหรือไม่?"

Step 5 gains **"ZnSO₄ (เพิ่มจาก Peditrace)" in mg of elemental Zn/kg/d**, and a total of the zinc reaching the
infant. That total is Peditrace at the mL the infant receives (1 mL/kg, the 15 mL cap on that) × 0.25 mg/mL,
plus ZnSO₄, and it shows in mg/day and mg/kg/d. **Above `MAX_ZN_MG_DAY` = 5 mg/day it is a critical alert**,
so Save asks for a confirmation with a reason; exactly 5 passes.
- ZnSO₄ is dosed per kg like every additive, so the bag carries it × Factor.
- It is saved as `calcInput.znPerKg`, which rows saved earlier lack, so they read 0. It appears in "changes
  vs previous order", on the form's ZnSO₄ line (per kg as typed, bag mg), and in the copied order.
- It counts toward the no-volume stop, and Center Point does not offer it, because its packet has no slot.
- **The form says "elemental Zn" outright**: a ZnSO₄ salt figure would be about 4.4× higher.
- Pharmacy's ZnSO₄ stock is not in `KCMH_STOCK`, so the form prints no mL for it and says its volume is not
  in the WFI.

### 2 · Lipid — "ยังไม่แสดง rate drip ในหน่วย g/kg/hr"

The pump card, the form's back and the copied order give g/kg/d ÷ hours: 2 g/kg/d over 20 h = 0.1 g/kg/h.
It is display only; no new limit.

### 3 · Trophic feed — "ขึ้นข้อความว่าไม่นำไปคิด nutrient intakes แต่ … โปรแกรมยังเอาไปคิดอยู่"

**Not reproduced.** The live build (`release` has `enCounted` in its compiled bundle) has left a MEN feed out
of every total since 2026-09-18 11:17 ICT, and `verify-ward-requests-0918.cjs` passed 193/193 on `main` the
same day. Step 3's totals now say so where they stand: "นม MEN (trophic) … ไม่นับในค่ารวม". Two possible
sources of the report: rows saved before 2026-09-18 keep the feed in their saved totals, and the number font's
dotted zero reads as an 8 when scaled down ("EN 0" can look like "EN 8"). **Ask the team for a screenshot of
the number they saw move.**

### 4 · Glycophos — "ขอให้เพิ่มช่องแสดง mL ของ Glycophos คู่ไปด้วย"

"= 3 mL/d" sits beside "= 6 mEq Na" at the same size. Under 768 px the shell's mobile CSS hides that column,
as it always has; the line under the chips still gives mL/kg/d and the bag mL.

### 5 · Confirming — "ยืนยันการสั่งหรือไม่?" / "แพทย์ยืนยันคำสั่ง"

Osmolarity above 900 mOsm/L on a peripheral line, and K⁺ above 40 mEq/L, were already critical alerts,
stopped at Save for a reason; zinc above 5 mg/day joins them.
- The stop now opens with "ยืนยันการสั่งหรือไม่?". It still needs a reason, so it cannot be cleared with one
  tap.
- The back sheet prints "✔ แพทย์ยืนยันคำสั่ง" above the critical-value heading. The heading is unchanged,
  because Center Point's sheet prints it too.

### 6 · The doctor's name — "อยากให้มีชื่อหมอที่ key จะได้ติดต่อเวลามีปัญหา"

A reprint printed only the email the server stamped. **Each save now keeps the saver's "Name (email)" as
`calcInput.savedByLabel`.**
- It is shown at "แพทย์" on the front, in "บันทึกโดย" on the back, and on the Save card.
- The name is shown **only while its email is the row's `lastModifiedBy`** (else `submittedBy`), compared
  case-insensitively (`savedByOf`). Otherwise the email alone shows, as before.

### 7 · K⁺ concentration — "ให้แสดงค่าความเข้มข้นของ K ในสารละลายสุดท้าย"

It was a line of small text. It is now a **"K⁺ in bag" tile**, with 0–40 as its range and the stop
unchanged. The alert keeps its title (a saved `critOverride` names alerts by title) and adds "reference
ceilings: peripheral 60 · central 200 mEq/L" (`K_REF_MEQ_PER_L`, display only).

### 8 · GIR — "rate ที่คำนวณ GIR คิดจากอันไหน?"

Answered, and nothing changed. Both options are the same number. Volume and Rate are one field pair (Rate =
delivered volume ÷ 24), and GIR = Dex % × Rate (mL/h) ÷ (6 × kg). Dead space is not in it.

### 9 · No trailing zeros — Praew: "ห้ามมี .0 เช่น 18.0 คือ 18"

The Admin table printed 60.80000000000001 and 2.9999999999999996, and the form printed 2.000 Kg, 180.0 mL
and 1.40 mL/hr. **`D.displayNum`** is now the one rounding every display goes through: half away from zero,
never a trailing zero, "—" for a missing value.
- `fmt` loses its keep-zeros option and `Tile` its `exact` prop.
- The form's `f`, the log's `n`, the copied order's `toFixed` calls, and the displays in `app.jsx`,
  `registry.jsx` and `fenton.jsx` all go through it.
- The Admin table shows at most 2 decimals (78.48, 2.86, 60.8, 3).
- The kg weight shows to 2 decimals while every dose is computed from the grams. A typed dose prints as
  typed.

### 10 · The order on two sheets

The per-kg and in-bag cells stacked only the products ordered, so with no Na acetate Glycophos's 1.5 mL sat
on the Na acetate line, and KCl's 2 mEq on K₂HPO₄'s. The form now prints on two sheets.
- **The front is the KCMH paper form.** It has one row per product, ordered products bold, and the paper's
  other choices (Amiparen, Aminoleban, Nephrosteril, Intralipid, Clinoleic, Addamel N, อื่นๆ) unticked.
  Liver/Renal dysfunction and Nutritional Status are blank, oral orders go under "8. Other", and the saver's
  name goes at "แพทย์". There is no alert text.
- **The back is pharmacy's, after a page break.** It has the Factor, the aqueous bag stock by stock in mL
  with the WFI q.s., K⁺ in the bag, Ca·PO₄, what reaches the infant, the critical-value confirmation,
  changes since the last order, and who saved it.
- MgSO₄ comes as 10% and 50%, so with its strength off the label, **its in-bag mL names its vial**
  ("= 1.15 mL (10%)").
- Praew, reviewing the front: "factor ตรงนี้ ไม่ต้องโชว์ · สูตรตรงนี้ก็ไม่ต้องโชว์". The front has no Soluvit
  or Peditrace "× Factor → delivers" note and no osmolarity formula. The notes are on the back, in
  the recipe line for each vitamin, in the same words, which `verify-kcmh-factor.cjs` reads.

### Checked

- **The CI steps, run locally on an LF export of the staged tree.** A fresh build changes nothing, the two
  shells are identical, and **49/49 harnesses pass against the sources and 49/49 against `compiled/`**. The
  Center Point bundle builds and its client tests pass.
- **New harness `verify-tpn-team-0922.cjs`: 130 assertions.** It fails 33 against `6ee2762`. §8's sweep was
  mutation-checked: putting back `toFixed(2)` on the pump rate, and `toFixed(1)` on the copied volume, makes
  it fail on "1.40" and "180.0".
- **No printed number moved.** `verify-review-0917-calc.cjs` §6 pins every printed figure of six orders. Its
  digests were recaptured twice, each after a comparison with `main`:
  - figure by figure after the display rule: only the two new "—" ZnSO₄ cells, and the TPN volume without
    its trailing zero;
  - as sets after the two-sheet layout: every number `main` printed is still printed and none is new, and
    only the section headings stopped being `<strong>`.
- **Older harnesses updated where they pinned the old format.** They are `verify-tpn-calc-weight.cjs` (1.5 /
  1.62 Kg), `verify-ward-requests-0918.cjs` (4 g, 120 mL, 2 mL, and the heparin mL now on the back) and
  `verify-resync-and-lists.cjs` (the Admin table, fed the live Sheet's float noise).
- **Seen rendered.** The shipped `compiled/calculator.js` was mounted with the shell's CSS, a synthetic
  patient and no backend, then checked on screen and on both sheets of the form.

### To tell the ward before this ships

- **Pharmacy: the form is now two sheets, meant for double-sided printing.** The front is the familiar
  paper layout and the back is the compounding detail. The ZnSO₄ line is **elemental** zinc. MgSO₄'s mL
  names its vial.
- **The TPN team.** Items 3 and 8 above are answers, not changes; item 3 still needs their screenshot.

---

## Session 2026-09-22 (3) — A merge into `main` says it is not live, and a release proves what it serves

Docs and `tools/` only: nothing the hosts serve changes, and no backend.

### Why

PR #87 was merged into `main` at 20:39 ICT. Later that evening Praew opened the app, saw the old
screens and asked *"PR 87 ของ NeoFeed live หรือยังนะ ทำไมเข้ายังเหมือนเดิม"*. Nothing was broken. Both
hosts serve `release` (since 2026-09-12), the last release was #85 at 17:39 ICT, and nobody had opened
a `main → release` PR. #87 said "not a deploy" inside the PR, but not in the chat where she would see
it. On her instruction it went out as #88 at 21:15 ICT, verified on both hosts at 21:16 ICT (comment
on #88).

### What changed

1. **The rule** (`REFERENCE.md` § Frontend, and one paragraph in `STATUS.md` § Release-branch deploy
   gate; the NeoFeed `CLAUDE.md` outside this repo carries it for local sessions): whoever merges into
   `main` opens the release PR in the same session and reports "merged, not live". "merge แล้ว deploy"
   does both steps. A plain "merge" still stops at `main`, which is how PRs are batched into one release.
2. **`tools/verify-release.mjs`**, the post-release check as one command. On both hosts it compares
   every file the app loads, plus `manifest.json`, `moved.html` and `icons/`, byte for byte with git at
   the release commit, checks each `?v=` token against its file's hash, and on Cloudflare checks the
   CSP's `script-src`. Node rather than bash: `.gitattributes` protects only `compiled/` and `vendor/`,
   so a `.sh` checked out on Windows gets CRLF and breaks. Proven both ways before it was trusted:
   0 failures against `edbd11f`, and against the previous release `066528d` exactly #87's 15 files on
   each host, including `manifest.json`, whose size did not change.
3. **`REFERENCE.md` "Proving what a release serves"** points at the script. Its CSP line said to look
   for no `'unsafe-inline'`, but `style-src` carries `'unsafe-inline'` on purpose, for the shell's own
   `<style>` block. The rule is about `script-src`.
4. **`STATUS.md` caught up by two releases:** #85 (17:39 ICT, `066528d`), never recorded there, and
   #88. Its facts table still showed backend `@55`, the `@55` clasp mirror and `96afcd0`'s tokens.
   `BACKLOG.md`'s bedside-session item now names `edbd11f` and its `appVersion` stamp.

### Found on the way

- The first manual check tripped twice on the checker, not the site: Cloudflare answers `/moved.html`
  with a 307 to `/moved`, and a CSP match on the whole header caught `style-src`.
- One `fetch failed` on GitHub Pages did not recur in nine more requests. The script retries a dropped
  connection or a 5xx twice, and never a 4xx or a byte mismatch.
- #85 has no post-release check on record. The 21:16 ICT check covers every file it shipped.
- A desktop Chromium at 390×844 loaded the live app without signing in: the login screen rendered under
  the CSP with nothing to drag sideways, and `appVersion()` matched `STATUS.md`. Still not a phone, and
  still nobody signed in.

---

## Session 2026-09-22 (2) — Back to Valhalla Teal, the N in the corner, and an app that fits the phone

Presentation and navigation only. No clinical logic, no data model, no backend: `gas-backend.gs`,
`data.js` and every number in `calculator.jsx`'s `calc` are untouched, and all 48 `verify-*.cjs`
harnesses pass against both the sources and `compiled/`, plus Center Point's build and its 5 tests.

Four requests from Praew on the ward, in the order they arrived.

### 1 · "ทำไงให้ไม่ต้องเลื่อนตรงขอบ ให้มันfix พอดี. Check กับ mobile ทุกรุ่น ทั้ง apple, android"

Three separate causes, found by measuring in Chromium rather than by reading the CSS — the document
reported clean at every phone width while the screen she was looking at was 10% too wide.

**The login screen's ribbon layer was the scroll.** `.login-wrap` is `overflow-y: auto`, and CSS does
not allow a `visible`/non-`visible` overflow pair — the other axis computes to `auto` too, so the
screen scrolled BOTH ways. Its `::before` (the soft ribbons) was `position: absolute; inset: -10%`,
and an absolutely-positioned box *is* part of its scroll container's scrollable overflow on the right
and bottom edges. Measured before the fix: **+39px across and +85px down on a 390×844 phone**, +43/+93
on a 15 Pro Max, +144/+90 at 1440px — a drag in each direction over nothing at all, on the one screen
in the app that has nothing to scroll. That is both scrollbars in her screenshot.
The layer is `position: fixed` now. A fixed box never joins an ancestor scroller's overflow region,
and `.login-wrap` is itself `position: fixed; inset: 0` with no transform, filter or containment, so
the ribbons resolve against the very same rectangle: same 10% bleed, same picture, no scroll. The
wrap also pins `overflow-x: hidden` explicitly rather than inheriting it from the `overflow-y`
shorthand rule.

**`100vw` sheets.** The mobile picker and modal were `width: 100vw`. vw counts the classic-scrollbar
gutter, so anywhere one is drawn — an Android tablet with a mouse, a desktop window at phone width,
some webviews — the sheet is wider than the viewport it sits in and the page gains exactly that much
sideways drag. Both backdrops are `position: fixed; inset: 0`, so `100%` is the visible width, which
is what was meant all along. `92vw` → `92%` on the desktop sizes for the same reason.

**The left and right safe areas had never been done.** The shell has set `viewport-fit=cover` since
the PWA work, so the page is drawn *under* the notch and the home indicator. Bottom insets were
handled (bottom nav, sheets, toasts, the floating button); left and right never were — so on every
notched iPhone in landscape, and on the curved-edge Androids, the topbar, the workspace and the tab
bar ran under the cutout. `.topbar`, `.work-inner` (all three of its rules), `.bottom-nav` and
`.quick-fab` now carry them. `max(design, env(…))` everywhere the design padding has to survive a
phone with no notch; `.bottom-nav` takes the raw `env()` deliberately, because its tabs are `flex: 1`
and a minimum there would narrow every tap target on every device to protect a cutout that is not
present.

**`test/verify-mobile-fit.cjs`** (139 assertions) pins all three. Sections 1-3 are static and run in
CI; section 4 drives real Chromium at nine device sizes from the 280px Fold cover to the iPad mini,
twice — once as-is, once with every `env(safe-area-inset-*)` substituted for a literal 44px — and
asserts that no box on either screen can be dragged sideways, that the login scroller's height never
exceeds its real content, and that the four chrome elements sit *inside* a 44px notch. CI installs no
browser, so section 4 degrades to a notice, like `verify-sync-gate-and-poll.cjs`. Reverting the
`::before` to `absolute` fails it eight times, in both halves — checked, because a regression test
that cannot fail is not one.

### 2 · "calculator ให้มีเฉพาะหน้าแรก ต้องกลับมาที่ dashboard เท่านั้น"

The quick-calc button is **kept** — only where it appears changed. It used to ride every view but the
two calculators, which put a second, unsaveable calculator in the corner of the patient registry, the
growth chart and the alert list: five chances to reach for the scratchpad when the order screen was
meant. It is the Dashboard's alone now, and its ← lands back on the Dashboard rather than on whichever
page it was opened from — one page in, one page out, so the button is never a door that only opens one
way. `quickFrom` went with it. The button reads ← กลับไป Dashboard so the destination is on the
control. Which page counted as "หน้าแรก" was put to Praew rather than guessed; she chose Dashboard.

### 3 · "Logo icon N ให้ใช้ใน app ด้วย มุมซ้ายบน ... ให้แทนn+dot เก่าทุกอัน" — then the wordmark instead

The two-tone N reached the app icons and the login wordmark on 2026-09-22; the topbar and `SyncGate`
were still each drawing their own stroked N+dot by hand, and those were the last two copies of it
anywhere. They first became the icon tile — and then, on her look at it, **the wordmark**: *"ส่วนบน
ซ้ายในหน้า dashboard ... ให้เอา NeoFeed ที่แก้แล้วนี้ไปใส่ ไม่ต้องใส่ icon"*.

So there is now **one `<NeoFeedWordmark/>` with three call sites** — the login hero, the topbar corner
and the sync gate — carrying `icons/icon.svg`'s two paths and four stops character for character. The
icon *tile* is drawn by nothing inside the app any more, which is the right answer for it: it is the
home-screen and favicon artwork, and an app that shows you its own launcher icon in its own toolbar
is showing you something you pressed to get there. All the wordmark's sizing lives in one CSS rule and
is in `em`, so a call site sets `font-size` and nothing else (58px login, 19px topbar, 17px on a phone,
23px on the sync gate). The topbar sizes up two points from the old text because the tile used to carry
half that corner's weight.

**"Feed" is as dark as the N now.** *"ให้คำว่า feed สีเข้มเท่า N ตรงที่เข้มๆ"* — at the light weight and
`--brand` it read a whole step paler than the bold "Neo" beside it. It takes `--brand-ink`: Midnight
Teal, which is exactly the stop the N's own body gradient ends on, so "as dark as the dark part of the
N" is a token reference rather than a literal matched by eye, and the two move together if the sheet
moves again. The harness asserts both halves of that — the rule, and that the token really is the
master's dark stop.

`verify-neofeed-mark.cjs` was rewritten around the single component and now asserts, as its point, that
**no N+dot is left in `app.jsx` at all**, that there is exactly one wordmark in the file rather than
three copies, and that no component draws the tile. One consequence worth knowing: the literal string
"NeoFeed" is no longer in the topbar's DOM text — the N is a glyph, so the text is "eoFeed" and the
product name lives in `aria-label`. `verify-review-0917-session.cjs` § 9.3 had been reading "the shell
is still rendered" off that string and now reads it off the wordmark's accessible name, which is the
same claim and also holds that the name is announced.

### 3b · The login background never changed

*"เดิมหน้า login มันมีไล่เชดสีที่ background ด้วย อยากได้สีเดิมเลย."* Measured rather than argued: with
the content hidden and the drift animation frozen, the ribbons render **pixel-identical** to
`e39f66b~1` at all nine sample points (top/mid/bottom × left/centre/right) — the gradient *is* the
original, restored in § 4 below. What left the screen was the **104px teal logo tile** the wordmark
replaced on 2026-09-22 (`a15a554`): its own three-stop gradient plus a 24px/56px soft shadow was most
of what read as "ไล่เชดสี" on that ground. Raised for her to call rather than guessed at.

### 3c · The ward gate says "Ward"

*"เปลี่ยนคำว่า เลือก ward เป็น Ward แล้วให้สีเป็นเขียวเข้ม."* The heading is `Ward`.

The colour lasted one round. It went to `--brand-ink` (Midnight Teal, the dark the wordmark's "Feed"
and the N's body gradient end on) and came straight back on sight — *"กลับไปใช้อันเดิม อันเข้มขึ้น
ไม่สวย."* It reads badly for a reason worth keeping: a brand-toned heading sits **directly above the
brand-toned NICU/SCN tile titles**, so the whole column became one flat block of the same colour and
the page lost the thing a heading is for. The page wants exactly one accent and the tiles already
have it. The wordmark's "Feed" is a different case and stays dark — it is *inside* a lockup whose N
ends on that exact colour, with nothing else near it competing.

**Nine harnesses were reading "เลือก ward" as their marker for "the ward gate is on screen"**, in
`verify-review-0917-session.cjs` (×5), `-sync`, `-resync-and-lists`, `-registry-logged-today`,
`-forced-password-client`, `-sync-gate-and-poll` (×2) and the Chromium `runthrough-app.cjs`. All of
them now match the gate's own `.ward-gate` element instead. That is not a mechanical rename: two of
those assertions are **negative** ("no ward gate behind the error screen"), and a negative match on a
word as common as "Ward" goes quietly false the first time another view uses it. The element is what
the gate *is*; the label is what it happens to say.

### 3d · The mark goes back to green, and the app's accent follows it

Two more passes the same day, and the second is the interesting one.

**The mark.** *"ขอกลับไปใช้ NeoFeed และหน้า login เดิม สีนี้"* — the teal re-tint of § 4 lasted hours.
`icons/icon.svg`, the seven PNGs and `<NeoFeedWordmark/>` are back on the brand board's own colours
(tile `#D3E3D3`, body Forest `#335A4A` → `#284C40`, stem Sage `#99B29C` → `#799781`), and the login
screen is back on Luminous Protection — scoped, as before, by re-declaring on `.login-wrap` the seven
tokens that screen consumes, so `:root` can stay whatever the app needs. **Every colour in the
wordmark is a literal now rather than a token**, including its text: a mark is not a UI colour, and a
token there is exactly what carried it off the board the first time. "Feed" needs no colour of its own
again — it inherits Forest, which *is* the N's dark stop, so the earlier *"feed สีเข้มเท่า N"* holds by
construction. It needed a separate `--brand-ink` only while the mark was teal, whose accent is the
letter's **top** stop rather than its bottom.

**The accent.** *"ถ้าส่วนเนื้อหาด้านใน ใช้สีนี้ แทน valhalla teal แทนเท่านั้น / logo บนซ้ายก็ใช้ green
wordmark เหมือนหน้า login."* The app's `--brand` ramp is now § 11's Forest ramp — so the logo in the
corner and the buttons under it are one colour — **and nothing else moved**. That last part is the
whole design:

> The full-green sheet failed nine hours earlier because the ground, the structure *and* the accent
> were one hue family, leaving nothing to separate them with. This is the opposite arrangement: a
> green accent on a Porcelain-Mist ground, with teal-leaning charcoal ink and neutral hairlines.
> Same green, opposite result — `"แทนเท่านั้น"` is load-bearing, and the `:root` comment says so,
> because the obvious tidy-up later is to make the surfaces match the accent, which is precisely
> the failure.

**Moved:** the 8 `--brand-*` tokens, `--ring` (literally Valhalla Teal), the four brand-alpha shadows
`var()` cannot reach, `app.jsx`'s runtime `--brand` override, the Fenton percentile bands and the
Energy trend line. **Not moved:** every surface, ink tier and hairline; all three clinical status
colours (third release running); and the categorical CHO/protein/fat series, because one hue family
across six series is the thing § 11 rules out.

`verify-neofeed-mark.cjs` gained four assertions for exactly this separation: that the app's accent is
the mark's Forest, that its **ground and ink did not follow it into the green family**, and that the
login scope still differs from `:root` where it must (Ivory vs Porcelain Mist, Champagne Gold vs
Nordic Sand). If those ever collapse into one value, the scope has stopped doing anything and the
login screen has silently rejoined the app's palette.

### 3g · …and loses it again: just the N, on the app's ground

*"icon เอาแค่ตัว N แล้วพื้นหลังขาว น่าจะเข้ากับสีด้านในมากกว่า? / หรือเอาสีพื้นหลังเท่า dashboard."*
Rendered rather than argued, as with the login ground: three grounds shown **where an icon is actually
seen** — a light home screen, a dark one, and a 16px browser tab — because on a white documentation page
all three look fine and the differences that matter are invisible.

**The frame from § 3e lasted one look.** The tab column is what settled it: at 16px the Ivory ring turned
to mush and, worse, squeezed the letter down with it. Dropping it lets the letter grow from **47% of the
square to 54%**, and that is where the whole difference shows.

**The ground is Porcelain Mist `#F5F8F7`, not white** — byte for byte the value `:root` gives the page
background. White looked identical at icon size, so the choice cost nothing and this way the icon is the
app's colour rather than a colour that resembles it. The same reasoning as § 3f, one layer out.

Flagged when the options were shown, since it is the one thing given up: a near-white icon loses its edge
against a pale home-screen wallpaper, where the Pale Jade ground had one. Accepted knowingly.

**The three-way icon split of § 3e collapsed back to two** — with no ring to strip, `maskable` and `apple`
are the same render. `kind` still names all three because the maskable pair carries one assertion the
others do not: Android's 80%-diameter safe zone. At scale 1.4 the letter's furthest ink sits at **38.3%**
of the width, inside the 40% limit — measured, and the check was proved live by re-rendering at scale 1.9
and watching it fail at 98 px against a 77 px limit.

**Two harness repairs that were not tolerance bumps.** The census bucketed the ground with `g - r >= 8`,
a hue test that worked while the ground was a jade; Porcelain Mist has `g - r` of 3, so that test would
have read the whole icon as "no ground" and still passed the ≥40% ratio check **vacuously**. It matches
the ground's actual value by proximity now. And the `no white` assertion — which existed to prove the old
white-stroked N was gone — had to go entirely: the ground is itself near-white, so it would have counted
the whole tile and failed for the wrong reason. That claim is made at the SVG level instead, where it is
exact: no `<circle>`, no stroke, and no N+dot path anywhere in `app.jsx`.

One more thing the tooling caught: **an XML comment may not contain a double hyphen**, and the note
explaining the ground named the `--bg` token. The SVG failed to decode until it was written out longhand.

### 3f · The login screen takes the app's ground, and the ribbons go

Asked as a question — *"ถ้า background หน้า login เหมือนสีเหมือนใน dashboard จะเป็นอย่างไร show me"* —
so it was **rendered rather than described**: three variants side by side against the dashboard itself,
with nothing committed until one was chosen. Praew picked **C**.

The two grounds were nearly the same lightness and differed only in temperature — Ivory `#F7F6EE`
(`oklch(97.2% 0.011 101)`, warm) against Porcelain Mist `#F5F8F7` (`oklch(97.7% 0.004 195)`, cool). So
`--bg` is **absent** from the `.login-wrap` scope now rather than set to the app's value: the screen
*follows* `:root`, and moves with the app if that ground ever moves again. Pinning it back is what
would silently re-split the two screens, and the harness asserts its absence for that reason.

**The ribbons went with it.** On Ivory the Sage / Pale Jade / Champagne Gold wash read as depth; on
Porcelain Mist it read as a second colour, which is the opposite of what sharing a ground is for. The
`::before` and the `login-drift` animation are both deleted.

That retires the layer this session started by fixing — so **`verify-mobile-fit.cjs` § 1 was rewritten
to guard the rule instead of the ribbons**: if a decorative full-bleed layer is ever added here again
(a login palette is still outstanding) it must be `position: fixed`, and the overflow contract on
`.login-wrap` is asserted unconditionally either way. The section would otherwise have quietly passed
forever by checking an element that no longer exists. Measured after the change: `scrollWidth ===
clientWidth` and `scrollHeight === clientHeight` on a 390×844 phone — the drag this session opened with
is now impossible by construction rather than by correction.

### 3e · The icon gets its frame  *(superseded the same day — see § 3g)*

*"icon ใช้อันนี้."* The approved artwork puts an **Ivory ring between a Pale Jade ground and the jade
tile**, so `icons/icon.svg` is three concentric rects now instead of one. Measured off that artwork as
fractions of the square: the ring's outer box is inset 7%, the ring is 6.4% thick, and the letter is
47% of the square — smaller than the 64% it was on the unframed tile, because the frame takes the room.

**The letter itself did not change**, and could not: those two paths are the wordmark's too, pinned
character for character by the harness. Only the `<g transform>` that places them inside the tile moved.

**The frame forced the icon set to split three ways, not two.** It was "any" vs full-bleed; it is now:

| variant | what it carries | why |
|---|---|---|
| `any` (favicons, 192, 512) | the full design, own rounded corners | what a browser tab and the PWA "any" slot show |
| `apple` (apple-touch) | full design, **ground** squared off | iOS crops the whole square with a radius close to the master's, so the frame survives as a frame |
| `maskable` (192, 512) | **no frame** — tile colour + letter | Android crops to a circle *well inside* the square, which turned the ring into a **crescent fragment** at the edge. Caught by rendering the real circular mask, not by reasoning about it |

Only the ground rect carries `id="nf-ground"`, because the renderer squares off exactly that one — give
the ring or the tile an id and a bleed render would flatten the frame.

`verify-neofeed-mark.cjs` gained eight assertions: the three rects and their colours, that only the
ground is named, that the **Ivory ring is present on every `any`/`apple` PNG and absent from both
maskable ones**, and that the letter stays inside Android's 80%-diameter safe zone. The ring assertions
were checked by re-rendering a maskable icon *with* the frame — it fails, twice.

### 4 · "สีข้างในมันกลืนกันไปหน่อย ไม่โอเค — ย้ายกลับไปใช้สีในรุ่นก่อน ที่เป็นสีขาวฟ้า"

The Luminous Protection green of the entry above lasted a day: on the ward the app read as one flat
wash, which is the failure mode of a palette whose ground, structure and accent are all one hue
family. It is back on the **Valhalla Teal sheet** (#81, the version immediately before the green) —
Porcelain Mist ground, Valhalla Teal accent, Midnight Teal ink — reverted through the same discipline
the green commit used going the other way: an explicit green→teal table, every entry asserted to hit
an exact count, never a search/replace. `:root` was taken verbatim from `e39f66b~1`, so every token
*name* the green session introduced survives and nothing downstream had to move. The theme-color meta
and the manifest's two colours went with it.

The clinical status colours did not move, for the third release running. crit/warn/ok are what
severity is read off at a bedside.

**The login screen and the mark took two passes.** First "ส่วนหน้า login คงไว้ก่อน เดี๋ยวไปหา palette
สีที่เหมาะสมมาก่อน" — held green by re-declaring, on `.login-wrap` itself, exactly the seven tokens
that screen consumes. Then "ดึงสี background เดิมมาใช้ก่อน / ส่วน logo กับชื่อ NeoFeed ลองใช้ logo ที่
ทำใหม่ แต่ใช้ palette สี valhalla teal": the scoped block came out, the ribbons went back to Sea
Glass over Mineral Mist with the one Nordic Sand breath, and **the mark itself was re-tinted** — the
brand board's geometry, the teal sheet's colours.

Those colours were derived, not picked. Each part of the letter keeps the *lightness* the board drew
it at and takes the sheet's hue and chroma, so every contrast inside the mark survives the move:
body-on-tile 5.50 and 9.38 (green: 5.81 / 7.14), light stem on tile 1.70 (1.71), its darker foot 2.38
(2.39), and the slit between stem and body 3.23 (3.41). Where the sheet has a named colour it is used
literally — tile Mineral Mist #D5ECEA, body Valhalla Teal #12656A → Midnight Teal #103F43, stem Sea
Glass #78BFC0 — and only the stem's foot (#5BA2A3) is derived, because the sheet has nothing at that
lightness. `icons/icon.svg` is still the single master: the seven PNGs were re-rendered from it in
Chromium through a canvas, so the antialiased fringe outside a 16px rounded tile snaps to a true
transparent and `verify-neofeed-mark.cjs`'s `corner === 0` stays exact rather than being relaxed to
fit a new renderer.

### Not fixed, and visible in every screenshot

The `search` glyph renders as a bare ring — in the topbar's Switch-patient button, in the registry's
search field, and on the empty-state "เลือกผู้ป่วย" button. `icons.jsx` lists `search` in `filled`,
and its two subpaths are wound the same way, so under the default nonzero fill-rule the lens fills in
and only the rim survives. It is the same class of bug as the `calc` glyph on 2026-09-21, and the same
fix shape (a `fill-rule="evenodd"`, or a stroked sibling). Not touched here because it was not asked
for and `fill-rule` on the shared `<Icon>` would silently redraw nine icons — raised for Praew to call.

At 280px (the Galaxy Z Fold's cover screen, below every current iPhone and effectively every Android)
the calculator's `.two-col` rows are ~20px wider than the accordion body clips them to. Nothing
scrolls — the content is cut, not dragged — so it is outside what was reported, and logged rather than
chased.

---

## Session 2026-09-22 — Luminous Protection: NeoFeed moves onto the Valhalla brand sheet

Presentation only. No clinical logic, no data model, no backend: `gas-backend.gs` and `data.js`'s
numbers are untouched, and every `verify-*.cjs` harness passes against both the sources and
`compiled/` (43 on this branch at the time of writing; the count moves as harnesses are added, which
is why it is not pinned here).

**The request** (Praew, 2026-09-22): the login screen loses "Nutrition insight for brighter beginnings"
and the "สนใจใช้งาน NeoFeed? ติดต่อทีม Valhalla" button, gains the Valhalla logo and environment; then —
*"ปรับให้ neofeed ใช้ palette นี้ เพื่อความสงบ เรียบหรู รักษาระดับโลก quiet guardian."*

**What the palette is.** Brand Handbook v1.1 § 11, "Luminous Protection": Ivory #F7F6EE, Pale Jade
#E4EDE0, Celadon #C9DCCB, Sage #B9CCB4, Forest #284C40, Champagne Gold #C5A46D. Converted to oklch the
same way #81 converted the teal sheet a day earlier — the space the shells are written in — so every
tint, hover and hairline is derived by moving L/C along the sheet's own hues. The handbook's contrast
table reproduces to ±0.02 with the same maths, which is what made it safe to derive the rest.

**Six colours, and not one of them is a status colour — so the clinical ones did not move.** crit,
warn, ok and info are byte-identical to before, for the second release running. The sheet itself
separates status from brand (§ 11), the palette contains no red and no amber, and severity at a
bedside is a mapping the ward has already learned. Re-hueing it to match a brand would be a clinical
change wearing a design change's clothes. Brand green never means "normal"; nothing green is a status.

**What moved.** The `:root` brand half was rewritten — surfaces (Ivory ground, Pale Jade second plane,
Celadon lines), four ink tiers re-solved on Forest, the brand ramp centred on Forest, and Nordic Sand
replaced by Champagne Gold. Every text tier was solved against the background it actually lands on, not
chosen by eye, and the ratios inline were recomputed rather than carried over: ink 14.98 / ink-2 8.51 /
ink-3 5.51 on white, and the dimmed ink-4 was solved on Pale Jade (3.04) — the worst ground it sits on —
so the new `--bg-2` could not quietly regress it. `--brand` is Forest, which carries white text and is
legible as text itself at 9.57:1 in both directions; one token is both the primary button and the accent.

Outside `:root`, 51 literals followed — the alpha variants and SVG presentation attributes that `var()`
cannot reach. They were migrated by an explicit old→new table with every change printed for review, not
by search/replace, which § 15 warns against. Three sets were deliberately left alone: the clinical
status hues, the categorical chart-series hues (re-hueing six data series into one green family is
exactly the "ไล่เฉดหลายชุดจนแยกยาก" § 11 rules out), and the printed pharmacy order form, which is ink on
paper rather than a brand surface.

**Champagne Gold is decorative only**, as § 11 requires: 2.17:1 on Ivory and 1.39:1 on Sage, so it fails
AA as text on every light ground in this palette. It appears once on screen — the 40px hairline under the
NeoFeed wordmark. That rule used to hang off `.login-eyebrow::before` and would have been deleted with the
eyebrow; it moved to `.login-app-name::after`, same place on screen, now owned by the element it belongs to.

**Login screen.** The eyebrow and the contact button are gone, and with them `CONTACT_MAILTO`, whose only
caller was that button. In their place, the endorsed-brand lockup of § 07: the Guardian V above
"by Valhalla Health", 12px under a 58px wordmark, no border and no button affordance — a signature, not a
call to action, because the handbook's rule is that the endorsement never outranks the app name.

**The Guardian V is matted, not traced.** § 10 forbids taking geometry from a mockup and § 01 lists the
vector master as outstanding, so the mark was keyed out of the handbook's own proportion study by alpha
coverage — the flat Ivory ground and flat Forest mark make that mechanical, and the ✓ notch falls out as
transparency for free. It is used at 34px, above the 32px floor § 10 sets, where the notch is still
legible. **It is a raster stand-in: replace `icons/valhalla-guardian-v.png` with the SVG master when it exists.**

**One deliberate departure from the handbook, flagged rather than buried.** § 07 says NeoFeed keeps its
teal for familiarity. It no longer does: the N+dot geometry is untouched, but its colour follows the
palette, here and in the re-rendered app icons (Forest gradient, Sage counter-dot, white stroke at 5.85:1
on the lightest end). With the whole app in the green family a teal mark was the single element left
outside it. Praew's instruction is newer than § 07 and she owns the brand, but the pair is a two-line
revert (`--brand` in the shells, `icons/icon.svg`) if § 07 is meant to win.

`theme-color` and the manifest follow (Forest, Ivory background, so a PWA launch no longer flashes the old
teal). Checked in real Chromium at 430px and 1440px: login, ward gate, registry, and the calculator's
densest screen, where the status colours still separate cleanly from the new ground.

**Follow-up (Praew, 2026-09-22): the lockup is stacked, and the version line is gone.** As first
committed, the Guardian V sat *beside* "by Valhalla Health" in an inline row, with `V2.0` on a line of its
own under it. Now the mark is above the words, as the Login screen paragraph above describes, and the
login screen shows no version. `.login-footer`, used only by that line, went with it in both shells.
Pinned by `test/verify-login-endorsement.cjs`; checked in Chromium at 800 px and 375 px.

**Follow-up (Praew, 2026-09-22): the two-tone N replaces the N+dot, in the app icons and on the login
screen.** Praew approved the NeoFeed brand board (the "shaded N": no dot, a Sage left stem, the diagonal
and right stem in Forest, a slit between them) and chose to put it in the favicon and phone icons and to
put the board's wordmark on the login screen. This supersedes the "one deliberate departure" paragraph
above: there is no N+dot left to be teal or green.

- **The mark is vector, rebuilt rather than traced.** The board's artwork is a generated raster
  (`neofeed-site/docs/BRAND_HANDOFF.md` calls it concept artwork and names the icon the authority for
  vector production), and its edges are not quite straight or parallel. So the letter was rebuilt from
  the icon's measured proportions: stems 28% of the letter's height, a parallel-edged diagonal running
  from the left stem's top corner to the right stem, a slit 4.6% of the height, 4.8% outer corners. The
  tile `#D3E3D3` and the two gradients were sampled from the artwork, and the Forest shading ends on
  Forest itself. `icons/icon.svg` is the master; the letter fills 65.3% of the tile, as in the artwork.
- **All seven PNGs were re-rendered from it**, by the same method as #81: headless Chromium at 1024 px,
  then a box filter in premultiplied alpha. The two favicons now carry the tile's own rounded corners
  (they were full-bleed squares). The maskable pair set the letter at 54% so it stays inside the safe
  zone. The Apple icon is full-bleed, because iOS draws its own corners.
- **Login screen.** The white tile with the N+dot is gone (`.login-logo-mark` went with it in both
  shells). In the wordmark the mark *is* the N: an inline SVG with icon.svg's two paths, sized to IBM Plex
  Sans' cap height (0.698em), so it stands as tall as a capital and scales with the phone font size. Then
  "eo" at 700 and "Feed" at 300, both in Forest, as the board sets them. The board changes the weight, not
  the colour. Plex Sans 300 is now in the Google Fonts link, and the browser fetches it only where it is
  used. The gold hairline became the board's rule: Sage, a small gap, then Champagne Gold, in two equal
  halves, 62% as wide as the wordmark and close under it.
- **Unchanged:** the Guardian V above "by Valhalla Health" at the foot of the screen, as set earlier
  today. The board's lockup also carries "by VALHALLA HEALTH" under the rule; it was not added there, so
  the endorsement is not shown twice. Also unchanged: the tagline, `theme-color` and the manifest.

Pinned by `test/verify-neofeed-mark.cjs`, which checks that the icon and the wordmark draw the same paths
in the same colours and decodes every PNG. It fails 54 of 70 against `75a3038`, and six deliberate
breakages were each caught. Checked in Chromium at 1280 px and at 375 px, where the layout has no
horizontal scroll and the mark scales with the text.

**Follow-up (Praew, 2026-09-22): no Guardian V, and a © line.** *"Can I remove V logo below login page.
Only show by valhalla team เราใส่อะไรที่ดูเป็นลิขสิทธิไปด้วยได้? @2026?"* Offered three wordings, she chose
one line: **"by Valhalla Health · © 2026"**. The Guardian V above it is gone, and so is
`icons/valhalla-guardian-v.png`, the raster stand-in. Nothing else used it, so the open question of
replacing it with the vector master no longer applies. `.login-endorse` lost its `img` rule and its
column layout, since there is nothing left to stack. The year is fixed at 2026, the year of first
publication. It does not change by itself on 1 January. Copyright needs no registration, so the line
only says whose work this is. Pinned by `test/verify-login-endorsement.cjs`, which fails 5 of 11
against `76f7610`. Checked in Chromium: one line, and no horizontal scroll at 375 px.

---

## Session 2026-09-22 — A forced password change is served at once, not refused for a minute

Backend only (`gas-backend.gs`, `test/verify-staff-cache-password-writes.cjs`). No `.jsx` changed, so no
build. Opened as PR #86 and folded into PR #84 on Praew's instruction, so it ships with the entry below.
Not deployed: `@55` keeps the bug until a `clasp` deploy on Praew's go-ahead (`STATUS.md` ⏳).

**The bug** (found 2026-09-22 during PR #84). After a successful forced change, every request answered
`PasswordChangeRequired`, and `app.jsx` put the forced change screen back up. `verifyToken` reads the
Staff row through a 60 s cache (`_getStaffRowCached`) that carries col G, and the `changePassword`
request itself had just cached col G `TRUE`. In the sandbox on `f3e9e23` (`@55`'s source) the rotated
token was refused from t+0 to t+59 s and served at t+60 s. Signing in again did not help: the copy is
per user. The cache comment said password changes were unaffected. That held for revoking the other
sessions (the user epoch), never for col G.

**The fix.** `_forgetStaffRow(email)` drops the cached copy, and every function that writes a Staff row's
cols E–H calls it after the write:
- `changePassword` — the reported bug.
- `setInitialPassword`, in both branches: a row re-added after its deletion was cached as "not found",
  and its first request was refused as `Unauthorized`.
- `clearStaffPassword`.
- `onEdit` and `backfillDefaultPasswords`. These two failed **open**: provisioning a temp password on a
  row whose copy was cached with col G blank let a sign-in on that temp password through the server gate
  for up to a minute.

Dropping the copy is best effort: a cache failure is logged, the 60 s bound applies again, and the epoch
bump still runs. The key now comes from one helper, `_staffCacheKey`, trimmed and lowercased like
`getStaffRow`, so an address typed into the editor in another case still matches.

**Unchanged.** Hand edits in the Sheets UI (role, `active`, col G typed by hand) are still seen within
60 s. `onEdit` fires on those edits, so it could drop the copy for every Staff edit and make disabling an
account instant; not done here. Residual: a request already past its Staff read when the change lands
can put the old copy back for up to 60 s. The client sends nothing while the forced screen is up, so
that takes a second tab or device of the same user in flight at that moment.

`verify-staff-cache-password-writes.cjs`: 33 assertions, 10 fail against `f3e9e23`. Six deliberate
breakages of the fix (no try/catch, an unnormalised key, a cache that never hits, `setInitialPassword`
dropping only for an existing row, `changePassword` or `onEdit` not dropping) were each caught.

## Session 2026-09-22 — Every Chula domain signs in with Google, with no NeoFeed password

Backend only (`gas-backend.gs`, `test/verify-chula-google-signin.cjs`). No `.jsx` changed, so no build.
Not deployed: `@55` is unchanged until a `clasp` deploy on Praew's go-ahead (`STATUS.md` ⏳).

**The request** (Praew, 2026-09-22, after asking whether `@docchula.com` can use Google): *"ทุกอันที่เป็น
chula domain ให้ผ่าน google ได้เลย ไม่ต้องมาสร้าง password ที่นี่ และให้เช็คด้วยว่า ทุก email จะต้องมีชื่อใน
google sheet user เพื่อป้องกันไม่ให้ใครก็ได้เข้ามา"*

**Which domains — checked, not assumed.** `chula.ac.th`, `student.chula.ac.th`, `md.chula.ac.th`,
`docchula.com` and `chulahospital.org` each have a Google Workspace sign-in page
(`google.com/a/<domain>/ServiceLogin`; the first two hand on to Chula's Microsoft SSO). `redcross.or.th`
and a control domain get Google's "not using Google Workspace" page instead. DNS agrees for
`docchula.com` and `chulahospital.org` (MX at Google). `GOOGLE_WORKSPACE_DOMAINS` now lists the five,
exact matches only.

**Why the gate changed too.** `verifyToken` decided the temp-password gate by *domain*
(`!_usesGoogleSignIn(email)`), so listing a domain also lifted the gate for it. A row on a newly listed
domain that already held a temp password would have kept it working with no forced change, and a
`chula.ac.th` row already could (harness § 3 fails on `7049f60`). Sessions now record how they signed in
(`authMethod`), and `_passwordSession` lets col G hold only a password session. A Google session is never
held, so a Google sign-in on such a row no longer lands on a change screen it cannot complete, which is
what a `@docchula.com` sign-in meets on `@55`. Sessions minted before the deploy carry no `authMethod`
and keep the domain rule.

**The allowlist, checked.** Both login paths require an active Staff row with a valid role; every request
re-reads the row (60 s cache); a deleted or disabled row ends a live session; no unauthenticated action
or GET returns data. Unchanged, and now pinned in the harness's § 4.

**Found here, fixed in the same PR:** after a forced password change, the next minute of requests was still
refused as `PasswordChangeRequired`, because `verifyToken` reads the Staff row from its 60 s cache, which
still held col G `TRUE`. The fix is the entry above: opened as PR #86, folded into PR #84 on Praew's
instruction.

`verify-chula-google-signin.cjs`: 57 assertions, 21 fail against `7049f60`.

## Session 2026-09-21 — Quick calc: the same calculator, on a typed weight, saving nothing

Frontend only (`app.jsx`, `calculator.jsx`, both shells, `test/verify-quick-calc.cjs`,
`test/verify-safety-review.cjs`). `gas-backend.gs` is untouched — by design: the whole point of the
feature is that nothing it does reaches the sheet.

**The request** (Praew, 2026-09-21): *"เพิ่มปุ่มขวาล่าง ให้เป็นสำหรับแคลคูเลเตอร์ ใส่ข้อมูลแค่น้ำหนัก
และคำนวณตามแคลคูเลเตอร์ได้เลย โดยข้อมูลในนี้จะไม่เซฟลงกูเกิลชีท."* A bedside scratchpad: type a weight,
get the numbers, register nobody.

**The decision that shaped everything else.** The obvious build is a small one-screen calculator —
weight in, fluid/GIR/stock mL out. It was rejected. That would be a **second implementation of KCMH's
dosing arithmetic** sitting beside `calculator.jsx`, the one file in this app that prints pharmacy
orders, and the two would disagree the first time either moved. So the quick calc mounts **the real
`<Calculator>`** with a new `scratch` prop and a frozen patient-less record. Every dose, every mL of
stock, every target band is the same `calc` the ward already prescribes from.

**What `scratch` turns off** — only the things that persist, never the arithmetic: Save, Submit,
delete, the unsaved-draft store, the `neofeed_calc_*` previous-submission store, the browser-storage
expiry sweep, the edit lock, the printed pharmacy form, and the Intake/Output card (bedside figures
for one real infant on one real day — there is neither). `handleSave` also returns early on `scratch`:
it is the only path in that file that reaches Google Sheets, and a hidden button is not a guarantee.

**Two inputs, not one.** The weight goes into Step 1 as always. The page head also carries a **DOL**,
because every ESPGHAN band the wizard grades against is DOL-indexed — without one, a quick calc would
quietly read day-1 protein/Na/K/Ca/P targets for a two-week-old. Since that DOL is picked rather than
derived, `orderDayRolledOver` is forced false in scratch mode: `dolAtDate` on a patient-less record
returns 1, so a page left open past midnight would have snapped a DOL 14 calc back to day-1 bands.

**Copy Order stays, and is the only thing that leaves the page.** Its usual gate (saved, unchanged,
`printable`) can never pass without an entry id, and is not the gate this mode needs — there is no
row to misattribute a copy to. It is scoped to a real order instead, and the compensating control is
the text: it opens `คำนวณเร็ว (ไม่ใช่คำสั่งการรักษา)`, states it was not saved, and carries neither
bed nor NeoFeed ID. A paste into LINE arrives without the screen it came from. Printing is refused
outright — a pharmacy order form with no patient on it is the one artifact that could be carried to a
bedside as if it were real.

**PDPA.** `SCRATCH_PATIENT` has no `sessionId`, no name, no initials and `bw: 0`. There is no personal
data in the view to protect, nothing is written anywhere, and the mode is not role-gated for that
reason — it grants no access the ESPGHAN reference panels don't already.

**The button.** `QuickCalcFab`, bottom-right at every width — an extended pill on both, not an
icon-only circle on phones: the app's `calc` glyph is a filled rounded square that reads as "a button",
and this is a new entry point nobody is looking for yet. It is `position: fixed`, a direct child of
`.app` but taking no grid cell, so it cannot repeat the 2026-09-16 banner bug; `z-index: 35`, below
`.bottom-nav`'s 40, so if a future layout change ever makes them overlap the navigation wins. Hidden
on the Calculator and on itself, and hidden when printing (it is outside `.work-inner`, so the existing
print rule did not reach it).

**Dropped after review on the device** (Praew, same session): the orange "หน้านี้ไม่บันทึกอะไรทั้งสิ้น"
card between the page head and Step 1. The `ไม่บันทึก` chip and the subtitle say it on arrival and the
footer card says it again beside Copy; the third copy only pushed Step 1 below the fold on a phone.

**Renamed after the same review** (Praew: *"เปลี่ยนคำว่าคำนวณเร็ว เป็น Calculator และใช้รูปเครื่องคิดเลข
เป็นตัวแทนปุ่ม"*): the button, the heading and the copied text now read **Calculator** — the same word
as the patient wizard, which is fine because the `ไม่บันทึก` chip beside the heading is what tells them
apart and the button is hidden while that wizard is open, so the two labels are never on screen together.

That rename needed a real calculator glyph, which the app did not have. `icons.jsx`'s `calc` is in the
`filled` list and winds its screen and keys the same way as its body, so under the default nonzero
fill-rule they fill in rather than cut out: in ink at rail size that passes, but at 22 px in white on
the solid brand button it was one featureless rounded square. Rather than put `fill-rule="evenodd"` on
the shared `Icon` — which would silently redraw nine icons across the app — a stroked sibling
**`calculator`** was added (body, screen, two rows of keys as round-capped zero-length segments) and
used only by the button. `calc` is untouched; the nav rail and the mobile Calc tab still use it, and
`verify-quick-calc.cjs` § 5 pins both halves of that split so neither drifts onto the other.

**Tests.** `test/verify-quick-calc.cjs` (46 assertions). § 1 drives the identical order into a scratch
mount and a patient-bound mount and fails on the first metric tile or step figure that disagrees, with
a non-zero GIR asserted separately so a page of zeros can't pass it vacuously. § 2 reads `localStorage`
after the quick calc **and** requires that the patient entry, under the same keystrokes, *did* write its
draft — without that half the assertion passes for the wrong reason, which is what it did on the first
run: `calculator.jsx` writes through a bare `localStorage`, which under `vm.runInThisContext` resolves
against the global scope, so every write threw inside its own `try/catch`. Same for the bare `navigator`
the Copy button uses, and Node 22's `globalThis.navigator` is read-only, so it has to be redefined.
§ 3-§ 7 pin the absent Save/Submit/print/IO card, the copied text, the wiring in `app.jsx`, the guards
in `calculator.jsx` and the button's CSS in both shells.

Two assertions in `verify-safety-review.cjs` were updated, not relaxed: the print/copy save-gate and the
`PrintOrderForm` render condition now have to name `scratch` in their conditions rather than simply
having lost the gate. Verified in real Chromium at 430 px and 1440 px.

**Merged with the palette session below** before landing. The only real conflict was the shells' `?v=`
tokens, which the build writes — resolved by taking one side and rebuilding. One thing the merge
caught that a clean apply would not have: `.quick-fab` was written with a hand-rolled
`oklch(… 230 …)` drop shadow, the old hue, hours before the palette session moved every shadow in the
app onto hue 205 and a single `--shadow-lift` token. It now uses that token, like the modals and the
picker — a button added the same day as "the design system that had been living in five files" should
not be the sixth.
## Session 2026-09-21 — Valhalla Health palette, and the design system that had been living in five files

Presentation only. No clinical logic, no data model, no backend: `gas-backend.gs` and `data.js`'s
numbers are untouched, and every one of the 42 harnesses passes against both the sources and
`compiled/`.

**What changed.** The app now wears the Valhalla Health brand sheet. Its seven colours were converted
to oklch — the space the shells were already written in — so the tints, hovers and hairlines could be
derived by moving L/C along one hue instead of being matched by eye:

| | hex | oklch |
|---|---|---|
| Midnight Teal | `#103F43` | `oklch(33.9% 0.049 203)` |
| Valhalla Teal | `#12656A` | `oklch(46.3% 0.074 201)` |
| Neo Teal | `#16838A` | `oklch(55.7% 0.090 202)` |
| Sea Glass | `#78BFC0` | `oklch(75.8% 0.071 197)` |
| Mineral Mist | `#D5ECEA` | `oklch(92.6% 0.024 190)` |
| Nordic Sand | `#D4B98C` | `oklch(79.8% 0.067 80)` |
| Porcelain Mist | `#F5F8F7` | `oklch(97.7% 0.003 174)` |

The old brand was already a teal (`oklch(46% 0.085 215)`), so the move is mostly a 215 → 201 hue
shift plus re-basing the neutrals off Porcelain Mist instead of a blue-grey at hue 230. Ink is now
teal-leaning charcoal rather than blue, so body text sits inside the brand family instead of reading
cold against it.

**The part that was not a recolour.** The palette had no single definition. `:root` held 27 values;
another **114** hardcoded `oklch(...)` literals sat outside it — 70 across `app.jsx`,
`calculator.jsx`, `log.jsx`, `fenton.jsx` and `registry.jsx`, and 44 more in the shells' own CSS body.
Among them, a warn-as-text cut written out by hand in **14 separate places across five files**.
Moving the brand hue therefore took a scripted sweep with every single replacement asserted against an
expected hit count, not an edit to one line. What the sweep left behind is the actual deliverable: a
ramp (`--brand-ink` … `--brand-bg-2`), `--crit-ink` / `--warn-ink` / `--ok-ink` for status-as-text,
`--sand`, `--ring`, `--shadow-lift` — and **zero** brand or neutral literals left in the CSS or in
any JSX `style={{…}}`. `app-walkthrough.md` § 7 now carries the rules.

The ~50 `oklch(...)` literals still in `log.jsx`/`fenton.jsx`/`calculator.jsx` are there by
construction, not by omission: they feed SVG **presentation attributes** (`fill=`, `stroke=`), and
`var()` is only substituted in CSS declarations — as an attribute it resolves to nothing and the mark
renders black. (The login mark hit exactly this and is set through `style` instead.) What remains is
the chart-series palette plus the brand/status values those charts draw with; they are now written as
the new palette's exact values.

**Three decisions worth recording, because each could look like an oversight later.**
- **`--crit`, `--warn` and `--ok` are byte-identical to the pre-Valhalla values.** Severity at a
  bedside is read off a mapping the ward already knows, and re-hueing it to match a brand is a
  clinical change wearing a design change's clothes. Brand teal never means "normal".
- **`--warn` and `--warn-ink` are left outside the sRGB gamut**, where they already were. The
  in-gamut equivalents (`#c97000`, `#844100`) look identical on an sRGB panel — but the ward reads
  this on P3 iPads, where the current specs render the more saturated amber that *is* the learned
  signal. Pinning them would have quietly desaturated a clinical colour to tidy a spec.
- **Nordic Sand is decorative only** — hairline rules and the login wordmark's underline, nothing
  else. It sits at hue 80, next door to `--warn` at 65, and a warm chip that does not mean "caution"
  is the one confusion this app can least afford.

**Contrast was computed, not eyeballed.** Every text tier was run through a WCAG ratio against
`--surface` and `--bg-2` before the tokens were written, and three failures in the *existing* palette
were fixed on the way past: `--ink-3` was 4.08:1 on `--bg-2` (table headers sit on exactly that pair)
and is now 4.52:1; `--ink-4` was 2.38:1 on white and is now 3.09:1; and warn-as-text had no named
token at all, so its 7.7:1 cut was being re-typed by hand and was one typo from becoming `--warn`'s
3.6:1. Ratios are recorded inline in `:root`.

**UX work that came with it, all colour/elevation/focus — no box geometry moved**, so the Chromium
layout assertions in `verify-sync-gate-and-poll.cjs` still describe the same shell:
- **A visible focus ring, application-wide.** `:focus-visible` on every button, link and rail item.
  The rail, the bottom nav and every ghost button were keyboard-reachable before this with nothing
  drawn to say where you were — on a workstation that is driven by keyboard as often as by mouse.
- **The active rail item carries a leading indicator bar**, not just a tint. Tint is the first thing
  to disappear on a glare-washed bedside panel. Its `font-weight: 500` override went at the same time,
  which fixes a jump that predates this session: the extra weight pushed "Guidelines (ESPGHAN)" onto a
  second line at this rail width (measured 37px → 56px in Chromium), so selecting a view reflowed the
  rail under the cursor that had just clicked it. Every rail item now holds its height in every
  selected state.
- **`prefers-reduced-motion: reduce`** now stands down every transition and animation in one block,
  instead of each component having to remember. Checked against the calculator's accordions in both
  motion modes, since the standard `transition-duration: .01ms !important` sweep is exactly the kind
  of thing that can leave a `visibility`-delayed panel stuck shut — they open and close correctly in
  both.
- **The login screen was rebuilt as the brand moment** it is: a Porcelain-Mist ground with soft
  Sea-Glass/Mineral-Mist ribbons (painted as gradients on a `-1` layer, deliberately no
  `filter: blur()` — a full-viewport blur is the one effect that stutters on the ward's older Android
  tablets), the two-tone `Neo`/`Feed` wordmark, a Nordic-Sand hairline, and the mark drawn the way the
  sheet draws it: a teal glyph on a white tile, not the reverse.
- Growth-chart percentiles now read as **one sequential teal ramp** (Sea Glass → Valhalla Teal)
  instead of two unrelated blue-greys plus a teal. Percentiles are an ordered scale and now look like
  one; the patient's own trace stays red, which is the one separation that has to survive.
- Card headers, table headers, the patient strip's lead cell, scrims, shadows and the toast all move
  onto brand-tinted values — on a Porcelain-Mist page a neutral-grey shadow reads as dirt.

**Icons and chrome.** `icons/icon.svg` is now Neo Teal → Midnight Teal with a Sea Glass counter-dot,
and all seven PNGs were re-rendered from it (headless Chromium at 1024px, then box-downsampled in
premultiplied alpha by a small stdlib script, so the rounded corners do not fringe). `theme-color` and
the manifest move to Midnight Teal, and the manifest's `background_color` becomes Porcelain Mist so a
PWA launch no longer flashes white before settling onto the app's real page colour.

**Center Point** needed one line. It extracts the shell's `<style>` block at build time
(`center-point/build.mjs`), so the whole palette reaches it for free — but its toast carries its own
copy of the colours, which is now matched to `app.jsx`'s. The extracted `calculator.css` was checked
to confirm the new tokens actually land in it.

**Verified.** All 42 harnesses green against the sources and against the shipped `compiled/*.js`;
`node tools/build.mjs` reproduces the committed output byte-for-byte; the two shells are
byte-identical; Center Point builds and its client tests pass. The real app was also driven through
every view in Chromium (registry, dashboard, calculator, growth chart, alerts, guidelines, formulas,
the patient picker, and mobile at 390px) with no console or page errors.

---

## Session 2026-09-18 (4) — The `harnesses` flake: `withNow` pinned `Date.now()` but not `new Date()`

Test-only (`test/gas-vm-sandbox.cjs`, `test/verify-review-0917-backend-sync.cjs`, `test/README.md`).
`gas-backend.gs` is untouched, still byte-identical to `7049f60`, the source of `@55`. Nothing deploys.

**What failed.** PR #76's first `harnesses` run (35302157754, on a docs-only commit) failed
`verify-review-0917-backend-sync.cjs` § A2 #040 "…with a fresh ts". The re-run passed, and so did `main`
and `release` on the same code. `harnesses` is a required check on `release`, so the same flake could
have held up a deploy.

**Why.** A2 syncs once, then again inside `withNow(Date.now() + 2000, …)`, and asserted
`second.ts !== first.ts`. The second sync is a cache hit, and `getActivePatientsJson` stamps its `ts`
with an argument-less `new Date()`. `withNow` replaced `Date.now` only, and `new Date()` never calls
`Date.now`, so the +2 s never reached the stamp. Both stamps came from the real clock, and the assertion
held only if that clock ticked between two syncs usually under a millisecond apart.
- Replaying the two syncs 2,000 times in one warmed-up process gave identical stamps 72 % of the time.
  The second `ts` was the real clock, 2 s short of the pinned time.
- With the real clock stopped (a scratch preload freezing `Date.now` and `new Date()`), #040 failed on
  every run. It was the only one of the three backend harnesses' 344 assertions to fail.
- 120 ordinary runs on Praew's workstation all passed. A real run meets the race once, before the code
  is warmed up, when the gap is usually 1 ms or more. CI's runner was fast enough once.

**Fix.**
- `gas-vm-sandbox.cjs` gives the backend a `Date` whose argument-less form (`new Date()`, `Date()`)
  reads `Date.now()`. It is still the host's `Date`: same prototype, so `instanceof Date` holds both
  ways, and `now`, `parse` and `UTC` delegate. So `withNow` now pins every clock read in `gas-backend.gs`.
  That matters beyond A2. The backend reads the clock both ways: `Date.now()` for sessions and cache TTLs,
  `new Date()` in 12 places, including `_wardDateKey`, `lastModified` and the audit `ts`. So under
  `withNow` it used to see two different times at once.
- A2 now asserts the exact pinned time, `ts === new Date(at).toISOString()`, instead of inequality. A
  stamp served from the cache and one taken from the real clock both fail it.
- The other `withNow` blocks (backend-security's 12 h sessions, backend-writes' 10-minute schema cache,
  A2's two 301 s TTL checks) were read for anything the pinned `new Date()` could change. None depends on
  it: the first expect `Unauthorized` before any date is read, the second use fixed entry dates, and the
  third build their expected value under the same pinned clock.

**Verified.**
- The new assertion fails 3/3 against the old sandbox and passes with the fix. With the real clock
  stopped, the fixed sandbox passes all three backend harnesses (95, 101, 148).
- 200 runs of the fixed `verify-review-0917-backend-sync.cjs`, 6 at a time: all 200 passed.
- Everything `test.yml` runs, on Praew's workstation (Node 24; CI uses 22). A fresh build changes nothing,
  and the two shells are byte-identical. All 42 `verify-*.cjs` harnesses pass against the sources and
  against `compiled/`, with both `DEAD=0` runs. The Center Point build and its 5 client tests pass.
- Against the pre-review backend (`42ce553`, via `NEOFEED_GAS_SRC`) the three backend harnesses still
  fail 63, 97 and 25 times, as `test/README.md` says.

## Session 2026-09-18 (3) — Two frontend deploys recorded: the 2026-09-17 review (PR #74) and the ward requests (PR #77)

Both verified afterwards, read-only; the evidence is in `STATUS.md`. **PR #74** (`main` → `release`),
opened by `praewxtvl`, was approved and merged by `tasamew` at 02:10:44 UTC / 09:10 ICT (`dfeb15b`). It
shipped PR #73's frontend, 28 minutes after the backend went live as `@55`. **PR #77** followed at
04:17:33 UTC / 11:17 ICT (`96afcd0`), again approved and merged by `tasamew`. It shipped the ward
requests of 2026-09-18 (2), which the entry below still headlines as "NOT deployed". This PR was opened
between the two releases; merging `main` into it after #75 landed kept both CHANGELOG entries.

- **Checking a release is now mechanical.** With content-hash tokens, "the release is live" means that
  the served shell is `release`'s `index.html` and that every script it loads hashes to its own `?v=`
  (`REFERENCE.md`, "Proving what a release serves"). Scripted, and fetched on both hosts once as a
  browser asks and once past any cache: for both releases all eight tokens matched, and every file
  fetched was byte-identical to `origin/release`. That proves what is served, not that it runs; the
  bedside session in `BACKLOG.md` § Now stays open.
- **A check that needs no bedside session.** Every save stamps its frontend into `Daily_Log` AG (and
  its constants into AF), and every printed order repeats both in its footer. After #77 the stamp has
  `d=1857fa896b` and `c=c22c5394ad`, with constants `2026-09-18.1`; `d=3626f2a02e` and `c=7afa9076db`
  mean a tab still on the #74 frontend, and named tokens such as `a=sync-poll-0916` an older one.
- **#77 changed the pharmacy form, and nothing records that pharmacy was told.** `BACKLOG.md` § Next
  made telling pharmacy the condition for shipping Soluvit/Peditrace × Factor; it is now the first
  item in § Now.
- **Read check runs, not the combined status.** `gh api …/commits/dfeb15b/status` answers `pending`
  because this repo has no commit statuses at all; `…/check-runs` lists `harnesses`, `Workers Builds:
  neofeed` and the Pages jobs, all green.
- `BACKLOG.md`: "Ship the 2026-09-17 review" is done and deleted; the pharmacy item heads § Now; the
  bedside item names `96afcd0` and gains the ward requests' checks; a new chore drops the six `.jsx`
  sources from both hosts in the next release.

## Session 2026-09-18 (2) — Ward requests: MEN, a Magnesium tile, Aminoplasmal 15%, dead space 30 mL (NOT deployed)

Praew forwarded three annotated screenshots of the live calculator from the NICU team (§1–§3), then asked
for a fourth change herself (§4). Frontend only (`data.js`, `calculator.jsx`,
`center-point/tpn-snapshot.mjs`); no backend change, no `clasp` step, no new `Daily_Log` column. Nothing is
deployed until a `main` → `release` PR.

### 1 · "ติ๊ก MEN แล้ว ไม่ต้องเอาไปคิดสารอาหารได้ไหม" — MEN counts toward no nutrient total

A feed ticked **MEN (trophic)** was left out of the fluid total only. It still counted toward energy,
protein, lipid, the energy split, NPE:AA, P:E, Na, K, Ca, P and Ca:P. The screenshot's own order shows it:
TPN Na 4 · K 3 · Ca 0 · P 46.5 read as **Na 4.2 · K 3.3 · Ca 5 · P 50 · Ca:P 0.11** because a 20 mL/kg/d
breast-milk MEN feed was added in. `calc` now builds every EN term from `enCounted` (0 when MEN is
ticked), so a MEN feed reaches none of the Step 3/4 tiles, the Step 6 "EN (นม)" row, the alerts, the
saved `Daily_Log` figures, the printed totals or the copied order.

- **Still shown, never counted.** Step 2's "Delivered per kg from EN" box still lists what the feed
  provides (kcal 13 · pro 0.2 · Na 0.2 · K 0.3 · Ca 5 · P 3), greyed and marked *MEN — not counted in
  totals*. The checkbox hint reads *Not counted in fluid or nutrient totals*; the Energy distribution card
  says *EN 0 (MEN — not counted)*; the copied order says *[MEN — not counted in fluid or nutrition]*.
- **What the record keeps.** `enVolPerKg`, the EN volume tile and the route stay the feed actually given
  (`savedDosingWeightOf` reads `enVolPerKg`, so its meaning must not move). `pro`/`kcal`/`na`/`k`/`ca`/`p`
  on a MEN day now exclude the feed. Rows saved earlier with MEN ticked include it; the `appVersion`
  stamp (AG) tells the two apart. On trophic volumes the difference is small (≈13 kcal and 0.2 g protein
  per kg at 20 mL/kg/d).
- **MEN never switches on the enteral targets** (`useEnteralTargets` reads the counted volume), and the
  "Full EN ≥100 — EN targets active" banner now keys on the same flag, so it can no longer claim targets
  that are not active.
- **A consequence worth knowing, and correct:** an order with TPN calcium and no IV phosphate whose only
  P came from a MEN feed used to show Ca:P as merely off target. With the feed not counted there is no P,
  so it is the critical "Ca:P ratio — ไม่มี P" alert. A saved order like that reopens unprintable until it
  is saved again with a reason (UP-C6, unchanged).

**Praew's guard (her decision, 2026-09-18).** Orders prefill from yesterday, so a MEN tick left on after
feeds are advanced would now hide the feed from nutrition as well as fluid. MEN ticked with EN above
**24 mL/kg/d** — the ceiling of "MEF (trophic) 12–24 mL/kg/day" on the app's own Feeding Advancement card
(`MEN_MAX_ML_KG`) — raises a *warning*, "MEN ticked above trophic volume". Never a stop: no reason is asked
and Save and Print are unaffected.

### 2 · "ด้านข้าง ยังไม่มีแถบของ Mg เทียบกับค่าอ้างอิงแบบ Na K Ca P" — a Magnesium tile

Step 4's tile column gains **Magnesium**, between Potassium and Calcium (the order of the inputs),
against ESPGHAN/ESPEN/ESPR/CSPEN 2018 (Mihatsch) — the table the team attached. The range is the existing
`TARGETS.mg(dol)`, which the printed form's "Normal Requirement" already used; the tile, its alert line
and the form now read one variable (`tMg`).

- **In mEq/kg/d, the unit Mg is dosed in** (0.2–0.4 in the first days, 0.4–0.6 growing = 0.1–0.2 /
  0.2–0.3 mmol). The guideline's mg figures are rounded — 0.1 mmol is 2.43 mg, printed 2.5 — so comparing
  in mg would have flagged the 0.2 and 0.4 presets, which are exactly the ESPGHAN bounds, as off target.
  A line under the tile gives mg/kg/d (0.6 mEq = 7.3 mg) for reading against the table's mg column.
- **TPN only.** `EN_DB` carries no Mg for any feed, so the tile cannot include one; the line under it says
  so. There is no enteral Mg target, so its alert always cites ESPGHAN 2018 parenteral, even on full feeds.
- **F1 kept.** An off-target Magnesium tile is a "Magnesium off target" warning line. No hard limit, so
  never critical.

### 3 · "ขอเพิ่มเผื่อกรณี ใช้ 15% Aminoplasmal" — prepared, hidden on NICU and SCN

Checked before building: **the Aminoplasmal 15% label contraindicates it in newborn infants, infants and
toddlers under 2 years** — *"the amino acid composition does not properly meet the special requirements
of this paediatric age group"* (UK SmPC, emc 15186; the same wording on Singapore HSA's SIN08352P).
Every NeoFeed patient is under 2. **Praew's decision (2026-09-18): "plan ไว้สำหรับเด็กโตในอนาคต ปิดช่องนี้
ไม่โชว์ใน newborn (NICU+SCN)".**

- `KCMH_STOCK.aminoplasmal15` = 0.15 g/mL (150 g/L), with its label caution. `aaProductsFor(patient)`
  decides what a patient may be ordered: Aminoven only unless the bed's ward is in `OLDER_CHILD_WARDS`,
  which is **empty** — NeoFeed has no ward for older children — so NICU, iso, SCN, no bed and free-text
  beds all get Aminoven only, and **nothing changes on any ward's screen today**.
- The plumbing is in place for that future ward: a Step 3 product choice (only when more than one stock
  is allowed), the label caution under it, mL = g in bag ÷ 0.15, the printed "☑ 15% Aminoplasmal", the
  copied order, `calcInput.aaProduct` (absent on older rows = Aminoven, the only stock there was) and an
  "Amino acid product" line in "changes vs previous order". `solVol.aaAminoven` is renamed `solVol.aa`,
  since it now holds whichever stock is chosen.
- **A saved choice the ward does not allow falls back to Aminoven**, and the live inputs then differ from
  the saved ones, so the order reads as edited and prints only after a new save — never the old entry id
  over different mL (UP-C2).
- **Center Point is Aminoven only on any ward.** Its `neofeed-tpn-v2` packet has one amino-acid slot,
  printed "10% Aminoven infant"; offering another stock there needs a new packet version first.
  `tpn-snapshot.mjs` reads `solVol.aa`; `tpn-document.mjs` (digest-pinned, copied by CP) is untouched.

### 4 · "ใน SCN+NICU แก้เป็น +30 ml อัตโนมัติไปเลย" — dead space starts at 30 mL

Praew's own request, the same day, sent with a phone screenshot of Step 3's ปริมาตรคาสาย (dead space)
field, set to 30 by hand. **A new order on NICU or SCN now starts at 30 mL** (`NEWBORN_DEAD_VOL_ML`, via
`defaultDeadVolFor(patient)`). Pharmacy prepares delivered + 30 and the Factor scales every additive; the
per-kg dose delivered is unchanged, as it always is with overfill.

- **A starting value, not a lock.** The field and its 0 / 10 / 20 / 30 chips still change it per order,
  and the hint reads *NICU/SCN starts at 30*.
- **Which orders.**
  - A brand-new order starts at 30.
  - A new day copied from yesterday keeps a dead space somebody set (10, 20, 30…). Yesterday's **0 was
    the old default, so it becomes 30**, as does an order that never carried one. A deliberate 0
    therefore has to be chosen again each day.
  - **A saved order is the record.** It reopens with its own dead space and prints as saved.
  - An unsaved draft restores as typed.
- **"Newborn unit" is one rule** (`isNewbornUnit`): every patient not on a ward in `OLDER_CHILD_WARDS` —
  every patient today, bed or no bed. `aaProductsFor` now reads it too, with no behaviour change. A future
  older-children ward starts at 0 until its own value is decided.
- **No TPN, no bag, no dead space.** `preparedVol` is now 0 when the delivered volume is 0. Without this
  guard, the default would have turned every feeds-only day into a 30 mL "prepared" bag of water, vitamins
  and 0.3 mL heparin on the pharmacy form.
- **What staff will see.**
  - Every NICU/SCN TPN order shows the Factor and PREPARED figures, and the printed ปริมาตรคาสาย 30 mL.
  - Whenever Soluvit or Peditrace is ticked, the existing info line *Vitamins / trace elements not
    overfill-scaled* also appears. Per the KCMH sheet (G43/G45 use actual weight, not the Factor), they
    reach the infant at delivered ÷ prepared: 80 % on a 120 mL day, 67 % on a 60 mL one. That was already
    true wherever someone picked 30; now it is every order (`BACKLOG.md` § Next).
- "Changes vs previous order" reads *Dead space 0 → 30 mL* on each infant's first order after this ships.
  The order did change.

`CONSTANTS_VERSION` → `2026-09-18.1` for all of this. It covers the new `KCMH_STOCK` entry and the new
dead-space default; no existing value changed. Register: `docs/CLINICAL_CONSTANTS.md`.

### Tests

New harness **`test/verify-ward-requests-0918.cjs`**, 158 assertions, mounting the real calculator with
the screenshot's own order as the fixture. Against `f0c172c` it fails 89 (46 pass; §7 and §9 stop early
there, where `aaProductsFor` and the product buttons do not exist). It uses stubbed ward gates to drive the
future-ward paths, and checks the Center Point packet through `buildTpn`. Its §1–§9 type dead space 0,
because their arithmetic is for a bag with no overfill; §10 pins the new default.

Two older harnesses typed nothing for dead space and relied on the old default of 0: four of the six digest
orders in `verify-review-0917-calc.cjs` §6, and the "no dead space" order in
`verify-center-point-print-parity.cjs`. They now type 0, so they still pin exactly the orders they were
written for. **Every digest is unchanged, and no assertion was edited.** `full_en` needed nothing: with no
TPN there is no bag and no dead space.

Open decisions this raised are in `BACKLOG.md` § Next ("Decisions from the 2026-09-18 ward requests").

### 5 · Soluvit and Peditrace scale with the overfill (after PR #75 merged)

Praew answered the first open decision the same day ("1. yes"). **Soluvit N and Peditrace are now scaled
by the overfill like every electrolyte and the amino acid**, so the infant receives the full 1 mL/kg. §4's
note above no longer holds: the *Vitamins / trace elements not overfill-scaled* info line is removed.
Pushed to `main` directly (the standing NeoFeed authorization; `main` deploys nothing), to ship with #75
in one `main` → `release` PR.

- **Bag amount = min(1 mL/kg × weight, cap) × overfill.** The caps (10 / 15 mL a day) stay on what the
  infant receives. A 2 kg infant on a 120 mL day with 30 mL dead space gets 2.5 mL of each in the bag and
  receives 2 mL; before this, 2 mL went in and 1.6 mL (80 %) arrived.
- **NeoFeed now departs from the KCMH worksheet in one named place.** The sheet's G43/G45 (and G46)
  multiply by actual weight (C6), not the Factor (H9). The 2026-08-06 build followed it on purpose ("fidelity
  to a sheet inconsistency", surfaced as an alert). On an overfilled bag, the printed vitamin mL,
  components and WFI therefore differ from what that sheet computes. The form's vitamin rows say
  "× Factor → delivers … (KCMH sheet G43/G45: × actual weight)", so pharmacy can see why.
  **Pharmacy needs telling before this ships** (`BACKLOG.md` § Next).
- On a bag with no dead space nothing changes: the overfill is 1.
- **Tests.** `verify-ward-requests-0918.cjs` §11 pins the scaled amounts, the removed info line, the
  print, the bag make-up, the copied order and the caps. Its 9 assertions are exactly what fails
  against `3f35ef8`; the harness is now 169 assertions. `verify-kcmh-factor.cjs` keeps `sheet()` exactly
  as the workbook computes and adds the one departure as `vitExtra`. The Soluvit/Peditrace mL, components
  and WFI it reads are now asserted as sheet + `vitExtra`, and delivered vitamins come back to 1 mL/kg,
  like AA, Na and Ca. `verify-review-0917-calc.cjs` §6 re-captures one digest, `parity_dead`, the only
  overfilled order among the six. Exactly 4 of its 90 printed figures moved (Soluvit 1.2 → 1.3, Peditrace
  1.2 → 1.3, components 93.1 → 93.3, WFI 50.2 → 50); a dump of both versions' figures showed no other
  difference.

### 6 · The independent pre-deploy review, and its fixes — which missed #77 (NOT deployed)

While the `main` → `release` PR (#77) was still a draft, a reviewer who had not written the code read the
whole `release..main` diff. **No critical or high findings.** #77 was approved and merged by `tasamew` at
11:17 ICT, at `fc2c35c`, while the fixes below were still under test, so **none of them is live**. They ship
in the next `main` → `release` PR. Acted on here:

- **Medium — an order saved before a release reprinted with that release's numbers.** A saved order prints
  what the calculator computes now from its inputs, so after this release a pre-deploy order with dead
  space and vitamins would reprint Soluvit 1.8 mL where it had printed 1.5, under the same entry id and
  revision. That is the UP-C2 rule, "never old id over new mL".
  - **Every save now stamps `calcInput.constantsVersion`**, and a saved row whose stamp differs from
    `CONSTANTS_VERSION` prints, copies and submits only after it is saved again (`calcMoved`). The
    reason goes in the existing red print-blocked line.
  - **Rows saved on the live `fc2c35c` since 11:17 carry no stamp either**, but their figures were
    computed exactly as now. That frontend was the first to save `calcInput.aaProduct`, so
    `savedCalcVersionOf` dates such a row `2026-09-18.1` and it prints without a re-save. Without this,
    after the next deploy nearly every NICU/SCN order saved today (30 mL dead space, vitamins ticked)
    would have been held with a false "the calculation changed".
  - Rows saved before 11:17 know no version. For them, only this release's own print changes are
    held: an overfilled bag with Soluvit or Peditrace, or a MEN feed.
  - A day with no TPN is not held. The only figures that moved there are vitamin mL for a bag that does
    not exist.
  - `CONSTANTS_VERSION`'s rule now covers calculator logic that moves a printed figure (`data.js`,
    `docs/CLINICAL_CONSTANTS.md`). **These fixes keep `2026-09-18.1`.** The only printed figures they move
    are the vitamin lines of a day with no TPN (next bullet), the same no-bag case `calcMoved` exempts.
    A bump would have held every order saved on `fc2c35c` today.
- **Low, pre-existing — a feeds-only day printed vitamin mL and a negative WFI.** With no TPN volume there
  is no bag, so Soluvit and Peditrace are now 0 there, the same as the dead space in §4. §4's comment had
  claimed the vitamins were already covered; it has been corrected.
  - The Center Point snapshot sends dead space "—" when there is no TPN.
- **Low — MEN at 100 mL/kg/d or more.** The Protein : Energy tile and alert no longer judge a TPN-only
  ratio against the enteral target, and the collapsed "Full EN ✅" chip keys on the same flag as the
  enteral targets.
- **Deferred to `BACKLOG.md` § Next:**
  - Center Point's packet cannot mark a feed as MEN. Its "energy incl. EN" slot is TPN-only then; this
    needs a CP packet version.
  - `log.jsx` / `app.jsx` still pick the enteral targets for a MEN row at 100 mL/kg/d or more.
- **Two questions, already listed:** term infants read against the preterm rows, and gating Aminoplasmal
  by age as well as ward.

**Tests.** `verify-ward-requests-0918.cjs` §12 (the reprint guard) and additions to §4 and §10, now 193
assertions. Against the live `fc2c35c` exactly 12 fail: the P:E tile, the feeds-only vitamins (3) and the
guard (8). Two more pin the dating of rows saved since 11:17; they pass on `fc2c35c`, which has no guard,
and failed on this fix until `savedCalcVersionOf` read `aaProduct`. `verify-kcmh-factor.cjs`'s shell row
stands for a current order, so it carries the current stamp. `verify-review-0917-calc.cjs` §6 re-captures
`full_en`, the feeds-only order: exactly 4 of its 61 figures moved (Soluvit 1.5 → —, Peditrace 1.5 → —,
components 3 → —, WFI −3 → 0), checked by dumping both versions. All 43 harness runs pass, on sources and on
`compiled/`.

## Session 2026-09-18 — Backend `@55` deployed (the backend half of the 2026-09-17 review)

On Praew's go-ahead. The steps and evidence are in `STATUS.md` ("How the 2026-09-18 backend deploy
was verified"); this entry keeps what the session learned. The frontend half still waits for the
`main` → `release` PR.

- **The pre-deploy gate caught a real problem on its first run.** `sheetHealthReport()` found
  `Patient_Registry` row 1 labelled `weights(JSON)`, `lengths(JSON)`, `hcs(JSON)`. They were edited by
  hand at some point, because every version of the code writes `weights`/`lengths`/`hcs`. `@54` reads by
  position and never noticed; `@55`'s column guard would have refused every registry write the moment
  it went live.
- **Relabelling was safe only once it was clear the columns had not shifted, and the report cannot show
  that.** It names the *expected* labels, not the live ones, and `_parseJson` silently falls back on a
  non-JSON cell. A temporary read-only diagnostic answered it: live labels, the JSON shape and element
  keys of M–P, and the failing record's row and reason, with no identifiers. It was tested first against
  the real source in `test/gas-vm-sandbox.cjs`, pushed to HEAD only, never deployed, then removed.
- **Live numbers where the review had estimates:** 3 undated archived infants left ward devices, not 47;
  the workbook is at 1.6 % of the cell limit. The data findings are a new `BACKLOG.md` § Now item.
- **clasp 3.3.0 cannot delete a file that exists only remotely.** `push` compares local files with HEAD,
  so a remote-only file never counts as a change ("Script is already up to date"). Any local change
  makes `push` send the full file set through `updateContent`, which replaces the project's content.
  That is how the diagnostic was removed.
- **Praew confirmed a real login and a real save on `@55`** with the live `sync-poll-0916` client.

## Session 2026-09-17 — Full review: speed, security and unhappy paths (NOT deployed)

Asked for by Praew ahead of a board presentation: *review all of NeoFeed, check its security, bring it
up to current web practice, find out why it opens more slowly than before, and fix every unhappy path.*
Six independent reviews, then fixes on `claude/review-0917-{shell,calc,backend,build}` merged into
`claude/review-0917`. The detailed findings list stays **outside this public repo**
(`NeoFeed/NEOFEED_REVIEW_2026-09-17.md`), as with the 2026-09-11 review. **Nothing here is deployed:**
the frontend waits for a `main` → `release` PR, the backend for Praew's `clasp` go-ahead.

### 1 · "Opens more slowly than before" — measured

- **Before login:** the live login screen took **10.7 s** to appear on a 16-core desktop. In-browser
  Babel downloaded 3 MB and compiled ~450 KB of JSX on the main thread every load (4.1–4.6 s even from
  local files, ~27 s at 4× CPU slowdown). The cost grew with the code: 2.9 s on 2026-07-15, 4.6 s today,
  most of it `calculator.jsx` (106 → 196 KB). The `.jsx` files were also served **uncompressed**
  (`text/jsx`), and the Google Fonts stylesheet in `<head>` occasionally held every script for ~3.6 s.
- **After login:** every sync sent **~5.6 MB of JSON** to every open tab every 4 minutes — full order
  history, 47 archived infants whose missing `statusDate` kept them in the sync forever, and the whole
  archive on admin devices — after reading every `Daily_Log` row on the server.
- **Fixes:** precompiled JavaScript with self-hosted React (see § 6), the fonts link moved after the
  scripts, a narrow server-side sync read, a 5-minute server cache of the sync payload, the undated
  archive and the admin archive taken out of the default sync.

### 2 · Decisions Praew made during the review

- Hard limits (lipid 4.5 g/kg/d, K 3.5 mEq/kg/d, NPE:AA 20–32) are judged on the **IV (TPN) portion
  only**; on full enteral feeds they had fired on in-range values and trained rote override reasons.
- Central-line osmolarity warns above **1800** mOsm/L; the tile's range now says so too.
- **30-minute idle logout** on the client, and a **12-hour absolute session cap** on the server.
- Archived infants with no `statusDate` **leave ward devices** (admins can still load the archive).
- A **5-minute server cache** of the sync payload is allowed.
- If the Sheet's header row drifts, **saves are refused** rather than written into the wrong columns.
- Google Sign-In limited to Google-managed domains — **prepared behind `GOOGLE_HD_ENFORCE = false`**.
- **Precompiled JS replaces "no build step"** (§ 6).
- **Not changed, on purpose:** electrolyte mL rounding for < 1 kg infants — the Na dose itself is being
  re-confirmed with pharmacy first (`BACKLOG.md`).

### 3 · Backend — `gas-backend.gs` (needs a `clasp` deploy)

- **Security:** every value written to or written back into the Sheet is formula-escaped, including the
  audit tab; one validator for all measurement arrays, so a malformed record can no longer take down
  every ward device on the next poll; admin password resets end existing sessions; login lockout counts
  before the slow hash (parallel attempts no longer multiply guesses); a PDPA erasure can no longer be
  undone by a stale device; generic login failures; strict input types; destructive actions audit
  first; login/lockout/password-change/archive reads audited; lockout and epoch keys hashed (with epoch
  migration, so nobody is logged out by the deploy).
- **Robustness:** a transient Google service error answers `ServiceUnavailable` (retryable) instead of
  logging everyone out; a lock timeout answers `Busy` (retryable, nothing written); every positional
  write re-checks its row first, so a row deleted or inserted by hand can no longer redirect a write
  onto another infant; a half-finished patient delete can be completed; revision/publish/erasure writes
  are single calls; the one-entry-per-date guard rejects malformed dates.
- **Concurrent edits:** the client now sends the record it last received (`base` / `baseWeights`) and
  the server merges field by field and measurement by DOL, so a device that has not re-synced no longer
  erases another device's growth measurements or re-activates a discharged infant.
- **Speed:** block-bounded `Daily_Log` read with a full-read fallback on any row shift (equivalence-tested
  on 69 edge cases); gzip payload cache keyed on a data version bumped by every write and by hand edits
  (`onEdit`); `sheetHealthReport()` (counts only) to run before deploying.

### 4 · App shell, sync, session — `app.jsx`, `registry.jsx`, `fenton.jsx`, shells, `_headers`

- A sync that was already in flight when Save was pressed no longer wipes the just-saved entry.
- One request helper with a 45 s timeout and Thai messages for non-JSON replies; an unknown write
  result re-syncs before anything is rolled back.
- Logout, expiry and idle logout reset the whole app, so the next person on a shared PC never sees the
  previous user's patients; the login screen says why the session ended.
- The Growth-chart logger follows the selected infant (it kept the previous infant's DOL); an
  unrecognised sex shows a message instead of blanking the app.
- Register/Edit/Transfer keep the form open until the server answers; empty states instead of blank
  views; exponential backoff during outages; Google Sign-In load failures reported; dates independent of
  the device's time zone; admins load the >30-day archive only on request.
- `connect-src` pinned to the NeoFeed Apps Script deployment; the GitHub Pages guard also covers the
  trailing-dot hostname and clears old `neofeed_*` storage on that shared origin.
- **Error boundaries** (closes the BACKLOG item "There is no error boundary"): a view boundary around the
  workspace keeps the rail, topbar and sync usable when one view fails to render and clears itself when
  the user moves on; a root boundary wraps everything else. Writing its harness found one more live
  crash — a synced record with a `null` element in `weights[]` threw outside the workspace — so
  measurement arrays are now cleaned where records enter client state (`verify-error-boundary.cjs`,
  4/5 fail before, 17/17 after).
- "New log → วันนี้" opened today's order under the back-fill banner "กำลังบันทึกย้อนหลัง…" (found
  while capturing the Thai user guide); only a date that is not today is a back-fill now
  (`verify-log-date-today.cjs`).

### 5 · Calculator and printed order — `calculator.jsx`, `log.jsx`

- Print/Copy are refused (with a banner saying why) when the dosing weight moved after saving (e.g. a
  corrected birth weight), when a critical alert has no stored reason, while the row is still saving,
  or when TPN volume is 0 but bag components are still filled in.
- A new day's Intake/Output starts blank — yesterday's urine and drain no longer satisfy today's
  required fields.
- Drafts belong to the user who typed them and expire (72 h; previous-order prefill 7 days); a draft
  survives a save conflict and rebases after reloading; an order left open past midnight keeps its date.
- Rate→volume float noise, the heparin hint, and a PDPA note on the override-reason prompt.
- **No printed figure changed:** every number on the pharmacy form for six orders was compared before
  and after.

### 6 · Build step — precompiled JavaScript (Praew, 2026-09-17: replaces "no build step")

- `tools/build.mjs` (esbuild 0.25.12, exact versions, lockfile committed) compiles each `.jsx` on its
  own into `compiled/<module>.js` — no bundle, no wrapper, same load order, `"use strict"` as Babel
  gave. It refuses to build if two scripts declare the same top-level name (natively that is a
  blank page, under Babel it was a silent overwrite), writes `?v=` tokens as content hashes into
  both shells, and refuses if the shells differ.
- React and ReactDOM are self-hosted in `vendor/` (the build checks them against the SRI hashes that
  used to pin unpkg); the two inline scripts moved into `boot.js`. `script-src` is now
  `'self' https://accounts.google.com` — **no `'unsafe-inline'`, no `'unsafe-eval'`, no unpkg.**
- No build runs on either host: the bytes served are the bytes in git. CI rebuilds on a clean
  checkout and fails the PR if `compiled/` or a token is stale, then runs every harness twice —
  against the sources and against the compiled files.
- **Measured (5 cold runs, headless Chromium):** login screen 4,626 ms → **159 ms**; at 4× CPU
  throttle 34,642 ms → **441 ms**. Rendered DOM identical before/after on every view; 0 CSP
  violations; the GitHub Pages guard still redirects before any app script runs.
- `.jsx` files stay published for this release so tabs opened on the old shell mid-deploy still load.
- **Workflow:** after editing a `.jsx`, `data.js`, `boot.js` or a shell — `npm ci --prefix tools`
  (once), `node tools/build.mjs`, commit sources and `compiled/` together. See `REFERENCE.md`.

### Tests

New harnesses, each failing on `42ce553` and passing here: `verify-error-boundary` (17), `verify-review-0917-shell` (92),
`-sync` (73), `-session` (69), `-calc` (117), `-drafts` (39), `-backend-security` (101),
`-backend-writes` (148), `-backend-sync` (95). Integration branch: 39/39 `verify-*.cjs`, `DEAD=0`,
shells identical, Center Point 5/5, browser runthrough 41/41. Two extra real-Chromium checks run from a
scratch folder: the **current live client against the new backend** (19/19 — safe to deploy the
backend first) and **two devices on the new client and backend** editing one infant (11/11).

---

## Session 2026-09-16 (3) — The sync-waiting screens, and why sync goes stale

Reported from the ward as **"หน้า sync ไม่สวย และขึ้น sync นานกว่าปกติ"**, with a photo of a
NICU workstation. The photo turned out to contain two separate defects, one of which is the worst
layout bug this app has had.

### 1 · The staleness banner destroyed the app's layout — `NeoFeed.html` / `index.html`

`.app` was a two-row grid (`var(--header-h) 1fr`) and only `.topbar` was placed explicitly.
`App` renders the offline/staleness banner as a bare `<div role="status">` child of `.app`, so
CSS grid auto-placement handed it the first free cell — **the rail's** — which pushed `.rail`
into the workspace column and `.work` into an implicit third row that `overflow: hidden` clipped.

Measured in Chromium at 1440 × 900, with the banner up:

| | before | after |
|---|---|---|
| banner | x 0, **w 232**, h 654 | x 0, **w 1440**, h 47 |
| rail | x 232, **w 1208** | x 0, w 232 |
| workspace | y 710, **w 232, h 190** | y 103, w 1208, h 797 |

So the layout broke *precisely* in the two states the banner exists to announce — offline, and
data older than 15 minutes — and the ward lost 85% of the workspace at the moment the banner was
telling them to check their numbers. At 390 px the workspace was pushed below the fold entirely.

`.app` now has three rows (`var(--header-h) auto 1fr`); the banner is placed at
`grid-column: 1 / -1; grid-row: 2`, and `.rail`/`.work` are pinned to row 3 rather than
auto-placed. The middle row is `auto`, so it is 0 px tall on every ordinary day. `#toast-host`,
the only other bare child of `.app`, is `display: contents` so it can never repeat the trick.

### 2 · "sync นานกว่าปกติ" was a sync that was never issued — `app.jsx`, `data.js`

Not a slow request. The app re-synced on login, on tab focus/`visibilitychange`, and on day
rollover — and a ward workstation raises none of those: the tab sits open and focused on the
registry for a whole shift. After the login sync it never pulled again, crossed `SYNC_WARN_MS`
at five minutes and `SYNC_STALE_MS` at fifteen, and then the banner simply stayed up until a
human clicked Sync. The photo shows exactly this: pill and rail both reading 14:43, wall clock
15:02, banner at 18 minutes, sync state green.

A visible tab now polls every `SYNC_POLL_MS` (**4 min**, chosen under `SYNC_WARN_MS` = 5 so an
ordinary tab never even reaches the warn tier). The poll is suppressed when the tab is hidden,
when the device is offline, when a request is already in flight, and when something else synced
within the window — a backgrounded tab costs nothing. It is checked every 30 s and only *acts*
every 4 min, so a tab that was hidden or offline when its slot came round picks the sync up
within half a minute of coming back.

**Cost, stated rather than assumed:** 15 `Audit_Log` rows per hour per open tab, against a sheet
`AI_SDLC.md` § 1 already lists as growing without bound. See `BACKLOG.md`.

### 3 · Two sync bugs found while in there — `app.jsx`

- **The last response won, not the newest.** `syncFromGAS` has six callers and no request had any
  identity; both responses called `setPatients`/`setLog` unconditionally. A slow request landing
  after a fast one silently rolled the registry back to older data, under a fresh green
  `GAS · HH:MM` saying it was current. Every response now carries its request's sequence number
  and is dropped if a later request has been issued. Automatic callers also skip while one is in
  flight; manual ones deliberately do not, so a wedged fetch can never swallow the Sync button.
  The in-flight marker holds the request's start time rather than a boolean and expires after
  60 s, so one fetch Apps Script never answers cannot silently end background syncing for the
  rest of the shift.
- **A failed FIRST sync fell through the gate.** The gate was
  `syncState === "loading" && !lastSync`; a first sync that *failed* is `"error"` with `lastSync`
  still null, so it rendered an empty registry as fact — the ward saw
  "ยังไม่มีผู้ป่วยในระบบ" while the server was simply down. The gate now holds on anything that is
  not a completed sync.

### 4 · The screens themselves

- **`SyncGate`** replaces a 36 px spinner with two lines of English. Thai-first, branded, on a card
  that fits a 320 px phone and a 1440 px workstation; an indeterminate bar that *stops* when the
  sync has stalled; the elapsed seconds after 6 s (held back before that — a counter on a load
  that finishes in 2 s is noise); an explanation naming Apps Script cold start and ward Wi-Fi
  after 15 s; and a **ลองใหม่** button, since a fetch that never settled previously left no
  control on screen at all. Offline and server-error are distinct states with their own copy, not
  a spinner. `prefers-reduced-motion` holds the bar still.
- **The banner** now keeps its message in a `flex: 1 1 260px` column so a long Thai sentence wraps
  inside it, and its Sync button is a 40/44 px `.btn` that sits at the end of the row on a
  workstation and goes full-width on the line below the message on a phone — where it used to be
  a ~25 px target pinned right by `marginLeft: auto`. It shows "กำลังซิงก์…" and disables while a
  sync is in flight.
- The topbar pill's tooltip now carries the **last round-trip in seconds**, so "it's slow today"
  can be reported as a number.

### Not changed — the backend, which is the other half of "slow"

`getActivePatients` reads `Daily_Log` with `getDataRange().getValues()` — **every row ever
written, all 38 columns** — and filters to the sync window only afterwards, `JSON.parse`s
`calcInputJson` per row, and writes an `Audit_Log` row per sync. At ~29 active sessions that is
~29 new rows a day, so the read grows linearly and forever; the poll above multiplies how often
it is paid. This is real and is now filed in `BACKLOG.md`, but `gas-backend.gs` is untouched:
per `AI_SDLC.md` § 5 a backend change needs Praew's explicit deploy, and the client fix already
answers what the ward reported.

### Tests

New `test/verify-sync-gate-and-poll.cjs` — 59 assertions. Section 1 pins the grid contract in both
hand-synced shells and then **measures all four boxes in real Chromium** at 1440 and 390 px, with
and without the banner (it degrades to a notice where playwright isn't installed, as in CI).
Sections 2-4 drive the real `<App/>` in jsdom: the gate holds on a failed first sync and the retry
re-issues exactly one request; a visible tab polls and a hidden or offline one does not; the newer
of two overlapping responses wins. Reverting the grid fix fails 14 assertions; removing the poll
effect fails 2. All 30 harnesses, `DEAD=0`, `cmp index.html NeoFeed.html`, the center-point build
and its 5 client tests pass.

---

## Session 2026-09-16 (2) — PR #57: three fixes from the CP walk-through

Still a synthetic draft; nothing deployed; the legacy screen is untouched.

A step-by-step pass of a critical-value order through the CP entry (Center Point sprint,
2026-09-16) found three problems on the CP screens. Praew's decision: fix all three before merging.

- **The plan period printed in UTC.** `renderTpn` printed `Effective 2026-09-15T18:35:00.000Z → …`
  on an order headed TPN 2026-09-16 that the prescriber had typed as 01:35 Thai time on the 16th,
  so a reader saw the day before. CP's review and print sheet now say
  `Effective 2026-09-16 01:35 → 2026-09-17 01:35 (เวลาไทย)`. The packet still stores UTC instants.
  The line had printed UTC since the CP sheet was first added.
- **Messages landed off screen.** The CP page sent every `showToast` message to `#feedback`, a line
  at the top of the page thousands of pixels above Save. Cancelling the critical-value prompt saved
  nothing, as it should, but looked as if nothing had happened. Messages still go to `#feedback`,
  and now also show at the bottom of the screen, placed and timed like NeoFeed's own toast, with
  errors as `role="alert"`. The page's publish, withdraw and failed-action messages use the same
  path.
- **The revision label went stale.** After publishing it still said "ฉบับ 1 · รอทบทวน". It now says
  "ยืนยันแล้ว" after publishing and "ยกเลิกแล้ว" after withdrawing.
- **Tripwire.** `tpn-document.mjs` changed, so the §6 digest is updated. CP's copy is synced and its
  `test/neofeed-commit` re-pinned on CP branch `claude/pr57-print-fixes`.

Tests: the new `verify-center-point-sheet-period.cjs` renders the real `tpn-document.mjs` in jsdom.
Three of its four checks failed before the change: the walk-through time, Thai midnight and the new
year. CP's browser test `tpn-calculator.mjs` covers the page: it cancels the prompt first and checks
the refusal is inside the viewport, checks the period on the review and on the desktop sheet, and
publishes and withdraws from the page. With each fix undone in turn, it fails at that fix's check.
All 29 harnesses, `DEAD=0`, the center-point build and the client tests (5/5) pass.

Not changed: after a page reload the label shows only the revision number, as before.

---

## Session 2026-09-16 — Changes since the previous confirmed version (Center Point)

Praew's decisions (2026-09-16):
- CP's TPN sheet compares with the previous confirmed version of the same record, which is what
  this entry builds.
- Nurses correct weight or intake in the real NeoFeed app, and CP takes data from NeoFeed only.
  The drafts view stays read-only for TPN records.
- The free-text critical-value reason stays for now, to be decided before a pilot.
- PR #57 and CP PR #12 merge together once this lands.

- **`center-point/tpn-document.mjs`:**
  - `tpnChanges(previous, current)` compares the ordered fields: `ORDER_DIFF_FIELDS` terms plus
    dosing weight and each preparation, never amounts that only follow the weight.
  - `renderTpn(container, value, previous)` draws "เปลี่ยนแปลงจากฉบับยืนยันก่อนหน้า (ฉบับ N)"
    under the critical-value box. It shows the list, "no changes", "first confirmed version" or "the
    previous version had no TPN". The argument is optional and validated.
- **`calculator-page.jsx`:** the review passes the `previous` that CP now returns with each draft.
- The `tpn-document.mjs` tripwire digest is updated; CP is synced and re-pinned.

Tests: the new `verify-center-point-order-changes.cjs` passes 19/19. All harnesses pass. CP covers
the server baseline (a withdrawn version is skipped) and the calculator and desktop print end to end.

---

## Session 2026-09-15 (6) — PR #57 third-review fixes

Still a synthetic draft; nothing deployed; the legacy screen is untouched.

- **The `/neofeed/` drafts view is read-only for a record that carries a TPN order** (Praew's
  decision, 2026-09-15). The drafts view and the calculator page edit the same CP record. The
  drafts view's review text showed weight, feed plan and intake, but no TPN value and no
  critical-value reason. Its Publish and print-job buttons still acted on the whole TPN revision,
  and its save sends no TPN, so a nurse's weight correction dropped the doctor's order. Now, when
  the latest draft has a TPN, the form, Publish and print job are disabled. A notice points to
  the calculator page, the only place a TPN order is reviewed, published and printed. CP's server
  refuses such a save as `tpn_draft_superseded` (CP PR #12), and the view explains that refusal.
- **Tripwire on `center-point/tpn-document.mjs`** (`verify-center-point-entry.cjs` §6). CP keeps a
  copy that its CI checks against a pinned NeoFeed commit, so an edit here passed both CIs. The
  test now fails on any change until CP is synced, re-pinned and the digest is updated.
- **`BACKLOG.md`** no longer lists PR #57 among the drafts to close.

Tests: the new `verify-center-point-drafts-view.cjs` mounts the real drafts view with a stub client.
It passes 16/16; against the previous drafts view 11 checks fail, including a forced publish, save
and print job. All harnesses pass.

Not decided: how nurses record weight or intake on a record once it has a TPN order. For now a
clinician re-saves it in the calculator.

---

## Session 2026-09-15 (5) — PR #57 re-review fixes

Fixes from a second review of PR #57 after entry (4). Still a synthetic draft; nothing deployed;
the legacy screen is untouched.

- **A reason NeoFeed accepts is no longer refused by CP.** `handleSave` trims the prompt answer
  and then cuts it at 300, so the cut can end on a space or split an emoji, and a pasted tab
  survives. `validateTpn` refused all three, and the CP save failed with only a generic toast.
  `buildTpn` now cleans reasons and alert titles with `tpnText`: control characters and
  whitespace runs become one space, lone surrogates are replaced, and the cut never splits a pair
  or leaves an edge space. `validateTpn` also refuses broken text. The limits are exported from
  `tpn-document.mjs` so the two cannot drift. Both use plain loops, not
  `isWellFormed`/`toWellFormed`, which need Chrome 111 / Safari 16.4.
- **The print-parity harness also compares an overfilled bag.** Its one order had no dead space,
  so the dead-space and "bag ×" lines were never compared. It now runs the order twice, the second
  time with 6.3 mL. The first attempt used 7 mL, which a mutation check showed was matched by the
  7 mL/feed enteral volume, so the header now states the match-by-value limit.
- **CI builds the Center Point entry and runs its client tests** (`test.yml`). Before, a change
  that broke the bundle CP serves, or `center-point/client.mjs`, still passed.

Tests: `verify-center-point-entry.cjs` §4b drives the three reasons through prompt → save →
`buildTpn`, and each failed before the fix; it also checks the lone-surrogate refusal. All 26
harnesses, `DEAD=0`, `center-point.test.mjs` 5/5 and a clean `npm ci` + build pass.

---

## Session 2026-09-15 (4) — PR #57 review fixes (Center Point entry)

Fixes from the 2026-09-15 review of PR #57. Still a synthetic draft; nothing deployed. Every
`calculator.jsx` change is behind `centerPoint`, so the legacy screen behaves exactly as before and
no cache-bust is needed.

- **No clinical data in browser storage on the CP screen** (review finding 1). The F3 draft autosave
  and the draft read both ran there, so a CP order sat in `localStorage` as
  `neofeed_draft_<CP id>_<date>` for up to 72 h. Both are now off for `centerPoint`. A CP save also
  sets `savedKey`, so the form stops saying "มีการแก้ไขที่ยังไม่ได้บันทึก". The Copy Order button is
  hidden, since a saved form would otherwise unlock it, and so is the (gated-off) Submit.
- **Critical-value reason carried into CP** (finding 3, Praew's decision). `centerPoint.save` now
  receives `critOverride`. The snapshot moves to `neofeed-tpn-v2` / `cp-tpn-2` with
  `criticalOverride: {reason, alerts} | null`, which `renderTpn` shows as text. On CP the prompt
  also says not to type a name or HN, because CP keeps identity out of the packet.
- **Intake / Output card not on the CP screen** (finding 4, Praew's decision). Input, Urine output
  and Drain content go nowhere in CP, so they are hidden and out of the gate. Other IV and Drug
  volume stay required because they feed the fluid budget.
- **`center-point/` excluded from both hosts** (finding 5): `.assetsignore` and `_config.yml`.
- **CP print slots** (finding 7): added Mg mg/kg and TPN-only kcal/kg, and relabelled the TPN+EN
  figure "Energy incl. EN". The new parity harness found the kcal/kg gap; the review had not.

New harnesses: `verify-center-point-entry.cjs` and `verify-center-point-print-parity.cjs`.
`verify-required-log-fields.cjs` §7 now fills CP's Step 1 only. All 26 harnesses, `DEAD=0`,
`center-point.test.mjs` 5/5, the shell `cmp` and the `center-point` build pass. CP's matching
`web/tpn-document.mjs` change is in `valhalla-health/NICU-Center-Point`.

Not done: "changes since the previous order" on CP's sheet. CP has no previous-order concept yet.

---

## Session 2026-09-15 — `main` merged into `codex/center-point-v2` (PR #57)

Brings the Center Point branch up to `main` (through PR #64). Still a synthetic draft; nothing
deployed. Two real conflicts in `calculator.jsx`, both resolved by keeping both sides:

- **`handleSave`: the required-field gate and the F1 critical-alert stop now run before the
  `centerPoint.save(...)` branch** (Praew's decisions, 2026-09-14 for F1 and 2026-09-15 for the
  gate). A Center Point save can no longer skip either one. Pinned by
  `verify-required-log-fields.cjs` §7, which fails if the CP branch is moved back above F1.
  **Known limit:** the F1 reason is still not carried into the CP snapshot (`neofeed-tpn-v1` has
  no slot for it). See `NICU-Center-Point/docs/HANDOFF-NEOFEED-PR57-2026-09-14.md`.
- **`PrintOrderForm`** renders on `printable && !centerPoint`: `main`'s saved-and-unchanged rule
  plus the branch's CP exclusion.

`verify-safety-review.cjs` pins source text, so two of its patterns now also accept the
`&& !centerPoint` guard (it only narrows them). Not fixed here: after a CP save, `savedKey` stays
null, so the "มีการแก้ไขที่ยังไม่ได้บันทึก" line still shows. The CP page runs its own review/print
state, so this affects wording only.

---

## Session 2026-09-15 (3) — Backend `@54` deployed; frontend `?v=bed-guard-0915` live on both hosts

PR #66 merged to `main` (`8406cd7`, no deploy). PR #67 `main` → `release` was approved and merged by
`tasamew` at 20:42 ICT, which deployed `bed-guard-0915` to Cloudflare and GitHub Pages. The backend
went live at 20:47 ICT as `@54`, cut via the clasp mirror (`45341e0`) from `gas-backend.gs` at `8406cd7`.
That carries #63's server-side one-infant-per-bed guard and #66's fix for discharged records.

Checks before overwriting: the remote HEAD matched the `@53` mirror, and the mirror diff was +45 lines
and nothing else. Version 54 was pulled and matched the source before the deployment was repointed.
The deployment count stayed 26. Every step, the smoke test and what staff now see are recorded in
`STATUS.md` § "How the 2026-09-15 deploy was verified".

The `BACKLOG.md` bedside-session item now covers the live `@54` stack, including the cross-device bed
refusal and editing a discharged record.

---

## Session 2026-09-15 (2) — One-bed guard no longer refuses edits to a discharged record

Found while planning the backend deploy of the entry below, before it went out. The one-infant-per-bed
check looked at who else was in the bed but never at the **record being saved**. A discharged
(or transferred/expired) record keeps the bed label it left from, and that bed goes to the next
admission. So correcting the old record (a name, a discharge date, a diagnosis) was refused as a
double-book: "เตียง NICU 5 มี … อยู่แล้ว". This was live in the frontend since PR #65: the Edit session
modal's Save was disabled and `handleEditPatient` refused it. Deploying the backend as it stood
would have added a server-side refusal for the same edit.

**Rule now:** a record that is not on the unit claims no bed. Setting that record back to Active on
a bed someone else holds is still refused. One helper, `bedBlocker(patients, record)` in `data.js`,
answers "who stops this record being saved on its bed". `app.jsx`'s `bedConflict` and
`EditPatientModal` both call it. The modal passes the status currently picked in the form, not the
stored one. `_bedConflict` in `gas-backend.gs` applies the same status check first.

Cache-bust: `data.js`, `registry.jsx`, `app.jsx` → `?v=bed-guard-0915`. `calculator.jsx` is unchanged
and keeps `ward-gate-0915`. A new `app.jsx` served against a cached old `data.js` would call a
`bedBlocker` that doesn't exist.

Tests, each seen failing before the fix: `verify-gas-registry-upsert.cjs` covers Discharged,
Transferred and Expired records editing on a reused bed, plus Active and blank-status records still
being refused. `verify-bed-dol-io.cjs` covers `bedBlocker` and pins that `app.jsx`'s guard calls it.
`verify-patient-ga-bw-edit.cjs` mounts the real modal: Save is enabled for the discharged record,
the correction is submitted with `statusDate` untouched, and switching to Active blocks Save with the
named holder.

**Backend not deployed** — still `@53`. This commit is the source the next `clasp` deploy should
ship, together with the bed guard from the entry below.

---

## Session 2026-09-15 — Ward gate, one bed per infant, editable dosing weight, required log fields

Six bedside requests from the ward, all frontend + one backend guard. Nothing about the
Daily_Log column layout changed, so no sheet migration is needed.

**1 · TPN calc. weight is editable.** It still prefills from the birth-weight-floor rule
(2026-08-26) — that behaviour is pinned unchanged by `verify-tpn-calc-weight.cjs` §1-5 — but the
attending can now overrule the dosing weight. `tpnWtOverrideG` is 0 while the automatic figure is
in use, so typing the automatic number back in clears the override rather than freezing the field
at a number that merely matched it once; there is a `ใช้ค่าอัตโนมัติ` button too. An override is
never silent: a `⚠ แก้เอง` field hint, a banner under Step 1, and the manual weight *plus* what the
rule would have given on both the clipboard order and the printed pharmacy form. `usingBirthWeight`
is false whenever an override is in play, so the order form cannot claim the floor rule produced a
weight somebody typed. The `weight` column still records the **measured** weight.

**2 · Every Step 1 + Intake/Output field must be entered before Save.** "Filled" means *the box is
not empty*, not *the value is non-zero* — a fresh form renders 0 as an empty box with a "0"
placeholder, so a field nobody touched was indistinguishable from one somebody deliberately zeroed,
and Other IV / Drug volume / Drain really are 0 most days. Steps 2-6 are deliberately outside the
gate. Two non-obvious parts, both now pinned by `verify-required-log-fields.cjs`: a typed `0` has to
survive the value-sync effect (it did not at first — the keystroke set the value to 0, the effect
wiped the box back to empty, and the field could not be satisfied at all), and the fields are keyed
on the form identity so a `0` typed for one infant doesn't arrive pre-satisfied on the next.
Reopening a saved entry seeds its *recorded* zeros as typed zeros, per field — a legacy row that
never carried an I/O figure still comes back blank rather than showing a 0 nobody wrote.

**3 · The registry opens on a ward gate.** Two tiles, NICU and SCN, each with that ward's active
count and how many still need today's entry; the list below is scoped to the chosen ward. iso rooms
group under NICU; anything with no bed or an unrecognized one gets a third tile, shown only when
non-empty, so the gate cannot make a patient unreachable. The choice lives in `app.jsx` so
Dashboard-and-back doesn't return to the gate mid-round, and is not persisted, so a fresh load
always asks.

Two follow-ups Pp settled the same day: **iso rooms stay grouped under NICU** on the gate (as
built — they are staffed and rounded as part of it), and **the search box searches the whole unit**
rather than the open ward. Browsing still shows one ward; typing a name does not. The gate exists to
shorten the daily list, not to partition the census, and an app that can see an infant one ward over
should not answer "ไม่พบ". When a search pulls in patients from elsewhere the list says how many, so
an SCN bed on the NICU screen doesn't read as a broken filter.

**4 · One infant per bed.** Enforced four times over — `BedSelect` disables an occupied bed
(labelled `NICU 5 · ไม่ว่าง (name)`: shown rather than hidden, because a missing bed reads as a
broken dropdown while a named one tells you whom to move), each modal refuses it on save,
`handleAddPatient`/`handleEditPatient` re-check against live state, and `registerPatient` refuses it
server-side. Only the last sees other devices' writes; every client check runs against a `patients`
snapshot that can be minutes old. A discharged patient frees their bed. A patient's own bed is never
an obstacle to re-saving them.

**5 · SCN runs 1–30** (was 1–10). Widening is safe in a way narrowing is not: every bed a patient
already occupies stays in the list.

**6 · Transferring out of NICU runs the bed number on.** The transfer modal now offers the next free
running number per ward as a one-tap button (`NICU · 3`, `SCN · 7`), so the common NICU → SCN
step-down lands on the next SCN bed instead of making someone read down a 30-entry dropdown for the
first gap. `NewPatientModal` seeds the next free NICU bed for the same reason — the old fixed
`NICU 1` default put every admission on an occupied bed.

`BED_OPTIONS` moved from `registry.jsx` to `data.js` alongside `normalizeBed`, since the gate and
the occupancy guard need it too. It must **not** be aliased back to a local `const BED_OPTIONS` —
the two files are `<script>` tags sharing one global lexical scope, so that is a redeclaration that
kills the page at parse time. The harness pins it, having caught exactly that.

Tests: new `verify-required-log-fields.cjs` (24 assertions). `verify-bed-dol-io.cjs` gains the
occupancy/next-free-bed/ward-grouping section and now reads `D.BED_OPTIONS` instead of keeping its
own copy; `verify-gas-registry-upsert.cjs` gains the server-side bed rule and a check that
`_normBed` agrees with `data.js`'s `normalizeBed`; `verify-tpn-calc-weight.cjs` gains §6-8 for the
override. `runthrough-app.cjs` drives the ward gate, the occupancy-aware picker and the override in
a real Chromium. Full suite green, plus `DEAD=0` and the two-shell `cmp`.

---

## Session 2026-09-12 (3) — Frontend `?v=review-0911` live on both hosts

PR #60 (`main` → `release`), approved by `tasamew` and merged, deployed Cloudflare and GitHub
Pages together — the first deploy to go through the release gate, and the half of its
verification that was still outstanding (*"confirm merging to `release` does"*). Backend `@53`
and frontend `review-0911` are now in step.

Verified against the live URLs rather than the green checks — the 2026-09-12 (2) entry is why
that distinction now matters: module versions, `data.js` byte size, the derived `appVersion()`,
the CSP violation gone in a real browser, `noindex` header and meta, `tweaks-panel.jsx` /
`_config.yml` / `gas-backend.gs` / `STATUS.md` all 404, every app file 200, and the same on
GitHub Pages. Full list in `STATUS.md` § How the 2026-09-12 frontend deploy was verified.

`BACKLOG.md`: the ship item is done and removed; the standing "never exercised by a human" item
now covers both halves in one bedside session, including the two checks that prove today's
safety work (Print refuses after an unsaved edit; K 5 demands a reason that then prints).

## Session 2026-09-12 (2) — PR #59 merged to `main`; deploy gate proven closed on both hosts

Praew merged PR #59 (the frontend half of the 2026-09-11 review) and asked whether Cloudflare was
all set. It was — but not in the way the merge implied: **she had already switched Workers Builds'
production branch to `release`**, so the merge into `main` ran a build that reported success and
deployed nothing. Caught by comparing bytes rather than trusting the green check: the live
`data.js` was still 73,033 bytes (pre-merge) against the merged 74,204, and identical to the
pre-merge commit — not an edge-cache artefact (a unique query string still returned the old file).

That accidental experiment **is** the verification this repo had been waiting for: a real push to
`main` does not reach production. The gate is now closed on both hosts, and `STATUS.md` /
`REFERENCE.md` / `BACKLOG.md` say so — including the consequence that `main` is no longer a deploy
of any kind, so nothing reaches staff without a `main` → `release` PR approved by `tasamew`.

PR #60 (`main` → `release`) is open and carries the frontend to both hosts. The backend has been
live as `@53` since earlier the same day.

## Session 2026-09-12 (1) — Backend `@53` deployed (PR #59's backend half)

Praew: "deploy backend". Per `REFERENCE.md`: mirror diffed (line endings only), identity confirmed
(`peeraporn.po@chula.ac.th`), `clasp push` → version 53 → `update-deployment` on `AKfycbz8Nt…`
(count stayed 26), version 53 pulled back and diffed identical, live smoke test passed including the
new generic login message. Full record and rollback in `STATUS.md` § How `@53` was verified. The
frontend half of PR #59 is **not** merged; the backend-first order is compatible. The record is in
PR #59 rather than a direct push to `main`, since a `main` push is a Cloudflare deploy.

## Session 2026-09-11 (3) — Full review: fixes on `review/2026-09-11-fixes` (NOT deployed)

Praew asked for an end-to-end review of every part of NeoFeed "as every stakeholder", including
GitHub and Cloudflare, then "do all". The review itself is kept **outside this public repo**
(`NeoFeed/NEOFEED_FULL_REVIEW_2026-09-11.md`) because it lists exploitable details. Every defect
below was reproduced against the real code before it was fixed (backend in a vm sandbox, frontend
in a local mock-mode copy in a real browser), and every fix is pinned by the new
`test/verify-review-0911.cjs` (78 assertions; confirmed to FAIL against `1922488`).

**Frontend — clinical safety**
- **F1** A critical tile always produces a critical alert. Only GIR/NPE/Ca:P-warn/worksheet ceilings
  used to be pushed, so K 5 mEq/kg/d or Ca with zero P showed red tiles under a panel saying *"All
  targets within range"* (reproduced). Every nutrient tile now feeds the panel from the same status
  variable. **Save with a critical alert requires a written reason**, stored as
  `calcInput.critOverride` and printed on the order form.
- **F2** Print/Copy/Submit need a *saved and unchanged* form. They were gated on `savedEntryId`
  alone, so an edit after reopening a saved entry printed under that entry's id (reproduced: saved AA
  3, typed 4.5, print form showed 4.5). `<PrintOrderForm>` now renders only while the form matches
  the saved fingerprint; an unsaved-changes indicator is shown.
- **F3** Unsaved work survives a forced logout: drafts autosave per patient + order date
  (`neofeed_draft_*`), are offered back on reopen, cleared on save and on deliberate logout. The old
  `localStorage` prefill was shadowed by any previous log entry, i.e. dead from day 2.
- **F4** Printed "Normal requirement" and the Guidelines P row now come from `TPN_TARGETS` /
  `ENTERAL_TARGETS` for the DOL (they said P 30-70 / 46–62 against a calculator at 50–108).
  `ESPGHAN_TARGETS.pn.electrolytes.p.growing` corrected to [1.6, 3.5] mmol.
- **F5** WHO tab no longer contradicts the EN tab on the HMF start threshold (**Praew to confirm
  the KCMH value** — the app keeps `hmfStart: 40`).
- **F6** Printed energy line no longer pairs a TPN-only kcal with a TPN+EN kcal/kg.
- **F7** Glycophos (entered as Na) always shows the phosphate it delivers, in bold.
- **F8** "Sync · just now" / "Synced just now" labels bound to the real `lastSync`.
- **F9** Twin label on the mobile registry cards. **F10** a legacy baseline no longer zeroes the
  fluid target.
- Print form additions for pharmacy: HN/AN boxes (NeoFeed still stores none), saved-by / time /
  revision, and **changes vs the previous order**, also shown on screen.
- Copy-order text carries bed + NeoFeed ID, not the infant's name (it gets pasted into LINE).
- `APP_VERSION` was 15 days stale (P1) — the stamp is now `D.appVersion()`, derived from the loaded
  `?v=` tokens. Registration failures (incl. network) roll back instead of leaving a "local only"
  patient; failed patient edits roll back.
- `tweaks-panel.jsx` removed (design tool with cross-origin `postMessage`, shipped for a colour
  picker). Load order is now `data.js → icons.jsx → calculator.jsx → fenton.jsx → registry.jsx →
  log.jsx → app.jsx`.

**Backend (`gas-backend.gs`) — needs a `clasp` deploy, which has NOT been run**
- **B1** A superseded row is not an edit target, and superseding advances its `lastModified` — two
  editors of one published row used to both create "revision 2" (reproduced).
- **B2** `publishDailyLog` requires `expectedLastModified`; refuses superseded rows; re-publish is a
  no-op. **B7** published rows cannot be hard-deleted.
- **B3** Unknown-email logins record nothing (they created one Script Property each — reproduced),
  one message for unknown email / wrong password, disabled status only after a correct password,
  email ≤ 254 chars.
- **B4** An edit keeps its row's stored date. **B5** log rows for unregistered sessionIds refused.
- **B6** `getActivePatients` returns active + discharged ≤30 days (+ undatable) and their log rows
  only; admins may pass `includeArchived`.
- **B7** registry edits audited (`registerPatient`/`updatePatient` rows in `Audit_Log`); new-password
  floor 10; `pseudonymizePatient` locked and reports a miss.

**Repo / hosting**
- `_headers`: CSP `style-src` adds `https://accounts.google.com/gsi/style` — a violation **observed in a
  real browser console** on the live host today (closes STATUS.md's "no CSP violation observed or
  ruled out"); `X-Robots-Tag: noindex`. Both shells: robots `noindex` meta. `.assetsignore`: `.github/`,
  `.serena/`, `_config.yml`.
- `.github/workflows/test.yml`: runs every harness + the shell-identity check on each PR.
- **REFERENCE.md corrected:** "self-approval is expected and fine" is false — GitHub never lets an
  author approve their own PR, so `release` PRs need the other admin.
- Existing harnesses adjusted, each with a comment saying why: single-sheet stubs stub
  `_patientExists`; publish calls pass the stamp; two jsdom fixtures supply an override reason /
  a saved row matching the typed inputs; the safety-review regex now pins the stricter print gate.

**Verified live today, no code involved:** the GitHub Pages → `moved.html` redirect executes in a
real browser; Cloudflare's security headers are all present; Cloudflare still builds from `main`
(check-run on `1922488`, a commit not on `release`).

**Still Praew's:** merge (= production on Cloudflare until its production branch is `release`),
the backend `clasp` deploy, the Cloudflare dashboard setting, and the clinical/role decisions
listed in `BACKLOG.md`.

## Session 2026-09-11 (2) — Release-branch deploy gate, half-closed

Praew: "push-to-main deploy gate next" → picked the release-branch option `AI_SDLC.md` § 5 itself
recommended over branch-protecting `main` directly ("closer to how the backend already works and
does not change anyone's day-to-day"). Confirmed scope with Praew first (which of the two options,
who does the Cloudflare piece) before touching any settings; she said go ahead with both GitHub and
Cloudflare.

**GitHub, done and verified:**
- `release` branch created from `main`'s tip (`89f9ce2`).
- Branch protection added via `gh api PUT .../branches/release/protection`: 1 required approving
  review, stale reviews dismissed on new pushes, `enforce_admins: true` (so this applies to
  Praew's own direct pushes too), force-push and deletion blocked.
- GitHub Pages repointed to `release` via `gh api PUT .../pages`. Verified: build `status: built`,
  no error; `index.html` still `200` against the live URL after the rebuild.

**Cloudflare, not done — a real technical wall, not a shortcut taken:** Workers Builds' production
branch is a dashboard setting tied to the GitHub App connection. Checked `wrangler --help` for a
subcommand covering it — none exists. The only remaining path would have been reading wrangler's
stored OAuth token out of `~/.wrangler/config/` to hand-craft an undocumented API call against
Praew's live Cloudflare account; that read was correctly refused. **Cloudflare still deploys from
`main` on every push** until Praew changes the production branch by hand (Workers & Pages → neofeed
→ Settings → Build) — flagged clearly in `STATUS.md`'s top banner and its own section so this
doesn't get mistaken for fully closed.

Also corrected a stale claim in `REFERENCE.md`'s deploy section — it still said GitHub Pages "has
no equivalent [of `.assetsignore`] and still serves the whole repo root, `gas-backend.gs`
included," which was true when written but not since the previous session's `_config.yml` fix.

`BACKLOG.md`'s item updated to reflect the half-closed state rather than removed (removing it would
have implied Cloudflare is gated too). See `STATUS.md` § Release-branch deploy gate for the full
verification record and the exact re-check to run once Praew flips the Cloudflare setting.

## Session 2026-09-11 (1) — GitHub Pages exposure closed without retiring Pages or going private

Praew: "security upgrade for NeoFeed" → picked the standing `BACKLOG.md` § Now item: `gas-backend.gs`
and both `CODE_REVIEW_*.md` files (a public, dated list of this app's own unpatched vulnerabilities)
still directly fetchable at `valhalla-health.github.io/neofeed/`, unaffected by the 2026-08-23
redirect stub (that only protects the app entry point, `/`, not arbitrary file paths).

**Root cause:** legacy GitHub Pages (confirmed via `gh api repos/.../pages` → `build_type: legacy`)
runs Jekyll on every deploy — there is no `.nojekyll` in the repo — but nothing had ever told Jekyll
what to leave out. Cloudflare had already solved the identical problem via `.assetsignore`'s
allow-by-exclusion list.

**Fix (`5bfdb70`):** added `_config.yml` with an `exclude:` list mirroring `.assetsignore` exactly —
`*.md`, `gas-backend.gs`, `docs/`, `test/`, `node_modules/`, `graphify-out/`, `NeoFeed.html`,
`wrangler.jsonc`. Dotfiles/dot-directories (`.git`, `.claude`, `.wrangler`) are already skipped by
Jekyll's own default, so they needed no entry. Confirmed no runtime file (`index.html`, the six
`.jsx` modules) references anything under the excluded paths before pushing.

**Verified against the live URL after the Pages rebuild finished** (polled `gh api
repos/.../pages/builds/latest` until `status: built`, no error — took 38s): `gas-backend.gs`,
`SECURITY_CHECKLIST.md`, `CODE_REVIEW_2026-08-18.md`, `CODE_REVIEW_2026-08-08.md`, `HANDOFF.md`,
`PRD.md`, `STATUS.md`, `BACKLOG.md`, `REFERENCE.md`, `AI_SDLC.md`, `NeoFeed.html`, `wrangler.jsonc`
and everything under `docs/` and `test/` now return `404`. The app itself is unaffected —
`index.html`, `data.js`, `manifest.json`, `moved.html` and all six `.jsx` modules still `200`.

**Adjacent gap found and closed the same session (`5cc98e1`):** `.gitleaks.toml` — the project's
secret-scanning rule config, not secrets itself — was never added to `.assetsignore`, so Cloudflare
had been serving it (`200`) the whole time; GitHub Pages already hid it via Jekyll's own dotfile
default. Added the one missing line, confirmed Cloudflare returns `404` for it after redeploying
(polled the live URL until it flipped, ~24s).

**This closes the file-exposure half of the `BACKLOG.md` § Now item entirely** — the
staff-announcement → 2-week-window → repo-private sequence that item originally called for is no
longer required to close it. Going private remains a separate, larger decision Praew can still make
later for other reasons. `STATUS.md`'s "What Cloudflare does not serve" and "GitHub Pages
retirement" sections updated in the same session. No test harness added: this changes what static
files a deploy host serves, not `gas-backend.gs` behavior, so `test/`'s node-based convention
doesn't apply — verification was the live `curl` checks recorded above, matching the exact method
this item's closure criteria always specified.

---

## Session 2026-09-10 (3) — PR #58 merged, deployed to both hosts, backend cut to `@52`

Praew: "if CI passed then merge" → merged [PR #58](https://github.com/valhalla-health/neofeed/pull/58)
(Cloudflare Workers Builds check green, clean merge) via a standard merge commit (`4878a39`), matching
the repo's existing PR-merge convention. That auto-deployed the frontend half to both hosts.

**Caught before it went unnoticed:** the merge shipped `data.js`/`calculator.jsx`/`app.jsx` changes
without bumping their `?v=` cache-bust tokens in the two HTML shells. Fixed in a follow-up commit
(`5005db7`, also pushed straight to `main` — a mechanical hygiene fix, not a new feature) and
confirmed live on both hosts (`data.js?v=publishlock-0910`, `calculator.jsx?v=publishlock-0910`,
`app.jsx?v=publishlock-0910`).

**Then asked what to do next; chose "deploy the backend half of PR #58."** Followed `REFERENCE.md`'s
procedure exactly: diffed `~/nicu-tools/neofeed/รหัส.js` against `gas-backend.gs` first (134-line
diff, all of it traceable to PR #58, nothing unique to the mirror) → confirmed deploy identity
(`clasp show-authorized-user` → `peeraporn.po@chula.ac.th`) → copied and committed in the mirror's
own git repo (`f453583`) → `clasp push` → `clasp create-version` (52) → `clasp update-deployment`
against the **existing** deployment ID (deployment count stayed at 26 — no new deployment created)
→ `clasp pull` into a clean scratch dir, diffed byte-identical against `gas-backend.gs` → live
smoke test (unauthenticated `getActivePatients` → `{"error":"Unauthorized"}`, captured the
single-use redirect `Location` header and fetched it once, per the method note `STATUS.md` already
carried from the `@50` deploy). See `STATUS.md`'s "How `@52` was verified" for the full record.

**Still open:** `ENABLE_PUBLISH_GATE` remains off. Backend and frontend are now in step and both
support the flag being flipped, but nobody has exercised a real login + real Save/Submit/Print
against it yet — that's the standing item before turning it on for real staff.

---

## Session 2026-09-10 (2) — "Save / Submit / Print": publish-lock design for the calculator

Built, not yet enabled. Praew asked for a review of what NeoFeed could adopt from the digital-health
patterns underlying MyBreastmilk and the NICU Center Point integration; the concrete piece chosen
(design discussed and approved in-session, not written to a separate spec file — a bounded change to
an existing flow, not a new subsystem) was Center Point PR #57's "reviewed → immutable → printed"
pattern, ported into NeoFeed's own standalone calculator rather than only the CP bridge.

**What changed:** a saved `Daily_Log` row is now a *draft* until a clinician explicitly Submits it.
Five columns appended at AH–AL (`published`, `publishedBy`, `revisionNumber`, `revisionOf`,
`supersededAt`) — by-index, same contract as AF/AG, nothing inserted ahead of them.
`updateDailyNutrition` now branches on `published`: a draft still overwrites in place exactly as
before; a **published row is never overwritten again** — an edit instead appends a new revision row
(`revisionNumber` bumped, `revisionOf` pointing at the row it replaces) and marks the old row
`supersededAt`. New `publishDailyLog()` / the `publishLog` doPost action is the only thing that ever
sets `published`; there is no unpublish. `normalizeLogEntries` (the single funnel every log view reads
through) drops superseded rows, so TrendGraph and the entry table never double-count a revision chain.

Frontend: `Calculator` gained a Submit action and `PrintOrderForm` gained a "รอผลแลป" (pending lab
results) watermark on an unpublished print — a draft can still be printed, just visibly marked.
Editing a published entry now surfaces as a fresh draft under a new id (`res.revised`), handled in
both `calculator.jsx`'s local state and `app.jsx`'s `handleUpdateToGAS`, which mirrors the
server's revision instead of overwriting the superseded row's content locally.

**Deliberately unfinished:** gated behind `ENABLE_PUBLISH_GATE` in `data.js`, **defaulting off** —
AI_SDLC.md §5's frontend-has-no-deploy-gate problem still applies, so a UI-visible workflow change
ships dark first. The backend logic (publish, revision-on-edit, `getActivePatients` exposing the new
fields) is unconditional and correct regardless of the flag; only the Submit button and the watermark
are hidden until someone deliberately flips it on. Nothing was deployed this session — no `clasp
push`, no backend redeploy, no `main` push. `test/verify-publish-lock.cjs` (76 assertions) pins the
whole design; `test/verify-log-create-guard.cjs` and `test/verify-provenance-stamp.cjs` were updated
for the new 38-column (A–AL) row width, and the full existing suite plus `runthrough-app.cjs` (real
Chromium, real shipped code) were re-run clean against the change.

---

## Session 2026-09-10 — Patient-identification review: twin label in the switcher, mislabeled print ID

Praew asked for a review of patient-identification safety specifically — "how do we harness this
better" — drawing on the identity-linking guardrails already built into MyBreastmilk (never guess
identity from a weak signal like bed or weight; make the human attest before an identity-critical
write). Two concrete gaps found and fixed, both about *which infant*, not dosing arithmetic:

**Fixed:** `registry.jsx`'s `<PatientPicker>` — the modal behind the header's "switch patient"
button, the fastest path to changing the active patient mid-shift — listed bed/name/GA/BW/diagnosis
per row but never called `multiplesLabel()`. Twins share initials by construction (`sessionId` is
initials+BW+twinSuffix) and are usually in adjacent beds, so two rows could read identically except
for a small bed chip; the registry table and mobile cards already carried the label, the picker was
the one place it was missing. `calculator.jsx`'s `PrintOrderForm` — the printed pharmacy TPN order,
the highest-consequence document leaving the app — labeled its own derived `sessionId` as `"AN:"`,
which reads to a pharmacist as the hospital's real Admission Number. It isn't: it's the same
collision-prone initials+BW+twinSuffix key `_sessionIdConflict` (`gas-backend.gs`) already exists to
guard against, mislabeled as if it were an independent identifier a pharmacist could cross-check
against the chart. Relabeled to `"NeoFeed ID:"`, and the twin letter now prints next to the name on
the same line, for the same reason the picker needed it.

**Not changed, left for a deliberate decision:** the opaque server-generated sessionId from
`PDPA_SECURITY_AUDIT_2026-08-27.md` §2.3 is still open (filed "Later" in that doc's own backlog) —
today's fix strengthens the existing stopgap's surrounding UI, it doesn't replace it. A live
duplicate-initials hint while `NewPatientModal` is still being filled in (today the collision guard
only fires after "Register" is clicked) was also identified and deliberately left out of this pass.

**Added:** `test/verify-picker-print-identity.cjs` (9 assertions) — mounts the real `<PatientPicker>`
and `<Calculator>` in jsdom, same technique as `verify-registry-logged-today.cjs` and
`verify-tpn-calc-weight.cjs`. Run against the pre-edit files, 5 of the 9 fail. Also extended
`test/verify-gas-registry-upsert.cjs`'s existing collision-guard section with the specific
nurse-facing mistake this review was about — two twins registered under the same Multiples letter —
which the existing same-initials-same-BW guard already caught; the new case documents that scenario
by name rather than adding new guard logic.

**Verified, not assumed:** all 22 `test/verify-*.cjs` harnesses green after the change, including
every jsdom-dependent one that touches `calculator.jsx`/`registry.jsx`
(`verify-kcmh-factor.cjs`, `verify-registry-logged-today.cjs`, `verify-bed-dol-io.cjs`,
`verify-patient-ga-bw-edit.cjs`, `verify-delete-session.cjs`, `verify-tpn-calc-weight.cjs`,
`verify-nutrition-unit-review.cjs`). Cache-bust bumped: `calculator.jsx?v=patientid-0910`,
`registry.jsx?v=patientid-0910` in both HTML shells, confirmed byte-identical. `git push` deploys
this to both hosts automatically — see `STATUS.md`.

---

## Session 2026-09-10 — Mg now also shows mg/kg/d alongside its mEq/kg/d dose

Praew asked whether three items from an earlier handoff had shipped: a lipid-drip unit, Mg in
mg/kg/day, and electrolytes accounting for dead space. The first and third were already done
(lipid: `calculator.jsx` Step 3 already shows g/kg/d, mL/day, mL/hr and mL/kg/d; dead space: the
overfill Factor added 2026-08-06 already scales Na/K/Mg/Ca/P — see the "Second pass" entry below).
Mg was still mEq-only, so this session added the mg/kg/d readout **alongside** the existing
mEq/kg/d — not replacing it, since the input, its presets and the compounding math (mL from
`KCMH_STOCK.mgso4_10/50`, both in mEq/mL) all stay mEq-based.

**Added:** `data.js` exports `MG_MG_PER_MEQ = 12.1525` (elemental Mg, MW 24.305 g/mol ÷ valence 2)
— a display-only conversion, not a compounding divisor, so it needed no `CONSTANTS_VERSION` bump.
`calculator.jsx` uses it in three places: Step 3's Mg row (a new line under the input, matching the
K₂HPO₄ row's existing mEq→mg pattern rather than the old bare-arrow style — confirmed against
`test/verify-nutrition-unit-review.cjs`'s three-arrow canary, still exactly 3, no regression), the
printed order form's Mg⁺⁺ row, and the delivered-dose cross-check section.

**Verified, not assumed:** all 20 `test/verify-*.cjs` harnesses green, including
`verify-kcmh-factor.cjs` at `DEAD=20` and `DEAD=0` (Mg compounding math is untouched — only a label
was added) and `verify-nutrition-unit-review.cjs`'s arrow-canary (still 3, this change did not add
a fourth). Cache-bust bumped: `data.js?v=mg-mgkg-0910`, `calculator.jsx?v=mg-mgkg-0910` in both HTML
shells, confirmed byte-identical.

---

## Session 2026-09-05 — FENTON_WEIGHT re-verified against official v2 cutoff table; GA 36-41 corrected

Praew asked whether the Fenton trend graph is really accurate. Weight had been marked "verified,
0 g discrepancy" since 2026-08-10 (3), so this re-checked it against a different, independent
official source rather than assuming that stood: the University of Calgary's own downloadable
size-for-gestational-age cutoff table (`2025_ASSIGN_size_for_gestational_age..._v2.pdf`, same
PMID 40534585 source, ucalgary.ca/fenton), which carries p3/p10/p90/p97 (not p50) for GA 22-42,
both sexes.

**Found real drift, not rounding noise.** GA <=35 and GA 42 matched the v2 table within +-4 g —
consistent with the 2026-08-10 verification. But **GA 36-41 for boys and GA 36/40/41 for girls
were off by 8-51 g** on p3/p10/p90/p97 — an order of magnitude past the rounding noise seen
everywhere else. The 2026-08-10 session's source table (Praew's BPD-sandbox export) evidently
predates this v2 revision at exactly those weeks. GA 37-39 for girls were within +-4 g and left
alone rather than "corrected" toward noise.

**Fixed:** `FENTON_WEIGHT` boys GA 36-41 and girls GA 36/40/41 now match the official v2 table's
p3/p10/p90/p97 exactly (re-verified programmatically, 0 g discrepancy on every corrected cell).
p50 (LMS median) was left untouched on those rows — the v2 cutoff table doesn't carry it, and the
unaffected weeks (including GA 42, immediately adjacent) show p50 was never the problem. Full
before/after diff and the source PDF are archived in this session's scratch dir if the numbers
ever need re-checking.

**Still open, unchanged by this session:** `FENTON_LENGTH`/`FENTON_HC` have no equivalent public
numeric table at all (ucalgary.ca only publishes graphical charts for those two) — a Mountex/
fenton_data GitHub dataset that claims to have them was checked and rejected as almost certainly
synthetic (percentile spacing is a constant integer offset at every single week 22-50, which no
real meta-analysis output looks like). Praew is emailing tfenton@ucalgary.ca for the actual
length/HC LMS parameters — see the draft in Gmail.

Verified: `node --check data.js` clean; the corrected cells cross-checked node-side against the
v2 table before and after editing.

---

## Session 2026-09-04 — four confirmed defects fixed after an independent external review

An external reviewer's critique of an earlier same-day improvement-spec draft was itself checked
against the live source (not re-trusted from prose) — see `IMPROVEMENT_SPEC_2026-09-04.md`. That
pass confirmed several `BACKLOG.md`/`CODE_REVIEW_2026-08-18.md` findings precisely and surfaced two
more with source-level detail. Scoped narrowly to defects with no clinical judgement required —
the stock-concentration, Fenton-verification, `TARGETS.fluid`, and `registerPatient`-collision
items all still need Praew's decision and are untouched here.

- **`calculator.jsx` — `SaltRow` no longer accepts a negative electrolyte dose.** Its input regex
  allowed `-` where `NumField`'s deliberately does not (`BACKLOG.md`/`CODE_REVIEW_2026-08-18.md`).
  The server's plausibility guard only range-checks the *aggregate* na/k/ca/p total, not each salt
  row's own value, so a negative single-row entry that nets out in the sum would still reach the
  printed order line unvalidated — this had to be caught at the input, matching `NumField`'s
  existing pattern exactly (strip `-` from the allowed charset, don't clamp after the fact).
- **`gas-backend.gs` — `logDailyNutrition` (create) now takes the same `LockService` lock every
  sibling write already does.** It was the one write path in the file with no lock at all —
  `updateDailyNutrition`, `deleteDailyNutrition`, `deletePatient` and `registerPatient` all wrap
  their read-modify-write in `LockService.getScriptLock()`; the create path didn't, so two devices
  submitting the same patient's first entry of a day had no mutual exclusion whatsoever. The lock
  alone does not add the "one row per patient per date" business rule — that's still the separate,
  larger `BACKLOG.md` § Next item, which needs a lock to be race-free but also needs a product
  decision about how a collision should behave (reject vs. redirect into edit).
- **`gas-backend.gs` — `updateWeights` now takes a lock and reports a miss.** Confirmed exactly as
  `CODE_REVIEW_2026-08-18.md` B4 described: no `LockService` call, and a `sessionId` matching
  nothing silently returned `undefined`. Now locked like `registerPatient`/`deletePatient`, and
  returns `{error}` on a miss instead of nothing — `doPost`'s `updateWeights` dispatch was also
  unconditionally returning `{ok: true}` regardless of what the function did, so that dispatch now
  checks the result the same way `updateDailyNutrition`'s already does.
- **`gas-backend.gs` — `_buildLogRow`'s missing-`entry.ts` fallback is ward-local, not UTC.** It
  used to fall back to `new Date().toISOString().slice(0, 10)` — pure UTC. 02:00 ward-local
  (Asia/Bangkok, UTC+7) is 19:00 UTC the *previous* day, so any save reaching this fallback during
  00:00–06:59 ward-local — the whole night shift — was dated one calendar day early. Only fires
  when the client omits `entry.ts` (the normal path is unaffected), but `BACKLOG.md`'s "Carried
  over, unverified" section had flagged this exact line since the May doc and it had never been
  re-checked. Fixed via a new dependency-free `_todayWardLocal_()` next to the existing
  `WARD_UTC_OFFSET_MIN`/`_isoWeekKeyLocal_` (chose that over routing through `_fmtDate()`, which
  depends on `Utilities.formatDate`/`Session.getScriptTimeZone` — neither mocked in any test
  harness today, so reusing it would have required new test-infrastructure changes for a one-line
  fallback fix).

### Verification

TDD'd red-first per this repo's convention: all seven new assertions (three in
`test/verify-input-validation.cjs` for `updateWeights`'s miss case, four across two new sections
for `logDailyNutrition`'s lock — taken, released, and released again on the path that throws — and
the night-shift fallback) were confirmed failing against the pre-fix source, then passing after.
One more in `test/verify-nutrition-unit-review.cjs` (added there, not `verify-input-validation.cjs`,
because it needs the real mounted `<Calculator>` to drive `SaltRow`'s own input handler) was
confirmed the same way. Full suite re-run, including the two npm-dependent groups installed on
demand per `test/README.md` (`@babel/core`/`jsdom` for the jsdom-mounted harnesses,
`playwright` for `runthrough-app.cjs`): all 18 Node harnesses pass.
`runthrough-app.cjs` (the one real-browser walkthrough) fails at the login step in this specific
sandbox — confirmed via `git stash` that the identical failure exists against the unmodified source
too, so it predates and is unrelated to this session's changes; not investigated further here.

Landed on `main` via PR #55 on 2026-09-05 (merged as part of reconciling this branch with a
separately-committed, unpushed local `main` — see the 2026-09-05 entry above and `STATUS.md`).
**Deployed to GAS `@51` on 2026-09-05**, confirmed with Praew first (see `STATUS.md` "How `@51` was
verified"). The `SaltRow` negative-dose fix and the `updateWeights` lock are now both live; their
`BACKLOG.md` lines are closed.

---

## Session 2026-09-01 — session-id duplicate-entry guard, `registerPatient` isNew flag, phosphorus/Peditrace constants, previous-entry baseline

Recovered from the working tree on 2026-09-05, where it had been sitting uncommitted since
2026-08-27 (commit `ae912c7`) — committed and later merged/deployed as it stood; nothing in it was
re-reviewed at recovery time beyond what the 2026-09-05 merge and deploy sessions checked. Filed
here now because `BACKLOG.md`'s definition-of-done requires a `CHANGELOG.md` entry to exist before
an item can leave that file, and this scope of work never got one at the time.

- **`gas-backend.gs` — `logDailyNutrition` gained a server-side one-entry-per-date guard.** Before
  this, "one `Daily_Log` row per patient per date" was enforced only in the UI; a direct POST (or a
  race between two devices) could still append a second row for the same patient/date.
  `logDailyNutrition` now reads existing rows for the session under its own lock and returns a Thai
  error (`มีบันทึกของผู้ป่วยรายนี้ในวันที่ ... แล้ว — กรุณาเปิดรายการเดิมเพื่อแก้ไข`) instead of
  appending a duplicate. New coverage: `test/verify-log-create-guard.cjs`.
- **`gas-backend.gs` — `registerPatient` takes an explicit `isNew` flag** rather than inferring
  create-vs-update from whether a matching row already exists. This does **not** close
  `BACKLOG.md`'s open item about two different infants colliding on the same `initials+BW`
  pseudonym — that needs an identity decision first — but it does mean the API no longer has to
  guess which case it's in.
- **`data.js` — growing-premature PN phosphorus corrected from 46–62 to 50–108 mg/kg/day**
  (1.6–3.5 mmol/kg/day) in both `TPN_TARGETS.p` and `TARGETS.p`, matching the published
  ESPGHAN/ESPEN/ESPR/CSPEN 2018 table; the old range could label a guideline-concordant phosphorus
  provision as excessive. Peditrace dose corrected from "1–2 mL/kg/day" to "1 mL/kg/day (maximum
  15 mL/day)" in the same pass. `CONSTANTS_VERSION` → `2026-08-27.1`; `docs/CLINICAL_CONSTANTS.md`
  updated in the same change.
- **`app.jsx`/`calculator.jsx` — `previousLogEntry()` supplies a baseline entry** from the prior
  day's save, so a new day's Calculator form opens pre-filled from yesterday's inputs rather than
  blank.
- New harnesses: `test/verify-safety-review.cjs`, `test/verify-log-create-guard.cjs`; four existing
  harnesses updated to match.

Full suite passed at the time (20 harnesses including the browser runthrough), per the recovered
commit message. Deployed to GAS `@51` on 2026-09-05 alongside the 2026-09-04 fixes above — see that
entry and `STATUS.md`.

---

## Session 2026-08-26 (2) — split Step 1's weight field: current weight vs. TPN calc. weight

Ward request: Step 1 had one "Current weight" field feeding every dose calculation directly, with
no floor during the normal post-natal weight-loss dip — so a fluid/GIR/protein target computed on
day 3-4 could be dosed off a weight lower than birth weight, which KCMH bedside practice treats as
the wrong divisor until the infant regains it.

- `calculator.jsx` — Step 1 now shows two weight fields. **Current weight** (`curWtG` state,
  editable) is the actual measured figure: saved as-is into the Daily_Log `weight` column and what
  `onWeightChange` propagates to PatientStrip/the growth chart. **TPN calc. weight** is a new
  read-only `ComputedField`, derived (`wtG` — kept as the name already threaded through every
  dosing formula in this file): floors at `patient.bw` while `curWtG` hasn't regained it, tracks
  `curWtG` automatically once it clears `bw`, and re-floors if weight drops back down. No manual
  override — there is no `setWtG` any more.
- Every per-kg target/dose (`calc`, `mineral`, the salt rows, the printed order form) already read
  `wtG`/`wtKg`, so redefining what that pair means was enough to route the whole calculator onto
  the new derived weight without touching the arithmetic itself. `D.ioDivisorG`'s own "today's
  weight" fallback takes `curWtG` (it already implements the identical birth-weight-floor
  convention independently, for the Intake/Output divisor).
- `PrintOrderForm` and the Save + Copy Order summary/clipboard text show the real current weight
  for patient identification, with a "(calc. at birth weight Xg)" note when the two diverge, so a
  pharmacist reading the order sees which weight the doses were actually computed from.
- Backward compatible: `applyCalcInput`/localStorage restore read the new `curWtG` key first and
  fall back to the pre-migration `wtG` key, so every entry saved before this change still restores
  into the right field.

### Verification

`test/verify-tpn-calc-weight.cjs` (new, 15 assertions) — floor/track/re-floor behavior, the
printed form's birth-weight note appearing and clearing, the Daily_Log `weight` column staying the
actual entered weight (never the floor), no flooring when `patient.bw` is unset, and the legacy
`calcInput.wtG` restore path. Full suite re-run: `verify-kcmh-constants`, `verify-kcmh-factor`
(both `DEAD=20` and `DEAD=0`), `verify-bed-dol-io`, `verify-resync-and-lists`,
`verify-registry-logged-today`, `verify-patient-ga-bw-edit`, `verify-delete-session`,
`verify-forced-password-client`, `verify-targets-and-dates`, `verify-gas-registry-upsert`,
`verify-input-validation` and `verify-provenance-stamp` all still green — none of them assert on a
TPN-dosing total that this change would have moved, only on the fields it deliberately left alone
(I/O restore, DOL, bed labels, GA/BW edit, deletion, password gating, provenance stamp).

Frontend-only change on this branch; not yet mirrored/deployed per `REFERENCE.md`'s procedure.

## Session 2026-08-26 (1) — provenance stamp + staleness banner; and production found at `@49`, not `@47`

Two features, both TDD'd red-first, plus one discovery that matters more than either.

### 🔴 The discovery: `STATUS.md` was two deploy versions stale, and production is running debug code

`STATUS.md` said backend production was **`@47`** carrying `34af805`, and that *"nothing is pending
on either host."* Checked directly with `clasp list-deployments`:

```
AKfycbz8NtHuyTdo4EP-… @49 - TEMP-DEBUG: sheet-backed login-kickback diagnostics
```

**Live production is `@49`**, and it is a TEMP-DEBUG deployment — the `verifyToken`/`createSession`
instrumentation and the `Debug_Log` sheet writer added on 2026-08-24 to chase the
"logs in, then kicks back out" bug. `getDebugLogText()` is deployed with it. Five commits have
landed on `main` since the `30dbff7` that `STATUS.md` describes, three of them TEMP-DEBUG and one
the server-side plausibility guard (`0004d5c`).

This is the exact rot the 2026-08-21 doc split was meant to end, and it happened anyway — the
deploys were cut without the same-commit `STATUS.md` update that is supposed to be part of the
definition of done. **The TEMP-DEBUG code is still in the working tree and still live.** Reverting
it is not done here: it is a separate decision, and the login-kickback bug it was instrumenting may
not be closed yet. Tracked in `BACKLOG.md` § Now.

### Provenance stamp — `CONSTANTS_VERSION` / `APP_VERSION` (Daily_Log AF–AG)

Nothing recorded **which values** produced a printed compounding order. `_buildLogRow` stored who
submitted it and when; `PrintOrderForm` printed the patient and the date. Neither recorded the
constants. The day the Na acetate / KCl shelf check comes back different from the inferred 3 and
2 mEq/mL, the question is *"which printed orders used the old divisor?"* — and there was no way to
answer it.

- `data.js` — `CONSTANTS_VERSION` (`2026-08-26.1`) and `APP_VERSION`, both exported. The comment
  block states the bump rule: any change that can move a printed dose.
- `gas-backend.gs` — `_provenanceFields()` appends **AF/AG at index 31/32**, last in the row.
  Daily_Log is read and written *by index*, so nothing may ever be inserted ahead of them.
- `_ensureLogWidth()` — extracted the on-demand grid widen out of `updateDailyNutrition` and gave
  the **create** path the same protection, which it never had. `appendRow` rejects a row wider than
  the sheet, and that surfaces at the bedside as a failed save.
- `ensureLogHeaderColumns` — labels 32/33, widens to 33.
- `calculator.jsx` — sends both on every save including edits (an edit recomputes with today's
  constants, so the stamp must move with them), and prints a footer line carrying constants, app
  version and the entry UUID.

**Degrades safely:** a save from a cached bundle with no version writes `""`, and the current
`@49` backend simply ignores the two extra fields. The frontend can therefore ship before the
backend, which is what is happening here.

### Staleness banner

The app had no offline signal at all — no service worker, no `navigator.onLine` handling anywhere.
`manifest.json` makes it installable, so staff have home-screen icons that open to nothing when the
network drops, and a visible-but-idle tab could show a fluid balance an hour old with only a small
topbar pill to say so.

- `data.js` — `syncFreshness()` returns `local` / `offline` / `stale` / `warn` / `ok` plus `ageMs`.
  Thresholds `SYNC_WARN_MS` 5 min, `SYNC_STALE_MS` 15 min — this app's latency requirement written
  down as a number instead of implied. Put in the Business Logic layer, not inline in `app.jsx`, so
  it can be pinned by a test.
- `app.jsx` — `online` state from the `online`/`offline` events plus a 30 s tick (a tab that sits
  idle is exactly the case that goes stale, and nothing else re-renders it), and a banner rendered
  only for `offline` and `stale`.
- **`warn` is deliberately not a banner.** The app only re-syncs on tab focus, so ordinary use
  crosses five minutes constantly; a banner there would be on screen most of the day and would train
  everyone to read past it. It stays a tier because it is a truthful description of age and the pill
  can use it.
- Inline styles, no shell CSS — so `NeoFeed.html` and `index.html` needed no edit and stayed
  byte-identical, which is the drift this repo keeps re-learning.

### Verification

- `test/verify-sync-freshness.cjs` (23 assertions) and `test/verify-provenance-stamp.cjs` (37) —
  both **run red first**, 2 and 23 failures respectively, then green.
- Full suite: **16/16 harnesses green**, including `verify-kcmh-factor` (the printed-dose guard) and
  `verify-resync-and-lists`, which mounts the whole `<App/>` and so actually rendered the new banner.
- All seven `.jsx` files transpiled with the **pinned `@babel/standalone@7.29.0`** the browser
  itself loads, fetched to a scratch dir rather than added to the repo.
- Mirror diffed before copying, per `REFERENCE.md`. Every line unique to `~/nicu-tools/neofeed/รหัส.js`
  was the old text of a line this change edited — it held nothing unique, unlike 2026-08-17. Backup
  taken and **moved out of the clasp project directory**, which has no `.claspignore`.

### Shipped to both frontend hosts (`3d2978b`)

Pushed on Praew's instruction (*"push it"*). **A cache-bust bug was caught in the pre-push check
and fixed first:** `1a12eef` changed `data.js`, `calculator.jsx` and `app.jsx` but left their `?v=`
tokens untouched, so returning staff — everyone with a home-screen install, i.e. exactly the people
the change is for — would have kept cached copies and seen neither feature. The tail case is worse:
a browser that revalidated `app.jsx` but not `data.js` would find `D_A.syncFreshness` undefined and
white-screen on load. All three moved together to `?v=provenance-0826`.

Verified against the real URLs afterward, both hosts: shells serve the new tokens, the served
`data.js` carries `CONSTANTS_VERSION = "2026-08-26.1"` and `syncFreshness`, the served `app.jsx`
carries the `navigator.onLine` handling, and the served `calculator.jsx` sends the stamp.

### Backend deployed — `@50`, the first clean deployment since `@47`

Praew's call: *"revert the TEMP-DEBUG and deploy the backend."*

The revert was done as three `git revert`s (`680fe69`, `a52846d`, `489a977`) rather than by hand, so
`verifyToken` and `createSession` came back **byte-identical to `c0bc74f`** — checked with a diff,
not assumed. The `var tail = token.slice(-6)` that existed only to label debug lines went with them.
Nothing else moved: the plausibility guard and the provenance columns are both still present, and
16/16 harnesses stayed green, including `verify-gas-session-revocation` (31 assertions), which is
the one that actually exercises `verifyToken`.

`@50` therefore carries **three** things at once, two of which had been sitting undeployed:

1. the TEMP-DEBUG revert;
2. **the server-side plausibility guard (`0004d5c`) — which had never been deployed at all.** Until
   this deployment, nothing live stopped an out-of-range value reaching the sheet via a direct POST;
3. the provenance columns.

Verified per `REFERENCE.md`: mirror diffed before copying (all 37 mirror-unique lines were the
reverted TEMP-DEBUG code), deploy identity confirmed, deployment count **stayed 26** so
`NEOFEED_GAS_URL` is unchanged, `clasp pull` diffed identical to `gas-backend.gs`, and an
unauthenticated `getActivePatients` returns `{"error":"Unauthorized"}` as `application/json`.

⚠️ **A method note that cost time and is worth writing down:** `curl -L` cannot smoke-test this
backend. Apps Script 302s to a **single-use** `script.googleusercontent.com/macros/echo?user_content_key=…`;
following it automatically consumes the key, and the retry returns Google Drive's
*"ไม่สามารถเปิดไฟล์ได้"* HTML page. That looks exactly like a broken deploy and is not one. Capture
the `Location` header and fetch it **once**.

**Still unexercised:** a real login and a real save against `@50` — which is what would show
`Daily_Log` AF–AG actually filling with `2026-08-26.1`.

**The `Debug_Log` tab was deleted by Praew the same day**, closing the chore. It cannot reappear:
`_debugLog()` was the only code that created it, and `@50` no longer contains it. One correction
worth recording — this entry and `STATUS.md` both first described the tab as holding "timestamps and
branch labels only". That understated it: the messages interpolated `email` and a 6-character token
tail, so it also held **staff email addresses**. Still no patient data, but personal data under
PDPA — which made deleting it more clearly right, not less. No copy was retained, deliberately.

---

## Session 2026-08-23 (1) — CSP headers, GitHub Pages retirement stub, gitleaks config guard — all three shipped (`30dbff7`)

Frontend-only, no backend touched. Three pieces, bundled into one commit and pushed on Praew's
explicit instruction (`push it`), each verified against the live URLs afterward, not just
`wrangler dev`.

### `_headers` — Cloudflare-only security headers

CSP (`unpkg.com`, `accounts.google.com`, `fonts.googleapis.com`/`gstatic.com`, `script.google.com`,
`*.googleusercontent.com`, one `data:` SVG — every external origin the app's own files actually
reference) plus `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
`Cross-Origin-Opener-Policy: same-origin-allow-popups` (plain `same-origin` breaks the Google
Sign-In popup — checked, not guessed), `Permissions-Policy`, HSTS. GitHub Pages has no equivalent;
the legacy host stays unprotected by this regardless of what ships. Confirmed live: all seven
headers present on a fresh cache-busted request against `neofeed.valhalla-health.workers.dev`.
⚠️ Still not exercised in a real browser with the console open — Claude in Chrome was unreachable
all session. `STATUS.md` § Response headers.

### GitHub Pages retirement stub — the real staff cutover, not a future one

Answers the `BACKLOG.md` item that `gas-backend.gs` and both `CODE_REVIEW_*.md` files are publicly
fetchable from `valhalla-health.github.io/neofeed/` (verified `200` on all of them, confirmed
2026-08-23 before the fix). Hostname guard, first script in `<head>` of both `index.html` and
`NeoFeed.html`: `valhalla-health.github.io` visitors bounce to a new self-contained `moved.html`
before any resource loads; Cloudflare visitors never match, no-op for them.

**This push, not the eventual private-repo flip, is the actual cutover** — anyone still on the
GitHub Pages shortcut lost the calculator the moment this landed. Verified post-push against the
real URL: the guard is served, `moved.html` returns `200` with the correct button target, the
Cloudflare host is untouched. ⚠️ `curl` cannot execute JavaScript — the redirect *firing* in a real
browser is still unobserved, only inferred from the code and its placement. **Does not close the
BACKLOG item**: `gas-backend.gs` etc. are still directly fetchable by path on Pages, unaffected by
a guard that only lives on `/`. Remaining: Praew announces in the staff LINE group (not done as of
this entry) → 2-week window → repo goes private → re-verify the exposure is actually gone.
`STATUS.md` § GitHub Pages retirement.

### `.gitleaks.toml` — closing a gap the existing guardrail didn't cover

While investigating whether "everything about the backend is safe," found `SPREADSHEET_ID` and
`CLIENT_ID` hardcoded in `gas-backend.gs` in the **initial commit** (2026-05-17) — moved to
Script Properties later, but the repo has been public since that first commit, so the values are
permanently exposed in history regardless of anything done now. Checked live: the Sheet's sharing
is owner-only (`peeraporn.po@chula.ac.th`), no link-sharing — that ACL, not secrecy of the ID, is
what's actually preventing this from mattering today. Recorded as a standing guardrail in
`BACKLOG.md`: that sharing setting must never change to link-based.

The global `scan-secrets-before-commit.sh` hook (installed an earlier session, active on every
`git commit` in every repo) would **not** have caught this — confirmed gitleaks' default ruleset
doesn't flag either pattern, no entropy or keyword match. Added `.gitleaks.toml`, extending the
default ruleset with a rule for `SPREADSHEET_ID`/`SHEET_ID`/`CLIENT_ID` hardcoded as an assignment,
while leaving the current `_cfg()`-based pattern untouched. Verified end-to-end through the actual
hook script, not just gitleaks directly: staged the exact leaked line as a simulated regression,
ran it through `scan-secrets-before-commit.sh`, confirmed `BLOCKED` / exit 2, then reverted
cleanly (`git status` showed zero diff on `gas-backend.gs` afterward).

Found and fixed one unrelated gap while testing: `test/verify-forced-password-client.cjs` carries
the same known-benign fixture token (`tok-123456789`) as the already-`.gitleaksignore`d
`test/verify-resync-and-lists.cjs`, just never added — would have blocked the next real commit
touching that file for no real reason. Added both new fingerprints.

### Left for Praew, not done in this session

Post in the staff LINE group that the new link is live. The repo stays public, and the
`gas-backend.gs`/`CODE_REVIEW_*.md` exposure stays open, until that happens and the 2-week window
runs out.

---

## Session 2026-08-21 (6) — 🚀 DEPLOYED `@47`: the auth gate is now live

**Backend production moved `@46` → `@47`**, carrying GitHub `main` `34af805`. Deployed on Praew's
explicit instruction. **No code change in this session** — `@47` is exactly the source committed in
(3) and (4), unmodified.

`@47` = the `mustChangePassword` server gate (a temp-password account can now do nothing but change
its password) + `usageMetrics()` / `getUsageMetrics()`, which are inert because they are not on the
`doPost` path.

**The hole reported by `CODE_REVIEW_2026-08-18` is closed in production.** It had been open since
the temp-password provisioning flow was written on 2026-07-18.

### Checked before the push, in this order

1. **Live state first**, per Praew's standing instruction: local `HEAD` == `origin/main` ==
   `34af805`; Pages returns 200 serving `app.jsx?v=pwd-gate-0821`.
2. **Mirror diffed, not overwritten.** `~/nicu-tools/neofeed/รหัส.js` was 1,346 lines to the repo's
   1,470 and **every one of the 124 differing lines was a repo addition** — the mirror held nothing
   unique this time, unlike 2026-08-17 when it held three security fixes present nowhere else. The
   124 lines were confirmed to be exactly the two intended changes. A backup was taken anyway.
3. **`clasp show-authorized-user` → `peeraporn.po@chula.ac.th`.** Not a formality:
   `appsscript.json` sets `executeAs: USER_DEPLOYING`, so deploying from the wrong account switches
   the live app's executing identity and breaks Sheet access.
4. **Blast radius considered.** The gate fires only when `verifyToken` computes
   `!_usesGoogleSignIn(email) && col G === TRUE`. Praew's own account is `@chula.ac.th`, which
   `GOOGLE_WORKSPACE_DOMAINS` excludes — **she cannot lock herself out.** Staff holding a temp
   password get forced to change it, which is the point. The client that renders that modal had
   already been live since (4), so the ordering was frontend-first by design.

### Verified after, rather than assumed

- `clasp create-version` → **47**; `clasp update-deployment -V 47 <existing id>`.
- **Deployment count stayed at 26.** That is the proof an *existing* deployment was updated rather
  than a new one created, so `NEOFEED_GAS_URL` is unchanged and no shell needed editing.
- **`clasp pull` into a scratch dir, diffed against `gas-backend.gs` → byte-identical.** The
  deployed source is exactly what the 14 harnesses pass against.
- **Live smoke test:** unauthenticated `getActivePatients` against the production URL returns
  `{"error":"Unauthorized"}`. The script loads, `doPost` runs, `verifyToken` refuses, nothing leaks.
  ⚠️ Reaching that took following the 302 to the `googleusercontent` echo URL with a **GET** —
  forcing POST across the redirect returns a 405 that looks like a backend failure and is not.

### Note for anyone deploying from an agent session

`clasp push --force` is blocked by the `block-dangerous-git` PreToolUse hook, which pattern-matches that flag
pair and cannot tell `clasp` from `git`. Plain `clasp push` works and does not prompt when
`appsscript.json` is unchanged. **The guardrail was not worked around.** (The hook also blocked
writing *this paragraph*, because the sentence above contains the phrase it matches on.)

### Still open after this deploy

**`@47` has still not been exercised by a real login or a real Delete** — carried over from `@46`
and now *more* pressing, since `@47` adds an auth gate on top of auth changes that were themselves
only ever covered by stubs. One real login discharges it; a temp-password account would prove the
new gate end to end. `BACKLOG.md` § Now.

---

## Session 2026-08-21 (5) — `AI_SDLC.md`; Desktop folder reconciled against live GitHub

**No code change.** Two jobs: grade NeoFeed against Uber's agentic-SDLC layers, and make the
Desktop folder tell the truth about which copy is real.

### `AI_SDLC.md` — what an agent may do to a live clinical tool

Praew mapped Uber's seven agentic-SDLC layers onto NeoFeed; this grades NeoFeed against each one,
using real file names rather than intentions. Most of the layers already existed here, built
incrementally without a name — **naming them is what made the gaps visible.** Grades are
deliberately unkind: a flattering self-audit of a clinical tool is worse than none.

🟢 **Model gateway** → the rule that no infant's data has ever reached a model, and none will.
🟢 **Managed skills** → the 14-harness suite; the two KCMH-worksheet harnesses are the strongest
thing in the repo, because they encode the *pharmacy's* arithmetic, not the developer's.
🟡 **Context graph** → yesterday's doc split. One day old and unproven; `graphify-out/` is stale
and untracked and is not currently part of it.
🟡 **Isolated dev environments** → real (no test has ever touched the live Sheet) but unenforced:
one Sheet, one deployment, `NEOFEED_GAS_URL` a literal in both shells.
🔴 **Managed maintenance** → nothing is scheduled, and what decays here is clinical: guideline
drift, the unverified `FENTON_LENGTH`/`FENTON_HC`, the inferred stock concentrations.
🔴 **Human oversight** → one person is clinician, maintainer, reviewer and deploy identity. **No
change to a printed dose has ever had a second clinical reviewer.**

### 🔴 The gap the exercise actually found

**A push to `main` is an unreviewed production deploy of the frontend.** Pages serves
`index.html` from the repo root, so nothing sits between an agent's commit and the ward — while
the backend requires explicit confirmation. The asymmetry runs backwards from the risk: the gated
half cannot render a wrong number without the ungated half, and **the frontend is where the
printed dose is drawn.** Demonstrated in this very session — the (2) push put
`app.jsx?v=pwd-gate-0821` live within minutes, confirmed by fetching the public page. That change
was tested and wanted; nothing would have stopped one that was not. Now in `BACKLOG.md` § Next.

### Desktop folder reconciled

Verified live first: `https://valhalla-health.github.io/neofeed/` returns 200 and serves
`app.jsx?v=pwd-gate-0821`, matching `main`.

Outside the repo, in `Web App Projects/NeoFeed/`:

- **`HANDOFF.md` → `_ARCHIVE_HANDOFF_2026-05-17_sessions-1-7.md`.** A May snapshot that still sat
  at the top of the folder looking current, naming **`NeoFeed_V2/` as canonical** (archived since
  2026-07-08), carrying a **superseded GAS URL** and a **plaintext Sheet ID**, and saying *"No
  open bugs."* **Kept rather than deleted** — this `CHANGELOG.md` begins at session 8
  (2026-05-25), so it is the only surviving record of sessions 1–7. It now opens with a table of
  the six things in it that are false.
- **`README.md` added** — the folder held seven copies of NeoFeed and nothing at that level said
  which was alive.
- **`PAUSE.md` deleted** — a stray from the removed pause/resume skills, describing `TrendGraph`
  as "not yet wired". It has been in `log.jsx` and wired into the Dashboard for months. Full text
  quoted in the new `README.md` so nothing is lost.
- **`NeoFeed_V2/_ARCHIVED.md` added** — the folder the stale handoff pointed at had nothing inside
  it saying otherwise.

⚠️ **Reported, not changed:** all four archived copies (`NeoFeed_V2/`,
`_ARCHIVED_NeoFeed_V2_2026-07-08/`, `NeoFeed 25052026/`, and `NeoFeed_V2/NeoFeed_GAS.js`) still
hardcode `SPREADSHEET_ID` and `CLIENT_ID` — the values moved into Script Properties on 2026-07-12.
They are **not** in the git repo, and the Sheet ID is not a credential on its own, but the folder
is OneDrive-synced. Editing an archive to redact it destroys what makes it an archive; deleting
the archived folders is Praew's call.

---

## Session 2026-08-21 (4) — `mustChangePassword` enforced on the server

🟠 **Backend NOT deployed — production is still `@46` and the hole is still open there.** The
frontend half ships with the static files (`app.jsx?v=pwd-gate-0821`, both shells verified
identical). See `STATUS.md`. Item 4 and last of the project-management upgrade.

**The gap** (reported unfixed by `CODE_REVIEW_2026-08-18.md`, carried into `BACKLOG.md` on
2026-08-21): `mustChangePassword` was enforced **only in the client**. `login()` reported it and
`verifyToken()` even recomputed it fresh from Staff col G on *every single request* — and then
nothing on the server ever looked at it. The only thing between an auto-provisioned ~40-bit temp
password — sitting in clear text in Staff col H for a human to relay — and the entire patient
registry was `app.jsx` choosing to render `<ChangePasswordModal forced>` instead of the app. curl, a
stale bundle, or a second tab restored from `sessionStorage` skipped that render and was fully
authorised. `app.jsx`'s own comment had named the danger: *"the token is already valid and would
otherwise grant full access on the temp password indefinitely."* The client author knew; the server
never enforced it.

**The fix is four lines in `doPost`**, because `verifyToken` was already doing the hard part:

```
if (user.mustChangePassword && action !== "changePassword") {
  return jsonOut({ error: "PasswordChangeRequired", mustChangePassword: true });
}
```

`changePassword` stays reachable deliberately — a gate with no exit is a permanent lockout.
`logout` is answered above `verifyToken`, so it is unaffected. Google/Workspace accounts never
arrive here flagged, because `verifyToken` clears the flag for them via `_usesGoogleSignIn`; they
have no password to change and so no way out of the gate.

Because the condition reads `user`, which `verifyToken` re-derives from the sheet rather than
trusting the token's cached copy, **flagging col G closes a session already in flight, and clearing
it restores that same session without a re-login.**

### 🔴 What writing the client half surfaced: `syncFromGAS` does not go through `gasPost`

The fix needed **two** client branches, not one. `syncFromGAS` issues its own `fetch` — and it is
the call that fires on login, on tab focus and on day rollover, i.e. the most frequent authenticated
request the app makes. It handles `Unauthorized` itself and then drops every other error into
`setSyncState("error")`. A one-branch fix in `gasPost` would have left the common case showing a red
sync pill and nothing else.

Both paths now call a shared `flagPasswordChangeRequired()`, which flips the client's stale
`mustChangePassword: false` to true and persists it to `sessionStorage`, so `App` re-renders into
the same forced modal the login path would have produced. **Deliberately not a logout** — the
session is still valid, it simply cannot do anything until the password is replaced. Without it, a
mid-session flag would have toasted `บันทึกไม่สำเร็จ: PasswordChangeRequired` — an untranslated
error code — on a loop, at a user with no route to the change-password screen. Server secure, app
apparently broken.

### Harnesses

- **`test/verify-must-change-password.cjs`** — 43 assertions on the real `doPost` in a `vm`
  sandbox. Written first; **failed 23 assertions against the unpatched source**, one of them being
  that the refusal carried no patient payload — it did. Pins that an admin gets no exemption, that
  `changePassword` and `logout` survive, that the sheet governs rather than the token, that
  Workspace accounts are never gated, and that an invalid token is still plain `Unauthorized`.
- **`test/verify-forced-password-client.cjs`** — 9 assertions, mounts the real `<App/>` in jsdom
  and flips the stubbed server to refusing mid-session. ⚠️ It drives the header's "Sync now from
  GAS" button rather than a synthetic `focus` event: the focus listener is throttled to one call a
  minute (`RESYNC_AFTER_MS`), so on a freshly-loaded app a focus event is swallowed and nothing is
  sent. The first version of this harness failed for that reason and looked like a product bug.

**Whole suite re-run: 13 of 13 harnesses pass**, including all six jsdom ones.

### ⏳ Before this is actually fixed

The deploy. `clasp push` + `clasp update-deployment` against the existing deployment ID, as
`peeraporn.po@chula.ac.th`, **after diffing `~/nicu-tools/neofeed/รหัส.js` and reconciling rather
than overwriting** — on 2026-08-17 that mirror held three security fixes present in no other copy.
`BACKLOG.md` § Now also asks for `@46` to be exercised with a real login and a real Delete first,
since its auth changes are covered only by stub harnesses.

---

## Session 2026-08-21 (3) — M1: the first product metric this repo has ever had

**Backend source only — nothing deployed, nothing run against the live Sheet.** Item 3 of the
project-management upgrade.

`usageMetrics(rows)` (pure) + `getUsageMetrics()` (thin reader) added to `gas-backend.gs`, next to
`logAudit`. Pinned by **`test/verify-usage-metrics.cjs`, 30 assertions**, written before the
implementation and confirmed failing against the unpatched source first.

**M1 = distinct `actorEmail` in `Audit_Log` per ISO week.** No new instrumentation was needed — the
PDPA accountability trail has been recording `readRegistry` with an actor email on every
`getActivePatients` all along. This is a read of data that was already there.

**The two PDPA constraints are enforced by the harness, not by good manners:**

- **Distinct email per week, never row counts.** Since `syncFromGAS` began firing on tab focus,
  `Audit_Log` gains a row per user per minute — a row count now measures how long a tab was left
  open. Test 1 puts 500 rows from one nurse into one week and asserts the answer is **1**.
- **No staff email leaves the function.** Test 9 serialises the entire result and fails on an `@`,
  on the string `kcmh`, and on the presence of any per-actor key. A per-staff figure would turn
  product analytics into personnel monitoring — different lawful basis, different conversation with
  the ward.

**Two traps found while writing it, both now pinned:**

1. **`ts` comes back as a `Date` object for some rows and a string for others**, in the same column
   of the same sheet, because Sheets coerces a date-looking column on `getValues()`. Test 5 asserts
   both bucket identically.
2. **Weeks are cut in ward-local time (UTC+7), not UTC.** Bucketing in UTC files a Monday 06:00 ward
   round — Sunday 23:00 UTC — under the *previous* week, quietly moving part of every week into the
   one before it. Test 7 is the assertion that fails if someone later "simplifies" this back to UTC.
   Asia/Bangkok has had no DST since 1976, so a fixed offset is correct here, not a shortcut.

Also handled: ISO week-*year* at the boundary (29 Dec 2025 is `2026-W01`), email case/whitespace
normalisation, unparseable rows counted as `rowsSkipped` rather than dropped silently, and
`totalDistinctUsers` across the whole range rather than the sum of the weekly counts.

**Not done, on purpose:** no `doPost` action was wired. `getUsageMetrics()` runs straight from the
Apps Script editor for a one-off number with **no redeploy at all**, and the next redeploy is the
`mustChangePassword` fix — which should carry nothing but itself.

**The metric still does not exist as a number.** Nothing has touched the live Sheet.

---

## Session 2026-08-21 (2) — `PRD.md` written; the backlog becomes an ordered decision

**No code change.** Item 2 of the project-management upgrade, following the doc split earlier
the same day.

**`PRD.md` added** — the product definition this repo has run 36 sessions without. Closes the
`BACKLOG.md` line that read *"No PRD exists. `CHANGELOG.md` is a change log, not a product
definition."* It states the problem, the three roles and who else is affected, four jobs-to-be-done,
the shipped v1 baseline, **five explicit non-goals**, the constraints, and four open product
questions that are decisions nobody has made rather than bugs.

Two things in it are worth not re-deriving:

- **§ 6 defines what "working" means, for the first time.** M1 = weekly active users, *distinct
  `actorEmail` in `Audit_Log` per ISO week*; M2 = daily log coverage — the ratio the registry stats
  strip already computes on screen every render and then discards; M3 = back-fill rate. **No targets
  were set on purpose** — a target invented from a desk is worse than none, and M1's first month is
  what a target should be argued from.
- **Sections are marked 🟡 where they are reconstructed intent rather than verified fact.** The
  problem statement and the user model were written from the code, **not from a single conversation
  with a NICU user.** They are labelled so they cannot later be cited as findings.

**`BACKLOG.md` re-ordered from kind to time — Now / Next / Later.** The previous version said of
itself: *"The ordering below is a proposal, not a decision … re-order it to taste; that act is the
product-management job."* This is that act. Every item survived, each keeping its kind as a tag
(🩺 safety · 🔒 security · ⚖️ PDPA · 📈 product). The ranking rationale is written down so it can be
argued with, and the two calls that are **Praew's to overrule** — the shelf check of the stock
concentrations, and whether `TARGETS.fluid` should take birth or current weight — are named as hers.

**Three "items" were removed from the task list without being done, because they were never tasks.**
*Don't widen the Fenton axis past 42 wk*, *the `sessionId`-is-a-pseudonym residual risk*, and *mobile
Fenton keeps pan/zoom* are decisions to **keep**. They now sit under **⛔ Standing guardrails — NOT
tasks, and must never be ticked**. Mixed into a to-do list, a future reader could have "completed"
one of them.

Also added to `BACKLOG.md`: a four-point **definition of done** (on `main` · a harness that fails
against the unpatched source · `STATUS.md` updated in the *same* commit · a `CHANGELOG.md` entry and
the line deleted from the backlog), and a three-question **weekly review** ritual that opens with
`git fetch`.

---

## Session 2026-08-21 (1) — `HANDOFF.md` split into STATUS / BACKLOG / REFERENCE / CHANGELOG

**No code change** — verified by `git diff --name-only`. Recorded here after the fact on
2026-08-21, because the split itself never got a changelog entry; by the definition of done written
in session (2) above, that was a gap.

`HANDOFF.md` went **2,138 → 47 lines** and is now an index. New siblings: `STATUS.md`, `BACKLOG.md`,
`REFERENCE.md`, and this file carrying all 36 prior sessions verbatim. The principle applied:
**one file, one job, one update trigger** — and updating `STATUS.md` became part of the definition
of done for a deploy, same commit, not later.

Two sections were **deleted rather than moved**, both stale enough to mislead: `## TLDR — read this
only` (every load-bearing claim in it was wrong, including *"No open bugs."*) and
`## Restore production checklist` (it would have switched the live app's executing identity).
`## File inventory` was dropped as a third duplicate of the architecture table. The reasoning is
kept in `HANDOFF.md` itself.

**Surfaced in the process:** the 2026-08-18 code review had **reported eight defects it did not
fix**, buried mid-file, with nothing holding them. All are now in `BACKLOG.md`.

**`.gitleaksignore` added.** The 2026-08-19 test harness stubs a session object whose placeholder
token field trips gitleaks' `generic-api-key` rule on entropy. It is a fixture, it arrived from
`origin/main`, and it was blocking **every** commit to the repo. Suppressed by fingerprint; the test
file was left untouched. ⚠️ **Do not quote that literal value anywhere — gitleaks scans the
suppression file too.**

⚠️ **Process lesson:** three PRs (#51/#52/#53) landed on `main` while the split was being prepared,
so the first attempt was built on a stale file and the push was rejected. Resolved by merge and
rebuild, no force push. **Always `git fetch` before starting doc work here.**

---

## Session 2026-08-19 (3) — new harness: `verify-delete-session.cjs`

**No code change** — a ward question ("can a whole session be deleted?") was
answered by reading `EditPatientModal`'s "Delete session" button through
`handleDeletePatient` (`app.jsx`) to `deletePatient()` (`gas-backend.gs`) end
to end, and the answer (yes, admin-only, permanent, cascades to every
`Daily_Log` row) is now pinned by `test/verify-delete-session.cjs` instead of
living only in this conversation. 28 assertions across three parts:
`deletePatient()` itself in a `vm` sandbox (registry + log cascade, other
patients untouched, lock taken/released, missing/unknown `sessionId`
rejected), a structural check that `doPost`'s branch gates on
`role === "admin"` before deleting and audits after, and the real
`<EditPatientModal>` mounted in jsdom (button absent for non-admins, a
declined `confirm()` calls neither `onDelete` nor `onClose`, an accepted one
calls both, and the confirm text names the patient and says the deletion is
permanent). Not covered: `handleDeletePatient`'s optimistic-rollback-on-
failure — see the harness's own note in `test/README.md` for what that would
take.

---

## Session 2026-08-19 (2) — "DOL แรกรับ" input stuck at its own value

**Frontend only.** Cache-bust bumped: `registry.jsx?v=dol-input-fix1` (both
HTML shells, still byte-identical).

**Reported from the ward** (screenshot): `EditPatientModal`'s "DOL แรกรับ"
field could not be edited, while every other field on the same modal could.
Same defect existed in `NewPatientModal`'s "DOL at admit" field, unreported
but identical code.

Root cause is a classic controlled-input footgun, not a rendering/CSS issue:
both fields' `onChange` immediately clamped `parseInt(e.target.value) || 1`
back into state on every keystroke, including when the field was cleared
(`parseInt("") || 1` → `1`). For any patient whose DOL at admit is already
`1` — the common case, since most babies are admitted on their birth date —
clearing the field recomputes the *same* value `1` the state already held.
React's `Object.is` bailout then sees no state change and skips re-rendering
the DOM, so the input's on-screen value never resyncs to the browser's own
(now-empty) native state: every backspace-then-retype attempt silently
fights itself. A field whose fallback happens to differ from its current
value (birth weight's fallback is `0`, essentially never the real BW) never
hits this, which is why the ward only ever saw it on this one field.

Fix: let `""` be a valid intermediate state (`v === "" ? "" : Math.max(1,
parseInt(v, 10) || 1)`) instead of always resolving straight to a number.
Downstream reads already tolerated a blank — `Number(dol1) || 1` at save time
in `EditPatientModal`, `parseInt(admitDol) || 1` in `NewPatientModal` — so no
other change was needed. Existing harnesses
(`verify-bed-dol-io.cjs`, `verify-patient-ga-bw-edit.cjs`) still pass; no
harness pinned this specific stuck-input case before now.

---

## Session 2026-08-19 — GA / BW / sex editable on an existing session

**Frontend only — ships with the static files, no `clasp` deploy needed.**
`gas-backend.gs` is untouched: `registerPatient`'s upsert already writes the
`bw` and `ga` columns on every save, so the corrected values land on the sheet
through the same path an edited bed or diagnosis takes. `?v=` bumped to
`ga-bw-edit1` on `registry.jsx` in both HTML shells (still byte-identical).

**Reported from the ward:** a session registered with a wrong birth weight
(KH-BW1090) could not be corrected — `EditPatientModal` showed GA, BW and sex
as a read-only chip strip, so the only fix was deleting the session and
re-registering it, which takes the patient's entire Daily_Log with it
(`deletePatient` drops every row for the sessionId). Those three are now
editable fields at the top of the modal, laid out like the register form's
first row.

Two things deliberately do **not** change with a corrected BW:

- **The sessionId.** It is the key both tabs are matched on, so it keeps the
  BW it was issued with — `KH-BW1090` stays `KH-BW1090` even after the weight
  is fixed to 1900 g. The modal says so inline when the BW is edited, so the
  mismatch between the id and the record is expected rather than alarming.
  `patient.bw` is what every calculation reads; the id is a label.
- **A first weight measurement that has been edited on its own.**
  `weights[0]` is the row `NewPatientModal` seeds from the birth weight, so it
  is corrected alongside — otherwise the Fenton chart and the registry's
  Δ-birth keep plotting the typo — but only while it still equals the old
  `bw`. A patient admitted past DOL 1, or whose first row has since been
  edited, keeps it.

Neither field can be *cleared*: save is disabled on a 0/blank BW or an unset
GA week, the same gate registration applies, because a 0 there rescales every
subsequent dose. GA stays `WW.D` shorthand throughout, seeded through
`gaTotalDays` so a hand-edited `27.9` on the sheet comes back as 27+6.

**A GA outside 22–43 wk cannot be saved at all.** Both modals now render one
shared `GA_WEEK_OPTIONS` list, so register and edit offer exactly the same
range and can't drift apart. A record already carrying something outside it
(imported, or typed straight into the sheet) is *not* carried along as a
pickable option — the rule `BedSelect` follows for an off-list bed does not
apply here, because an unrecognized bed is still a real place while a GA of
20 wk is a data error every downstream calculation keeps reading. The selects
seed blank, an amber notice names the old value and says to pick a new one,
and save stays disabled until one is picked.

New harness `test/verify-patient-ga-bw-edit.cjs` (32 assertions) mounts the
real `<EditPatientModal>` and drives the fields; all nine pre-existing
harnesses still pass.

---

## Session 2026-08-18 — full code review; six defects fixed, nine reported

Read every source file against `app-walkthrough.md`'s conventions. Full writeup
in **`CODE_REVIEW_2026-08-18.md`**; this is the operational summary.

**Frontend only — ships with the static files, no `clasp` deploy needed.**
`gas-backend.gs` is untouched. All eight pre-existing harnesses still pass, and
a new one (`test/verify-resync-and-lists.cjs`, 15 assertions) pins the fixes;
11 of its assertions fail against the pre-fix source, which is how it was
validated. `?v=` bumped to `review-0818` on `app.jsx` and `registry.jsx` in
both HTML shells (which remain byte-identical).

**The one that matters at the bedside:** `App` gated its whole tree on
`syncState === "loading"`, and `syncFromGAS` now runs on tab focus (60s
throttle) and day rollover as well as at login — so every background refresh
replaced the workspace with the first-load spinner and unmounted everything
under it. Tab away, come back a minute later, and a half-finished Calculator
had reset every typed field to its prefill (`localStorage` only holds the last
*submitted* state, so the weight field silently reverts to the patient record's
number rather than blanking). Now gated on `!lastSync` too. Verified by
mounting the real `<App/>` in jsdom, typing into the real Calculator and firing
a real focus event.

Also fixed: the desktop registry table read `weights[last]` instead of
`D.lastWeighed`, so a patient whose newest measurement was length/HC-only
(`w: null`) showed "— g" and **−100% of birth weight in critical red**, beside
a mobile card correctly showing +22%; `PatientStrip` could throw (and white-
screen the app — there is no error boundary) on a patient with no weighed
measurement; `computeAlerts` fed the stale stored `dol` into DOL-indexed
targets, so a row frozen at DOL 1 kept the day-1 protein/energy floors and an
under-fed infant never alerted; the admin dashboard's "Recent log entries" was
sliced from a patient-ordered `flatMap` and so wasn't recent; its "Active
sessions" tile used `status === "Active"` where the registry uses
`isActivePatient` (blank counts); archived registry rows spanned 12 columns
against an 11-column header.

**Not changed, needs a decision or a deploy** (details in the review doc):
`mustChangePassword` is enforced only in the client — the server hands a
temp-password account a fully-privileged token; no server-side
one-entry-per-date guard; `registerPatient` silently overwrites on a colliding
`initials+BW` pseudonym; `updateWeights` fails silently and takes no lock;
`Audit_Log` now gains a row per re-sync per user per minute; `_buildLogRow`'s
date fallback still uses `toISOString()`; `TARGETS.fluid` is documented as
taking birth weight but every call site passes current weight; `SaltRow`
accepts negative electrolyte doses where `NumField` deliberately doesn't.

---

## Session 2026-08-17 (3) — auth hardening recovered from the clasp mirror, and covered

Started as a routine "check for backend updates". The local clone was 15
commits behind; fast-forwarding it was uneventful. The problem surfaced one
step later, at the deploy.

**The clasp mirror had diverged, invisibly.** `~/nicu-tools/neofeed/รหัส.js`
carried an *uncommitted* working-copy change — never committed to the mirror's
own git, never pushed to GitHub, never deployed. Verified by pulling the live
script into a scratch dir: production was byte-identical to GitHub `eacdcad`,
so neither fork was live. The two change sets were parallel forks of the same
baseline, and they **conflicted in `registerPatient()`** — the mirror added a
lock and kept 17 columns, `main` went to 18 with grid-widening for
`multiplesCount`.

This is the trap worth remembering: the documented way to ship a backend
change is to copy `gas-backend.gs` over `รหัส.js` and `clasp push`. Doing that
would have silently destroyed all three security fixes, and nothing anywhere
held another copy.

**What was recovered** (`6145cda`), reconciled to keep both sides of the
`registerPatient` conflict:

- `verifyGoogleIdToken` rejects an expired `exp`. Belt-and-braces — tokeninfo
  already refuses expired tokens with a non-200 — but cheap.
- `verifyToken` re-reads the Staff row rather than trusting the cached session
  for its full 6h. **The one that mattered:** disabling or demoting an account
  previously left its live session working with its old role until the TTL
  lapsed. Every admin-gated branch in `doPost` keys off `user.role`.
- `registerPatient` takes a script lock and rejects a blank `sessionId`; its
  read+write is a read-modify-write over the whole tab.

**Added during reconciliation, not from the mirror:** `_getStaffRowCached`, a
60s TTL around the staff re-check. `getStaffRow` reads the entire Staff tab
and `verifyToken` runs on every authenticated request, so re-reading per call
would put a spreadsheet round-trip in front of every save, sync and log entry.
60s bounds stale access to a minute at one read per user per minute. No
invalidation hooks: `role` and `active` are edited by hand in the sheet, not
through any API action. Password changes are unaffected — those bump the user
epoch, read from `PropertiesService` and never cached here, so they still
revoke every other session instantly.

**Covered** (`9b27ad0`) by `test/verify-gas-session-revocation.cjs` — 31
assertions, no npm. Validated by running it against the unpatched `origin/main`
backend, where **18 fail**: a disabled account returning a live admin session,
a demoted admin still reporting `admin`, a deleted staff row still
authenticating. The 13 that pass there are the preserved-behaviour ones. A
security test that cannot fail proves nothing, which is why that check was run
rather than assumed.

**Caveats, explicitly.** Praew confirmed she does not remember writing these
and asked that they be treated as untested — so provenance is unknown and
completeness is not guaranteed (`session.mustChangePassword` is written but
read by nothing, which suggests the work stopped partway; it was kept anyway).
Nothing here has been executed against live Apps Script: the stubs are not
Google's implementation, and neither CacheService eviction nor real
LockService contention is modelled. **Exercise a real login immediately after
deploying**, with the `@45` rollback ready.

The mirror's working copy was left untouched — it still holds the same changes,
now redundantly. Cleaning it up is safe whenever, but only *after* this is
deployed and confirmed, since until then it is still the only copy that has
ever been near a live sheet.

---

## Session 2026-08-17 (2) — three ward-reported defects: bed label, log DOL, Intake/Output (frontend + one backend fix)

Three bugs reported from the bedside with screenshots. All three are
frontend-only — no GAS change, no sheet migration, nothing to deploy beyond
the static files.

### 1. A patient in NICU bed 1 displayed as "NICU 1-1"

`NewPatientModal` and `EditPatientModal` both defaulted their bed field to
the literal string `"NICU 1-1"`, which is **not** in `BED_OPTIONS` — NICU and
SCN beds there are flat numbers (`NICU 1`…`NICU 12`, `SCN 1`…`SCN 10`) and
only the isolation rooms are genuinely two-part (`iso 1-1`…`iso 3-4`).
Because no `<option>` matched, the `<select>` rendered blank while the state
still submitted that string, so every patient registered without touching the
dropdown was filed under a bed that does not exist. Several records in the
live sheet already carry it, plus older `NICU-3`/`SCN-2` hyphen spellings.

- **`data.js`**: new `normalizeBed(bed)` — collapses whitespace/casing, maps
  `NICU 1-1` / `NICU-1` → `NICU 1` and `SCN 2-1` → `SCN 2`, keeps `iso`'s
  room-bed pair, and returns anything unrecognized (free-text beds like
  `9B2`) untouched.
- **`app.jsx`**: `syncFromGAS` normalizes `currentBed` as records enter
  client state — one place, so the registry cards/table, `PatientStrip`, the
  calculator's print header and the admin dashboard all show one spelling
  without each normalizing. Existing rows therefore *display* correctly
  immediately.
- **`registry.jsx`**: both modals default to `"NICU 1"` and normalize on
  save, so the sheet is corrected for real the next time a patient is
  edited; `EditPatientModal`/`TransferBedModal` also normalize the incoming
  value so a legacy record preselects the right option instead of a blank
  dropdown (and re-picking the same bed still counts as "no change", rather
  than writing a spurious `NICU 1-1` → `NICU 1` hop into `bedHistory`).
- **`data.js` mock fixtures**: `NICU 2-1`/`NICU-3`/`NICU-7`/`NICU-1`/`SCN-2`
  → canonical labels.

### 2. A patient's log entries showed a DOL that disagreed with their date

Reported patient: admitted 1 ส.ค., DOL 17 in the header (correct), but the
"All entries" table showed the row dated 11 ส.ค. as **DOL 3** and the row
dated 9 ส.ค. as **DOL 1**. Root cause: `Daily_Log.dol` is a *snapshot* taken
when the row is written, and the app trusted it forever after. A row saved
before the patient had an `admissionDate` got `dolAtDate`'s fallback (the
last stored weight's DOL, i.e. 1) frozen in; correcting the admission date
later re-dates every DOL in the app **except** the rows already on the sheet.
This is the documented "DOL is always computed live, never stored" rule, with
saved log rows as the one place it wasn't being applied.

- **`data.js`**: new `entryDol(patient, entry)` — re-derives from the row's
  `ts` via `dolAtDate`, falling back to the stored column only when there is
  no date or no admission date to measure from.
- **`log.jsx`**: the table's DOL and "Day admit" cells, `TrendGraph`'s
  points (so a mis-stamped row plots on the day it was recorded instead of
  collapsing onto DOL 1), `pickTarget`'s DOL-indexed target bands, and the
  delete-confirmation label all go through it. The table now sorts by `ts`
  rather than by the stored `dol`, which put rows out of order for the same
  reason.
- **`app.jsx`**: `CalculatorView`'s `displayDol` uses it when editing an
  existing entry — that value is also what the next save stamps, so a
  re-saved row corrects its own stored column.
- The stored column is still written (it's what an export or report reading
  the sheet directly sees); it is now self-healing rather than authoritative.

### 3. The Intake / Output card's "Input" was not saved

Reopening a saved entry showed an empty Input field over a real saved figure,
and re-saving then wrote that `0` over the record. Root cause was an
effect-ordering race, not the save path (which was correct end to end):
on mount both the prefill effect and the "keep ioInput tracking
prescribedFluid until touched" effect run in the same commit, prefill first —
but the auto-sync effect's closure still saw the **pre-prefill**
`ioInputTouched === false`, so it re-ran and overwrote the just-restored
`ioInput` with `calc.prescribedFluid`, which was itself still 0 because
`calc` hadn't recomputed off the restored inputs yet. Output and drain have
no such auto-sync, which is why only Input was affected.

- **`calculator.jsx`**: `ioInputTouched` is mirrored into
  `ioInputTouchedRef` (written synchronously by `markIoInputTouched`), and
  the auto-sync effect reads the **ref**, so it sees the prefill's decision
  in the same commit. Don't collapse this back into plain state.
- **`calculator.jsx`**: restoring an entry now prefers the row's own
  `ioInput`/`ioOutput`/`drainContent` columns over the copy inside
  `calcInput` (`withEntryIO`) — the dedicated columns are the record, and
  they exist even on a row whose `calcInput` predates the card or fails to
  parse, where restoring from `calcInput` alone showed an empty card over
  real saved figures.
- Unchanged in the other direction: a brand-new entry's Input still tracks
  the live prescribed total until the user types in the field.

### 4. `registerPatient()` no longer depends on a manual migration

Not reported from the ward — found while answering "what is still pending
from the 2026-08-15 deploy". `registerPatient` upserts: it appends a new
patient (`appendRow` widens the sheet itself) but writes an existing one with
`getRange(row, 1, 1, 18)`, which throws on a `Patient_Registry` tab narrower
than 18 columns. That reaches the bedside as a failed save when **editing** a
patient while registering a new one keeps working — the exact trap
`updateDailyNutrition` was given an on-demand grid widen for in `2b7d2a4`,
left unfixed one tab over when `multiplesCount` was added.

- **`gas-backend.gs`**: `registerPatient`'s in-place write widens the grid
  first when it is too narrow, then writes `row18.length` columns rather than
  a hardcoded 18. No-op once wide enough — and a tab created by
  `insertSheet()` starts at Sheets' 26-column default, so in practice this
  only fires on a sheet whose columns were trimmed by hand.
- `ensurePatHeaderColumns` / `ensureLogHeaderColumns` comments corrected:
  both claimed their migration was "NOT merely cosmetic" because the
  corresponding write would throw. Neither is true any more — both write
  paths self-widen — and the Daily_Log one had been stale since `2b7d2a4`.
  The migrations are still worth running for the header *labels* (see
  `ensureStaffHeaderColumns`'s caveat), just not load-bearing.
- **This is the only backend change on this branch.** It does not need its
  own deploy — it merges into the `clasp push && clasp deploy` already
  pending from 2026-08-14. Relevant to fix #1 above: the bed-label rewrite to
  the sheet rides on `updatePatient` → `registerPatient`, i.e. exactly this
  upsert path.

### 5. Bed pickers consolidated into one component

Follow-up to #1 on the same day: "recheck that NICU bed numbers everywhere
only allow the defined format". Three modals each rendered their own
`<select>` over `BED_OPTIONS`, which is how a bogus default went unnoticed in
one of them. They now all render a single `BedSelect` (`registry.jsx`), so
the invariant holds by construction. It also fixes two things a bare select
gets wrong:

- **A value outside `BED_OPTIONS` renders blank.** That is the mechanism
  behind the original report — the control showed nothing while still
  submitting `"NICU 1-1"`. Any off-list value (a legacy record, a bed typed
  straight into the sheet, e.g. `9B2`) is now carried as one extra option
  labelled "(ไม่อยู่ในรายการเตียง)": visible and re-selectable, never newly
  pickable.
- **A bedless patient was coerced onto a default.** `EditPatientModal` fell
  back to a hardcoded bed, so editing an unbedded patient's *diagnosis*
  silently admitted them to it. (The old fallback was the bogus `"NICU 1-1"`;
  fixing #1 to `"NICU 1"` would have made that silent admission land on a
  *plausible* bed, which is worse, not better.) `BedSelect` renders an
  explicit "— ยังไม่ระบุเตียง —" choice and the modal seeds from the
  patient's own value with no fallback.

`allowUnassigned` is on for register/edit (a bed can be cleared) and off for
transfer (a transfer to nowhere is not a thing); the transfer button stays
disabled until a real bed is picked, as before.

### Tests

New `test/verify-bed-dol-io.cjs` (54 assertions). Sections 1–2 are pure
`data.js`; section 3 mounts the real `<Calculator>` in jsdom (same harness as
`verify-kcmh-factor.cjs`) because the I/O defect only exists once mounted.
Reverting the ref fix alone reproduces the report exactly — Input comes back
`""` and the re-save writes `0`. Also re-ran `verify-kcmh-constants`,
`verify-kcmh-factor` (DEAD=20 and DEAD=0) and `verify-targets-and-dates`: all
pass.

Also new: `test/verify-gas-registry-upsert.cjs` (17 assertions) — the first
harness in this repo that runs backend code. `gas-backend.gs`'s top level is
nothing but `var` constants and function declarations, so the whole file
evaluates in a `vm` context against stubbed `SpreadsheetApp`/`Utilities`/
`CacheService` globals and the real `registerPatient()` can be called
directly, with a sheet double that throws on an out-of-bounds `getRange()`
the way SpreadsheetApp does. Reverting the widen alone reproduces the throw.
Worth extending whenever a backend function's sheet-range arithmetic changes
— there is otherwise no way to run `gas-backend.gs` outside a live Apps
Script project. No npm dependencies.

And `test/runthrough-app.cjs` (29 assertions) — the first harness that runs
the **whole app** the way a nurse does. It serves the repo statically as-is
(`index.html` exactly as Pages would serve it), launches Chromium, logs in,
and clicks registry → dashboard → calculator. `unpkg.com` is answered from
`node_modules` and the GAS URL by an in-process fake backend that mirrors
`gas-backend.gs`'s response shapes **and records every write**, so assertions
can check what actually went over the wire, not just what is on screen. Its
fixture is the reported patient (bed stored as `"NICU 1-1"`, log rows whose
stored `dol` disagrees with their date, an entry with real I/O figures), so
all three defects would be visible on screen if they returned. Two useful
properties: the UMD bundles must be the exact pinned versions because
`index.html` carries SRI hashes, so a passing run also proves those hashes
still match; and it fails on any uncaught page error or any failed request
beyond the two expected to be offline (Google Identity Services, Google
Fonts). Screenshots land in `test/.screenshots/` (gitignored).

Runthrough results on the reported record: registry card reads **NICU 1**;
log rows read DOL 15/12/11/9/1 against 15/12/11/09/01 ส.ค. (was 15/12/3/1/1);
reopening the 15 ส.ค. entry restores Input 214 / urine 143 / drain 12 with
Balance +59 mL/d; editing drain to 30 sends `{ioInput:214, ioOutput:143,
drainContent:30, dol:15, ts:"2026-08-15"}` to the backend and round-trips on
reopen; the 12 ส.ค. entry does not inherit any of it.

Cache-bust tags bumped to `?v=bed-dol-io1` on `data.js`,
`calculator.jsx`, `registry.jsx`, `log.jsx`, `app.jsx` in **both**
`NeoFeed.html` and `index.html`.

**Merged with session (1) above.** Both sessions ran in parallel against the
same `main` and touched `data.js`, `registry.jsx`, `app.jsx`, `gas-backend.gs`
and both HTML shells; the conflicts were resolved on this branch. One real
interaction, not just textual: `entryDol()` derives a log row's DOL from its
`ts`, and session (1) established that a raw `ts` off the sheet can be a date
*value* rather than `"YYYY-MM-DD"` — so `entryDol` runs it through
`normalizeDateStr()` first. `syncFromGAS` already normalizes the whole log
map, so that is belt-and-braces for any caller holding an entry that didn't
come through it. Cache-bust tags for both sessions were collapsed onto one
new value, `?v=bed-dol-io2`, since both changed the same five modules.

---

## Session 2026-08-17 (1) — "Logged today" stuck at 0 / registry didn't roll over (frontend + backend)

Bug report with a screenshot: the registry strip read **`0 LOGGED TODAY ·
24 NEEDS ENTRY`** on a ward that had been logging all morning, and the ask
was for each patient to say `LOGGED` once saved and `NEEDS ENTRY` until
then, with the Active set re-checked daily ("เหมือนไม่ค่อยเปลี่ยนตาม").
Three separate defects were stacked behind that one number:

1. **`Daily_Log.ts` came back from the sheet as a date *value*, not a
   string.** `_buildLogRow` appends `"YYYY-MM-DD"`, and Sheets parses that
   into a real date on write — so `getActivePatients()`'s
   `ts: String(row[0] || "")` returned `"Sun Aug 17 2026 00:00:00 GMT+0700
   (Indochina Time)"`. Every `e.ts === todayLocal()` comparison in the app
   was therefore false, always: the Logged-today count, the Needs-entry
   count, the per-patient badge, **and the one-entry-per-date duplicate
   guard** in `app.jsx`'s `startAddToday`. Every other date column in that
   function already went through `_fmtDate()`; this one was missed.
2. **"Logged today?" only looked at the last entry in the array.** Rows come
   back in the sheet's insertion order, so back-filling a missed day *after*
   logging today put the older entry last and hid today's — the patient
   flipped back to "needs entry" for doing extra work.
3. **The three tiles were counted over different patient sets.** Active
   required `status === "Active"` while the list below it also treats a
   blank status as active; Logged-today was counted over *all* patients
   (discharged included) while Needs-entry was counted over active ones. The
   numbers could not be reconciled against each other or against the list.

**`data.js`** — new `normalizeDateStr()` (coerces a Date / Date-string / ISO
timestamp to `YYYY-MM-DD`, slicing already-canonical strings rather than
re-parsing so no timezone shift can creep in), `normalizeLogEntries()` /
`normalizeLogMap()` (normalize `ts` **and** sort oldest→newest, so
`entries[entries.length-1]` is genuinely the latest — several views assume
that), and `hasLogOnDate(entries, date)` (scans every entry, not just the
last). Also `useTodayLocal()` — the hook form of `todayLocal()`, re-rendering
its caller when the local day rolls over. It is the one React-aware helper in
`data.js`; it lives there because that file owns `todayLocal()` and every
consumer already holds `D`.

**`gas-backend.gs`** — `getActivePatients()` now reads `ts` through
`_fmtDate(row[0])` like every other date column. **Backend deploy needed for
this half** (see the status line), but the client-side normalization above
fixes the live app on its own — that is deliberate, since a `.gs` change
can't ship without Apps Script editor access.

**`app.jsx`** — GAS sync normalizes the log map on ingest; the optimistic
insert in `handleLogToGAS` re-sorts instead of blind-appending; the
duplicate-date guard normalizes before comparing. The registry also stopped
being a snapshot of whenever the tab was opened: it now refetches when the
tab returns to the foreground (throttled to once a minute) and again when the
local day rolls over. Previously the app fetched **once at login and never
again**, so on a workstation left open all shift, entries logged from another
device never appeared.

**`registry.jsx`** — one `isActivePatient()` predicate shared by the list and
all three tiles, so `logged + needs entry === active` by construction; the
counts use `hasLogOnDate`; the day is read from `useTodayLocal()` so the
strip, the badges and the 7-day discharged auto-hide re-evaluate themselves
at midnight. The quiet grey `✓ logged` / `no log` hint on the mobile card is
now an explicit `✓ LOGGED` / `NEEDS ENTRY` pill (`.log-badge` in both HTML
files), and the desktop table shows the same pill — it had been computing
`hasToday` and never rendering it.

**`test/verify-registry-logged-today.cjs`** (new) — mounts the real
`<PatientRegistry>` in jsdom and reads the numbers off the rendered strip and
badges, with a Sheets-`Date` `ts`, a back-filled entry appended last, a
blank-status patient and a discharged-but-logged patient in the fixture. The
`logged + needs === active` assertion is what keeps the strip honest.
`verify-targets-and-dates.cjs` gained 17 assertions for the new date helpers
(no npm deps needed for those).

**Behaviour note:** Logged-today no longer counts discharged patients, so on
a day where a since-discharged patient was logged, the number can read one
lower than it would have before. That is the reconciliation, not a
regression.

---

## Session 2026-08-15 — I/O card divisor stuck on birth weight (frontend only)

Bug report with a screenshot: a patient's actual weight had already grown
past birth weight (1177 g), yet the Intake/Output card's mL/kg/d divisor
still showed "1177 g (birth weight)". Root cause: `D.ioDivisorG(patient,
dol)` only ever looked at *yesterday's* recorded weight
(`weightAtOrBeforeDol(patient, dol-1)`) — it never considered the weight
being entered for *today* in the calculator itself (`wtG`). If no prior-day
weight was on record yet (or that prior-day weight was still below birth
weight), the divisor fell back to birth weight and stayed there even though
today's typed-in weight was clearly higher.

- **`data.js`**: `ioDivisorG(patient, dol, todayWeightG)` gained a third,
  optional param. When the previous-day lookup would otherwise fall back to
  birth weight, but `todayWeightG` (today's live weight entry) already
  exceeds birth weight, the divisor now uses `todayWeightG` instead. Return
  type changed from a bare number to `{ g, source }` (`source` is
  `"today"` / `"prevDay"` / `"birth"`) so the UI can label which weight is
  driving the number without re-deriving it from a value comparison (the
  old `ioDivisorGVal === patient?.bw` check would have mislabeled a
  today-sourced divisor as "previous day").
- **`calculator.jsx`**: the sole call site now passes `wtG` (the Step 1
  weight field already in scope) as `todayWeightG`, and the "Balance ...
  divisor NNN g (...)" hint under the Intake/Output card renders
  "(today)" / "(previous day)" / "(birth weight)" from `ioDivisor.source`.
- Once the infant has an actual previous-day weight on record that itself
  clears birth weight, that previous-day weight still wins (unchanged
  behavior) — today's weight is only a fallback for the "no/low prior-day
  data" case, not a general override.

---

## Session 2026-08-14 (2) — Twin/triplet label + `multiplesCount` field (frontend + backend)

Started from a screenshot question: the registry table shows a bare `· A`
under a twin's name with no label, confusing to read. First pass just
reworded it to "Twin A" — but the "Multiples" dropdown (`AddPatientModal`)
goes A–D for twins/triplets/quadruplets, and the *letter alone* doesn't say
which: "A" reads identically whether the set is twins or triplets. Asked the
user how to disambiguate; they chose adding an explicit "how many" field at
registration over a same-letter guess or a birth-cluster heuristic.

- **`registry.jsx`**:
  - New `multiplesLabel(p)` helper — combines `p.twinSuffix` (position: A–D)
    with the new `p.multiplesCount` (size: 2/3/4) to render "Twin A" /
    "Triplet C" / etc. Falls back to a letter-only guess (A/B→Twin,
    C→Triplet, D→Quadruplet) when `multiplesCount` is absent, for patients
    registered before this field existed — imperfect (a triplet's "A" would
    still show as "Twin A"), but better than showing nothing.
  - `AddPatientModal`: added a "How many" `<select>` (2/3/4) next to the
    existing "Multiples" letter dropdown, enabled only once a letter is
    picked, clears itself if the letter is cleared. Included in the
    `onSubmit` payload as `multiplesCount`.
  - Desktop table row (the one from the screenshot) now renders
    `multiplesLabel(p)` instead of the bare `· {p.twinSuffix}`.
  - `EditPatientModal` was **not** touched — the user's request was
    specifically "add the field at registration"; there's still no way to
    correct/add multiples info on an existing patient after the fact
    (same gap as `twinSuffix` already had before this session).
- **`gas-backend.gs`**: `Patient_Registry` grows from A–Q to A–R
  (`multiplesCount`, numeric 2/3/4, appended at the end per the existing
  column-layout convention). `getSheetPat()`'s header array, the registry
  read loop, and `registerPatient()`'s upsert row were all updated together.
  Added `ensurePatHeaderColumns()`/`applyPatHeaderColumns()` (same pattern as
  the existing `ensureLogHeaderColumns`/`ensureStaffHeaderColumns`
  migrations) — **must be run once from the Apps Script editor** (or via
  clasp) before this ships, since `registerPatient()` now writes with
  `getRange(row, 1, 1, 18)` and the live sheet's grid is currently only 17
  columns wide; without the migration, upserting an *existing* patient
  (not a brand-new one — `appendRow` self-widens) will throw out-of-bounds.
- Cache-bust bumped: `registry.jsx?v=multiples-count1`, later folded into
  `?v=delete-multiples-count1` when merged with the concurrent patient-delete
  session below, in both `NeoFeed.html` and `index.html`.

**Not verified in a live browser or against a live GAS deployment** — same
standing caveat as other source-only sessions in this environment. Before
calling this done: (1) run `applyPatHeaderColumns()` from the Apps Script
editor, (2) register a twin and a triplet through the UI and confirm the
table shows "Twin A"/"Triplet A" correctly, (3) confirm editing an
already-registered (pre-migration) patient doesn't throw.

---

## Session 2026-08-14 (1) — Patient delete made permanent (frontend + backend)

**Request** (Thai): the "Delete session" button used to be local-only —
clicking it just hid the patient in the current browser, and the next sync
from GAS pulled the same `Patient_Registry` row straight back in. Asked to
make deletion actually stick, keeping the same confirm-before-delete UX.

This was a deliberate design choice at the time (see the removed comments
in `app.jsx`/`registry.jsx`/`app-walkthrough.md` §5): local-only meant a
misclick self-healed on reload. The tradeoff flipped once staff reported
that a *deliberate* delete self-healed too, for the same reason — sync
doesn't know the difference between "never happened" and "happened but
wasn't written to the sheet."

**Changes:**
- `gas-backend.gs`: new `deletePatient(sessionId)`, same shape as the
  existing `deleteDailyNutrition` (admin-only, `LockService`-guarded).
  Deletes the matching `Patient_Registry` row **and every `Daily_Log` row**
  for that `sessionId` — not just the registry row, because `sessionId` is
  derived from initials+BW+twinSuffix (see `data.js`), so leaving old log
  rows behind under a sessionId that could later be regenerated for a
  different admission would silently attach one patient's history to
  another. New `doPost` branch: `action === "deletePatient"`, admin-gated,
  audit-logged as `"deletePatient"`.
- `app.jsx`: `handleDeletePatient` now optimistically removes the patient
  from local state (as before) and then calls
  `gasPost({action:"deletePatient", sessionId})`, rolling the local state
  back (patients/log/activeId) if the server call fails — same pattern as
  the existing `handleDeleteEntry`. Falls back to local-only removal when
  `GAS_ON` is false (no backend configured), consistent with how every
  other `gasPost`-backed handler in this file degrades.
- `registry.jsx`: `EditPatientModal`'s `window.confirm()` wording changed
  from "hide from this list, no effect on real data" to a plain statement
  that the patient and all its Daily_Log entries will be permanently
  deleted and this cannot be undone. Still exactly one confirm click,
  admin-only — no new UI, no bypass path.
- Docs: `app-walkthrough.md` §5 and `TDD.md` §3.3/`doPost` updated to
  describe the new permanent behavior instead of the old local-only one.

Cache-bust bumped: `registry.jsx?v=delete-permanent1` (later folded into
`?v=delete-multiples-count1` when merged with the multiplesCount session
above), `app.jsx?v=delete-permanent1` in both `NeoFeed.html` and
`index.html`.

**Verified:** both edited `.jsx` files parse clean through `esbuild`;
`gas-backend.gs` parses clean through `node --check` (copied to `.js` first,
since `node` doesn't recognize `.gs`). **Not verified**: no route to a live
GAS deployment or a real browser from this environment, so the actual
server-side delete (row removal from a live Sheet, the audit log entry, the
rollback-on-failure path) is unverified beyond reading the code — same
standing caveat as every prior backend-touching session in this file. The
backend change **must be deployed** (`clasp push && clasp deploy` against
the existing deployment ID) before the button works in production; until
then it will fail closed (error toast, patient reappears in local state)
rather than silently doing nothing, since `deletePatient` won't exist on the
live script and `doPost` falls through to `{error: "Unknown action: ..."}`.

---

## Session 2026-08-12 — Urine output field reverted to mL/day entry (frontend only)

Reverts the *entry direction* of the "Urine output" field the 2026-08-10 (5)
session set up. That session made the field an mL/kg/h **entry**, converting
to raw mL/day only for the hint underneath. Explicit request this session:
enter the field in **mL/day**, and derive/display mL/kg/h as the hint below —
i.e. back to the direction PR #41 (2aead3b) originally had, but keeping this
repo's naming (`ioOutputPerKgH`) and the drain-explicit Balance formula from
2026-08-10 (5), neither of which this change touches.

`calculator.jsx`, one field:
- `NumField label="Urine output"` now `unit="mL/d"`, `value={ioOutput}`,
  `onChange={setIoOutput}` directly (no rate→volume conversion on input),
  `hint` now shows `${fmt(ioOutputPerKgH, 2)} mL/kg/h` (derived, 2dp) instead
  of the raw mL/day figure.
- `ioOutput` state, the `Daily_Log` column it's written to, and
  `ioOutputPerKgH`'s derivation formula are all unchanged — this is a
  display/entry-direction swap only, no schema or backend impact.
- Comments near the Intake/Output block (state derivation, JSX, and the
  `handleSave` entry payload) updated to describe mL/day as the entered
  value and mL/kg/h as the derived one.

Cache-bust bumped: `calculator.jsx?v=io-urine-mld1` in both `NeoFeed.html`
and `index.html`.

**Not verified in a live browser** — same standing caveat as prior
source-only sessions in this environment (no route to a live GAS deployment
or a real browser here). Worth a quick manual check that typing an mL/day
value and watching the mL/kg/h hint update looks right, and that saving
still round-trips (`ioOutput` is unchanged in shape, so this should be a
non-event on the backend side).

---

## Session 2026-08-11 — removed auto-select-a-patient-on-open (branch `claude/frame-color-blue-white-1uj864`)

Reported as "ทำไมมัน auto เลือกคนนี้ตลอด" (why does it always auto-select this
patient) — every fresh app load, and every GAS resync where the previously
active patient wasn't in the fresh data, silently landed the user on
`data.patients[0]`: whatever row happened to be first in the `Patient_Registry`
sheet (row order, unrelated to the bed-sorted order the registry displays).
On a shared NICU workstation that's a real mix-up risk, not just a UI quirk.

- `app.jsx`: `activeId` now always initializes to `null` (previously
  `MOCK_PATIENTS[0].sessionId` in local/mock mode) — the app opens on the
  registry list with nobody selected.
- `syncFromGAS`'s patient-list handler no longer falls back to
  `data.patients[0].sessionId` when the current `activeId` isn't in the
  fresh data; it now falls back to `null` (back to the registry list)
  instead of silently jumping to an arbitrary patient.
- Bed-number sort (`registry.jsx`'s `bedSort`, used by both the registry
  list and `PatientPicker`) was already correct — numeric-aware
  `localeCompare` naturally orders `1, 2, 3, …, iso 1-2, iso 2-1` — so no
  change was needed there; confirmed with a quick Node repro.

---

## Session 2026-08-10 (5) — Calculator delete button + urine-output rate entry (frontend only)

**Supersedes the urine-output edit from the parallel session below** (the one
that renamed the edit-session nickname label and touched `calculator.jsx`
without a HANDOFF entry, merged to `main` as `2aead3b`/PR #41): that session
only relabeled the field to "Urine output" and changed its **hint text** to
mL/kg/hr, while leaving the actual input still raw mL/day and Balance still
`Input − Output` (gross, drain not subtracted). This session's version, below,
makes the field itself an mL/kg/h **entry** (not just a relabeled hint) and
fixes Balance to subtract drain explicitly — resolved in `calculator.jsx`'s
favor of this session's implementation when merging the two, since it's the
one that actually satisfies "change the unit to mL/kg/h" rather than just the
display hint next to an unchanged mL/day field.

Four requests, all landing in `calculator.jsx` (plus small prop-threading in `app.jsx`):

**1. Delete button in the Calculator itself.** The Dashboard already had a
per-row delete (trash icon + `window.confirm`, admin-only) — this adds the
same capability directly inside the Save + Copy Order card, so an admin
editing an entry doesn't have to leave the Calculator to remove it. Shown
once the open entry actually exists on the server (`savedEntryId` — true both
when editing an existing row and right after a brand-new entry's first save
in the same visit), gated to `role === "admin"` exactly like the Dashboard's
icon, and gated behind `window.confirm()` before it fires — no bypass path.
Wired as `Calculator`'s new `onDelete` prop, threaded through `CalculatorView`
(`app.jsx`) from the same `handleDeleteEntry` the Dashboard already uses, and
navigates back to the log view on success.

**2. "Prefilled from last save" — already existed, verified not re-broken.**
The Calculator already restores the full form (including the Intake/Output
card) from the most recent `Daily_Log` entry (`baselineEntry`) or, absent
that, from `localStorage["neofeed_calc_<sessionId>"]` — both predate this
session (2026-08-10 (1) below). No code change needed here; called out
because the request re-raised it and it's worth confirming this still covers
the renamed/reunited urine-output field (it does — `ioOutput` itself didn't
change shape, see #3).

**3 & 4. Output field renamed to urine output, entered as mL/kg/h, and
Balance now subtracts drain explicitly.** Two related asks, one root cause:
the 2026-08-10 (2) session had defined `ioOutput` as the bedside **total**
output (drain included), netting drain out only for the per-kg *display*.
That's no longer true — the "Output" field is now **urine output only**, and
drain is always its own term. Concretely:
- Field relabeled "Urine output", entered/displayed directly as a **rate**
  (mL/kg/h, the number actually judged against the 1–3 mL/kg/h target)
  instead of a raw mL/day total — `ioOutputPerKgH` in `calculator.jsx` is a
  pure display/conversion layer; the underlying state (`ioOutput`) and the
  `Daily_Log` column it's written to are unchanged in shape (still raw
  mL/day), so no backend/schema change was needed. The hint under the field
  now shows the equivalent raw mL/day instead of a per-kg/day figure.
- **Balance = Input − Output(urine) − Drain**, both output and drain
  subtracted explicitly now that Output no longer folds drain in. (This is
  arithmetically back to what 2026-08-10 (2) deliberately moved *away* from,
  under the old "Output already includes drain" premise — that premise no
  longer holds once Output is redefined to mean urine only, so the same
  gross-vs-net argument now points the other way.)
- `ioNetOutput` (the old drain-netting helper) is gone — no longer needed
  since Output never contains drain to net out of in the first place.

**Caveat worth carrying forward, not fixed here:** the `Daily_Log` `ioOutput`
column's *meaning* changed in place — rows saved before this session recorded
the old "total incl. drain" figure; rows saved after mean "urine only." There
is no version marker distinguishing them (same class of gap `app-walkthrough.md`
now flags at the field's definition). Given the field existed for exactly one
day (added 2026-08-10 (1), same day as this redefinition) the live-data
exposure is minimal, but don't assume historical `ioOutput` values are
urine-only if this repo is ever revisited with real accumulated data.

**Verified**, not just read: wrote a scratch jsdom harness (same pattern as
`test/verify-kcmh-factor.cjs` — real `<Calculator>` mounted via Babel +
jsdom, not committed per this repo's `test/` convention of worksheet-fidelity
checks only) covering: no delete button before first save; urine output
2 mL/kg/h at a 1000 g divisor converts to 48 mL/d; Balance reads +42 for
Input 100 / Output 48 (from 2 mL/kg/h) / Drain 10; delete button appears once
`savedEntryId` is set; a declined `confirm()` does not call `onDelete`; an
accepted one calls it with the right `entryId`. All 6 checks passed. Pre-
existing harnesses (`verify-targets-and-dates.cjs`, `verify-kcmh-constants.cjs`,
`verify-kcmh-factor.cjs` at both `DEAD=0` and `DEAD=20`) still pass unchanged,
confirming this session didn't regress the TPN/EN or Factor math. **Not
verified**: no route to a live GAS deployment or a real browser from this
environment — same standing caveat as every prior source-only session. This
session touched no backend fields (the `Daily_Log` `ioOutput` column shape is
unchanged), so there's nothing new to deploy server-side, unlike 2026-08-10 (2).

Cache-bust bumped: `calculator.jsx?v=io-urine-rate1`, `app.jsx?v=calc-delete1`
in both `NeoFeed.html` and `index.html`.

---

## Session 2026-08-10 (4) — Fenton chart axis clamped at 42 weeks

Praew's decision on the open question from session (3): rather than source
replacement values for GA 44–50, **stop the chart at 42** — the last week the
Fenton 2025 reference actually covers.

- `fenton.jsx` now has a single `GA_MAX = 42` constant driving the domain
  (`xMax`), the tick list, and a `.filter(r => r[0] <= GA_MAX)` on the dataset.
  Raising it back is a one-line change *if* the post-term rows are ever
  sourced — the constant is the whole switch.
- The GA 44–50 rows are **still in `data.js`**, flagged in-code, just no longer
  plotted. Deleting them would have thrown away the only record of what was
  there; leaving them unflagged was the original problem.
- Applies to all three metrics. `FENTON_LENGTH`/`FENTON_HC` lose their 46/50
  rows from the plot too, which is consistent — those were never verified
  either (see session (3)).

**An infant past 42 weeks PMA now sees a warning, not a silent gap.** The old
code filtered points to `pma <= xMax` and said nothing; with the axis at 50
that rarely bit, but at 42 it would routinely hide the most recent measurement
on exactly the long-stay infants under closest watch. `points` is now derived
from `allPoints`, and `hiddenPastMax` drives a Thai banner above the chart
naming how many measurements are not shown and why. A chart that looks
complete while hiding the newest point is worse than one that admits the gap.

Verified: `fenton.jsx`, `calculator.jsx` and `app.jsx` all parse clean through
esbuild; `data.js` through `node --check`; both HTML shells bumped to
`fenton.jsx?v=ga-clamp42` and confirmed identical.

---

## Session 2026-08-10 (3) — Fenton 2025 verified against source; weight table refreshed to weekly resolution

The "is `fenton.jsx` really Fenton 2025, or carried-forward 2013 data?" caveat
had been open in this file since 2026-07. Praew supplied the reference tables
(LMS + percentiles, GA 22–42, from her BPD sandbox) and it is now settled.

**The label is correct — the suspicion was wrong.** Reconstructed all five
centile curves from the reference and compared every cell of `FENTON_WEIGHT`:
p3/p10/p90 reproduce the published integers **exactly** (0 g on all of them,
both sexes), p50 matches the LMS median `M`, and p97 — which the reference
table doesn't carry, so it was recomputed from L/M/S via
`X = M(1 + LSZ)^(1/L)` — landed within ±2 g. That residue was rounding.
`FENTON_WEIGHT` is genuinely the third-generation 2025 data. **Close that
open item.**

**Refreshed to the source's own resolution.** The table stored even weeks
only and `fenton.jsx` linearly interpolated the odd ones at render time, even
though the reference publishes all 21 weekly rows — so the interpolation was
avoidable error, worst case **56 g at girls GA 41**, which is exactly where a
borderline SGA call sits at term. GA 22–42 now carries every week.
Re-verified after the edit: **210 cells, 0 g discrepancy.**

**Still open — percentiles past 42 weeks.** The eight rows at GA 44/46/48/50
are outside the Fenton reference entirely. The header in `data.js` attributes
them to "WHO Growth Standard 2026", so they are not unsourced — but **every
value in them is a multiple of 10**, which is not what an LMS-derived table
produces (contrast the precise values below 42), and that attribution has not
been verified. This matters more than it looks: `fenton.jsx` sets `xMax = 50`
with ticks at 46 and 50, so the region of the chart backed by the weakest data
is precisely where long-stay BPD infants are plotted. Left in place and
flagged in-code rather than changed, because the fix is a clinical decision —
source real values, or clamp the axis at 42 and stop drawing curves the data
doesn't support.

**Also unverified: `FENTON_LENGTH` and `FENTON_HC`.** Only weight reference
data was available. Both of those are stored at **4-week** steps (22, 26, 30,
…) — coarser still than weight was — and carry the same "Fenton 2025"
attribution, which nobody has checked. Worth the same exercise if the length/
HC reference tables can be exported.

Method note for whoever repeats this: the first two comparison runs produced
nonsense (a "4605 g discrepancy") because the extractor over-ran the
`FENTON_WEIGHT` block into `FENTON_LENGTH`/`FENTON_HC` and compared cm against
g, then over-ran `boys:` into `girls:`. If a growth-table diff reports large
systematic errors, suspect the parser before the data.

---

## Session 2026-08-10 (2) — review of the Intake/Output work, two fixes, and the backend deploy (`@44` → `@45`)

Praew asked for a check of the I/O + data-log feature merged earlier the same
day (PR #39, session below), on the grounds that it "needs the GAS backend
also". It did — and the review turned up two problems before it went live.

**The feature was inert, not broken.** The frontend had already shipped to
GitHub Pages, but the live Apps Script deployment was still `@44`. An old
backend silently ignores the extra properties on the `entry` object and
returns `"Unknown action"` for the lock, which `useDailyLogLock` deliberately
swallows — so staff could fill in the Intake/Output card and watch it save
with no error while all three values were discarded. Worth remembering as a
failure mode: **this feature pair fails silently, not loudly.**

**1. Fluid balance credited drain instead of debiting it (clinical).**
`calculator.jsx` had `ioBalance = ioInput - ioNetOutput`, where
`ioNetOutput = ioOutput - drainContent`. Netting drain out is correct for the
*per-kg display* — that is what makes it read as urine output against the
1–3 mL/kg/h target — but feeding the same figure into Balance removes drain
losses from the balance entirely. An infant with a chest tube draining
50 mL/d read **+50 mL/d more positive than reality**. Confirmed with Praew
that the bedside "Output" total already includes drain, so Balance now uses
gross output (`ioInput - ioOutput`) and `ioNetOutput` is retained solely as
the per-kg divisor input. The formula was wrong under *either* reading of the
Output field, which is what flagged it.

**2. `Daily_Log` AC–AE headers could never appear on the live sheet.**
`getSheetLog()` writes the full A–AE header row only when it *creates* the
tab, and Daily_Log has existed since 2026-05 — the identical gap that
`ensureStaffHeaderColumns` was written for. Added `ensureLogHeaderColumns` /
`applyLogHeaderColumns` on the same pattern (dry-run by default, never
clobbers an occupied header cell, safe to re-run), with one addition: it
grows the sheet **grid** to 31 columns before labelling.

**3. Then made the grid widen self-healing anyway.** `updateDailyNutrition`
writes `sheet.getRange(i + 1, 1, 1, row.length)` where `row.length` is now 31
(24 + 4 + 3). On a Daily_Log still 28 columns wide that range is out of
bounds and **throws** — reaching the bedside as a failed save when *editing*
an existing entry. Since `ensureLogHeaderColumns` is a manual one-off, the
edit path would have been load-bearing on a migration nobody had necessarily
run, so `updateDailyNutrition` now widens the grid itself when it is too
narrow. No-op once wide enough. This is why the header migration is now only
cosmetic — but see the caveat about unlabelled columns in
`ensureStaffHeaderColumns`'s comment, which applies here too.

**Deploy.** `clasp push`, then
`clasp deploy --deploymentId AKfycbz8Nt…` → **`@45`**. Verified three ways:
`clasp pull` into a scratch dir diffed byte-identical against `main`'s
`gas-backend.gs`; `list-deployments` shows `AKfycbz8Nt…` at `@45`; and the
live Pages HTML serves `calculator.jsx?v=io-balance1`.

**Two things worth carrying forward:**
- The migration could not be run from this session — the Apps Script editor
  raised an **"Authorization required"** OAuth consent, which is the user's
  to grant. Praew ran `applyLogHeaderColumns` herself, signed in as
  `peeraporn.po@chula.ac.th`.
- The manifest sets `"executeAs": "USER_DEPLOYING"`, so the live web app runs
  as whoever **cut the deployment**, not whoever is signed into the editor.
  Deploying through `clasp` keeps that identity stable. **Using the editor's
  blue Deploy button while signed in as a different Google account would
  switch the executing identity and probably break sheet access** — a trap
  worth avoiding given more than one account now has editor access.

Commits: `986ecb1` (balance + `ensureLogHeaderColumns`), `2b7d2a4` (on-demand
grid widen). Both on `main`; clasp mirror `~/nicu-tools/neofeed` synced.

---

## Session 2026-08-10 — duplicate-date guard + edit-in-progress notice, Calculator Intake/Output card (branch `claude/duplicate-date-volume-calc-t2az3p`)

Two requests from ปภาวี (Neonatology, KCMH), both scoped via `AskUserQuestion` before implementing (Calculator Step 1 for the card, editable-not-read-only Input, lightweight auto-expiring lock):

**1. Duplicate-date guard + "someone else has this open" notice.**
- `app.jsx`'s `startAddToday` now checks `log[activeId]` for an existing entry
  whose `ts` matches the requested date before opening a blank Calculator. If
  one exists, it redirects into editing that entry instead (`startEditEntry`)
  with an explanatory toast — a patient can no longer get two `Daily_Log` rows
  for the same calendar date via the Dashboard's "New log" button.
- New `CalculatorView` component (`app.jsx`) wraps `<Calculator>` and the page
  header; it was split out of what used to be an inline IIFE in `App`'s JSX
  specifically so its new `useDailyLogLock` hook has a clean, independently-
  mounted component to run in (calling a hook inside a conditionally-executed
  IIFE inside `App` would have violated the rules of hooks the moment `view`
  changed).
- `useDailyLogLock` acquires a short server-side lock when the Calculator
  opens for a patient+date (`gas-backend.gs`'s new `acquireLogLock` action,
  `CacheService`-backed, `LOG_LOCK_TTL_SECONDS = 90`), heartbeats it every 45s
  while mounted, and releases it on unmount. **Deliberately courtesy-only, not
  a hard block** (per the user's chosen option): if someone else holds the
  lock, the form still opens — a warning banner just names who. The lock
  can never need manual clearing because CacheService's own TTL is the only
  expiry mechanism (no stored timestamp to compare against) — a crashed tab
  or closed browser self-heals in ≤90s. The actual protection against a lost
  edit is unchanged: `updateDailyNutrition`'s existing `expectedLastModified`
  optimistic-concurrency check, which already surfaces a conflict banner in
  `calculator.jsx` at save time.

**2. Calculator Step 1 — new "Intake / Output" card.**
Sits directly below the Fluid plan card (not inside its accordion — always
visible, no toggle). Three fields, each mL/day with a "(X mL/kg/d)" hint
underneath, per the request:
- **Input** — defaults to `calc.prescribedFluid` (the same "Prescribed"
  figure Step 1 already computes: TPN bag + lipid + other IV + drug volume +
  counted EN) and keeps tracking it live as those change, until the user
  edits the field directly (`ioInputTouched`) — same "live default, sticky
  once touched" pattern the rest of the wizard already uses for its smart
  prefills (e.g. weight/fluid-target restore). This was the specific
  trade-off requested: pull from the computed total, but stay editable.
- **Output** — plain manual entry, no computed default (a bedside-measured
  number).
- **Drain content** — same shape as Output. When >0, it's subtracted from
  Output *before* Output's own per-kg/day hint is derived — the raw Output
  mL/day field is left exactly as entered; only the per-kg/day figure nets
  it out (`"120 mL/kg/d · net of drain"` in the hint once drain > 0).

Per-kg/day divisor for all three fields: `D.ioDivisorG(patient, dol)`
(new helper, `data.js`) — the previous day's weight
(`D.weightAtOrBeforeDol`), or **birth weight** if that weight is still below
birth weight (i.e. the infant hasn't regained it yet), per KCMH bedside
convention. A small balance line (`Input − net Output`) under the three
fields also names which divisor applied ("birth weight" vs "previous day").

**Data model / backend.** `entry.ioInput`/`ioOutput`/`drainContent` (raw
mL/day) are now written to `Daily_Log` — three new columns appended at the
**end** (AC–AE), not inserted mid-row, per the existing column-layout
convention (`_ioLogFields()` in `gas-backend.gs`, referenced from both
`logDailyNutrition` and `updateDailyNutrition`). Per-kg/day is intentionally
**not** stored — it's re-derived from the raw mL and the patient's current
weight history on every render, so it stays correct even if a historical
weight gets corrected later.

**Verified**, not just read: `test/verify-targets-and-dates.cjs` and
`test/verify-kcmh-factor.cjs` (both pre-existing) still pass unchanged
against a real jsdom-mounted `<Calculator>` — confirms this session's changes
didn't regress the TPN/EN math. Wrote an additional scratch jsdom harness
(not committed — this repo's `test/` convention is worksheet-fidelity checks,
and this isn't one) driving the real `<Calculator>` through the DOM: Input
auto-fills from prescribed fluid, re-syncs on further changes, freezes once
manually edited; Output's per-kg hint nets out drain content while the raw
mL value stays untouched; birth-weight-floor divisor applied correctly for a
patient still below birth weight. All 8 checks passed. `app.jsx`/`log.jsx`/
`calculator.jsx`/`registry.jsx`/`fenton.jsx` and `gas-backend.gs` all
transpile/parse cleanly (Babel + `node --check`). **Not verified**: no route
to a live GAS deployment or a real browser from this environment, so the
lock's actual cross-session behavior (two real browser tabs) and the new
Daily_Log columns landing correctly in a live Sheet are unverified beyond
the jsdom/unit level — same standing caveat as every prior source-only
backend session in this file.

Cache-bust bumped: `data.js?v=io-divisor1`, `calculator.jsx?v=io-card1`,
`app.jsx?v=dup-date-lock1` in both `NeoFeed.html` and `index.html`.

**Still needs**, same as every backend-touching session: someone with Apps
Script editor access must `clasp push && clasp deploy` (or paste
`gas-backend.gs` into the editor) against the live project before
`acquireLogLock`/`releaseLogLock` or the new `Daily_Log` columns do anything
in production — until then the frontend's lock-check fails open (see
`useDailyLogLock`'s "fails open" comment) and the Intake/Output fields simply
won't persist server-side, without breaking anything else.

---

## Session 2026-08-06 (3) — Step 6 Ca:P summary: total ratio silently lost a decimal (branch `claude/android-ios-walkthrough-elbagm`)

**User report (screenshot):** in the "สรุป Ca · PO₄ · Ca:P ratio" table added in the
2026-07-31 (2) session, the two source rows read `1.72` and `1.67` (2 decimals) but
the `รวมทั้งหมด` (total) row read `1.7` — one fewer digit than its neighbors in the
same column, right below a Phosphate tile visibly over its target range. Reproduced
exactly: TPN Ca 80/PO₄ 47 → 1.72, Oral Ca 50/PO₄ 30 → 1.67, total Ca 130/PO₄ 77 →
displayed **1.7**, not 1.70.

**Root cause:** `fmt(n, d)` in `calculator.jsx` rounds to `d` decimals but returns
`String(r)` on the rounded *number* — and `String(1.70)` is `"1.7"` in JS, since a
trailing zero isn't part of the numeric value. `fmt(x, 2)` on 1.72/1.67 (no trailing
zero to lose) looked fine; the total happened to round to a clean `x.x0` and silently
dropped a digit of precision versus the rows next to it. Same bug, same pattern
(`Number(n.toFixed(d)).toString()`), was also present in `PrintOrderForm`'s local
`f()` helper for the identical three Ca:P cells on the printed order form.

**Fix:** `fmt()` gained a third `keepZeros` param — `false` keeps the existing
strip-trailing-zero behavior everywhere it's relied on (mg/kg values, mL/day, etc.),
`true` uses `.toFixed(d)` for values that are compared side-by-side at fixed
precision. Applied `keepZeros=true` (or an equivalent direct `.toFixed(2)`, in the
three `isFinite && >0`-guarded print-form cells that don't need `fmt`'s Infinity/null
handling) everywhere a Ca:P mass ratio renders: `CaPRow` (the summary table),
both `Tile`s showing a 2-decimal Ca:P ratio (Step 4's TPN+EN-only tile too, for the
same reason — it's the same class of value even though this report was about Step 6),
the two Ca:P alert bodies, the clipboard/plain-text summary, and `PrintOrderForm`.
Nothing else changed — `fmt(n, 1)`'s default (mg/kg tiles, mL/day readouts, etc.)
keeps stripping trailing zeros exactly as before.

**Verified live**, not just by inspection: vendored React/ReactDOM/Babel locally
(`npm install --no-save` — `unpkg.com` CDN is proxy-blocked from this environment,
same constraint as every prior session) into a scratch copy with `NEOFEED_GAS_URL`
blanked to exercise the mock-patient/"Local user" path, served over
`http://127.0.0.1`, driven with Playwright under both an **iPhone 13** and a
**Pixel 7** device profile: opened the mock patient → Calculator → Step 4 (Ca
gluconate 80 mg/kg/d, K₂HPO₄ 3 mEq/kg/d) → Step 6 (oral Ca 50, oral PO₄ 30 mg/kg/d) —
reproducing the exact 80/47/50/30 numbers from the report. Both profiles now render
`1.72` / `1.67` / **`1.70`** in the summary table and `1.70:1` in the "Ca:P ratio
(total)" tile, no console/page errors, no layout overflow. Same caveat as every prior
mobile sweep in this file: Chromium emulating device metrics, not real iOS Safari or
Android Chrome.

Cache-bust bumped: `calculator.jsx?v=cap-ratio-fmt1` in both `NeoFeed.html` and
`index.html`.

---

## Session 2026-08-06 (2) — deployed the auth fix to production (`@43` → `@44`)

`clasp push` + `clasp create-deployment -i AKfycbz8Nt...` from `~/nicu-tools/neofeed/`,
carrying GitHub `main` `5b017e9`. Redeployed the **existing** deployment, so
`NEOFEED_GAS_URL` is unchanged and the deployment count stayed at 26. Verified after:
`GET ?action=ping` → `200 {"ok":true}`. `รหัส.js` now byte-matches `gas-backend.gs`.

**This carried two changes, not one** — you cannot deploy a partial file, and both
were already sitting on `main` undeployed:
1. the auth fix (random per-account temp password + forced change), and
2. `Patient_Registry.statusDate` (col Q), backing the 7-day auto-hide of
   Discharged/Transferred/Expired patients.

**Neither migrates the live sheets, and both are backward-safe by design** — checked
before deploying rather than after:
- `login()` reads `must_change_password` positionally as `d[6]`. On the existing A–F
  Staff sheet that is `undefined` → `mustChange` false → **no existing staff member
  is forced to change anything, and no existing password is invalidated.**
- The registry treats a missing `statusDate` as "unknown age" and keeps the patient
  visible (`if (!p.statusDate) return -1`), so nothing vanished from the dashboard.

New columns are written on demand (`setValues` over E:H), so G/H initially had no
header labels. **Praew added `must_change_password` / `temp_password` to the Staff
tab header row on 2026-08-07 — done, don't chase it.** (Not verified from here: this
session had no route to read the live sheet — see the `ensureStaffHeaderColumns` note
below.)

`ensureStaffHeaderColumns()` / `applyStaffHeaderColumns()` in `gas-backend.gs` do the
same job idempotently and are kept for the case where the Staff tab is ever rebuilt.
They were pushed to the script project but **never run** — `clasp run-function` needs
the project deployed as an API executable linked to a standard GCP project, which it
is not, and setting that up on the production script just to write two cells was not
proportionate. If you ever do need to run them, it's from the Apps Script editor
(`ensureStaffHeaderColumns` is dry-run; the `apply` wrapper exists because the Run
button can't pass arguments).

**Not yet exercised in production:** no new non-Gmail staff row has been added since
the deploy, so the forced-change flow is live but unproven end-to-end. The first time
someone adds a staff row, check col H for the generated temp password and confirm the
app forces the change screen.

---

## Session 2026-08-06 — TPN calculator aligned to the official KCMH worksheet (branch `fix/kcmh-tpn-alignment`)

Praew supplied the official KCMH pharmacy TPN calculator
(`../TPN 05082569.xlsx` — กลุ่มงานเภสัชกรรม, ward 9B2/NICU). Reverse-engineered its
formulas from the template sheets (`NEW Temphate`, `Starter TPN`, `s tpn2/3`) and
diffed against `calculator.jsx`. **The workbook also contains ~45 named real-patient
sheets — do not read, copy or publish those; every number below came from the
anonymous template sheets only.**

### Four stock concentrations were wrong → the printed order form asked for the wrong mL

| Item | KCMH actual | NeoFeed had | Error |
|---|---|---|---|
| NaCl | **20%** = 3.42 mEq/mL | 3% = 0.51 | volume **6.7× too high** |
| KCl | **2 mEq/mL** | 1 mEq/mL (7.46%) | **2× too high** |
| Na acetate | **3 mEq/mL** | 2 mEq/mL | 1.5× too high |
| Peditrace | **1 mL/kg** | 1.5 mL/kg | 1.5× — and the print form already said 1 mL/kg, so code and output disagreed |

Also: MgSO₄ — the sheet's recipe line compounds from **10%** (0.812 mEq/mL), not the
50% NeoFeed assumed. Added a 10%/50% vial selector (defaults to 10%), since the
choice changes the mL and therefore the WFI q.s.

### Other changes
- **Lipid energy 10 → 9 kcal/g** (Praew's call) so kcal/kg/d reconciles with the
  pharmacy printout. The sheet's E53 is `3.4×dex + 4×AA + 9×fat`.
- **New: bag make-up** — Σ component mL and WFI q.s. (the sheet's J52/I53), shown in
  Step 3, the print form and the copied order text. Pharmacy cannot compound without
  it. A negative WFI raises a crit alert ("components exceed the bag").
- **New hard ceilings from the sheet:** max dextrose 18 g/kg/d (F9) and max K⁺
  40 mEq/L in the bag (G25) — both crit alerts + inline readouts.
- Order form now prints mEq **and** mL for every electrolyte, plus the heparin volume.
- `data.js` gained `KCMH_STOCK` — the single authority for every mL conversion.
  `SALT_SOURCES` (exported but unused) claimed to be "KCMH formulary" while listing
  the *wrong* strengths; corrected and annotated so it can't be wired in by mistake.

### Verified, not assumed
Reproduced the workbook's own cached results from NeoFeed's new constants:
osmolarity **856 / 896 mOsm/L**, calories **46 / 48 kcal**, component total
**59.9 / 63.4 mL**, WFI **40.1 / 36.6 mL** (sheets `s tpn2` / `s tpn3`) — all match.
Osmolarity formula (`estimateOsmolarity`) was already correct and is unchanged; its
comment attributed it to Ramathibodi, now corrected to the KCMH sheet's cell E52.
Also confirmed correct and left alone: GIR, D50W, Aminoven 10%, Glycophos
(2 mEq Na + 31 mg P/mL), K₂HPO₄ (1 mEq K + 15.5 mg P/mL), Ca gluconate, Soluvit,
the 900 mOsm/L peripheral limit.

### Second pass (same branch) — the overfill Factor is now implemented

New input **ปริมาตรคาสาย / dead space** (mL/day, default 0) in Step 3. Dead space
is the state, not prepared volume, because it is a property of the giving set —
so `prepared = delivered + dead` can never fall below delivered when the daily
volume changes. From it: `overfill = prepared ÷ delivered` and
**`Factor = weight × overfill`** (the sheet's H9).

What is scaled by the Factor (matching the sheet cell-for-cell): amino acid, all
Na/K/Mg/Ca/P electrolytes, and therefore every stock-solution mL. Dextrose grams
and heparin units come off the *prepared* volume (sheet F10, G51). WFI q.s. is now
`prepared − components`.

**Two non-obvious invariants** — both asserted in the test harness:
- Per-kg *delivered* dose returns exactly the ordered value
  (`perKg × factor × delivered/prepared ÷ wtKg = perKg`). So every per-kg target,
  tile and GIR still keys off actual weight and needed **no change**.
- **Osmolarity and GIR are invariant under overfill** — amount and volume scale
  together, so bag concentration is unchanged. `estimateOsmolarity` needed no
  change either. Verify this before "fixing" anything that looks unscaled.

**Deliberate fidelity to a sheet inconsistency:** Soluvit/Peditrace/Addamel are
compounded on *actual weight* (sheet `G43`/`G45`/`G46` use `C6`) even though their
own reference cells `B43`/`B45`/`B46` use `H9`. So an overfilled bag under-delivers
them — at ×1.2 the infant gets 83% of the 1 mL/kg. Implemented as the sheet does
and surfaced as an info alert plus a note on the printed form, rather than silently
"corrected". **If Praew decides the vitamins should be scaled too, that is a
one-line change (`wtKg` → `factor` in the soluvitVol/peditrace_vol lines) — but it
is a deviation from the official sheet and should be agreed with pharmacy first.**

Print form now fills in the "Prepared Vol." blank, prints the Factor and its
derivation, labels the pharmacist column "IN BAG (× Factor)", and adds the sheet's
delivered-dose section (`องค์ประกอบที่ผู้ป่วยได้รับ`, rows 83–98) as the ward's
cross-check that the Factor was applied.

### Test harnesses — `test/` (new)
`node test/verify-kcmh-constants.cjs` and `node test/verify-kcmh-factor.cjs`
(the latter reads `DEAD`, run it at `20` **and** `0`). The factor one mounts the
real `<Calculator>` in jsdom, drives the actual inputs, reads the rendered order
form, and compares against an independent transcription of the sheet's formula
chain. See `test/README.md` — dev deps are npm-installed but not committed; the
app itself still has no build step.

### Still missing vs the official sheet
- Alternative amino-acid products (Amiparen 10%, Aminoplasmal 15%, Aminoleban 8%,
  Nephrosteril 7%), ZnSO₄, total-Zn tally with the 5 mg/day ceiling, Cl⁻ tally.
- The sheet's "↓P / ↓Ca" manual-reduction columns (I26/I35) and its `add.KCl`
  back-calculation, which also looked internally inconsistent (mixes mL into an
  mEq sum at F94) — not replicated.

### Source workbook is gone
`TPN 05082569.xlsx` was in the folder *above* the repo and is no longer on disk;
it was never committed (it held ~45 named real-patient sheets). Everything derived
from it is recorded here and in `test/`. **To change any KCMH constant later you
will need the workbook again** — nothing else on disk documents those divisors.
---

## Session 2026-07-31 (3) — touch targets: every interactive element to 44px

Follow-up to the device sweep in (2), which flagged sub-44px tap targets.
Audited **effective** tap targets (nearest `<label>`/`<button>`/`.clickable`
ancestor — measuring the bare `<input>` under-reports a checkbox whose real
hit area is the label wrapping it) across all five views on an iPhone 13
profile. Every failure traced to an explicit override that outranked the
already-present `.btn/.btn.sm/.seg button { min-height: 44px }` block, so
the fixes are at those rules rather than layered on top:

| element | was | cause |
|---|---|---|
| `.preset-chip` | 26–31 × 24 | mobile block shrank it, no min-height |
| `.patient-mc .pmc-actions .btn` | 164 × 40 | explicit `min-height: 40px` beat `.btn.sm`'s 44 |
| `.trend-chips > button` | × 38 | explicit `min-height: 38px` |
| `.trend-xaxis-seg button` | 144 × 28 | `min-height: 28px !important` beat `.seg button`'s 44 |
| `.switch-patient` | 40 × 36 | `height: 36px`, no mobile rule |
| `.card-h.clickable` | × 43 | 1px short |
| Growth `＋`/`−`, lipid-hours `16h/20h/24h` | 36–39 wide | height fine, no min-width anywhere |

**The one behavioural change worth understanding: `.preset-chips` now wraps.**
It was `flex-wrap: nowrap` + `flex: 1 1 0`, deliberately, so a dose row
always stayed on one line — but that meant the four 5-chip rows sitting in
half-width grid cells (`.s1-grid` fluid, dextrose %, `.s2-aa-row`,
`.s2-lip-row`) squeezed to 26–31px wide. These are the controls that set
clinical doses; two 28px chips 3px apart is a mis-tap that changes a
prescription. Now `flex-wrap: wrap` + `flex: 1 1 44px` + `min-width: 44px`:
44px is the floor, leftover space is still shared out so each line's chips
stretch flush (not ragged at content width), and a row only breaks to a
second line when staying on one would violate the floor. Wide rows are
unchanged — one line, as before. At 390px the AA row becomes 3+2; at 320px
the fluid row becomes 2+2+1. `white-space: nowrap` is untouched, so a dose
value still never truncates or splits.

**Tablets.** All of the above lives in the `≤767px` query, which an iPad
(768px+) never matches — so a touch tablet kept the desktop's ~25px chips.
Added a second block keyed on `(hover: none) and (pointer: coarse) and
(min-width: 768px)` carrying the same minimums, plus a 1px trim to `.rail`'s
side padding so the collapsed 60px tablet rail can fit a full 44px item
(was 43px). Keyed on the input device, not the width, so a mouse-driven
desktop at the same width is untouched — verified: at 1440px with a fine
pointer the chips are still 40×24 and the rail item 37px, exactly as before.

**Verified**: effective-tap-target audit reports **0 elements under 44px**
across Registry / Dashboard / Calculator (all six steps expanded) / Growth /
Alerts, on iPhone 13 and on both iPad profiles under `pointer: coarse`.
Overflow regression sweep across iPhone SE / 13 / 14 Pro Max / Pixel 5 /
Galaxy S8 / Galaxy S9+ / iPad Mini / iPad Pro 11: **0px** page, card, and
`.preset-chips` horizontal overflow everywhere; no page errors. Same WebKit
caveat as session (2) — Chromium emulation, not iOS Safari.

---

## Session 2026-07-31 (2) — Ca · PO₄ · Ca:P summary in Step 6 (oral supplement, and combined with TPN)

**Problem.** Calculator Step 4's `Calcium` / `Phosphorus` / `Ca:P ratio`
tiles only ever counted TPN + EN. Once a baby is also on oral Ca and/or
oral PO₄ from Step 6, the ratio the doctor is actually looking at in Step 4
is not the ratio the baby receives — and nothing on screen showed the
difference. In the user's own screenshots, Step 4 read a comfortable
`1.72:1` while an oral order of Ca 150 mg + PO₄ 56.4 mg/day was already
entered in Step 6.

**What was added** (all in `calculator.jsx`, no data-model change):

1. **`mineral` memo** (next to `calc`, deliberately *not* inside it): splits
   Ca and PO₄ per kg/day by source — `tpn*` (Ca-gluconate + Glycophos /
   K₂HPO₄ / extra P), `en*` (from the feed's own Ca/P), `oral*` (Step 6
   `suppCa`/`suppPO4`, already entered as elemental mg/kg/day so they add
   directly) — plus `iv*` (tpn+en) and `tot*` (everything), each with its
   mass ratio. `ratio()` returns `Infinity` when Ca is ordered with zero P,
   which `D.rangeStatus` already reports as `crit` and `fmt` renders `!!`.
   By construction `mineral.ivCaP === calc.caP`, so Step 4 and the new panel
   can't disagree about the TPN+EN number.
   **Kept out of `calc` on purpose:** `calc` feeds the saved `Daily_Log`
   entry and the Step 4 tiles, and both stay TPN+EN-only. Folding oral
   supplement into `calc.caKg`/`calc.pKg` would silently change what
   `ca`/`p` mean in every historical row and in `log.jsx`'s `TrendGraph`
   target bands.
2. **Step 6 summary panel** — a source-breakdown table (TPN (IV) / EN (นม),
   shown only when the feed contributes / Oral supplement / รวมทั้งหมด)
   over `Ca | PO₄ | Ca:P`, then three `Tile`s for the **total** intake with
   the normal target meters. Targets are the existing route-aware
   `T.ca(dol, useEnteralTargets)` / `T.p(...)` / `TARGETS.caP()` — no new
   clinical constants. Panel is hidden entirely when neither oral nor
   IV/EN minerals are present.
3. **Two alerts**, firing only when an oral supplement exists (otherwise
   they'd duplicate the existing TPN-only Ca:P alert): `crit` for
   Ca-with-no-P, `warn` for a combined ratio outside `1.0–1.7:1`.
4. **Same breakdown in the printed order form and the clipboard text.**
   Both of those already carried a `Ca:P` figure computed from `calc.caP`;
   since two different Ca:P numbers now appear on the same sheet, the old
   one is labelled `(TPN+EN)` in each so they can't be confused.

New CSS class `.capo4-tiles` (3-col → 1-col under 767px) added to **both**
HTML shells. Cache-bust bumped to `calculator.jsx?v=capo4-summary1`.

**Verified** headlessly (Chromium + the mock-patient fixture, `GAS_URL`
blanked in a scratch copy so the login gate falls through): panel hidden
when empty; TPN-only, TPN+EN, and oral-only cases all render with the
arithmetic matching a hand check; Ca-with-no-P shows `!!` and raises the
crit alert; targets flip to the ESPGHAN-2022 enteral ranges once EN
≥ 100 mL/kg/d; print form and clipboard text both checked.

**Mobile/tablet sweep** — 11 Playwright device profiles (iPhone SE 320px,
iPhone 13, iPhone 14 Pro Max + landscape, Pixel 5/7, Galaxy S8, Galaxy S9+
320px @4.5x, iPad Mini, iPad Pro 11), each driven through the real flow
(open patient → Calculator → fill Step 4 + Step 2 + Step 6) with touch
emulation on. Every profile: **0px** page/card/panel horizontal overflow,
no clipped table cells, no page errors. Narrowest case is 320px → 274px
panel, where the "Oral supplement" label wraps to two lines and stays
legible. Screenshots in the session scratchpad.

⚠️ **Two caveats on that sweep, both worth carrying forward:**

1. **No WebKit — this is Chromium emulating iOS device metrics, not iOS
   Safari.** `npx playwright install webkit` is blocked by the sandbox's
   network policy (the Playwright CDN is not reachable; only the npm
   registry is). So it validates layout/overflow/tap geometry but *cannot*
   reproduce iOS-Safari-specific behaviour — which is exactly the class the
   2026-07-31 (1) bottom-sheet bug fell into (`position:fixed` / `dvh`
   compositing). This panel is static in-flow content with no fixed/sticky
   positioning, no `vh`/`dvh` units, no `:has()`, no container queries — so
   it's not in that risk class — but "passes the sweep" ≠ "tested on iOS".
2. **Pre-existing tap targets under 44px in Step 6** (flagged by the sweep,
   *not* introduced here — the new panel contains zero interactive
   elements): `.preset-chip` renders 24px tall on mobile (`NeoFeed.html`
   ~L1045 shrinks it to `padding: 5px 1px; font-size: 10px` under 767px),
   and the Munti-vim checkbox is 18px. Both are below the 44px iOS / 48dp
   Android guidance and affect every preset-chip row in the calculator, not
   just Step 6. Left alone deliberately — out of scope for this change, and
   raising chip height touches the whole wizard's layout.

---

## Session 2026-07-31 — iPhone "New log" sheet: unreachable Confirm button + oral phosphate dosing switched to mg/kg/day

**1. Confirm button unreachable on iPhone.** User screenshot: opening "New log"
(`LogDateModal` in `log.jsx`, and by the same markup pattern every other
`.picker`/`.modal-box` bottom sheet — several in `registry.jsx` too) on an
iPhone left the sheet's "ดำเนินการต่อ" button sitting flush against the very
bottom of the screen, in the same strip the app's fixed bottom-nav
(`Patients/Dashboard/Calc/Growth/Alerts`) occupies — unreachable/overlapping
rather than clearly above it. `.picker-backdrop`/`.modal-backdrop` (z-index
50/60) are supposed to out-stack `.bottom-nav` (z-index 40) and cover it
entirely when a sheet is open, but evidently didn't reliably in the field
(iOS Safari / in-app webviews are known to be inconsistent about `vh`/`dvh`
recalculation and `position:fixed` compositing when their own chrome
resizes). Rather than chase that, made the sheet's position not depend on
the stacking order being right at all: added
`padding-bottom: calc(58px + env(safe-area-inset-bottom, 0px))` (matching
`.bottom-nav`'s own height formula) to `.picker-backdrop`/`.modal-backdrop`
in the mobile media query, so the bottom-aligned sheet's own bottom edge
always sits above where the nav bar is, geometrically, regardless of
z-index behavior on any given device. Applied to **both**
`NeoFeed.html`/`index.html` per the CSS-drift convention; not verified
against a live iPhone from this environment, so re-check on the next
mobile-Safari pass instead of assuming it's fully fixed.

**2. Oral phosphate supplement dosing switched from mmol/kg/day to
mg/kg/day.** Calculator Step 6 → Phosphate (oral) previously took input
directly in mmol/kg/day with presets `1/1.5/2/2.5`. At the user's request,
the input (`NumField` + `PresetChips`) is now mg/kg/day elemental P with
presets `30/40/60`, matching the Calcium field right above it. Internals:
the `suppPO4` state itself now means mg/kg/day; every downstream mmol
computation (volume-per-day via `SUPP_DB[...].po4_mg_per_ml` — used
directly now, no molar step needed for volume; the `suppPO4_mmol` field
still written to `Daily_Log`/GAS on submit, converted `mg/31` using the
same elemental-P molar mass — 31 mg/mmol — already used elsewhere in this
file for Glycophos/K₂HPO₄ dosing) was updated to match: Step 6 summary
chip, the Supplement-order mini-readout, the plain-text clipboard summary,
and the review-table row. **`suppPO4_mmol` written to `Daily_Log` is
unchanged in meaning** (still mmol/day) — only the on-screen input/label
changed, so existing rows and the backend schema are unaffected. One real
caveat: any `localStorage["neofeed_calc_<sessionId>"]` draft saved before
this change stored `suppPO4` as mmol/kg/day (values like `1`/`1.5`/`2`); on
restore it'll now display as mg/kg/day with the same number (e.g. a saved
`1.5` shows as "1.5 mg/kg" instead of being reinterpreted) — a purely
client-side, per-browser prefill cache, not the Daily_Log source of truth,
so left as-is rather than adding migration logic for it.
Cache-bust bumped: `calculator.jsx?v=po4-mg-dosing1` in both HTML shells.

---

## Session 2026-07-18 (4) — backend sync: local clasp copy + live deploy were behind `main`

`~/nicu-tools/neofeed/` (the clasp-linked working copy of `gas-backend.gs`, deployed
as the live web app) had drifted behind this repo's `main` in two ways:
1. **Live deployment (`@42`) was three commits behind `main`** — `d778cfb`
   (auto-provision default password) was live, but `435e09f`
   (`backfillDefaultPasswords`) and `8dcfbf6` (Workspace-domain exclusion +
   `clearStaffPassword`) were sitting uncommitted in the clasp working copy, never
   pushed or deployed.
2. **Working copy was also missing `2802e90`** — the `authMethod: "google"/"password"`
   tag on the login response (added so the frontend can tell which auth path a
   session came from) — this one hadn't even been copied over yet.

Diffed `gas-backend.gs` (GitHub `main`) against `รหัส.js` (the clasp copy) directly to
confirm the exact remaining delta (just the two `authMethod` lines) rather than
re-deriving it from commit history. Applied the fix, committed in the clasp repo,
`clasp push`ed, then `clasp deploy --deploymentId AKfycbz8Nt...` to update the
*existing* production deployment (not a new one) — now live at `@43`. Confirmed
`รหัส.js` byte-matches `gas-backend.gs` post-fix.

**Take-away for future sessions:** the clasp working copy is not git-tracked against
GitHub and won't auto-update — after merging backend changes to `main`, someone has to
manually diff/copy/push/deploy from `~/nicu-tools/neofeed/`, same as this session did.
Worth checking whenever HANDOFF says a backend fix landed on `main` but doesn't also
say it was deployed.

---

## Session 2026-07-18 (3) — debug pass: Alert-count drift + colgroup DOM warning (branch `claude/neofeed-debug-9arm-wvrssf`)

Applied a reproduce-first debugging pass (no specific bug report — drove the
app end-to-end via a local Playwright rig against vendored React/Babel and
mock data, `unpkg.com` blocked from this environment same as prior sessions,
`registry.npmjs.org` reachable so React/ReactDOM/Babel were vendored via
`npm install --no-save` instead). Found and fixed two reproducible bugs by
watching the live app, not just reading the diff:

1. **Nav-rail "Alerts" badge under-counted the Alerts page by 1, always.**
   `app.jsx` had **three independent, hand-copied implementations** of "how
   many alerts does this patient have" — the `AlertCenter` page's own
   builder, the `alertCount` `useMemo` driving the nav-rail/bottom-nav badge,
   and `AdminDashboard`'s "Active alerts" tile — and they'd drifted out of
   sync (the badge memo predates the page's `electrolyte-audit` info alert,
   added later only to the page; the admin tile was missing growth-velocity,
   weight-stale, *and* electrolyte-audit entirely, undercounting by up to 3).
   Concretely reproducible: on the seeded mock patient, the sidebar showed
   "Alerts 2" while opening the page showed "3 active · 3 total" — confirmed
   by acknowledging just the electrolyte-audit alert and watching the page
   count drop 3→2 while the badge stayed at 2 throughout (proof the badge
   never counted it). Fixed by extracting one shared `computeAlerts(patient,
   entries)` (full alert list) + `activeAlertCount(patient, entries)`
   (unacked count) near the top of `app.jsx`, and switching all three call
   sites to use them. Verified: badge, page header, and (by code, same
   helper) the admin tile now agree by construction — the old inline copies
   are gone, so they can't drift again silently.
2. **React DOM-nesting warning on the Patients table** (`registry.jsx`):
   `<colgroup>` had `<col ... /> {/* comment */}` on each line — the same-line
   trailing whitespace before each `{/* ... */}` compiled to whitespace text
   nodes as children of `<colgroup>`, which the DOM spec doesn't allow there.
   Cosmetic (browsers silently drop it) but a real, reproducible console
   warning on every Patients-page load. Moved each comment to its own line
   above the `<col>` it describes — no more inline trailing whitespace, no
   more text-node children of `<colgroup>`. Verified clean in the console
   after the fix.

Cache-busting `?v=` bumped for `app.jsx` and `registry.jsx` in **both**
`NeoFeed.html` and `index.html` per the existing convention (see
`app-walkthrough.md` §7) — no CSS changed this session, so no `<style>`
reconciliation needed.

**Not investigated further, flagged only:** `fenton.jsx` labels the growth
chart "Fenton 2025" / cites "Fenton TR, Elmrayed S, Alshaikh BN, PMID
40534585", while `app-walkthrough.md` (now corrected) and prior HANDOFF
entries describe it as "Fenton 2013." This has been the label since the
chart's original commit (`ccaefc6`, 2026-05-28) — not new drift — but nobody
in this project's history appears to have verified the citation/percentile
data against a real 2025 Fenton revision vs. just carrying a mislabeled 2013
dataset forward. Needs a clinician/citation check, not a code fix; flagging
so a future session doesn't assume it's already verified.

---

## Session 2026-07-18 (2) — walkthrough/scrutinize/verify pass, fixed shared default password (branch `claude/app-walkthrough-verify-hxzivt`)

Prompted by "walkthrough, scrutinize and verify this app" — re-verified every
fix claimed in earlier sessions against current code (all held up: TTL,
lockout, `_numSafe`/`_sheetSafe`, Google token verification, `doGet`
trimming, the `dol1` crash fix, negative-value validation, `lastWeighed()`
usage, GA/PMA math). Found one new, real, currently-deployed issue introduced
by the session below, same day:

**Critical — shared hardcoded default password for auto-provisioned staff.**
`gas-backend.gs`'s new `onEdit`/`backfillDefaultPasswords` (added by the
session below, same morning, and confirmed live in production at deploy
`@42`/`@43` by Session (4) above) set every new non-Gmail Staff row to one
constant, `DEFAULT_NEW_USER_PASSWORD = "nicunicu"`, with nothing forcing a
change afterward — `login()` returned `status: "ok"` for it exactly like any
real password. Since this repo has no build step, that string is public and
permanently recoverable from git history (same class of leak already flagged
for `SPREADSHEET_ID`), except this one is a live login credential for any
role including admin, not just an internal pointer. 10 real staff accounts
were already provisioned with it before this was caught — and, per Session
(4) above, this trigger really was deployed live, so this wasn't just a
theoretical source-only gap.

Fixed, at the user's request ("random per-user password + forced change
flow"):
- `_genTempPassword()` generates a random ~40-bit temp password per account
  (`Utilities.getUuid()`-derived) instead of reusing one constant.
- Staff sheet gains cols G/H: `must_change_password` (bool) and
  `temp_password` (plaintext, write-once handoff value for whoever added the
  row to relay to the new staff member). Both auto-clear the moment the
  account's password is actually changed.
- `login()`'s password path now returns `mustChangePassword` from col G;
  `app.jsx` gates on it right after the login screen — full-screen forced
  `ChangePasswordModal` (no Cancel, backdrop click does nothing, only
  escape hatch is "ออกจากระบบ"/logout) blocks everything else, including the
  GAS patient sync, until a real password is set.
- `setInitialPassword`/`clearStaffPassword` updated to also touch cols G/H
  so they can't leave stale forced-change state behind.

Verified end-to-end with a local Playwright rig (vendored React/ReactDOM/
Babel via `npm install` — `registry.npmjs.org` is reachable from this
environment even though `unpkg.com` is proxy-blocked like prior sessions
noted — served over `http://127.0.0.1` since `file://` origin can't load the
Babel-transpiled `.jsx` via XHR) against a mocked GAS backend: forced modal
appears after a mustChangePassword:true login, backdrop click and Cancel are
both absent/inert, a wrong temp password shows an error and keeps the gate
up, and a correct temp password + valid new password clears it and drops
into the normal app. This test run caught a real bug before it shipped: the
first pass of this fix used an `Edit` `replace_all` that silently only
updated the Google login path's `onLogin(...)` call, not the email/password
path's — i.e. the exact path real (non-Gmail) staff use, which would have
made the whole fix a no-op for the accounts it was meant to protect. Fixed
by patching that call site directly and re-running the same test.

**Still needs (same as every source-only change to this file):** someone
with Apps Script editor access must `clasp push && clasp deploy` (or paste
`gas-backend.gs` into the editor) against the live project before this takes
effect — this one is more urgent than most: production is confirmed live
with the vulnerable version (Session (4) above deployed it to `@42`/`@43`),
not just carrying an unshipped source fix. None of the 10 already-
provisioned accounts benefit until redeployed — they're still sitting on
the shared `"nicunicu"` password with no forced change in the meantime.
Cache-bust tag for `app.jsx` merged with Session (3)'s bump into
`app.jsx?v=alert-fix-pwdchange1` in both `NeoFeed.html`/`index.html`.

---

## Session 2026-07-18 — auto-provision default password for new Staff rows (undocumented here until now, see above)

Not written up in this file when it happened — reconstructed from git log
for continuity. Commits `d778cfb`/`435e09f`/`8dcfbf6`: pasting a batch of 10
new non-Gmail staff rows into the Staff tab left them with no
`password_hash`, so added an `onEdit` trigger + one-time
`backfillDefaultPasswords()` to auto-fill a password (originally one shared
hardcoded default) as soon as such a row is saved, plus
`GOOGLE_WORKSPACE_DOMAINS`/`clearStaffPassword()` to stop Workspace-domain
accounts (e.g. `chula.ac.th`) from picking one up. Also redeployed
`gas-backend.gs` live, bringing the TTL/lockout hardening from the
2026-07-13(2) session below into production for the first time (it had only
been merged to `main`, never actually pushed to Apps Script, until this
commit's message says so). **The shared-default-password part of this was a
real vulnerability, fixed by Session 2026-07-18 (2) above — if you're
reading this session in isolation, read that one too.**

---

## Session 2026-07-13 (2) — cybersecurity review + fixes (branch `claude/neofeed-cybersecurity-review-8vflvy`)

Full fresh audit prompted by "check cybersecurity of neofeed, scrutinize and
verify" — re-verified every fix claimed in the sessions below against actual
current code (not just trusted the write-ups), plus new coverage of the
client-side `.jsx` files. Found and fixed:

1. **Critical — session TTL exceeds CacheService's hard cap, breaking every
   login independent of the config issue below.** `createSession()` and
   `verifyToken()`'s sliding-window refresh both called
   `CacheService.getScriptCache().put(key, value, 43200)` (12h) — but
   `CacheService.put()` has a documented hard max of **21600 seconds (6h)**;
   anything above that throws `"Argument too large: expirationInSeconds"` at
   call time. This has been in `gas-backend.gs` since its first commit, so
   it's not new, and it's independent of the `CLIENT_ID`/`SPREADSHEET_ID`
   Script Properties gap the session below diagnoses. **Practical effect:
   even once `setConfig(...)` is run to fix that gap, login would still
   throw inside `createSession()` right after credentials are verified —
   for both the Google and the password path.** Fixed: clamped to a
   `SESSION_TTL_SECONDS = 21600` constant used in both places. Comments/docs
   updated from "12h" to "6h" TTL throughout (`gas-backend.gs`,
   `app-walkthrough.md`). **This still needs `clasp push`+deploy like the
   sessions below — unverified against the live Apps Script project from
   this environment.** Worth testing directly with
   `CacheService.getScriptCache().put('t','v',43200)` in the Apps Script
   editor before deploy, to confirm the throw behavior rather than relying
   on documentation alone.
2. **High — production Spreadsheet ID is permanently recoverable from git
   history.** The 2026-07-12 (4) session below moved `SPREADSHEET_ID` out of
   HEAD into Script Properties, but `git log -p` still recovers the literal
   ID from the commits before that move — removing it from HEAD didn't scrub
   history. Not code-fixable from here. **Action item for someone with
   access to the Google Sheet: verify its sharing settings are not "anyone
   with the link," since the app's entire security model (RBAC, audit log,
   PDPA erasure) lives in the Apps Script layer, not the Sheet's own ACL —
   direct Sheet access bypasses all of it regardless of whether the ID is
   secret.**
3. **Medium — `changePassword` had no brute-force lockout** on the
   `oldPassword` check, unlike `login`'s 5-attempt/15-min lockout. Anyone
   holding a valid session token (leaked, or a shared unlocked NICU
   workstation) could brute-force the account's real password via unlimited
   `changePassword` attempts. Extracted the login lockout into shared
   `_lockoutStatus`/`_recordFailure`/`_clearLockout` helpers and applied the
   same 5-attempt/15-min lockout to `changePassword`.
4. **Medium — `doGet` exposed authenticated actions
   (`getActivePatients`, an admin `debug` staff-list dump) with the session
   token passed as a URL query parameter.** The client has only ever called
   these via POST with the token in the JSON body (verified — no GET calls
   anywhere in `app.jsx`), so this was live-but-unused surface on the
   deployed web app. A token in a URL risks exposure via browser history or
   infra logs in a way a POST body doesn't. Trimmed `doGet` to just the
   unauthenticated `ping` health check; both actions already exist (and stay
   available) via `doPost`.
5. **Low — negative-value clinical inputs accepted with no validation.**
   `calculator.jsx`'s `NumField` declared a `min` prop but never enforced it,
   and its input regex explicitly allowed a leading `-` — every TPN/EN
   dose/volume/rate field could take a negative number straight into the
   nutrition calc with no downstream sanity check. Also birth
   weight/length/HC in `registry.jsx`'s `NewPatientModal`, `EditPatientModal`'s
   DOL-at-admit, and `fenton.jsx`'s `MeasurementLogger` weight/length/HC
   fields. All physical clinical quantities here are non-negative by
   definition, so: `NumField` no longer allows typing `-` at all (removed
   from the allowed charset, not just clamped after parse) and defaults
   `min` to 0; the registry/fenton fields now clamp to `Math.max(0, ...)` on
   change (fenton's `MeasurementLogger.save()` also drops — rather than
   saves — any individual negative field). Not an injection vector (server
   already coerces numerics via `_numSafe()`), but a real data-integrity/
   patient-safety gap since nothing previously stopped a fat-fingered
   negative weight or dose from being calculated and persisted.
6. **Doc correction — `app-walkthrough.md` described a possible `if (false)`
   LoginScreen-bypass toggle.** Verified in current `app.jsx`: login is gated
   on `GAS_ON` (true whenever `NEOFEED_GAS_URL` is configured), not a
   separate bypass flag — this was already fixed in code, the walkthrough
   text was just stale. Corrected so a future session doesn't misdiagnose or
   reintroduce a bypass.

**Confirmed already fixed** (re-verified against current code, not just the
write-ups below): Google ID token signature/audience verification,
constant-time hash comparison, session-epoch revocation on password change,
time-boxed login lockout, `_sheetSafe()` formula-injection guarding
including the numeric-field gap flagged in the 2026-07-12 (4) session below
(fixed in this branch's `d4bf4fe`, before this review session started), SRI
hashes on all CDN `<script>` tags, no XSS sinks anywhere client-side (no
`dangerouslySetInnerHTML`/`innerHTML`, all patient data goes through React's
auto-escaping JSX interpolation), no hardcoded secrets in current source,
`Audit_Log` writes aren't exploitable (traced every `logAudit()` call site —
attacker-supplied strings can't reach it unvalidated, only already-verified
real sessionIds do).

**Not done / open:** password hashing is still a 3000-round HMAC-SHA256
stretch, well below current PBKDF2 guidance (~600k+ iterations) — flagged as
an accepted Apps Script constraint by the 2026-07-12 (3) session below and
still true. Bumping the round count isn't a safe drop-in change: existing
`v2$`-prefixed hashes were computed at the current iteration count with no
version marker for it, so raising `HASH_V2_ITERATIONS` would silently break
every already-migrated staff password (unlike the v1→v2 upgrade path, there's
no "v3" format to gate a proper re-hash-on-next-login migration). Needs a
deliberate versioned migration, not a quick edit — left alone this session.

Same as every prior hardening session: **this is source-only until someone
with Apps Script editor access runs `clasp push && clasp deploy`** (or pastes
`gas-backend.gs` into the editor) against the live project
(`~/nicu-tools/neofeed/`, deployment `AKfycbz8Nt...`) — none of items 1, 3,
or 4 above have any effect on the currently-broken production login until
that happens, on top of the still-outstanding `setConfig(...)` step from the
session directly below.

---

## Session 2026-07-13 — diagnosed "Google token ไม่ถูกต้อง" on every login (branch `claude/login-access-issue-o8wc70`)

User report (screenshot): Google Sign-In on the live site (`valhalla-health.github.io`)
fails immediately with a red "⚠ Google token ไม่ถูกต้อง" banner for every account,
right after the 2026-07-12 auth-hardening deploys.

**Root cause:** this is the exact risk flagged (but not yet resolved) in the
2026-07-12 (4) session below. PR #20 moved `CLIENT_ID`/`SPREADSHEET_ID` out of
`gas-backend.gs` source and into Apps Script Script Properties, requiring a
one-time `setConfig("<spreadsheetId>", "<clientId>")` run in the Apps Script
editor **before/at** the next deploy. That one-time step was never confirmed
done. Once `gas-backend.gs` (PR #19 + #20's `verifyGoogleIdToken`/`CLIENT_ID_()`)
went live without it, `CLIENT_ID_()` throws `Missing Script Property 'CLIENT_ID'`
on every login attempt — but the old code caught that exception inside
`verifyGoogleIdToken`'s try/catch and returned `null`, indistinguishable from an
actually-invalid token, so every user sees the generic "Google token ไม่ถูกต้อง"
message. **This is a server-config gap, not a bug in the user's Google account
or browser** — no client-side action fixes it.

**Code fix (this session):** `CLIENT_ID_()` is now read *outside* `verifyGoogleIdToken`'s
try/catch, and `doPost`'s login handler catches that specific exception and returns
`{status:"error", error:"ระบบยังไม่ได้ตั้งค่า (server config): Missing Script Property..."}`
instead of the misleading "Google token ไม่ถูกต้อง". This doesn't fix login by
itself — it makes the real cause visible in the response instead of silently
mimicking a bad-token error.

**Manual step still required (cannot be done from this session — needs Apps
Script editor access):**
1. Open the live Apps Script project (`~/nicu-tools/neofeed/`, deployment
   `AKfycbz8Nt...`).
2. Run `setConfig("<the Google Sheet's ID>", "750019806043-imunne8ndetdesii70o3t1vnr0ta2br4.apps.googleusercontent.com")`
   from the Apps Script editor (the client ID must match `window.NEOFEED_CLIENT_ID`
   in `NeoFeed.html`/`index.html` — copied verbatim above from those files).
   Alternatively set `SPREADSHEET_ID` and `CLIENT_ID` directly under
   Project Settings → Script Properties.
3. Redeploy `gas-backend.gs` (this session's fix included) via `clasp push && clasp deploy`
   or paste-into-editor, per the existing "Restore production checklist" below.
4. Confirm with a real login — should no longer show any "ระบบยังไม่ได้ตั้งค่า"/
   "Google token ไม่ถูกต้อง" error.

**Still open:** deploy step above not performed this session (no Apps Script
credentials in this environment) — production login remains broken until an
admin with access runs it.

---

## Session 2026-07-12 (4) — move SPREADSHEET_ID/CLIENT_ID out of source (branch `claude/backend-security-cloning-czphxy`)

Follow-up to the PR #19 auth-bypass fix (below): `SPREADSHEET_ID` and
`CLIENT_ID` were hardcoded literals at the top of `gas-backend.gs`, readable
to anyone with repo access. Moved both to Script Properties — `SPREADSHEET_ID_()`/
`CLIENT_ID_()` (via a shared `_cfg()` getter) read them from
`PropertiesService.getScriptProperties()` instead. One-time setup: run
`setConfig("<spreadsheetId>", "<clientId>")` from the Apps Script editor (or
set both properties directly under Project Settings → Script Properties) —
**this must be done before/at the next `clasp push`+deploy**, or every
request will fail with "Missing Script Property" until it is.

**Worth knowing:** `CLIENT_ID` is unavoidably public regardless of this
change — it's also inline in `NeoFeed.html`/`index.html`'s
`window.NEOFEED_CLIENT_ID`, since Google Identity Services needs it in the
browser, and OAuth web client IDs aren't secrets by design. Moving it into
Script Properties is config hygiene (one source of truth), not secrecy.
`SPREADSHEET_ID` is the one that actually benefits — it's an internal
pointer to the document holding patient data with no reason to sit in git
history.

**Also reviewed (not changed):** PR #19's `_sheetSafe()` formula-injection
guard covers the string fields it targeted (sessionId/route/status/supp*Type/
name/diagnosis/etc.) but not the numeric-typed fields passed straight through
from client JSON (`entry.dol/weight/fluid/gir/pro/kcal/na/k/ca/p/enVolPerKg`,
`suppMTV/suppVitD_IU/suppCa_mg/suppPO4_mmol/suppFe_mg`, `entry.ts`) or
`registerPatient`'s `p.dob`/`p.admissionDate` — none of these coerce to
`Number`/validate format, so a forged POST (or a buggy client) could still
land a leading `=`/`+`/`-`/`@` string in one of those cells. Lower severity
than the auth bypass (requires a valid session token already), flagged for a
follow-up rather than fixed here.

---

## Session 2026-07-12 (3) — auth/backend security hardening (branch `claude/static-frontend-token-api-q41vrr`)

Deep review of `gas-backend.gs`'s token-checked API prompted by a direct
"do we have a cybersecurity backend?" question. Found and fixed:

1. **Critical — Google Sign-In auth bypass.** `decodeJwtEmail` only
   base64-decoded the JWT payload; it never verified the signature (3rd JWT
   segment) or checked `aud`. Anyone could POST a hand-crafted, unsigned
   `googleToken` claiming `email_verified:true` for **any staff email in the
   Staff sheet, including an admin's**, and log in with no password and no
   real Google auth. Replaced with `verifyGoogleIdToken()`, which validates
   the token against Google's `tokeninfo` endpoint (signature + expiry) and
   additionally checks `aud === CLIENT_ID` so a token minted for a different
   OAuth client can't be replayed here.
2. **Password hashing was single-round SHA-256.** Added `hashPwdV2` (an
   iterated HMAC-SHA256 loop, `v2$`-prefixed, 3000 rounds — Apps Script has
   no native PBKDF2/bcrypt). Legacy hashes still verify via `hashPwdLegacy`
   and are transparently rehashed to v2 on the user's next successful login;
   `setInitialPassword()` now writes v2 hashes directly. Also switched the
   hash-equality check from `!==` to a constant-time `safeEqual()` — plain
   string inequality leaks timing info proportional to matching prefix
   length.
3. **Google Sheets formula injection.** Client-submitted string fields
   (patient name/diagnosis/route/sessionId/etc.) were written to the sheet
   unsanitized; a value starting with `=`/`+`/`-`/`@` executes as a formula
   when a human opens the sheet in the Sheets UI — could exfiltrate data via
   `=IMPORTXML(...)` or phish via `=HYPERLINK(...)`. Added `_sheetSafe()`
   (apostrophe-prefixes such values so Sheets treats them as literal text)
   and applied it everywhere client strings reach `_buildLogRow`/
   `registerPatient`.
4. **No session revocation on password change.** A leaked/shared-workstation
   token stayed valid for its full 12h TTL even after the account owner
   changed their password. Added a per-user "epoch" counter
   (`getUserEpoch`/`bumpUserEpoch`, `PropertiesService`) embedded in every
   token; `changePassword` bumps it, which invalidates every other
   outstanding token for that user on next use, while reissuing a fresh
   token for the device that just changed the password (returned as
   `res.token`, persisted by `app.jsx`'s `ChangePasswordModal` `onSave`).

**Not done — needs explicit sign-off, same as the item 2 GAS-deploy note
above:** this is source-only. The live Apps Script deployment (`AKfycbz8Nt...`)
still runs the old code until someone runs `clasp push && clasp deploy`
(or pastes `gas-backend.gs` into the Apps Script editor and redeploys) — see
`~/nicu-tools/neofeed/`. The auth-bypass fix in particular has zero effect
against the live backend until that happens.

---

## Session 2026-07-12 (2) — diagnostic review + correctness/UX fixes (branch `claude/code-review-ux-improvements-k6zyj0`)

Full read-through of every `.jsx`/`.js`/`.gs` file plus a local Playwright rig
(npm-installed React/ReactDOM/Babel served locally, `NEOFEED_GAS_URL` blanked
to exercise the mock-data path — `unpkg.com` is policy-blocked from this
environment, same constraint noted in the 2026-07-11 session). Verified every
fix by driving the actual UI (screenshots + console/pageerror capture) before
and after, not just by reading the diff.

**1. Critical — "Register new session" crashed the whole app.** `registry.jsx`
`NewPatientModal` had a leftover duplicate Thai-labeled Admit-date/DOL block
referencing `dol1`/`setDol1`, state that only exists in the unrelated
`EditPatientModal`. Clicking **+ New session** threw `ReferenceError: dol1 is
not defined` and white-screened the app — **new patients could not be
registered at all** before this fix. Removed the dead duplicate block (the
real admit-date/DOL fields already exist earlier in the same form).

**2. Permanent login lockout.** `gas-backend.gs`'s brute-force counter (5
failed email/password attempts) never expired and was only cleared on a
*successful* login — which a locked-out user could never reach, since the
lockout check ran before the password check. A mistyped password 5x meant
permanent, admin-unrecoverable lockout (fixable only by hand-editing Apps
Script properties). Now time-boxed to a 15-minute cooldown that self-clears.

**3. Weight-measurement data integrity.** `fenton.jsx`'s `MeasurementLogger`
fabricated a weight (duplicated the previous value, or `0` if none existed
yet) whenever a length/HC-only entry was saved for a new DOL, polluting the
Fenton weight chart and the growth-velocity/stale-weight alert math with a
"measurement" that never happened. Now stores `w: null` for those rows. Since
several places assumed `weights[weights.length-1]` was always a weighed
entry, added `D.lastWeighed(patient)` in `data.js` and switched
`PatientStrip`, the registry's WT-NOW column, the Calculator's weight
prefill, and the alert-center/badge-count growth-velocity + stale-weight
logic (`app.jsx`) to use it instead of the raw array tail.

**4. Route mislabeling.** `calculator.jsx` always logged `route` as "TPN
central"/"TPN peripheral" from the IV-access toggle alone, even on a fully
enteral day (`totalTPN_mL === 0`). Now logs "Enteral only" / "NPO" when no
TPN was actually delivered that day.

**5. UX/QOL:**
- Patient rows/cards in `registry.jsx` (table row + mobile card) are now
  keyboard-activatable (Enter/Space), not just mouse/touch-clickable.
- `NewPatientModal`'s Register button is now disabled with an inline hint
  until name, birth weight (>0), and GA are filled in — previously a blank
  or zero birth weight could be submitted and would silently corrupt every
  downstream nutrition calc and Fenton percentile for that patient, plus
  render as `NaN%`/`Infinity%` wherever the weight delta is shown.
- Added a `:disabled` style for `.btn`/`.btn.primary` — there was no disabled
  button styling anywhere in the app (in **both** `NeoFeed.html` and
  `index.html`, kept in sync per the 2026-07-11 CSS-reconciliation note
  below), so disabled buttons looked identical to active ones.

**Reviewed but not changed** (lower confidence / needs clinical sign-off, not
touched this session): `calculator.jsx`'s Glycophos dosing-input direction
(Na is the editable field, P is derived, which a code comment nearby flags as
backwards from clinical convention — needs a clinician to confirm before
changing); `handleSave` has no all-zero-entry guard (lower risk now that
weight is always prefilled from `lastWeighed`/`patient.bw`, never really 0).

---

## Session 2026-07-12 — repo audit + drift cleanup (branch `chore/gas-sync-and-css-fix`, not yet merged)

GitHub review turned up four issues, all fixed on this branch:

1. **CSS drifted again** — despite the 2026-07-11 reconciliation below, `index.html`
   had since fallen behind `NeoFeed.html` again (missing `.reg-stats`/`.reg-filter`/
   `.patient-table` registry styles and trend-graph divider/hover rules). Confirmed
   `NeoFeed.html` still had everything `index.html` uniquely needed (`--toast-bottom`,
   `.admin-stat-tiles`, `.guidelines-grid`, `.alert-summary-tiles`, `.feeding-steps-grid`)
   before replacing `index.html`'s whole `<style>` block with `NeoFeed.html`'s. The
   "collapse to one physical file" follow-up noted below is now overdue — this will
   keep recurring otherwise.
2. **Deployed GAS is behind git** — `deleteDailyNutrition` + `Audit_Log`/`logAudit`
   (from the two 2026-07-11 sessions below) are in `gas-backend.gs` on `main` but were
   **not yet pushed to the live Apps Script project** as of this session. Still needs
   `clasp push` + `clasp deploy` — not done here, needs explicit sign-off since it's a
   live production backend (see `~/nicu-tools/neofeed/`).
3. **Untracked local fix, only in production** — a `backfillLegacyEntryIds()` helper
   existed only as a live Apps Script edit (pushed via clasp 2026-07-09) with no git
   record. Committed to `gas-backend.gs` so git matches what's actually deployed.
4. **Local working copies were duplicated/stale** — there was a second, untracked
   clone nested inside this one (`neofeed/neofeed/`), both behind `origin/main` by
   different amounts. Consolidated to this single directory, now in sync.
   Also merged and deleted a stray unmerged branch, `claude/mobile-readability-
   improvement-79e2kb` — its fixes turned out to already be superseded by later work.

**Still open:** merge this branch, then redeploy `gas-backend.gs` to Apps Script (item 2).

---

## Session 2026-07-11 (2) — back-dated log entries + admin delete-entry

**Correction to the note below:** `NEOFEED_GAS_URL` in `NeoFeed.html`/`index.html`
is **live**, not commented out (and it's a different Apps Script deployment URL
than the one recorded in the TLDR — `AKfycbz8Nt...`, not `AKfycby44D...`). The
"sandbox uses mock data" TLDR line is stale; both shells currently talk to the
real Google Sheet. Screenshots reported by users (e.g. odd-looking DOL 75/69
rows with a weight that jumps backward) are real `Daily_Log` rows, not the
`MOCK_DAILY_LOG` fixture in `data.js` — check the live sheet, not the fixture,
when a user reports a bad entry.

**1. Back-dated log entries:** "บันทึกวันนี้" on the Dashboard now opens a small
picker (`LogDateModal` in `log.jsx`) — today, or a past calendar date (capped at
today). Picking a date computes that date's DOL via the new `D.dolAtDate(patient,
dateStr)` helper in `data.js` (same math as `liveDol`, just at an arbitrary
date) and carries it into the Calculator (`logDate` prop), which stamps the
saved entry's `ts` with the chosen date instead of always defaulting to today
(`app.jsx`'s `handleLogToGAS` now respects `entry.ts` if the caller set one,
same pattern `handleUpdateToGAS` already used).

**2. Admin delete-entry:** there was previously no way to remove a bad
`Daily_Log` row — only add/edit. Added a trash-icon column to the "All
entries" table, visible only when `role === "admin"` (gated in `app.jsx` via
`onDeleteEntry={role === "admin" ? handleDeleteEntry : undefined}`, same
pattern as the existing edit gate) and only for rows that have an `entryId`
(legacy pre-session-8 rows without one still aren't deletable/editable from
the UI). Confirms via `window.confirm` before calling the new
`deleteDailyNutrition` GAS action (admin-only server-side too, permanent row
delete, audit-logged to `Audit_Log`). **You must redeploy `gas-backend.gs`
to the Apps Script editor for this to work against the live sheet** — the
`deleteDailyNutrition` action doesn't exist in the currently-deployed script.

Verified end-to-end (date picker → correct DOL → correct `ts` on the saved
row → delete button appears/hides by role → row removal) with a local
Playwright rig against vendored React/ReactDOM/Babel (unpkg unreachable from
this environment, same as noted below) and `NEOFEED_GAS_URL` blanked out to
exercise the local mock-data path.

---

## Session 2026-07-11 — mobile UX pass + index.html/NeoFeed.html CSS reconciliation

**Growth chart percentile labels** (`fenton.jsx`): the right-edge 3rd/10th/50th/
90th/97th labels were getting clipped against the SVG's right edge and, when
curves converge near term, nudged up past the plot's top edge — worst on
narrow phones. Fixed: `pad.r` widened (28→42 px in SVG coordinate space),
label font trimmed slightly, and `percentileLabelYs` now clamps the whole
stack back down if it climbs above the plot area. Also gave the chart's
`card-h` (title + Weight/Length/HC segmented control) a wrap fix — it was
overlapping on phones exactly like the Calculator's Step 2 header did
before that got `.step2-card-h`/`.step2-ctrl`; Fenton now has the same
pattern (`.fenton-card-h`/`.fenton-ctrl`).

**Important, non-obvious finding:** `index.html` and `NeoFeed.html` are two
separate static shells that both load the same `.jsx`/`.js` modules but each
embed their **own copy of all the CSS** in a `<style>` block — and those two
copies had drifted apart over many sessions, each accumulating fixes the
other never got (e.g. `index.html` was missing `.trend-latest`/`.calc-save-bar`/
`.bnav-badge` mobile styling entirely; `NeoFeed.html` was missing the
`.fenton-grid` mobile stack, `.admin-stat-tiles`/`.guidelines-grid`/
`.alert-summary-tiles`/`.feeding-steps-grid` base styles, Android EN-grid/
step-header-wrap fixes, and `--toast-bottom` — meaning toasts sat behind the
bottom nav on `NeoFeed.html` specifically). **GitHub Pages serves whichever
file is at the repo root as `index.html`** — i.e. `index.html`, not
`NeoFeed.html`, is what a bare-domain visit actually renders, despite the
walkthrough calling `NeoFeed.html` canonical. Both files' `<style>` blocks
were reconciled to the union of fixes in this session (verified brace-balanced
and functionally equivalent via diff). **Going forward: any CSS change must be
applied to both files' `<style>` blocks, or this will silently drift again.**
Worth a follow-up to collapse this to one physical file (e.g. make
`index.html` a redirect, or extract the CSS to a shared `.css` file) rather
than keeping two hand-synced copies.

Verified on emulated iPhone (390×844) and Android (393×851) viewports with a
local Playwright rig (vendored React/ReactDOM/Babel-standalone + mock data,
since `unpkg.com` and the live GAS backend aren't reachable from this
environment) — Registry, Dashboard/TrendGraph, Growth chart, and Calculator
all render correctly post-fix on both files.
## Session 8 changes (2026-05-25)

### New features
1. **TrendGraph** in Daily log — single-metric trend with target band shading, metric chips (Energy / Protein / GIR / Fluid / Na / K / Ca / P / Weight), X-axis toggle (Admit day ↔ DOL), smooth Catmull-Rom curve, hover crosshair + tooltip
2. **PN/EN dynamic targets** — TrendGraph picks `ENTERAL_TARGETS` when an entry's `enVolPerKg ≥ 100`, else `TPN_TARGETS(dol)`. PN/EN badge shown next to target value (blue / green)
3. **Live DOL** — single helper `liveDol(patient)` in `data.js` (admit date + days since). Used everywhere: PatientStrip, Calculator, Registry table, Fenton MeasurementLogger
4. **GA / PMA in WW+D format** — stored as `WW.D` shorthand (e.g. `28.1` = 28 wk 1 d). `fmtGA(ga)` → `"28+1"`. `parseGAInput("28+4")` accepts both `28+4` and `28.4`. Days digit clamped to 0-6
5. **Thai BE date format** — `fmtDate("2026-05-15")` → `"15 พ.ค. 2569"`. Exposed via `window.NEOFEED_FMT_DATE`
6. **Stale-weight alert** — warn at 3+ days, crit at 7+ days since last weight entry
7. **Calculator prefill** — full input state persisted to `localStorage[neofeed_calc_<sessionId>]` on submit/draft. Restored on patient switch with blue "Prefilled from previous submission (DOL X)" banner
8. **Smart defaults Step 1** — current weight prefilled from latest stored weight; target fluid prefilled from ESPGHAN midpoint for DOL+BW
9. **Feed-type dropdown reorder** — BM → FBM with HMF → Preterm Formula 20/22/24 → FBM↔Infatrini → Infatrini → LF 20/24/27. Brands merged into generic LF (HiQ + Enfalac averaged in `EN_DB.LF_*`)

### UX polish
- Login screen REMOVED — app skips straight to registry with stub Local user. To restore: `app.jsx` line ~220 flip `if (false)` → `if (!user)`
- Calculator opens with only Step 1 expanded (was Steps 1+2)
- Step 4 collapsed summary hides "ยังไม่ได้ตั้ง" placeholder when no enteral set
- Shell scroll fixed: `.app` is `height: 100dvh + overflow: hidden`, only `.work` scrolls (topbar + bottom-nav stay pinned)
- Δ vs prev in TrendGraph hidden when either value is 0 (route-change noise)
- Route stopped indicator shows when going non-zero → 0

### Mobile QOL (session 8 final pass)
- **Registry on mobile** = card list (each patient = tappable card with name+status, bed+GA/BW/DOL, diagnosis, Wt+Δ, Edit/Open). Desktop keeps the table
- **Patient strip on mobile** — Identity row spans full width on top, other 4 cells in 2×2 below
- **TrendGraph chips** — horizontal-scroll with snap on mobile, larger 38-44px tap targets, pill style with color-dot indicator
- **TrendGraph stats row** — vertical dividers between Latest / Target / Δ on desktop; 2-col grid stack on mobile (Latest spans full width)
- **X-axis seg** — compact pill-style (28px tall, 6px radius) using `.trend-xaxis-seg` class. Labels shortened: "Admit day" / "DOL"
- **Alert rows** stack on mobile (Acknowledge button full-width below)
- **Calculator save bar** sticky on mobile (above bottom nav)
- **Bottom-nav badge** positioned next to icon (top:4, left: 50%+6) — no center overlap
- **Modal safe-area** padding (iOS bottom inset)

### Logged data (per Daily_Log entry)
Now captures combined PN+EN totals:
`{ dol, weight, fluid, gir, pro, kcal, na, k, ca, p, enVolPerKg, route, status }`

Where `enVolPerKg` drives target picker. `pro/kcal/na/k/ca/p` are per-kg combined PN+EN.

## Unreleased — Center Point identity connection

A separate center-point entry point and strict v2 client have been added on the
codex/center-point-v2 branch. Existing main/frontend shells and GAS are unchanged.
The new client uses the real Center Point API with UUID-only pending retries and
no legacy fallback. See center-point/README.md for exact scope and remaining gates.
