# NeoFeed — Backlog

Everything known-but-not-done, in one place. **Review weekly.** When an item ships, delete it here
and record it in `CHANGELOG.md`.

Gathered 2026-08-21 from the old `HANDOFF.md` banner, its "Known caveats" and PDPA "Open items"
sections, `CLAUDE.md`'s "Known open items", and the *unfixed* findings of
`CODE_REVIEW_2026-08-18.md`.

**Ordered 2026-08-21 — this is now a decision, not a proposal.** The first version of this file
grouped items by *kind* (safety / security / PDPA / product) and said outright that the ordering was
"a proposal, not a decision … re-order it to taste; that act *is* the product-management job." This
is that act. Items are now grouped by **when**, and each keeps its kind as a tag so nothing is lost.

**How the ranking was decided**, so it can be argued with rather than guessed at:

1. **Reaches a patient** outranks everything. A wrong printed dose is the only failure mode here
   that is not recoverable.
2. **A live authorisation hole** outranks a latent one, because the system is in use by real NICU
   staff right now.
3. **Something already half-done** outranks something not started — an unexercised deploy is a
   liability that costs little to discharge.
4. **Compliance gaps with no incident pressure** rank below live risk but above polish, because
   they get harder to fix as the data grows.
5. **Anything whose fix could itself break a clinical number** waits for a quiet week.

🔴 **Two of these are Praew's call to overrule, not mine** — the stock-concentration check is a
physical act in the ward, and whether `TARGETS.fluid` should take birth or current weight is
clinical judgement. Everything else is engineering sequencing.

---

## 🔥 Now — this cycle

- [ ] 🔐 **ops · Add the daily `purgeSessionRecords` trigger** (left open by #346, 2026-12-19; no record that it was
      added). Apps Script editor, signed in as `peeraporn.po@chula.ac.th`: Triggers ▸ Add trigger, function
      `purgeSessionRecords`, Time-driven, Day timer, **3am to 4am**, failure notifications immediately. Not the 2am to 3am
      of `CHANGELOG.md` 2026-12-18 (8): `backupSheetNightly` runs in that hour and held the script lock 25 s, and this
      function gives up after 10 s. Until it exists, expired sign-in records stay in Script Properties; the server already
      refuses a sign-in past 3 days, so no one stays signed in because of it.
- [ ] 🔐 **ops/PDPA · Sheet backup: what it leaves open** (2026-11-15, `CHANGELOG.md` (5)). Switched on
      2026-11-18: the four editor steps in `REFERENCE.md` § Sheet backup and restore drill ran on Pp's word, and
      `sheetBackupStatus` reads `ok true` (`STATUS.md`; `CHANGELOG.md` 2026-11-18 (7)). Open:
      - **Done 2026-11-18: the first `sheetRestoreDrill()` on the real Sheet.** 7 tabs, 7598 rows, 0 differing
        cells, `restorable: true`; the copy held the script lock 25 s (a save waits 10 s, a password sign-in 5 s,
        then "Busy"), so the trigger took the 2am to 3am starting slot. Watch the nightly run's time in Executions
        as the Sheet grows.
      - ~~**Rehearse the real restore** (copy a backup, point `SPREADSHEET_ID` at it, set it back) on a quiet
        night.~~ **Done, per Pp (Pp, 2026-12-19).**
      - **DPO: is 14 days in backups acceptable for an erased infant, and what about version history?**
        Pp says it was asked and answered (Pp, 2026-12-19); the DPO's answer is not written here yet: record
        it, and any change it asks for, before ticking this. Each
        backup book, and the live Sheet, keeps erased names in File ▸ Version history, which the backend cannot
        clear. Name the backups in the retention answer the PDPA items below still owe.
      - **Same account.** The backups do not survive losing the Google account that owns the Sheet. A copy
        outside it needs a decision on where patient data may go.
      - **Moving restored data back into the bound Sheet** has no written procedure (restore step 8).
      - **A deleted `SHEET_BACKUP_STATE` property reads as a first run**: `setupSheetBackups` would then make
        14 new books and leave the old 14, with their data, outside the rotation. The code cannot tell the two
        apart without Drive. Never delete that property; never run setup to "fix" a backup problem.
      - **Nobody is told when the trigger stops** except by the failure mail and `sheetBackupStatus`. A line on
        the Admin page ("last backup: N h ago") would show it to the ward.
- [x] **Center Point: sync the new feed keys before PR #247 is released** (Vera, 2026-11-11): done in #247 and its NICU-Center-Point PR.
- [ ] **FBM with PF: Step 2's breast-milk line does not explain the concentrate** (Vera, 2026-11-11, finding 3). The recipe is the milk room's chart (Pp, 2026-11-11); a 26 kcal/oz row needs the chart's share first.
- [ ] 🩺 **safety/product · What the nutrition team's meeting of 2026-10-28 left open.** Built for the
      16 Nov ward start (`CHANGELOG.md` 2026-10-28 (13)): Submit locks, the revision mark and ฉบับแก้ไข,
      the doctor's sheet only, Vitalipid rounded down, Mg in mg/kg/d, PED AMINE. Open:
      - **Indication for PN** at the first entry, a dropdown: short bowel syndrome, motility disorder,
        mucosal disease, preterm infant, NEC, post-surgery, feeding intolerance, for supplementation
        (Pp, 2026-10-28). With it, **liver disease and renal disease tick boxes** (also 2026-09-28 item
        5, under C below), saved with the order and printed ticked.
      - **"ไม่มี PN แล้ว"**: one button that fills an enteral-only order, and a TPN / no-TPN tag on the
        ward list. Full-feed infants are entered every 3 days or at each step-up. ⏳ **PR #206** builds the
        button as Step 3's "No TPN" tick (it clears the bag and the order saves as `calcInput.noTpn`). A No
        TPN order prints only a short sheet: the day TPN stopped, or a same-day TPN order it cancels
        (`D.orderPrints`, Pp 2026-11-01; oral orders alone stopped printing on Pp's word of 2026-12-19); otherwise the ward's Print order list tags it
        "No TPN — ไม่ต้องพิมพ์". The tag on the ward list itself: built 2026-11-08, a grey "No TPN" from
        the latest Submitted order. Every 3 days: built 2026-11-14 (`D.needsEntryOn`; an order Submitted
        with the feeds-below critical is still entered every day).
      - ~~**Pp to decide · which No TPN short sheets survive.**~~ **Decided (Pp, 2026-12-19): "TPN stopped
        today" and "cancels a same-day bag" survive; oral orders alone no longer print**, and such an order
        gets the ward list's "No TPN — ไม่ต้องพิมพ์" tag. Built in the PR that ticks this. Pp, 2026-11-14: "ถ้าไม่มี TPN ไม่ต้องมีอะไร
        พิมพ์ที่ห้อง TPN เลย oral EN ทำเองที่วอร์ด". Read literally it drops all three short sheets above,
        including "TPN stopped today", which is how pharmacy learns a same-day bag is cancelled (Vera,
        2026-11-14). Ask which survive (oral orders, TPN stopped, cancels a same-day bag) before changing
        `D.orderPrints`.
      - **Pp to decide · a readmission inside the 3 days.** An infant readmitted under the same ID within
        2 days of a No TPN order gets no NEEDS ENTRY until the 3 days are up: `D.needsEntryOn` reads the
        log, not the admission (Vera, 2026-11-14). Rare; left as is until Pp says otherwise. Asked again:
        Pp keeps it as is for now (Pp, 2026-12-19).
      - **The Dashboard counts pending TPN orders** (joins 19 · 27, the pharmacist view, under C below).
        `pharmacyOrders` already returns a date's counts (TPN-room stickers, PR A #212, live via release #214 and backend `@67`).
        Pp, 2026-11-01: a No TPN order never counts as waiting for TPN, so pharmacy sees in real time how
        many TPN orders are drafts and how many are submitted, to estimate the day's compounding. Asked
        whether to build it now, she chose to record it for later.
      - **Center Point** prints its own copy of the form: Mg in mEq first, "10% Aminoven infant" alone.
        A CP-repo sync.
      - **Pp to say what each means:** "แก้ไขช่อง prescribe ให้มาอยู่ในหน้าแรก" (the Prescribed column is
        on the front already); "ลบผู้ป่วย ward อื่นๆ" (a Sheet clean-up, or hide the "other" ward group?).
      - **From the 2026-09-28 notes, missing from the list below:** "add Addamel" (now its own item under
        § Later); heparin "0–1 u/mL" against the caution's "usual 0.5–1"; "check
        sterile water เรื่อง rate" and "ตั้ง fat ให้ปัดลง", meaning not recorded. Item 22 (Mg in mg) is built.
      - **Next phase:** the stickers are now `openspec/changes/tpn-room-stickers` (PR A #212 live via release #214; PR B, the page, #219,
        live via release #221, `STATUS.md`; retention of the name file, tasks.md 2.8a), not the pharmacy sheet printed again. `.print-back` stays hidden in print, not removed.
      - ~~**Tell pharmacy and the ward:** released on 2026-10-29 (#201, backend `@66`) and not yet told.~~
        **Done: Pp told pharmacy and the ward (Pp, 2026-12-19).**
        Mg is in mg, Vitalipid is whole mL with a 1 mL minimum, only the front prints, a revision is
        marked, and every open NeoFeed tab needs a reload (a stale tab's Submit is refused).
      - ~~**A second clinician has not reviewed #200's calculations** (Mg in mg, Vitalipid rounded down).~~
        **Done: a second clinician reviewed them, per Pp (Pp, 2026-12-19).**
- [x] 🚦 **release · NF-05 left two things for Pp** (PR #179; `REFERENCE.md` § Before and after, and
      rolling back).
      - [x] Push the tag of the release live now, `release-2026-10-27-pr172` on `342123d`. It is the next
        release's rollback target, and on 2026-10-28 it was not pushed. **Done 2026-10-28, 12:30 ICT**,
        from Pp's PC; #184 and #186 are tagged too (`release-2026-10-28-pr184`, `-pr186`).
      - [x] Undeploy the backend deployments nobody uses. `clasp list-deployments` showed 26 on 2026-10-28,
        the ward's `AKfycbz8…` at `@64` among them. Every one shares the live Sheet, Script Properties and
        cache, so an old one that still answers runs its old code against them, as NeoRef's version 1 did
        until 2026-09-24. **Done 2026-11-03, on Pp's word:** each version's code was read first, then all 24
        old deployments (`@2`–`@25`) were removed and each old URL answers 404. `@HEAD` and the ward's remain,
        and `tools/check-deployments.mjs` now stops a backend release if a third appears.

- [ ] 🩺 **safety/product · What the answers of 2026-10-25 left open** (the nutrition unit's and TPN
      team's answers to the 2026-10-19 question sheet; what they settled was built on 2026-10-27,
      `CHANGELOG.md` 2026-10-27). In order of reach:
      - **Center Point must sync `center-point/tpn-document.mjs` before this release.** It gained two
        feed labels (Enfalac Premature and Pre Nan at 24 kcal/oz) and its digest was re-pinned. Until CP's
        copy has them, a CP order with either feed fails CP's packet check. A CP-repo PR. Synced, with
        PR #175's `tpnBagOverfull`, on NICU-Center-Point branch `claude/tpn-overfull-stop-1028` (2026-10-28).
      - ~~**Photograph the ZnSO₄ stock label before this release** (Vera, 2026-10-27).~~ **Done: the label
        reads elemental Zn 1 mg/mL, matching NeoFeed, and pharmacy was told (Pp, 2026-12-19).** The printed ZnSO₄ mL
        and the WFI now rest on pharmacy's written "1 mg/mL" of elemental Zn; a label reading 1 mg/mL of
        zinc sulfate salt would make the printed mL about 4.4× too small. **Pp's to do**, with the notice
        to pharmacy that this release prints ZnSO₄ mL and new Normal Requirement bands (Na, K, Ca, P, Mg).
      - **NPE:AA below 16 for more than 7 days on the Alerts page** (TPN team). Needs each saved row's IV
        NPE:AA, which no row stores; see the "persistent low NPE:AA" item below.
      - **Oral PO₄ stored in mg, not mmol** (nutrition unit, answering the September letter's item 2). The
        Daily_Log column holds mmol/d; changing it is a backend and data change (old rows are mmol).
      - **Feed Mg.** The nutrition unit says the Mg values are in the feed tables; `EN_DB` carries none, so
        the Magnesium tile is the TPN's only. Needs each feed's Mg from the book's pages, and an enteral Mg
        target before the tile can count it.
      - **Trade names** (meeting item 24, answered): Peditrace, Soluvit N, Vitalipid N infant and Glycophos
        keep their trade names; every other product reads generic, then brand. Not built: it moves printed
        labels and Center Point's copy, and the related "20% SMOF" questions go to the next meeting.
      - **HMF.** Asked which HMF and how much per 100 mL; the answer reads "รพ.จุฬาฯ ใช้ Enfalac preterm
        formula มาคำนวณตามสูตรที่ NICU ใช้". Whether BM + HMF means breast milk fortified with Enfalac
        Premature powder is for Pp to ask; `BM_HMF_24` is unchanged (Enfamil HMF, Chula p. 10).
      - **Unanswered or deferred** on the sheet: term rows for PN targets (§ 2.5 item 7), growth-velocity
        bands by GA (#158 item 2), the length/HC cm/wk colours (#158 item 3), HMF start at 40 mL/kg/d, the
        trend colours' × 0.7 / × 1.3 rule, the Na
        acetate label, the Ca–P precipitation curve (next meeting), ward acceptance (next meeting), PN
        weaning, week-1 P and K checks, Se/Cu/Mn, feeds-only TPN forms, how often dead space is 0, and the
        group C design order. The Na band from DOL 8 stays 2–5: Jochum gives preterm 3–5 and term 2–3, so
        it waits for the term rows. BM alternating with Infatrini: the nutrition unit asks the NICU team how
        it is ordered. Hi-Q Pepti Gastro and Nutramigen: label photos to come; 24 kcal/oz is mixed by
        proportion.
      - **The older-children question** came back as "เด็กโตคือ อายุมากกว่า 1 ปี" (by age, not ward) and
        "dead space คืออะไร": Pp to explain dead space to the team.
- [ ] 🩺 **safety · What the 2026-10-08 outside review left open** (`CHANGELOG.md` 2026-10-08 (2)). Its
      advice: hold routine pharmacy use until these close. Fixed already: the peripheral K⁺ maximum (#137,
      released by #138) and the dosing weight (that entry). The 0.1 mL rounding is the pharmacy item below.
      - ~~**Ward acceptance before the first routine order**~~ **Done, per Pp (Pp, 2026-12-19).** With synthetic infants on the ward's own phone,
        workstation and printer: ELBW small-volume salts; dosing below birth weight; outborn admission and
        DOL; peripheral K⁺ at and above 60, central at and above 200; lipid either side of the ceiling; MEN
        and feeds-only days; mixed PN/EN; a revision of a published order. Pharmacy reconciles the printed
        ingredients, prepared against delivered volume, Factor, WFI, the salt rounding and both sheets.
        Also: a draft after a network failure, two people editing one order, logout and a shared device.
        **Praew's to arrange.** The TPN team answered on 2026-10-25 that it will settle a date at its
        next meeting.
      - **The backend trusts the client's numbers.** It range-checks the totals but does not check route
        concentration limits or require an override reason before a publish. A signed-in account with a
        modified client can store safe-looking totals beside contradictory inputs.
        ➡️ 2026-12-30: one calculation serves both sides, and the backend recomputes each submitted
        order and records whether it agrees (`Calc_Check_Log`; `REFERENCE.md` § The backend's own
        calculation). It refuses nothing. Left, each on Pp's go-ahead after two to four weeks of rows:
        refuse an order when a recomputed stop holds, then when a total differs beyond rounding.
      - Decided, not to do (Pp, 2026-10-08): nurse order writes stay tied to `NURSING_LOG_ENABLED` (D5
        holds once the nursing form is on); the lipid rate stays graded on the 2-decimal figure shown.
        ➡️ 2026-11-07 (stakeholder walk N1): with the switch still off, a nurse account now saves only
        Intake/Output on a submitted order, and the backend refuses any other nurse Submit (`CHANGELOG.md`
        2026-11-07 (3)). D5 still takes over once the switch is on.
- [ ] 💬 **ops · Send one real help request** (`CHANGELOG.md` 2026-10-05). Shipped on 2026-10-06 by #136
      with backend `@62`. Left: send one from the app and check it reaches praew.tvl@gmail.com through the
      valhalla.team.th filter. Once PR #144 is live (`@64` first), send it from the topbar button on a phone,
      with a cropped picture, and check the forwarded copy still carries the attachment. As of 2026-10-09
      the only "[NeoFeed help]" mail in praew.tvl@gmail.com is the 2026-10-05 filter test, which Gmail
      showed in Sent alone, so the forward itself is unproven.
- [ ] ⚖️ **PDPA · Tell the DPO a help request can carry a picture** (PR #144, `CHANGELOG.md` 2026-10-09
      (2)). A screenshot of NeoFeed can show an infant's initials, bed and weights, and it leaves by email to
      a Gmail account. The form asks for names, beds and HN to be cropped out and shows the picture before
      it goes; nothing enforces it. The app strips EXIF. Goes in the same DPIA note as the four-letter name
      (§ Next) and D7. **Praew / DPO.**
- [ ] ⚖️ **PDPA · Check the live `Patient_Registry` for erased rows the refill already reached.**
      **Praew's to do** (Sheet access). Look for rows whose name (B) starts `[PDPA-erased` and whose dob (G)
      is not empty. A refill could only have run on 2026-09-24, from about 14:22 ICT to 21:17:37 ICT, when
      `@59` went live. `Audit_Log`'s `pseudonymize` rows name every erased sessionId, and none means there
      is nothing to check. For a hit, either clear that G cell by hand and note it here, or erase the
      record again, now that `@59` is live. The second way is audited, but it re-dates the marker to that
      day.
- [ ] 🩺 **safety · Before the 2026-09-22 TPN-team frontend ships, tell pharmacy and the TPN team what
      changed** (`CHANGELOG.md` 2026-09-22, "The TPN team's feedback"). **Praew's to do.**
      - The printed order is now **two sheets, for double-sided printing**. The front is the KCMH paper
        form's layout, with one row per product. The back is the compounding detail: Factor, stock mL, WFI.
      - The new **ZnSO₄ line is elemental zinc**, mg/kg/d; pharmacy confirmed the paper form means
        elemental Zn too, stock 1 mg/mL (2026-10-25). Since 2026-10-27 the back sheet prints its mL and
        the WFI counts it: tell pharmacy with the release that carries it.
      - MgSO₄'s in-bag mL now names its vial (10%/50%).
      - **Answers for the team.** GIR uses the delivered rate: Volume ÷ 24 is the Rate box, and dead space
        is not in it. MEN was not reproduced; ask for a screenshot of the number they saw move.
      - **K⁺ in the bag (2026-10-08).** The notice now says: **peripheral maximum 60 mEq/L** (it was 200;
        Praew), central 200. Above 60 a peripheral order cannot be saved or printed, and the form reads "max
        60". Orders saved before that release must be saved again before they print (`CONSTANTS_VERSION`
        2026-10-08.1), and a peripheral order saved at 61–200 only once its K⁺ is 60 or below. **It goes out
        after the release that carries it**, not before.
- [x] 🩺 **safety · Tell pharmacy: the pharmacy form changed on 2026-09-18 at 11:17 ICT** **Done: Pp told
      pharmacy (Pp, 2026-12-19).** (PR #77,
      `STATUS.md`). Every new NICU/SCN TPN order starts with 30 mL dead space and prints PREPARED
      figures, and Soluvit and Peditrace are × Factor, so on an overfilled bag their printed mL (and the
      components and WFI) differ from the KCMH worksheet's G43/G45 — 2.5 against 2.0 mL for a 2 kg
      infant on a 120 mL day. § Next asked for pharmacy to be told *before* this shipped, and nothing
      records that it was. **Praew's to do, or to tick if already done.**
- [ ] 🩺 **safety/product · The TPN team's meeting of 2026-09-28: 28 requests, in three groups.** The item
      numbers are those of Praew's meeting notes. Items 1 and 3 already work that way, so there is nothing
      to build, only the team to tell: Peditrace is × Factor, so it covers the line's volume
      (`calculator.jsx` `peditrace_vol`, since 2026-09-18), and lipid is dosed on the actual weight with no
      overfill (`lipidG`).
      - **A · Can do now — built in PR #129** (`CHANGELOG.md` 2026-09-28): 4 (no
        Nutritional Status), 6 (feed groups), 10 (dead-space chips 30 / 50 / 100), 11 (dextrose hint),
        14 (no grams column), 15 (no WFI in Step 2), 16 (g/kg/h to 2 decimals, typed hours), 18 ("20% lipid"
        on screen), 19 (P per mL), 25 ("สารน้ำเกินแผน"), 28 (no email at "แพทย์"). The parts of 6, 14, 16,
        18 and 19 that need the team are under B and C.
      - **B · Waiting for the team's numbers — Praew to ask.**
        - ~~**6 · New feeds.** Hi-Q Pepti Gastro 20 and 24 kcal/oz, and Nutramigen: per 100 mL kcal, protein,
          fat, CHO, Na, K, Ca, P and osmolality from the labels KCMH stocks. The nutrition unit will send
          the label photos; 24 kcal/oz is mixed by proportion (2026-10-25).~~ **Built 2026-11-24 from the Chula
          handbook** (Tables 13 and 14; Pp: "ใช้หนังสือเลย"): Nutramigen 20, Hi-Q Pepti Gastro 20/22/24/27
          (`CHANGELOG.md` 2026-11-24). Still open: compare with the KCMH labels when the photos come.
        - **12–13 · Phase.** The team chose Moltu 2021's three phases for "stable" (2026-10-25). Still
          open: who sets acute / stable / recovery, on what criteria, and which references follow the
          phase and which stay on DOL. Moltu's preterm table: energy 40–55 / 60–80 / 90–120, glucose
          3.5–5.5 / 5–7 / 7.5–10 mg/kg/min, AA 1–2 / 2–3 / 2.5–3.5. Today energy, lipid, Na and K switch
          by DOL, so "stable" would mean two things.
        - **14 · Amino acid for older children.** The team: an older child is one over 1 year (by age, not
          by ward), and asked what dead space means. Still open: Amiparen 10% and Aminoplasmal 15% by name.
        - ~~16 · Lipid~~ — **answered by Praew on 2026-09-28 and built** (`CHANGELOG.md` 2026-09-28 (2)): the
          pump rate stays at 2 decimals; ceiling amber above 0.13, critical above 0.17 g/kg/h; hours 1–24.
        - **17 · Vitalipid.** Answered 2026-10-25, and NeoFeed already does all three: Vitalipid N Infant
          only, none on a day without lipid, its fat not counted in lipid g/kg/d. The dose (4 mL/kg, max
          10 mL) was not asked back.
        - ~~20 · Na acetate~~ — **answered by Praew on 2026-09-28, after checking with the TPN team**:
          *"confirm with tpn team แล้ว 1 mL มี Na 3 กับ acetate 6 mEq"*. **Na 3 mEq/mL is
          `KCMH_STOCK.naAcetate`**, so every Na dose and printed mL stands; the Na half of "Confirm Na
          acetate …" below is closed. The team gives acetate as 6 mEq/mL. Sodium acetate is 1 : 1, so
          3 mEq Na/mL would carry 3 mEq acetate/mL, and 6 may be the osmolarity (6 mOsm/mL). NeoFeed shows no
          acetate today (`naAcet` feeds Na only), so nothing prints wrong. **Before acetate is ever shown (in
          mmol/kg/d?), read acetate and mOsm per mL off the vial label.**
          ➡️ *Later the same day:* Praew asked for acetate to be shown, then chose to wait for the label. The
          display is built (Step 4 caption and note, copied order) and switched off:
          `KCMH_STOCK.naAcetate.acetateMeqPerMl` is `null`.
          - [ ] 🩺 **Praew: photograph the Na acetate vial label; set `acetateMeqPerMl` from it (3 if the 6 is
            mOsm/mL) and add its row to `docs/CLINICAL_CONSTANTS.md`.**
            2026-10-27: the photo is in Pp's private notes. The vial reads "24.6% Sodium Acetate (1 mL
            มี Na⁺ 3 mEq, Acetate 6 mEq) (Osmolarity 12 mOsm/mL) 50 mL". So 6 is printed as acetate, and
            the osmolarity is 12, not 6. 24.6 % sodium acetate is 3 mmol/mL (1 : 1, about 6 mOsm/mL), so
            the label's acetate and osmolarity are both double the chemistry. Ask pharmacy before setting
            either; `acetateMeqPerMl` stays `null`.
        - **21 · Ca–P precipitation.** Whose curve (manufacturer or pharmacy) for K₂HPO₄ with Aminoven
          Infant 10 %, at which AA and Ca concentrations and temperature, and where it warns or stops.
          Glycophos is an organic phosphate, outside such a curve. The team: not yet, wait for the next
          meeting, add nothing (2026-10-25).
        - ~~23 · 26 · K⁺ and osmolarity by route~~ — **answered by Praew on 2026-09-28 and built**: central
          amber from 60; the KCMH 40 mEq/L stop is cancelled; no upper osmolarity limit on a central line.
          **Source search (2026-09-28):** peripheral 60 fits published neonatal practice, but central 200 is
          above every neonatal or paediatric source found (ANMF 2020 central ≤ 80; IWK Health NICU 120; IMSN
          2020: 200 mmol/L bags are adult critical care only). At the 3.5 mEq/kg/d IV K⁺ stop a bag reaches
          200 only below 17.5 mL/kg/d, so its critical alert would almost never fire. ESPGHAN 2018 gives no
          central osmolarity limit either; "central" should mean a checked central tip (Kolaček R 10.13–10.16).
          `docs/CLINICAL_CONSTANTS.md` has the sources.
          - [x] 🩺 **Praew / TPN team, before this ships: keep central K⁺ 200, or lower it (80–120)?** Answered
            2026-09-28: red above 120, and 200 as a maximum that cannot be ordered (`CHANGELOG.md` 2026-09-28 (3)).
          - [x] 🩺 **Peripheral K⁺ maximum.** The review of PR #129 found that switching a central bag above
            200 to Peripheral made it orderable with a reason. Praew: "max 200 ทั้งสองสาย" — built
            (`CHANGELOG.md` 2026-09-28 (6)). ~~Whether peripheral should stop lower than 200 is for the team.~~
            **Answered by Praew on 2026-10-08, in chat: "เพดาน K⁺ สาย peripheral จะให้อยู่ที่ 60"** — built
            (`CHANGELOG.md` 2026-10-08). Above 60 a peripheral bag cannot be ordered; there is no confirm tier left
            on that route.
        - **24 · Trade names.** Answered 2026-10-25 (Peditrace, Soluvit N, Vitalipid N infant and Glycophos
          are the only ones of their kind); the renaming is in the 2026-10-25 item at the top of § Now.
        - **The edges of what A built.** The team will take these to its next meeting (answer of 2026-10-25). 18: the form still ticks "20% SMOF" on the KCMH paper form's own list,
          and the copied order names SMOF: change them too? 11 and 14: the form keeps "g in bag", as the paper
          form has it: fine? 6: built as groups, not as new names: the right reading? 25: "สารน้ำเกินแผน": the
          right words? (19 is answered: the split is removed from the screen and still calculated.)
      - **C · New design work** (each needs a design Praew signs off; some also need B's numbers).
        - ~~**7 · 8 · Feeds.**~~ Built 2026-10-28 (#182: each feed a milk, then its kcal/oz). Brand and concentration chosen separately; a second feed with its own volume
          and feeds a day (BM alternating with PF, unequal counts) in place of the fixed 50 : 50
          "FBM 24 ↔ Infatrini 30". Touches `calcInput`, `Daily_Log`, the form and Center Point's packet.
        - **2 · Phosphate typed directly**, in which unit and landing in which salt. Today P follows the
          Na or K typed for Glycophos or K₂HPO₄.
        - **5 · Liver and renal dysfunction in the app**, saved with the order and printed ticked; decide
          whether they prompt anything (Peditrace's Mn and Cu in cholestasis, for one).
        - **9 · 28 · Acknowledging red alerts.** ~~A tick per red alert before Print~~ built 2026-11-12; since 2026-12-01 only five red lines ask for a tick (Osmolarity, K⁺ concentration, Lipid rate, TPN weight far from automatic, Glycophos unit); NPE:AA and nine that take a reason ask for none, Pp (ticks on
          screen, printed in the red box, not saved to the row). Still open: the front sheet lists the critical alerts with a tick and a signature, and has a
          "ยืนยันการสั่ง" box for the sticker and signature.
        - **19 · 27 · A pharmacist view.** How many TPN orders there are; Submit = compound, Save draft =
          may be waiting for labs, do not compound yet. The "ถึงผู้ป่วย + คาสาย" split left the doctor's
          screen on 2026-09-28 (Praew: calculated, not shown); a pharmacist view could show it again. Joins
          "Pharmacist role" in § Later. **Pp, 2026-11-01:** an order with no TPN never shows there as waiting
          for TPN, so pharmacy can count drafts and submitted orders in real time and estimate how many
          bags to make that day ("ถ้าอันไหนไม่มี TPN ก็จะไม่ไปขึ้นในหน้าจอของเภสัช"). `D.orderIsNoTpn` (PR
          #206) is the rule to count by: the tick, or a submitted order from before it with no TPN. A
          draft is never read as No TPN, since its TPN may not be filled in yet.
        - **26 · Alert tiers.** Confirm with a reason (osmolarity, K⁺) versus a hard stop. Over the
          largest bottle (1,250 mL) is a stop since 2026-10-27 (Pp: "ห้ามสั่ง").
          So are components over the prepared bag since 2026-10-28 (`CR-BAG-OVERFULL`; Pp again,
          2026-12-30: "ห้ามสั่ง"): no Submit and no Print, with or without a reason.
        - **12 · 13 · The phase field, and glucose g/kg/d as large as GIR**, once B has the ranges.
- [ ] 📈 **ops · `Audit_Log` growth — now with a hard limit.** The poll adds **15 `readRegistry` rows per
      hour per open tab**, and Google Sheets caps a **workbook** at 10,000,000 cells — empty grid cells
      included. A tab made by `insertSheet` is 26 columns wide, so each 4-column audit row costs 26
      cells; at the limit **every bedside save fails** (the audit append fails silently, the writes
      don't). **Manual step for Praew: delete columns E:Z of the live `Audit_Log` tab** (no data lost,
      ~6.5× headroom); `sheetHealthReport()` reports the grid size. **Measured 2026-09-18: 1.6 % of
      the limit** (workbook 158,024 cells; `Audit_Log` 1,630 rows × 26 columns = 42,380), so the trim
      is not urgent. Still decide a retention/rollup policy. `PRD.md` § 6 M1 counts *distinct actors per week*, never row counts, so a rollup must not
      break that — `test/verify-usage-metrics.cjs` test 9 already fails if it does.
- [ ] 🧹 **data · What `sheetHealthReport()` found in the live Sheet on 2026-09-18** (Praew — Sheet
      edits, not code):
      - one **Transferred** record's stored first weight is `3`, kilograms where grams belong. `@55`
        refuses any edit of that record until the cell is corrected. The row is named in the private
        review file (`NEOFEED_REVIEW_2026-09-17.md` § 11), not here;
      - **7 Active records have no `Daily_Log` entry in 30 days.** Check whether those infants are still
        on the unit; each Active record stays on every ward device and in every sync;
      - **3 `Daily_Log` rows have a blank sessionId**, so no infant owns them.
      - **2026-10-29, at the `@66` gate: one record fails `_validateMeasureArray`**
        (`measurementArraysFailingValidation: 1`), so a ward edit of that infant may be refused. Since
        PR #202 the report names its row and column in `measurementCellsToFix`, once that code is in the
        script's HEAD (`clasp push`; no new deployment is needed to run it from the editor). Name a Sheet
        version, fix the cell by hand, run the report again. A corrected weight becomes the starting
        weight of the infant's next order (`calculator.jsx:721`).
- [x] 🔒 **security · Flip `GOOGLE_HD_ENFORCE` after one normal week on the new backend** ✅ **Done 2026-11-11:
      backend `@70`, PR #243, after Pp checked every `hd_seen_<domain>` read "yes" (`STATUS.md`).** (`@55` live
      since 2026-09-18, so on or after 2026-09-25). Check the
      Script Property `hd_seen_chula.ac.th`: `"yes"` → set the flag to `true` and redeploy; `"no"` →
      someone signs in with a non-Workspace Google account for that domain and needs a password
      account first. Steps are in the comment above the flag. **Since the 2026-09-22 Chula domain
      list there are five `hd_seen_<domain>` properties to check. The four new ones started recording
      with `@56` on 2026-09-22 (16:34 ICT)**, so for them the week ends on or after 2026-09-29.
- [ ] 🔒 **security · Clear the old password on each Chula-domain row once its owner has signed in with
      Google.** The domain change itself is live (`@56`, 2026-09-22 16:34 ICT). **Praew's call:**
      Chula-domain Staff rows that already hold a password keep it — Google sign-in works for them
      either way. Once each such person has signed
      in with Google, `clearStaffPassword(email)` removes the password, per "ไม่ต้องมาสร้าง password
      ที่นี่". Not before: a Workspace admin can block Google sign-in to outside apps, and then the
      password is that person's only way in.

- [ ] 🩺🔒 **safety · Exercise the live stack (`@56` + `release` = `edbd11f`) in one bedside session.**
      ✅ *2026-09-18:* a real login and a real save on `@55` (Praew), right after the switch, from the
      old `sync-poll-0916` frontend. The review frontend has been live since 09:10 ICT and the ward
      requests since 11:17 ICT; nobody has reported using either, so every line below is open.
      *2026-09-22:* two more frontend releases, #85 (17:39 ICT) and #88 (21:15 ICT), equally unused so far.
      Everything shipped 2026-09-12, 2026-09-15 and in the 2026-09-18 frontends is verified as
      *deployed*, none of it as *used*. One session closes the lot:
      - *(no bedside needed)* the newest `Daily_Log` rows' `appVersion` (column AG), or a printed
        order's footer, reads `b=f48894ce64;d=ce3e213cfe;…;a=47c3f626cb` with constants `2026-09-18.1` —
        the live frontend's stamp since 2026-09-22 21:15 ICT, in full in `STATUS.md`;
      - a real login and a real save;
      - **edit a saved order without saving → Print must refuse**;
      - **K 5 mEq/kg/d → Save must demand a reason, and that reason must appear on the printed form**;
      - check the new printed lines (HN/AN boxes, saved-by/time/revision, changes vs the previous order);
      - a real Delete;
      - *(2026-09-15)* **from a second device, register or move an infant onto an occupied bed → the
        server must refuse it**;
      - **open a discharged record whose bed was reused → it must still save**;
      - glance at the NICU/SCN gate for any bed held by two Active infants, which is now unsaveable
        until one is transferred.
      - *(2026-09-17 review, live since 2026-09-18 09:10 ICT)* the login screen must render, not stay
        blank; leave a workstation untouched 30 min → it must log out
        with the idle notice; correct a birth weight on an infant with a saved order → Print must
        refuse with the dosing-weight banner; enter a growth measurement on one device and edit the
        same infant's diagnosis on another that has not synced → the measurement must survive; an
        infant on full feeds must no longer demand a lipid/K override reason;
        `valhalla-health.github.io/neofeed/` must land on the Thai "moved" page (its guard now runs
        from `boot.js`).
      - *(2026-09-18 ward requests, live since 11:17 ICT)* a MEN feed moves no tile; the Magnesium tile
        shows; Aminoplasmal 15% is not offered; a new NICU/SCN order starts at 30 mL dead space and
        prints PREPARED figures; the Soluvit and Peditrace rows print "× Factor → delivers …".

      Stubs model neither `CacheService` eviction nor `LockService` contention, so **only a person
      can close this.** Supersedes the `@53`/`@50`/`@47` versions of this item.
      ➡️ 2026-11-17: the stamps above are long superseded (live: `release` `198faf7`, backend `@75`); the
      bedside checks themselves are still unrecorded.
      ✅ **Deployed 2026-08-26** — TEMP-DEBUG reverted, and the server-side plausibility guard
      (`0004d5c`) is finally live after never having been deployed at all. What remains is the human
      half, and it is now worth more than before because one session discharges three things at
      once: the standing *"auth changes never exercised outside a stub"* item, confirmation that
      `Daily_Log` AF–AG actually fill with `2026-08-26.1`, and a first real Delete. Stubs model
      neither `CacheService` eviction nor `LockService` contention, so **only a person can close
      this.** Supersedes the old `@47` version of this item.
- [ ] 🧹 **chore · Run `applyLogHeaderColumns()` once from the Apps Script editor** (a step of the TPN-room
      stickers' deploy, `REFERENCE.md`, which closes this). Adds the
      cosmetic `constantsVersion`/`appVersion` labels to `Daily_Log` row 1. Purely presentational —
      the columns are read and written by index and already work without it. It executes as the
      signed-in user and may raise an OAuth consent, **so it is Praew's to run.**
- [ ] 🩺 **safety · Small-volume rounding on the pharmacy form — both stock strengths are now confirmed.**
      Na acetate 3 mEq/mL and KCl 2 mEq/mL were confirmed on 2026-09-28 (below); what stays open is the
      0.1 mL rounding of small stock volumes. History: both strengths were *inferred* from the KCMH worksheet's divisors, not read off an explicit
      strength label. **These corrected concentrations change the mL printed on every order form** —
      the highest-stakes open item in the repo. Blocked on a physical check in the ward, not on code.
      ⬆️ **Now answerable after the fact:** since `@50` (2026-08-26) every saved row and every
      printed order carries `CONSTANTS_VERSION`, so when the shelf check lands, *"which orders used
      the old divisor?"* has an answer. Rows written **before** 2026-08-26 have a blank AF and
      cannot be attributed — that set is now fixed and will not grow.
      ⬆️ **2026-09-17 — the same pharmacy check must cover how small volumes print.** Stock volumes
      for NaCl, Na acetate, KCl, Glycophos, Ca gluconate, Soluvit and Peditrace are rounded to
      **0.1 mL** (K₂HPO₄ and MgSO₄ to 0.01): for a 500 g infant "NaCl 0.5 mEq = 0.1 mL" is really
      0.34 mEq (−32 %), KCl/Na acetate +20 %. Praew (2026-09-17): the Na dose itself may still be
      wrong — confirm with pharmacy before changing either. `verify-review-0917-calc.cjs` § 6 pins
      today's printed figures so nothing drifts meanwhile.
      ✅ **2026-10-27 — the rounding is settled** (the question sheet's item 4): pharmacy measures to
      0.1 mL, so every stock mL prints one decimal, half up (Pp: "1.25 > 1.3 ml"), K₂HPO₄, MgSO₄,
      ZnSO₄ and heparin included, and an ordered stock that rounds to 0 mL cannot be ordered
      (CHANGELOG 2026-10-27 (4)). The ±30 % error of a 0.1 mL line in a 500 g infant stays: it is
      what the syringe measures.
      - [x] 🩺 **Pp: a dose under 0.1 mL that rounds up to 0.1 prints with nothing red** (Vera,
        2026-10-27, finding 2), up to twice the ordered amount. Worst with an order that still carries
        the legacy 50% MgSO₄: 600 g, 60 mL, no dead space, Mg 0.4 mEq/kg needs 0.059 mL and prints
        0.1, so 0.68 mEq/kg reaches the infant. Her options: refuse a 50% order at Submit (KCMH stocks
        10% only), or a caution when the printed mL is off the ordered amount by more than a set share.
        ✅ 2026-10-27, Pp: "ไม่ได้ใช้ 50% MgSO4 ที่จุฬาเป็น 10%MgSO4", and the orders saved as 50% were worked out on 10%
        too, so the 50% path is gone (#171): every order computes and prints MgSO₄ 10%. Her answer
        covers the 50% vial only.
      - [x] 🩺 **Pp: a caution when rounding moves a small dose a long way?** For the stocks still in use,
        a dose of 0.05–0.099 mL prints 0.1 with nothing red: 0.1 mEq of KCl prints 0.1 mL, which is
        0.2 mEq; ZnSO₄ 0.07 mL prints 0.1 (+43%). In a 500 g infant this is common (NaCl 0.5 mEq/kg is
        0.073 mL). Vera's second option, a caution when the printed mL is off the exact mL by more than a
        set share (Vera, #171 third run).
        ✅ 2026-10-27, Pp: "ไม่ต้องมีคำเตือน ยาตัวอื่นพิมพ์ 0.1 mL ตามที่ตวงได้จริง". No caution; closed.
      ✅ **2026-09-28 — Na acetate confirmed** (B · 20 above): Praew checked with the TPN team, and 1 mL
      carries Na 3 mEq, the value NeoFeed already uses. ✅ **2026-09-28 — KCl confirmed**: Praew, "KCl 2 mEq/mL
      ถูกต้อง", the value NeoFeed already uses. **Still open: the small-volume rounding above.**
- [ ] 📈 **product · M1, weekly active users — ⚙️ BUILT 2026-08-21, NOT YET RUN.** `usageMetrics()` +
      `getUsageMetrics()` are in `gas-backend.gs`, pinned by `test/verify-usage-metrics.cjs`
      (30 assertions, green). **The number still does not exist**, because nothing has read the live
      sheet yet. To close this: run `getUsageMetrics()` **once from the Apps Script editor** — it is
      not on the `doPost` path, so **no redeploy is needed** — and it is **already deployed**
      (`@47` onward, still present in `@50`), so it is sitting in the live project waiting to be
      called. It executes as the
      signed-in user and may raise an OAuth consent, which is Praew's to approve. **Still
      deliberately not wired to `doPost`**: it was kept off the auth deploy so that release carried
      nothing but the security fix. Wire it when a UI actually wants the number.
      Definition and the two hard constraints: `PRD.md` § 6.
- [x] 📈 **product · NF-02 (M4), completed calculations per ward per week — ⚙️ BUILT 2026-10-28, NOT
      DEPLOYED (PR #178).** ✅ **Both steps done by 2026-11-17: `getUsageWeekly` is in backend `@75` (deployed
      from `main` at `e1d99cd`, which contains #178) and in the live frontend (`release` `198faf7`).** `Usage_Log` (`ts | week | ward | type`, no patient field) gets one row per TPN/EN order
      first saved as submitted; `usageWeekly()` and the editor-run `getUsageWeekly()` count it per ward
      and type, pinned by `test/verify-usage-log.cjs`. **The Admin page draws it** (Pp, 2026-10-28: "ได้"):
      the admin-only `getUsageWeekly` action returns the last 12 weeks, and a Usage card shows one
      stacked bar chart per ward (`test/verify-admin-census.cjs` § 5, `verify-admin-usage-1028.cjs`). To
      close, in this order, both Pp's steps: the backend deploy (`REFERENCE.md` § Backend (GAS); no new
      scope), then a `main → release` frontend release. A frontend released first shows ยังไม่มีข้อมูล
      on the card until the backend lands. The Sheet formula in `REFERENCE.md` still works without either
      release. Left out on purpose:
      - **The quick calc is not counted** (Pp, 2026-10-28: "ไม่นับ"). It sends nothing to the backend, by
        the ward's own request ("ข้อมูลในนี้จะไม่เซฟลงกูเกิลชีท"). Counting it would take a new signed-in
        action fired once per Copy in quick-calc mode (the one moment a number leaves that page), a
        frontend release, and Pp telling the ward first.
      - **NF-31, per-user counts: not built** (Pp, 2026-10-28, answer 5 on #178: "ก"). M1's
        `getUsageMetrics()` (above) already gives weekly users as an aggregate, distinct `actorEmail` per ISO
        week, so no column E. Were it ever wanted: a salted SHA-256 of the signed-in email, and `PRD.md` § 6
        constraint 2 (no per-staff figure) changes first.

## ⏭ Next

- [ ] 🛠 **Ops · The Settings page cannot edit Script Properties, and four documented steps still send the reader there
      (found 2026-12-29).** The editor's Project Settings page is read-only once a project holds more than 50 Script
      Properties, and the live project does. `PAED_ENABLED` has its own functions since then (`paedSwitch`,
      `openPaedSwitch`, `closePaedSwitch`). These steps in `REFERENCE.md` cannot be done on that page either:
      (1) **recovery:** set `SPREADSHEET_ID` to the copy's ID (disaster recovery, step 4); `setConfig(spreadsheetId,
      clientId)` takes arguments, which the editor's Run button cannot give. First of the four: a damaged Sheet waits on
      it. (2) **MyBreastmilk push:** delete `MYBM_PUSH_ENABLED` to stop it, set it to `true` to start it. (3) **Lockout:**
      delete the `fail_…` property to lift one at once (also `docs/MAINTAINER_SETUP.md`). (4) **Nursing log:** set
      `NURSING_LOG_ENABLED` to `true`. Bringing the count under 50 (a property per account's session epoch and sign-in
      record) is a second way out, and a larger change.
- [ ] 📊 **QI · `usageMetrics` counts an `editor:` actor as a user (found 2026-12-29, cold read of the switch functions).**
      It skips `trigger:` actors and the actions in `NON_USAGE_AUDIT_ACTIONS`; an `editor:applySkWardsGrant`,
      `editor:openPaedSwitch` or plain `editor` row adds one "user" to its week. No ward screen reads the figure. Skipping
      `editor` actors changes weeks already counted, so it gets its own PR and Pp's word.
- [ ] ⚖️ **PDPA · The QI export (2026-11-07) waits on two answers — Praew / DPO.** `exportQi()` is built and
      tested, not deployed (`CHANGELOG.md` 2026-11-07 (2)).
      1. **Lawful basis.** `REFERENCE.md` § PDPA: the Sec 26(6) treatment basis does not cover a QI export. QI
         as part of the hospital's own care quality, or research under Sec 26(5)(e) with IRB approval, is the
         DPO's call, before the first real export.
      2. **A Thai diagnosis is `[REDACTED]`** (free Thai text can hold a name), so the local checker cannot map
         it. Keep that, or pass Thai text through for the checker to map on the PC.
      3. **An erasure and a CSV already downloaded.** `pseudonymizePatient` clears `QI_Export`, but a copy on a
         PC or with an analyst keeps the infant's rows. The erasure procedure needs a step for it: a list of
         who holds which export, and a way to give the infant's `research_id` per project (none is built).
- [ ] ⚖️ **PDPA · `QI_WeeklyTotals` (2026-12-24) waits on three answers — Praew / DPO.** Built and tested, not
      set up (`REFERENCE.md` § QI: weekly totals).
      1. **Lawful basis for totals.** The same question as the QI export above, for aggregates.
      2. **An erasure and a written row.** A row is written once and an erasure does not lower it: rebuilding it
         would show the erased infant as the difference. Keep written totals as they are, or blank every row the
         infant was in.
      3. **The threshold.** 5 infants here by Pp's word; tables made from `QI_Export` use cells of 7 or fewer.
      A pull from outside the Sheet (a route, a key, a schedule) is not built and waits on the first answer.
      Whatever leaves the Sheet, it is this tab's weeks or `QI_SubmitTimes`' days, not both for the same weeks: the
      two subtracted show an erased infant's orders (`REFERENCE.md`).
- [ ] 🧹 **chore · praewpp-workspace: the local checker reads the one `QI_Export` CSV.** A `--check-only` mode
      for `neofeed_pseudonymize.py` (PR praewxtvl/praewpp-workspace#80): the identifier scan and the k-report on
      the downloaded CSV, a small-cell rule (≤ 7 suppressed or rounded to 5) for any table made from it, and the
      diagnosis map read from the `diagnosis` column. Not this repo.
- [ ] **product · Two leftovers of #223 (FBM 24 ↔ Infatrini 30 off Step 2's list, 2026-11-06), for Pp.**
      1. The Formula reference page still lists FBM ↔ Infatrini under "High-energy / Mixed" (`app.jsx`
         `FormulasPanel`). It is no longer orderable; taking it off is Pp's call.
      2. Vera's 🟡 on #223: an order saved on `FBM_INF_MIX` reopens with a feed Step 2 does not offer, and
         picking a milk then shows no "kcal/oz X → Y" notice (`calculator.jsx` `EnFeedPicker`, gated on `at`),
         so the kcal/oz can change with only the kcal/100 mL hint to say so.
- [ ] 🩺 **safety · Growth chart past the Fenton rows: decisions for Pp** (2026-12-26, `CHANGELOG.md`).
      1. ✅ **Where Fenton hands over to WHO: at 50 weeks, built 2026-12-27** (Pp: "เรื่อง fenton to who ลองทำถึง
         50 wk"). The 42.5–50 week rows were solved from fentongrowth.ca as 36.5–42 was, and the line moved
         from 42+0 (where WHO's weight curves sat 196–309 g below Fenton's) to 50+0.
      1b. **Which age is 0 on WHO past 50 weeks: PMA 40 (built) or PMA 40.5.** Fenton's median at PMA 50.0 is
         WHO's at 9.5 weeks of age to the gram, so Fenton's chart joins WHO with age 0 at PMA 40.5. The app
         reads WHO at corrected age, PMA − 40 weeks, where WHO's curves sit half a week of growth higher
         (weight 75–118 g): a weight on Fenton's 50th at 50+0 reads WHO's 43rd–45th the next day, and one
         on Fenton's 3rd reads about WHO's 2nd, so an infant at the 3rd or 4th can read "<3rd" a day later
         from the change of reference alone (Vera, 2026-12-27). Read at PMA − 40.5 the two would meet and
         the line could go. Pp to say which.
      2. ✅ **Which age on WHO: decided 2026-12-27.** Pp: "ถ้าเด็กครบกำหนด ใช้ตาม who เลยได้". An infant born
         at 37+0 or later is on WHO from birth, at age since birth; one born before 37+0 is on Fenton and
         then on WHO at corrected age (PMA − 40 weeks). Before this a term-born infant was on Fenton by PMA
         up to 42 weeks, and a weight on Fenton's 50th at 42+0 read WHO's 12th for a boy born at 37+0 and
         the 82nd for one born at 41+0.
      3. **A term-born infant's DOL-1 point.** Left as it was: a size at birth, read on Fenton's Birth size
         evaluation at the exact GA (Pp, 2026-10-17 and 2026-11-16), and while it is the only measurement
         the chart is Fenton's. WHO's day-0 row is one standard for every term birth, so on it a birth
         weight of 2500 g is about the 3rd centile for a boy at any GA from 37 to 42 weeks; on Fenton it is
         about the 14th at 37+0. Pp to say whether the DOL-1 point moves to WHO too.
- [ ] 🩺 **safety · Three growth questions from the 2026-10-17 provenance audit, for Pp.** The same audit
      found the Fenton rows drawn half a week early, fixed on 2026-10-17 (`CHANGELOG.md`). These three
      were left as they are until Pp decides:
      1. ✅ **Built 2026-10-19 for weight** (`CHANGELOG.md`): Pp asked for the closest match to Fenton, so
         weight from 36.5 wk now reads `FENTON_WEIGHT_GROWTH_LMS`, solved from fentongrowth.ca (70 points
         within 0.44 centile points). Length and HC followed on 2026-11-16: `FENTON_LENGTH_GROWTH_LMS` and
         `FENTON_HC_GROWTH_LMS`, solved the same way (`CHANGELOG.md` 2026-11-16). What follows is the finding as it stood.
         ~~**After 37 weeks the size-at-birth rows are not the growth chart.**~~ `FENTON_WEIGHT` is the
         size-at-birth (completed-week) table. Fenton's growth-monitoring chart follows it to about 37 weeks,
         then bends to meet WHO at 50 (Fenton 2025 Table 3: the curves match the data, and assign size
         for GA, up to 37 weeks). With the rows at GA + 0.5 (2026-10-17), from 38.5 to 41.5 wk the app's
         p90 / p97 sit up to ~310 / ~420 g below the official chart (girls, 41.5 wk), its p50 up to ~120 g
         below, and p3 / p10 within about ±60 g (audit § 1d, digitised chart). A girl on the official 90th
         at about 41½ weeks reads ">97th". Fenton's own calculator agrees (`test/verify-fenton-official-1017.cjs`,
         10 points from 37 wk): mean gap 3.3 centile points, worst +10.2 (boy 41+4, 4325 g, ~90th against
         the 80th). The half-week shift helps at 37–39 wk but moves the points from 40 wk a little further
         off than on 55d893d (Vera, PR #158, fourth run). The Weight tab carries no note there; the Length
         and HC tabs do. The fix needs the monitoring rows (Fenton's LMS, by email) or a decision.
      2. **Growth velocity's 15 / 10 g/kg/d grading is not from ESPGHAN 2022**, though the screen says
         so (`data.js` `GROWTH_VEL_TARGET` / `GROWTH_VEL_CRITICAL`). ESPGHAN gives a GA-specific fetal band
         (20–23 g/kg/d at 23–25 wk down to 10–13 at 35–37), so a median-tracking infant reads amber from
         about 33 wk and red from about 37.
      3. **The length/HC cm/wk colours** (`fenton.jsx` `GrowthVelocity`: 0.5–1.0 green, amber 0.3–0.5
         and 1.0–1.3, red below 0.3; above 1.3 length is amber with "เพิ่มเร็วกว่าปกติ ลองวัดซ้ำ" and
         head is red, since 2026-12-20) have no source, and Fenton 2025 Table 2 puts the median length
         gain at 1.4–1.5 cm/wk at 23–31 wk, which now reads "faster than normal, measure again" at the
         reference median. Pp kept the wording on 2026-12-21; the colours still have no source.
      4. **Under birth weight again, but climbing, grades green** (Vera, PR 348, older than it). BW 1000 g,
         above it on DOL 10, back under on DOL 11 and rising daily to 985 g on DOL 17: the DOL 11→17 window
         reads about 19 g/kg/d "ok" with no alert, where an infant that never regained gets the amber
         "Birth weight not regained" at the same weight. Option: past `REGAIN_EXPECTED_BY_DOL`, a warn
         whenever the latest weight is under birth weight, whatever the velocity. Pp to decide. The same gap
         hides a fresh fall when weights are sparse: DOL 5 850, 6 860, 8 900, 9 950, 10 1005, 12 1040, 15 990
         reads 15.2 g/kg/d "ok", since the rise was five days ago and the window starts at the nadir.
- [ ] **cleanup · `confirmOverwrite` is unused since 2026-09-27.** `registerPatient` still accepts it and
      writes a registration over the record that holds the id, which would file one infant's Daily_Log
      under another's name. No client sends it: a taken id is drawn again. Remove it, and the 2026-09-24
      decision it served, with the next backend change. Needs a `clasp` deploy.
- [ ] **product · a foreign name with one letter, or with no surname** (a Myanmar "U", a single-name
      mother) still cannot be registered: each part needs two English letters. Rare. Pp to say whether to
      allow a one-letter part or an empty surname for ชาวต่างชาติ.
- [ ] 🧱 **ux/infra · Loose ends from the bed-transfer review (2026-09-27).** Found while tracing the bed
      moves (`CHANGELOG.md` § Session 2026-09-27). None of them misplaces an infant, so none was built.
      1. **The phone sweep cannot see one box printing over another.** `verify-phone-sweep.cjs` flags
         content cut off inside an `overflow: hidden` box. The parked chip spilled over the Name column
         with overflow visible, so it passed. `verify-bed-transfer-0927.cjs` § 7 now measures bed
         cells. A general probe would compare each table cell's drawn content with its column.
      2. **Switch patient on a phone styles its cells by position** (`.picker-row > span:nth-child(n)`
         in both shells). That rule was written on 2026-05-28 for the old order (name first). The same
         day the columns were reordered with the bed first, and the rule was not updated. So on a phone
         the bed chip is drawn large and the name small and grey, the reverse of the rule's own comment.
         It is readable, but give the cells classes and decide which one leads.
      3. **An infant never given a bed shows an empty pill** in the Bed column (`BedChip` with a blank
         `currentBed` and no history). "—" would say it.
      4. **"SCN 01" ≠ "SCN 1"** in `normalizeBed`/`_normBed` (already listed under the 2026-09-23
         review, below) is the one bed-label gap left.

- [ ] 🩺⚖️ **product · ชื่อ + นามสกุล and the ward search (2026-09-25): three loose ends, all "later" (Pp).**
      Built in `CHANGELOG.md` § Session 2026-09-25 (2) and (3), pinned by
      `test/verify-ward-requests-0925.cjs` and `test/verify-phone-sweep.cjs`. Pp answered on PR #123
      (entry (4)): the topbar switcher stays unit-wide, the foreign-name rule is confirmed, and these three
      wait.
      1. ~~**The server's duplicate-id message still says "แก้ชื่อย่อ"**~~ **Done 2026-09-27**
         (PR #127): a new id is random, a taken one is drawn again, and no message
         names initials. Live with the next `clasp` deploy (`CHANGELOG.md` 2026-09-27 (2)).
      2. ⚖️ **Tell the DPO the name holds four letters now.** It held two (one letter of each name), and
         now holds two letters of each, with no vowels or tone marks, or two English letters of each for a
         foreign infant. It is Pp's decision, for finding and identifying an infant. A new infant's id
         carries nothing since 2026-09-27 (`NF-` and six random digits), and a patient's order has had no
         Copy since 2026-10-28; no full name is stored. It belongs in the next DPIA note, beside D7.
         **Pp: later.**
      3. **One look on a real iPhone (Safari).** `test/verify-phone-sweep.cjs` checks 24 device sizes, but
         only in Chromium; the cloud container has no WebKit. Check two things there:
         - the calculator with every step open;
         - the login in landscape.
         Everything used is supported from iOS 16. Older iOS opens a step without its slide.
         **Pp: later.**

- [ ] ⚡ **perf · Login speed: fixes 1–4 LIVE 2026-09-25 (`release` = `e05a78d`, backend `@60`); the rest
      waits on numbers.**
      Pp: "login เริ่มช้า … จะทำยังไงให้เร็วขึ้น lean ขึ้นได้". The diagnosis and what was built are in
      `CHANGELOG.md` § Session 2026-09-24 (11). In short: the first sync now rides in the login reply,
      a request opens the Sheet once, login fills the staff cache, the ward sync drops superseded
      rows, a temp-password account syncs as soon as it changes its password, and both ends measure.
      Pinned by `test/verify-login-speed-0924.cjs`.

      **To close:**
      1. ✅ Deploy both halves. The frontend went out in release PR #120 (2026-09-24, 23:58 ICT), and
         the backend as `@60` (2026-09-25, 12:11:30 ICT; comments on #120 and #119).
      2. Read the numbers: the admin dashboard's "Sign-in on this device" line, and the
         `{"timing":…}` lines under Apps Script ▸ Executions. Decide from those which of the items
         below is worth its risk.

      **Not built, each needs a decision** (the 2026-09-24 diagnosis, ranked):
      - **calcInput on demand.** It is about 55% of every synced row. Fetch it when an order is opened
        for edit or print. Clinical: an old order can no longer be reprinted offline. PDPA: less data
        on each device. Needs `clasp` + frontend.
      - **Sync only the last N days per infant**, and the full history when one is opened. This stops
        the growth, but the trend graph, alerts and census need clinical review first.
      - **At most one `readRegistry` audit row per user per N minutes.** It must keep M1 (distinct
        users per week). The DPO decides, because Audit_Log is the PDPA s.39 record.
      - **Take the password-attempt counter off the global script lock**, so a sign-in stops queuing
        up to 5 s behind order saves at shift change. Needs a security review of SEC-B5.
      - **Do not lower the 3,000 hash rounds.** A PBKDF2 "v3", rehashed at each account's next login,
        could be stronger at the same speed. Needs a security review.
      - **Minify and defer `calculator.js`.** This only affects the page load before the login screen.
        Long-term caching needs hashed file names, because the hosts ignore `?v=`.

- [ ] 🩺⚖️ **product · UX roadmap #4: the nursing I/O form + PDPA — ⚙️ BUILT 2026-09-24, SWITCHED
      OFF: `NURSING_LOG_ENABLED` waits for D7 (DPO sign-off).** Pp decided § 8 of `docs/NURSING_FORM_SPEC.md`
      the same day, and it was built to those answers (`CHANGELOG.md` § Session 2026-09-24 (5)):
      - daily totals only (D1);
      - an "I/O ประจำวัน" card + form on each infant's Dashboard;
      - the weight goes to the growth store;
      - the nurses' record is a one-tap offer on a new order's Intake/Output, and the weight is
        prefilled (D4);
      - nurses compute but no longer save or Submit orders (D5).

      Pinned by `test/verify-nursing-backend.cjs` and `test/verify-nursing-frontend.cjs`.

      **To close:**
      1. Release the frontend and `clasp push` the backend, in either order. Both are inert while the
         switch is off, so they can ride any release.
      2. D7: the DPO signs off spec § 6 (and the 26(5)(a) citation below). Praew, 2026-10-08: the
         hospital's DPO role sits with IT; she is drafting the letter to IT.
      3. Set the Script Property `NURSING_LOG_ENABLED` = `true`. **Only after step 1's frontend is
         live**: an old frontend has no I/O card, and its nurses would be refused order saves with
         nowhere to record I/O. To switch it off, delete the property (it takes effect on the next
         sync).
      4. **Before step 3, fix Print ทั้งหมด for nurses** (Pp's review of #224, 2026-11-07). With the
         switch on, a nurse takes no edit lock (`app.jsx` `CalculatorView`: `useDailyLogLock(…,
         ordersReadOnly ? "" : token)`), so a nurse's Print ทั้งหมด run never sees that a doctor has an
         order open, and collects it. A nurse may be the one who prints (Pp, 2026-11-06). The run
         needs the lock's answer (a read-only check is enough) whatever the role.

      **Still open:**
      - D6: retention is indefinite for now, to settle with the DPO.

      D4 is settled (Pp: "หมอพิมพ์เอง"). The prescriber types Intake/Output, and the nurses' record is
      a one-tap offer. The weight is prefilled from `D.currentWeight` on or before the order's
      day, the nurses' morning weight included (`CHANGELOG.md` § 2026-09-24 (6), (8)).
- [ ] ⚖️ **PDPA · The lawful-basis citation reads "Sec 26(6)"; the Act's health-care exception is Sec
      26(5)(a)** (medical diagnosis, health care, medical treatment, under professional confidentiality).
      Found 2026-09-24 while reviewing the nursing form. **DPO to confirm** (it is part of the nursing
      form's D7), then correct all five at once: `gas-backend.gs` (the header's "PDPA lawful basis"
      line, and the note above `pseudonymizePatient`), `REFERENCE.md` § PDPA, `PRD.md`
      § 5, and `app-walkthrough.md` § 6. It is legal text, so it is not edited on an agent's reading
      alone.
- [ ] 🩺 **safety · Center Point owns the birth facts — CP repo (Praew's decision, 2026-09-24).** New
      patients will be registered in CP only and linked from there, so CP captures the date of birth, GA
      and birth weight at registration. CP stores none of them today and computes no DOL. Its calculator
      page asks for the birth date and computes DOL with NeoFeed's `D.dolAtDate`
      (`center-point/order-setup.mjs`, `CHANGELOG.md` 2026-09-24 (8)). Then:
      - NeoFeed's CP page fills the birth date from the link instead of asking.
      - CP carries NeoFeed's DOL rule (day of birth = DOL 1, Bangkok calendar dates), and a shared table
        of test dates keeps the two copies in step (like the `tpn-document` parity test).
      - CP's own screens show that DOL.
      - CP's server checks every `tpn.dol` against the birth date and the order date.
      Whether the birth date lives in the central database or the workstation vault is a PDPA question
      for that design. CP's browser test that types "DOL 3" (`test/browser/tpn-calculator.mjs`) changes
      with it.

- [ ] 🩺 **safety · A *persistent* low NPE:AA has nowhere to show, now that it no longer stops the
      order.** Condition attached to Praew's 2026-09-23 sign-off of the NPE:AA downgrade (PR #96;
      `CHANGELOG.md` § Session 2026-09-23 (b)). Only `crit` alerts are persisted — `calcInput.critOverride`
      stores titles, and only criticals reach the pharmacy form — so a sub-20 ratio is now visible in
      the amber tile while the order is being written and leaves no trace afterwards: not in the saved
      `Daily_Log` row, not on the printed form, not on the Alerts page tomorrow. That is the right
      trade for a *transient* ramp, which is precisely what the downgrade was for. It is the wrong
      trade for the same infant sitting below 20 for three or four consecutive days, which is a
      nutrition question rather than an order-time interruption, and is the one case the downgrade
      gives up the ability to see. Wanted: a trend signal on the Alerts page computed from the saved
      rows — not a second order-time alert, and not a return of the stop. **The TPN team set it on
      2026-10-25: below 16 kcal/g AA for more than 7 days.** (At order time, below 12 on the IV portion
      is a red line since 2026-10-27 that asks for no reason.) No saved row holds IV NPE:AA today, so the rows need it
      first, or the Alerts page needs the calculation as a pure function (lessons: the calc is one
      `useMemo` inside `<Calculator>`). `D.girStatus` is the shape to copy: grade it once, in
      `data.js`, so the order screen and the Alerts page cannot drift apart again the way GIR did.
- [ ] 🎨 **ui · At 280px the calculator's `.two-col` rows are clipped, not scrolled.** ~20px wider than
      the accordion body's `overflow: hidden` allows, so the content is cut rather than draggable. The
      Galaxy Z Fold's cover screen is the only device this narrow — below every current iPhone (320) and
      effectively every Android (360) — so it is logged, not chased. Found while measuring for
      `verify-mobile-fit.cjs` (2026-09-22 (2)), which passes at 280px precisely because nothing scrolls.
- [ ] 🎨 **ui · The login screen has no palette of its own yet.** Praew, 2026-09-22: *"เดี๋ยวไปหา
      palette สีที่เหมาะสมมาก่อน"*. It shares the app's ground, with the 2026-09-23 logo as its hero
      (whose colours are its own literals). The mechanism for holding it on a different palette is
      written down and was used once: re-declare, on `.login-wrap` itself, the tokens the screen
      consumes (today `--brand`, `--line`, `--ink-2`, `--ink-3`, plus `--bg` if the ground should
      differ) — custom properties inherit, so no `.login-*` rule has to name a literal. See
      `CHANGELOG.md` 2026-09-22 (2) § 4 and 2026-09-23 (h).
- [ ] 🩺 **safety · The 2026-09-23 review's clinically-important findings** (`CHANGELOG.md`
      2026-09-23). Each reproduced; none moves a compounded dose:
      - **The Alert centre and the calculator disagree about GIR** — `app.jsx:199-204` calls anything
        above 12 critical, `calculator.jsx:1459` makes 12–13 the yellow margin (Praew, 2026-09-22).
        The same four alert bodies interpolate the stored value unrounded ("GIR 7.206498951781971").
      - **Growth velocity** fires "critically low" during the expected postnatal nadir, and freezes
        past 42 wk PMA because `GrowthVelocity` and "latest measurement" read the clamped `points`
        (`fenton.jsx:206,421`) — the long-stay infants it matters most for.
      - **The trend graph draws the latest row's target band across the whole history**
        (`log.jsx:185,324-343`), so a day that was on target reads far below it.
      - **Quick calc wears the previously opened infant's identity strip** (`app.jsx:1818`), and its
        DOL box cannot be emptied — 14 → backspace → "1" → type 5 → **15** (`app.jsx:2096`).
      - **The NPE:AA < 20 hard stop fires on ordinary orders.** With AA 3 g/kg and lipid 2 it needs
        GIR ≥ 8.6 to clear; a fluid-restricted day-3 ELBW trips it and must be saved with a typed
        reason. **Team decision:** warning, or a lower critical floor, or DOL-aware.
      - **Server bounds refuse legitimate orders** (`gas-backend.gs:1677-1681`): weight < 300 g or
        > 8 kg (while DOL is allowed to 400 days), GIR > 20, and kcal exactly 200 (float, refused as
        `200.00000000000003`) — in raw English at the bedside.
      - **The reference panels contradict the calculator** on six figures (`app.jsx:2954,2965,3013,
        3034-3036,3054,3144`): lipid 2.0 kcal/mL vs 9 kcal/g, term fluid "DOL 5+", the ELBW/term Na
        rows, the ≥17–20 growth target vs the alert at 15, Peditrace's Zn, and the DOL-2 lipid band.
      - ✅ **Fixed 2026-11-16** (`CHANGELOG.md`): both tabs now draw Fenton's own curve. As it stood:
        **`FENTON_LENGTH`'s 42-week row is ~3 cm high** (`data.js:912-933`): the 50th steps
        +1.05 cm/wk to 38, +1.45 to 42, then +0.38 — so a 49.9 cm term boy plots near the 8th
        percentile. Already unverified in `docs/CLINICAL_CONSTANTS.md`; say so on the chart until the
        LMS parameters arrive. *(Said on the chart since 2026-10-17: the Length and HC tabs carry a
        not-verified note, and the Length one says the curve runs high after 38 weeks. The row itself
        is unchanged; with the rows at GA + 0.5 that boy reads about the 16th, still too low.)*
      - Smaller, batchable: "SCN 01" ≠ "SCN 1" in `normalizeBed`/`_normBed`; a measurement row cannot
        be cleared or deleted; with no admit date the logger caps DOL at the last stored one and
        overwrites it; the weight series is not sorted before plotting; a blank date in `LogDateModal`
        silently becomes today; a blank sex cell charts as a boy; the Dashboard GIR band is 8–10 while
        the calculator's is 4–12; a MEN row switches regime differently on the trend; the strip prints a
        raw delta float; on a phone Formulas is unreachable. *(Closed 2026-09-24 by the UX roadmap: the
        info reminder no longer lights the Alerts badge, discharged sessions raise no alerts and the
        admin tile no longer counts them, and the Admin dashboard has a phone tab.)*
- [ ] 🧱 **infra · A harness that fixes `TODAY` at load can go red on a run across Bangkok midnight.**
      Release #120's post-merge run did, at 00:00:00.229 ICT on 2026-09-25: `verify-nursing-backend.cjs`
      built "two days ahead" from its load-time `TODAY`, while the backend refused against its own live
      tomorrow (`CHANGELOG.md` 2026-09-25 (1)). #121 fixes that one refusal with `withNow(Date.now(), …)`;
      this line is the class. Other harnesses also fix `TODAY` at load and were not swept. Start
      `Date.now()` just before midnight, run each of them at a few offsets, and pin any that fail the same
      way. **Swept 2026-12-25** (`CHANGELOG.md` 2026-12-25 (1)): the eleven that failed on
      `review-0917-boot.cjs` are fixed there. Left, each seen red at one offset or more:
      `verify-admin-census`, `verify-bed-transfer-0927`, `verify-calc-oracle`, `verify-mobile-bed-button`,
      `verify-review-0917-backend-sync`, `verify-review-0917-backend-writes`, `verify-safety-fixes-0923`
      and `verify-ward-requests-1204`.
- [ ] 🧱 **infra · A hand-stubbed GAS harness can pass its "must reject" cases for the wrong reason.**
      `test/verify-input-validation.cjs:25` is `throws(name, fn)` — it asserts only that *something* was
      thrown, never what. It is the one harness left that stubs the GAS globals by hand (the other five
      backend harnesses use `test/gas-vm-sandbox.cjs`), so the moment the code under test touches a global
      that stub does not carry, every refusal assertion in it passes on a `ReferenceError` instead of on a
      validation refusal, and the "still saves" cases fail loudly enough to look like the only problem.
      Found on 2026-09-23 by the session working on PR #96, when `registerPatient` began calling `_fmtDate`
      and `Session` was undefined in that sandbox. **#96 closes the instance** (it adds `Session` and
      `Utilities.formatDate`); this line is the class. Two ways out, either is small: have `throws()` take
      the expected message pattern and fail a `ReferenceError` outright, or fold that harness onto
      `gas-vm-sandbox.cjs`, which does not have the problem.
- [ ] 🧱 **infra · A harness that runs nothing passes CI.** `.github/workflows/test.yml` grades each
      harness by exit code alone (`for f in test/verify-*.cjs; do node "$f"; done` under `set -e`), so a
      file that executes no assertion — emptied, corrupted, or with its body swallowed by a stray line
      comment — exits 0 and is counted green. Demonstrated by accident on 2026-09-23: a harness copied
      through a PowerShell pipeline lost every newline, which commented out everything after the first
      `//` on the resulting single line; it printed **nothing at all** and exited 0. Only the missing
      output gave it away, and nothing in the loop looks at output. The compiled pass already greps for
      `[compiled-loader] swapped in`, which covers module-mounting harnesses in that mode only. Close it
      the same way for both modes: every harness here ends with a summary line (`ALL PASS`, `N FAILED`,
      `CALC ORACLE:`, …), so require a recognisable summary token in each harness's stdout and fail the
      step when one is missing.
      **Blast radius, measured twice (this session and the PR #96 session, independently, same answer):
      with both PRs in, 54 harnesses — 30 carry the compiled-pass grep, 24 carry nothing in either pass.**
      The list is one command, and stays current as harnesses are added:
      `for f in test/verify-*.cjs; do grep -qE 'transformSync|review-0917-boot' "$f" || echo "$f"; done`.
      It is not a harmless 24: it holds `verify-kcmh-constants` and `verify-kcmh-factor`'s companion
      checks, `verify-provenance-stamp`, every `verify-review-0917-backend-*`, the auth and session
      harnesses (`verify-must-change-password`, `verify-login-endorsement`,
      `verify-gas-session-revocation`, `verify-chula-google-signin`, `verify-staff-cache-password-writes`)
      and `verify-input-validation` — the ones whose silence would be least noticed and cost the most.
- [ ] 🧱 **product · The app is installable but has no offline capability.** `manifest.json` makes it
      a PWA and staff have home-screen installs, but there is **no service worker**, so a home-screen
      icon opens to nothing with no network. Partially addressed 2026-08-26: the staleness banner now
      *tells* the user they are offline and that saves will not reach the sheet — that is the
      safety-relevant half, and it is shipped. The rest is a cached shell (read-only, clearly
      labelled) and, only after the server-side one-entry-per-date guard exists, a queued save.
      See `NEOFEED_DIGIHEALTH_UPGRADE_MAP.html` §05 for the three levels.
- [ ] ⚖️ **PDPA · No retention or auto-purge policy after discharge** — records persist indefinitely
      in the Sheet today. ⭐ **This is the candidate scope for the 3099706 course project** (see
      `PRD.md`'s course-link note): it is genuinely not-yet-built, so the coursework produces real
      work rather than a hypothetical.

- [ ] 🩺 **safety · Clinical questions from the 2026-09-17 calculator review — Praew's decisions.**
      - Consequence of IV-only NPE:AA: mixed TPN + feed days can now need a reason where the total
        did not (bag alone 17 kcal/g). Intended?
      - "Input" on a new day still defaults to the prescribed total and counts as filled; should it be
        typed like Urine output / Drain?
      - A feeds-only day still prints a TPN form. Since 2026-09-18 it no longer lists vitamin mL or a
        negative WFI for the bag that does not exist. Should a TPN form print at all with no TPN?
- [ ] 🩺 **safety · Questions left by the 2026-09-22 TPN-team release — Praew's**
      - **Lipid rate ceiling.** The pump card now shows g/kg/h, with no limit on it. Sources give 0.125–0.17
        g/kg/h; should NeoFeed warn above one?
      - **K⁺ route ceilings.** The team's "peripheral 60 / central 200 mEq/L" print for reference, with no
        source named. Ask for one, or drop them.
      - **Glycophos mL on a phone.** Under 768 px the shell's mobile CSS hides the Step 4 per-day column,
        which holds the new "= X mL/d"; the line under the chips still gives mL/kg/d and the bag mL. PR #87
        is reworking the phone layout.
- [ ] 🩺 **safety · Decisions from the 2026-09-18 ward requests — Praew's** (`CHANGELOG.md` 2026-09-18 (2)).
      - ~~**Term infants.** The Ca / P / Mg tiles use the preterm rows for every infant.~~ **Done 2026-12-25** (Pp):
        the PN tiles use ESPGHAN 2018's birth-to-6-months row for a term infant (`CR-TGT-CA`, Q30).
      - **FYI for the team's table:** it prints growing-preterm Ca and P as 1.6–3.5 mmol **(100–140 /
        77–108 mg)**. Those mg figures are 2.5–3.5 mmol; 1.6 mmol is 64 mg Ca / 50 mg P. The published table
        disagrees with itself, and NeoFeed uses the mmol column (64–140 / 50–108 — `CONSTANTS_VERSION`
        2026-08-27.1). Worth saying before the team reads the Calcium tile against the mg column.
      - **Feed magnesium.** `EN_DB` has no Mg for any feed, so the Magnesium tile is the TPN's Mg only
        (it says so). Counting feeds needs a sourced Mg value per feed.
      - ~~**Tell pharmacy before this release ships: Soluvit and Peditrace are now × Factor**~~ **Done: Pp told
        pharmacy (Pp, 2026-12-19).** (Praew decided
        2026-09-18; `CHANGELOG.md` 2026-09-18 (2) §5). On an overfilled bag the printed mL are higher than
        the KCMH worksheet's G43/G45 give — 2.5 vs 2.0 mL for a 2 kg infant on a 120 mL day — so that the
        infant receives the full 1 mL/kg. The form's vitamin rows say "× Factor → delivers …" and name the
        sheet rows. Pharmacy should compound from the form, or change G43/G45 in their own sheet too.
      - **A deliberate 0 dead space has to be chosen again each day.** A new day turns yesterday's 0 into 30,
        because a saved 0 cannot be told apart from the old default. Fine if 0 is rare; otherwise it needs its
        own "no dead space" flag in `calcInput`.
      - **When an older-children ward is added** (since 2026-11-25: a `WARDS` row with its own `deadVolMl`, and
        the products by rule set, `ruleSetFor`, not by ward; paediatric-wards tasks 3.2), Aminoplasmal 15%
        becomes selectable under the paediatric set by its label's **2 years**, counted on the order's date
        (tasks 4.5). Center Point needs a packet version with a product slot before it
        can offer it.
- [ ] 🧱 **follow-ups · From the 2026-09-18 pre-deploy review** (`CHANGELOG.md` 2026-09-18 (2) §6) —
      engineering, low risk, not blocking.
      - **Center Point, since the 2026-09-28 TPN-team meeting (PR #129).** NeoFeed's changes list says "20%
        lipid"; CP's `tpn-document.mjs:116` still says "SMOF lipid". Rename it with the next packet version, in
        both copies, and re-pin the digest.
      - **Center Point, since the 2026-09-22 TPN-team release.** CP's `neofeed-tpn-v2` packet has no
        ZnSO₄ slot, so the CP entry does not offer ZnSO₄. CP's sheet (`tpn-document.mjs`, digest-pinned)
        still prints its own one-page layout and its own number formats, trailing zeros included. Bring
        both in with the next packet version.
      - **Center Point's packet cannot say a feed is MEN.** A CP order with a MEN feed prints its planned
        enteral volume, but "energy incl. EN" is TPN-only, and the EN Ca/P slots read "—". `calc.isMEN`
        reaches `buildTpn`, which drops it. The fix is a MEN slot (packet schema bump) or relabelled slots,
        either way a `tpn-document.mjs` change: sync CP's copy, re-pin, update the digest. CP is
        synthetic-only, so nothing reaches a patient meanwhile.
      - **The daily log and alert centre still treat a MEN row at 100 mL/kg/d or more as full feeds.**
        `log.jsx` `pickTarget` (target bands) and `app.jsx` `computeAlerts` read `enVolPerKg >= 100`,
        while that row's saved totals exclude the feed. Use `!entry.calcInput?.isMEN && …`.
        `enVolPerKg` must stay the real volume, because `savedDosingWeightOf` reads it. The calculator
        already warns on MEN above 24 mL/kg/d, so this only follows an input the ward was told is wrong.
- [ ] ⚖️ **PDPA · Three questions from the 2026-09-17 security review — Praew / DPO.** Should a
      registry read still be served when its `Audit_Log` row cannot be written (today: yes, fails
      open)? Should Staff column H keep plaintext temp passwords? Should a session that *expires*
      (not an explicit logout) also clear calculator prefill and alert acknowledgements?
- [ ] ⚖️ **PDPA · An erasure leaves the date of birth recoverable — Praew / DPO.** `pseudonymizePatient`
      blanks the dob (G), but the clinical data it keeps gives it back. Every `Daily_Log` row has a date
      and a DOL (dob = date − (DOL − 1)). On a legacy record, so do the admission date and the first
      weight row's DOL: `test/verify-pdpa-erased-dob-backend.cjs` § 1 asserts that equality. Decide whether
      that is acceptable under the medical-necessity basis, or what else an erasure must change. Found on
      2026-09-24 while fixing the dob refill (#116); the only residual risk recorded before was the
      `sessionId`.
- [x] 🧹 **chore · Stop publishing the `.jsx` sources.** Done 2026-12-03 (`CHANGELOG.md`). It read: `.assetsignore` and
      `_config.yml` kept them for the release that introduced the build step only, so that a browser
      still holding the previous shell could finish loading. That release has been live since
      2026-09-18 (`STATUS.md`). Exclude them on both hosts in the same change that flips
      `test/verify-build-shells.cjs` 5.6, which then required them to be published.

## 🕓 Later

- [ ] 🔒 **pdpa · A class for every Sheet column (NF-08, second half).** The log rules in
      `tools/ci_bans.js` match a hand-kept list of identifier names. The stronger version gives each
      column of `PAT_HEADERS`, `LOG_HEADERS`, `NURSING_HEADERS`, Staff and Audit_Log (18 + 38 + 13 + 8 + 4 = 81) a class
      (identifier, clinical, operational) in one file; the rules read the identifier columns from it, and
      a header array with a column that has no class fails CI. Classing the columns is Pp's call
      (`diagnosis`, `currentBed`, `admissionDate`, `submittedBy`, `enteredBy`, staff `email`).
- [ ] 🧱 **data · A date on every growth-chart row.** Rows in `weights`, `lengths` and `hcs` are keyed by
      DOL. Since 2026-09-24 an anchor correction moves them with it (`D.moveGrowthRows`); a stored date
      would make that unnecessary. It needs a migration of every record, and it must agree with PR #111's
      nurse form, which writes rows in the current `{dol, w}` shape.
- [ ] 🧱 **data · Existing outborn records keep the birth weight on the admission DOL.** New registrations
      file it on DOL 1 since 2026-09-24. Records registered before still plot their birth point at the
      admission PMA on the growth chart. A one-off correction is possible if Praew wants it.

- [ ] 🩺 **safety/governance · Decide who may create and Submit a TPN order.** `canWrite` includes
      nurses for `logDailyNutrition`/`publishLog`, and the Intake/Output card lives inside the
      Calculator, so a nurse recording urine output re-saves the whole order (2026-09-11 review P2).
      Proposed: a separate nursing-entry screen (weight, I/O per shift, feeds given) writing its own
      columns, then narrow order writes to prescribers. **Clinical workflow decision — Praew's.**
      ➡️ *2026-09-24: now designed as `docs/NURSING_FORM_SPEC.md` — see § Next, UX roadmap #4; this
      decision is its D5.* ➡️ *2026-09-24 (5): **decided and built.** Pp: "พยาบาลบันทึกหรือ submit
      ไม่ได้ ได้แค่ใช้ calculator". It goes live with the nursing form's switch (§ Next), not
      before.*
- [ ] 💊 **product · Pharmacist role** — read-only plus a received/verified/compounded status per
      order. The read-only part is live (release #214 and backend `@67`, 2026-11-03; `openspec/changes/tpn-room-stickers`, PR A: role
      `pharmacy`, `pharmacyOrders`). The printed form now carries HN/AN boxes, saved-by/time/revision and
      changes-vs-previous (2026-09-11); the status loop is not built.
- [x] 🩺 **safety · Osmolarity, energy, Ca and P round .5 ties wrongly on the doctor's screen and sheet**
      (`toFixed(0)`, `Math.round`; found by the sticker calc check, 2026-10-30, its own PR). 899.5 mOsm/L graded red at
      900 while the alert text says 899, about 1 order in 2,000. In a 2026-11-02 probe one order shows 639 on screen and
      640 on its sticker, whose figure is the right one. **Built 2026-11-15** (`CHANGELOG.md` 2026-11-15 (4)): every whole
      number goes through `displayNum`, the printed front's Ca gluconate mg and oral supplements included;
      `verify-calc-sum.cjs` § 4 and `tools/ci_bans.js` `raw-round-display` hold it.
- [x] 🧹 **chore · `verify-review-0917-session` §10 flakes across midnight.** It takes TODAY at module load while the
      app reads the real clock, so a run across 00:00 ICT gives a DOL off by one. Re-run it alone; it needs a pinned
      jsdom clock. **Fixed 2026-12-25** in the shared boot (`CHANGELOG.md` 2026-12-25 (1)).
- [ ] 💊 **product · An Addamel N field for the older-children ward** (Pp, 2026-10-30), its own PR. The form
      prints "☐ Addamel N" and never offers it. `stickerFigures` leaves both Addamel rows null when it is
      ticked, because the calc has no volume for it, so a field means a volume there too.
- [ ] 🩺 **safety · Confirm the HMF start threshold** the app shows (`hmfStart: 40` mL/kg/day). The WHO
      tab used to say ≥100 while the EN tab said ≥40, both citing WHO 2023; both now show NeoFeed's 40
      and say "confirm locally".
- [ ] 🔒 **security/process · GitHub hygiene from the 2026-09-11 review:** (the `test` workflow is already a
      required check on `release`, and secret scanning is on — both done 2026-09-11); decide whether `tasamew` stays admin (no
      longer the required `release` approver — 0 approvals since 2026-09-18, see `REFERENCE.md`); **`tasamew` to delete the
      public fork `tasamew/neofeed`** (asked 2026-09-18) — a 2026-06-16 copy whose `main` holds 3 commits never merged here
      (the "DOL today" edit-form change, `f4c4708`, `c9e14fe`, `728158f`), so they check those first; confirm 2FA on both
      GitHub admins and on the Cloudflare account; close/delete the stale branches and draft PR #56.
      The 2026-10-08 outside review adds two org settings: default repository permission is `admin`
      and 2FA is not required. The org has one member (Praew), so today the default reaches only her;
      set it to `read` and require 2FA before anyone else joins. **Not PR #57**
      (`codex/center-point-v2`): since 2026-09-15 it is active, paired with NICU-Center-Point PR #12, and the
      two must merge together (CP accepts only the `neofeed-tpn-v2` packet #57 builds).

- [ ] 🩺 **safety · Length and HC: what the 2026-11-16 curves leave open.** `FENTON_LENGTH` and
      `FENTON_HC` (never checked against a source) are replaced by `FENTON_LENGTH_GROWTH_LMS` and
      `FENTON_HC_GROWTH_LMS`, solved from fentongrowth.ca's z-scores (`CHANGELOG.md` 2026-11-16). Open:
      - **The first weeks.** Asked of the calculator: 22 weeks (not accepted), 23.0 (a head z-score, none
        for length), 23.5 (both). The curves start at 23.0 (head) and 24.0 (length); a measurement before
        that has no percentile. The fixture already holds two length points a sex at 23.5, which with L = 1
        give M and S there exactly, with no third point to check them; adding that row, or asking again
        between 22 and 23, is Pp's call.
      - **DOL 1 from 36 weeks: done 2026-11-16 (5).** Pp chose the round of birth-mode points. A DOL-1
        length or head from 35.0 weeks is read on `FENTON_LENGTH_BIRTH_LMS` / `FENTON_HC_BIRTH_LMS`, solved
        from Fenton's Birth size evaluation (`CHANGELOG.md` 2026-11-16 (5)). **41+5 to 42+0, decided:**
        The evaluation answers nothing past 41 4/7, so a DOL-1 point there is read on the 41 4/7 row, held.
        The other choices were the monitoring curve, which is about 0.5 SD off for head at that age, or no
        percentile. Pp, 2026-11-16: "ใช้แถว 41+4 ต่อ" (keep the hold, no note on screen).
      - **Solved, not received.** Pp's email to tfenton@ucalgary.ca for the published LMS stands; if the
        calculator's API version moves from 2.1.3.0, re-run `tools/fenton-lms-solve.cjs` and the harness.
      - **No second clinician** has reviewed the change.
- [ ] ⚖️ **PDPA · No self-service access/rectification path** for data-subject requests; handled
      manually by an admin editing the registry. Worth a real endpoint if volume grows.
- [ ] ⚖️ **PDPA · Cross-border transfer (Sec 28) never evaluated** — data lives in Google
      Sheets/Apps Script. Verify Google Workspace's DPA/SCC coverage is adequate for the org's
      data-location requirements.
- [ ] ⚖️ **PDPA · `Audit_Log` gains a row per re-sync per user per minute** (since `syncFromGAS`
      began running on tab focus). It grows without bound and its signal-to-noise for accountability
      review has dropped. ⚠️ **Fixing this interacts with M1** — do not thin the log in a way that
      destroys the distinct-`actorEmail`-per-week signal.

### Carried over, unverified

Copied from the old `HANDOFF.md` "Known caveats", written around session 8 (2026-05-25). **The line
numbers are certainly stale and the claims were not re-checked during the 2026-08-21 split** —
verify before acting on any of them.

- [ ] `enVolPerKg` is logged on new submissions, but legacy entries from before session 8 lack the
      field and fall back to PN targets.

*(Removed 2026-09-17 after checking: "GAS `Unauthorized` shows a toast rather than redirecting" — it
redirects, and since the review it also says why; "`_buildLogRow`'s date fallback uses `toISOString()`"
— it uses `_wardDateKey()`.)*

- [ ] 🧹 **docs · Two identifiers in public docs** (2026-09-17 review): `REFERENCE.md` names the
      Cloudflare account email — refer to it by role; `.gitleaks.toml`'s custom rule only matches
      `NAME = "…"` assignments, so a bare Sheet ID pasted into a doc passes the scan.

---

## ⛔ Standing guardrails — NOT tasks, and must never be ticked

These sat in the task list until 2026-08-21, where a future reader could have "completed" one. They
are decisions to *keep*, not work to do.

- **Do not draw a growth curve no source gives.** Until 2026-12-26 this read "do not widen the Fenton axis
  past 42 wk": the GA 44–50 rows in `data.js` were unverified. Pp asked for WHO past 42 weeks on 2026-12-26,
  and the chart now reads WHO's own rows there (`WHO_*_LMS`; the unverified rows are deleted). What stays:
  `FENTON_END` in `fenton.jsx` is where the Fenton rows end (50 weeks since 2026-12-27, solved from Fenton's
  calculator), and it moves only with sourced rows in `data.js`. Read at corrected age WHO sits a little above
  Fenton at 50 weeks; never join, blend or smooth the two pieces.
- **Accepted residual risk:** a `sessionId` issued before 2026-09-27 = `initials+BW+twinSuffix` is a
  **pseudonym, not anonymous**. Erasure cannot scrub that pattern from an already-issued sessionId
  without breaking every `Daily_Log` join. Documented and accepted, not fixed. Ids issued since are
  `NF-` and six random digits and carry nothing.
- **Mobile Fenton chart keeps pan/zoom**; the SVG width-760 layout survives via
  `width: 100%; height: auto`. Recorded so nobody "fixes" it into a responsive rewrite.
- 🔴 **This Sheet's sharing must never become "anyone with the link."** Verified 2026-08-23:
  `SPREADSHEET_ID` (`1cZSA2qAUWAvFmpzrcjxS8kw6r-MpCMOSVAJev1uNDtI`) was hardcoded in `gas-backend.gs`
  in the **initial commit** (2026-05-17), before being moved to Script Properties. `valhalla-health`
  has been a **public** repo since that commit, so the ID itself must be treated as permanently
  known to anyone who ever cloned or scraped the repo — rewriting git history would not undo that,
  it would only stop *future* clones from getting it. Checked `get_file_permissions` on 2026-08-23:
  the sheet is currently shared with **only** `peeraporn.po@chula.ac.th` (owner), no link-sharing,
  no domain-wide access — that ACL is the *only* thing standing between the leaked ID and real
  access. If sharing is ever loosened, even briefly, this stops being theoretical. `CLIENT_ID`
  (also hardcoded in the same early commits) is not a comparable risk — Google OAuth client IDs for
  web apps are meant to be public and this one already sits in `index.html` today.

---

## Definition of done

An item leaves this file only when all of these are true:

1. The change is on `main`.
2. If it changed behaviour, a harness in `test/` **fails against the unpatched source** and passes
   against the patched one — the repo's convention, see `TDD.md`.
3. If it was deployed, **`STATUS.md` was updated in the same commit** — not later. It went stale
   twice when deployment state lived inside `HANDOFF.md`.
4. A `CHANGELOG.md` entry exists, and the line is **deleted from here**. An item in both files is a
   bug in the process.

## The weekly review

Fifteen minutes, one pass down this file. Three questions per item, in this order:

1. **Is it still true?** § *Carried over, unverified* exists because four claims from May survived
   three months unchecked. Delete what has quietly fixed itself.
2. **Has anything moved between Now / Next / Later?** New information re-ranks; the ordering above
   is a decision, and decisions get revisited on purpose rather than by drift.
3. **Did anything ship without leaving?** Cross-check the last week of `CHANGELOG.md` against this
   file.

**`git fetch` before you start.** On 2026-08-21 three PRs landed on `main` mid-edit and the first
attempt at the doc split was built on a stale file. This repo moves under you.
