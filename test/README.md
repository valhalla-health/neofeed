# Verification harnesses

Twenty-four Node scripts. Two check the TPN calculator against the **official KCMH
pharmacy worksheet** (กลุ่มงานเภสัชกรรม, ward 9B2/NICU), because those numbers
become compounding instructions — a wrong divisor is a wrong dose. The third
pins the clinical-target and calendar-date behaviour fixed in the 2026-08-08
code review, which the worksheet harnesses cannot see. The fourth pins what the
registry reports back to the ward — who has been logged today and who still
needs an entry. The fifth pins the three bedside-reported defects fixed on
2026-08-17 (bed label, log-entry DOL, Intake/Output persistence). The sixth and
seventh are the only things here that exercise `gas-backend.gs` at all — the
registry upsert, and session revocation on the auth path. The eighth pins the
2026-08-18 code review: that a background re-sync doesn't tear the workspace
down mid-entry, and that the registry/admin lists report the ward's own numbers
back to it. The ninth pins the patient-record fields that were read-only until
2026-08-19 — GA, birth weight and sex — staying correctable without the
sessionId moving under the log. The tenth pins the admin-only, permanent
"Delete session" flow — client button gating, the confirm dialog, and the
server's own cascade + role re-check. The eleventh drives the whole app in a
real browser. The twelfth pins **M1, the first product metric this repo has
ever had** — weekly active users off `Audit_Log` — and treats its two PDPA
constraints as correctness rather than good manners: distinct `actorEmail` per
week (never row counts, which since the focus re-sync measure how long a tab
was open), and **no staff email in the output at all**, asserted by serialising
the whole result and failing on an `@`. The thirteenth and fourteenth are the
two halves of the 2026-08-21 `mustChangePassword` fix — the server gate, and
what the client does when it meets that gate mid-session. The fifteenth pins
the 2026-08-25 server-side plausibility guard on `doPost`'s three write
paths — `registry.jsx`'s inputs had no upper bound at all, so nothing before
this stopped an out-of-range value reaching Patient_Registry/Daily_Log via a
direct POST. The sixteenth pins the **provenance stamp** — `CONSTANTS_VERSION`/`APP_VERSION` into
Daily_Log AF–AG and onto the printed order form — including that the columns land at index
31/32 without shunting anything before them, that a save with no version still writes 33 columns
rather than throwing, and that a Daily_Log tab predating AF–AG is widened on **both** the
create and update paths. The seventeenth pins `syncFreshness()`, the decision behind the offline/
staleness banner: offline outranks a sync error, a failure one second ago is not freshness, and a
clock that jumps backwards must not read as fresh. The eighteenth pins the 2026-08-26
Current-weight / TPN-calc-weight split in Step 1: the calc weight floors at birth weight until
regained, tracks current weight automatically once it clears it, re-floors if weight drops back
down, and the Daily_Log `weight` column stays the actual entered weight throughout. The nineteenth pins the two items acted on from
the **Nutrition Unit's AUG 2026 review** — that every salt caption states the mEq→mL conversion it
performs and separates compounded from delivered, and that the oral Ca/P timing advisory appears
exactly when both are ordered. It is the only harness here whose subject is **legibility rather
than arithmetic**: what it guards against is a correct number being read as a wrong one.

The twenty-third, `verify-review-0911.cjs`, pins every fix from the **2026-09-11 full review**: the
backend half (revision forks, Submit locking, login records, date moves, unregistered patients,
the sync window, audit rows) in a vm sandbox, and the frontend half in jsdom — a critical tile
always being a critical alert with a required override reason, the print form never showing
unsaved edits, draft recovery, the Glycophos phosphate line and the mobile twin label. It needs the
same jsdom dependencies as the harnesses below.

The twenty-fourth, `verify-sync-gate-and-poll.cjs`, pins the **2026-09-16 sync work**, and it is
the only harness here that measures a *layout*. The staleness banner is a bare
`<div role="status">` child of `.app`, and `.app` was a two-row grid with nothing after `.topbar`
placed explicitly — so grid auto-placement gave the banner the rail's cell, pushed the rail into
the workspace column, and left the workspace 232 px wide and clipped. The app's layout therefore
broke in exactly the two states the banner exists to announce. Section 1 asserts the grid contract
in **both** hand-synced shells and then measures all four boxes in real Chromium at 1440 and
390 px, with and without the banner — static CSS assertions cannot see what a browser does with
auto-placement, which is the whole lesson of that bug. Sections 2-4 drive the real `<App/>` in
jsdom: the first-load gate holds on a *failed* first sync (it used to fall through and render an
empty registry as fact while the server was down) and its retry re-issues exactly one request; a
visible tab re-syncs on its own every `SYNC_POLL_MS` while a hidden or offline one does not — the
absence of any such poll is what the ward reported as "sync นานกว่าปกติ"; and of two overlapping
syncs the **newer** response wins rather than the last to arrive.

`verify-review-0917-calc.cjs` and `verify-review-0917-drafts.cjs` pin the **2026-09-17 calculator
review**. The first is about when an order may reach the pharmacy form: the lipid 4.5 / K 3.5 /
NPE:AA 20–32 hard limits judged on the IV portion only (Praew's decision — full enteral feeds used to
raise critical alerts that could only be cleared by typing a reason), with the F1 invariant re-checked
across full feeds, IV breaches and a no-volume bag; a digest of every printed figure for six orders,
captured from `42ce553`, so nothing printed moved (electrolyte `r1` rounding is deliberately
unchanged until pharmacy confirms the Na dose); ingredients with TPN volume 0 blocking Save and Print;
yesterday's urine output and drain never satisfying today's required fields; and Print withheld when
a birth-weight edit re-doses a saved order, when a critical alert is not named in the saved reason, or
when the row is still an optimistic `tmp_` insert (also unclickable in `log.jsx`). The second pins
unsaved work: a draft is offered only to the user who typed it, drafts expire at 72 h and
"previous submission" state at 7 days for every patient on mount, a save conflict's typed order comes
back after the reload and saves as an ordinary edit of the newer row, and a new order open across
midnight keeps its date, DOL, typed zeros and draft key. Both fail against `42ce553` (70 of 117 and
23 of 39 assertions).

`verify-ward-requests-0918.cjs` pins **three requests from the NICU team (2026-09-18)**, with the
screenshot's own order as its fixture. **MEN** — a trophic feed ticked MEN counts toward no nutrient total
(tiles, Step 6 EN row, alerts, saved `Daily_Log` figures, printed totals) while Step 2 still
shows what the feed provides; an unticked control proves the harness can see EN at all; a Ca-with-no-IV-P
order whose only P was the MEN feed now raises the no-P stop; and Praew's guard warns (never stops) when
MEN is ticked above `MEN_MAX_ML_KG`. **Magnesium** — a Step 4 tile against `TARGETS.mg`, in mEq so the
ESPGHAN bounds 0.2 / 0.4 read in range, with its own alert line citing the parenteral guideline even on
full feeds. **Aminoplasmal 15%** — contraindicated under 2 years, so `aaProductsFor` offers it to no patient
today (the newborn set, the only one, lists Aminoven alone; `verify-rule-set.cjs`) (NICU, iso, SCN, blank and free-text beds all get Aminoven); a saved Aminoplasmal order reopened on
NICU recomputes as Aminoven and cannot print until saved again; and, with the ward gate stubbed, the
future-ward path (product buttons, 0.15 g/mL, print, saved choice, "changes vs previous order") works
end to end while the Center Point entry stays Aminoven only. **Dead space** (§10) — a new NICU/SCN order
starts at 30 mL and the Factor follows; a new day keeps a dead space somebody set and turns the old
default's 0 into 30; a saved order reopens with its own; the 0 chip still overrides; a feeds-only day
prepares no bag. **Vitamins** (§11) — Soluvit and Peditrace scale with the overfill (2.5 mL in a 150 mL
bag for a 2 kg infant on a 120 mL day, delivering 2 mL), the old info line is gone, the print and bag
make-up agree, and the 10 / 15 mL caps apply to what the infant receives. **Reprints** (§12) — a
save stamps `calcInput.constantsVersion`, and a saved order computed under any other version prints only
after it is saved again. A row saved on `fc2c35c` (live from 11:17 ICT on 2026-09-18, before the stamp
shipped) is dated by its `aaProduct` key. A row from before that carries neither and matches no version,
so since 2026-10-17 it is held too, a feeds-only day included (until then only 2026-09-18.1's own
changes held it: overfilled vitamins, a MEN feed). 193 assertions when written: it
fails 112 against `f0c172c`, 24 against `3f35ef8` (PR #75 merged) and 12 — the pre-deploy review's fixes —
against `fc2c35c`. A harness row that stands for a current order carries the current stamp
(`verify-kcmh-factor.cjs`).
Since the dead-space change, a harness order that means "no dead space" types 0
(`verify-review-0917-calc.cjs` §6, `verify-center-point-print-parity.cjs`).

`verify-calcmoved-unstamped-1017.cjs` pins **Vera's finding 4 on PR #159**: an order saved before
2026-09-18 has neither `calcInput.constantsVersion` nor `aaProduct`, and `calcMoved` checked it only
against 2026-09-18.1's own changes, so after 2026-09-28.1 a feeds-only order reprinted under its old entry
id with figures from today's constants. Its order is FBM_PF_24 30 mL × 8 at 1500 g with no TPN. Print
now refuses it with the calcMoved reason until it is saved again, and the same order with the current
stamp prints, so the refusal comes from the stamp alone. 15 assertions; 6 fail on `55d893d`. Since
2026-11-01 a feeds-only order is "No TPN" and never printed (Pp), so §1, §2 and §4 use the same order with a
small bag, and §5 checks that the feeds-only order, stamped or not, prints nothing and Print says so.

`verify-tpn-team-0922.cjs` pins **the KCMH TPN team's feedback and Praew's rules of 2026-09-22**.
**Zinc** — a ZnSO₄ line in mg of elemental Zn/kg/d, a total with Peditrace's delivered mL × 0.25 mg,
exactly 5 mg/day passing and 5.1 stopping at Save (confirm + reason), saved as `calcInput.znPerKg`,
diffed, compounded × Factor, printed as typed, part of the no-volume stop, and absent on Center
Point. **Lipid** in g/kg/h beside the pump rate. **MEN** named beside the Step 3 totals it is left out of.
**Glycophos** mL/day beside its mEq Na/day. **The Save stop** asks "ยืนยันการสั่งหรือไม่?" and the back
sheet says "แพทย์ยืนยันคำสั่ง". **The saver's name** is saved with the order and shown only while it
belongs to the row's server-stamped email. **K⁺ in bag** has its own tile; the stop stays at 40 mEq/L.
**The two-sheet order** (§10): one row per product so no figure sits on another product's line, ordered
products bold, the paper form's own choices printed unticked, no alert text on the doctor's front, and
the Factor, bag recipe and confirmation on the back. **No trailing zero or float noise** (§8) in any text
node of the calculator, the form or the quick calc's copied text, or in the daily log fed the live Sheet's float
noise; `D.displayNum` is pinned case by case (§9), and a 1234 g infant is computed from its grams while
its kg shows to 2 decimals (§11). It fails 33 against `6ee2762`.

`verify-quick-calc.cjs` pins the **Quick calc** (2026-09-21, ward request: a floating button that
calculates from a typed weight and saves nothing). It exists because that feature makes two claims
that would rot quietly. The first is that it is *the same calculator* — so § 1 mounts the real
`<Calculator>` twice, once with `scratch` and once patient-bound, drives the identical order into
both, and fails on the first disagreement across every metric tile and every figure rendered inside
the six wizard steps; a non-zero GIR is asserted separately so a page of zeros cannot make that pass
vacuously. The second is that it *persists nothing*: § 2 drives the quick calc and then reads
`localStorage`, and — this is the load-bearing half — drives the patient entry through the same
keystrokes and requires that one **did** write its unsaved-order draft. Without it the assertion
passes for the wrong reason, which is exactly what happened while writing this harness: `calculator.jsx`
writes through a bare `localStorage`, which under `vm.runInThisContext` resolves against the global
scope, so the writes threw inside their own `try/catch` and the store was empty because nothing could
write at all. (The same applies to the bare `navigator` the Copy button uses, and Node 22 ships a
read-only `globalThis.navigator` that has to be redefined rather than assigned.) § 3-§ 4 then pin what
the mode may not produce — no Save, no Submit, no delete, no `#print-form`, no Intake/Output card —
and that the text it *does* copy names itself as not a treatment order and carries neither bed nor
NeoFeed ID. § 5-§ 7 are source-level: `SCRATCH_PATIENT` carries no identifiers and a birth weight of
0, `QuickCalcView` passes no save handler of any kind, every write path in `calculator.jsx` is behind
the flag, and the button is styled in both hand-synced shells and hidden when printing. It also pins
where the button is: since 2026-09-22 the Ward page only (the gate and the ward's list), with ← back to
the Ward page and the workspace padded clear of the button while it shows.

`verify-single-source-weight-dol.cjs` pins **one weight and one day of life per infant, on every screen**
(Praew, 2026-09-24: "ตรงกันทุกหน้าจอ ... ให้เอามาจากที่เดียวกัน"). It boots the real `<App/>` on
`review-0917-boot.cjs`'s fake Apps Script and walks ONE fixture infant through it. The infant is outborn,
born 20 days ago and admitted on DOL 6, with a DOL-1 birth row ahead of a legacy registration row. Every saved
order's stored `dol` is two days stale, DOL 20 carries both a measured 1,600 g and an order's 1,610 g, and a
draft carries 1,700 g. Every figure on screen must equal the one function behind it:
- the strip, the Ward row, a new order's Current weight, the Trend's Latest and Fenton's latest read
  `D.currentWeight` (1,600 g, the measurement winning the tie), and typing 1,650 in the Calculator moves none
  of them;
- a back-fill for DOL 17 starts from the DOL-16 weight;
- the edit banner, the Ward badge and the header chip show DOLs from dates, the chip with the order's date;
- "Day admit" counts from `D.admissionDol` (6, not the birth row's 1);
- the I/O divisor is yesterday's order weight, so 100 mL/d reads 2.59 mL/kg/h;
- an admission date moved two days earlier moves every growth-chart row two DOLs, except the birth and
  admission rows, and a move onto the day of birth disables Save;
- a registration files the birth weight on DOL 1;
- the growth chart's logger files on today's DOL, yet updates a row stored above today in place;
- Center Point's calculator page takes a birth date and computes DOL with `D.dolAtDate`
  (`center-point/order-setup.mjs`), refusing a Buddhist-era or after-the-order date.

§1 checks the `data.js` resolvers directly. §7 is source-level and CRLF-normalised: no `lastWeighed(`,
`weightAtOrBeforeDol(`, `onWeightChange`, `liveWeight` or `calcWeights`, no stored `dol` displayed, and no DOL
counted from `weights[0]` outside `data.js`. Each scenario runs in its own process. It fails 42 of its 59
checks on `2731387` (`main` before this work, the nurse form included) and passes all 59 after.

`verify-status-zones.cjs` pins the **range bars' green / yellow / red zones** (Praew, 2026-09-22: "สีเขียว
OK, สีเหลืองระวัง สีแดง alert"). The claim is that a bar can never disagree with its own tile, so it
mounts the real `<Calculator>` on three orders — mixed, past the hard limits (GIR ≈ 15, protein 5,
peripheral line, calcium with no phosphate), thin — and checks the rendered page: every needle sits in the
zone of its tile's status, GIR's inline readout included (§ 1); each bar is tiled edge to edge, and red
appears only where a tile has a hard limit — GIR above 13, protein 4.8, K⁺ in bag 40, peripheral
osmolarity 900 (§ 2); 0 and "!!" draw no needle, because neither is a point on the scale (§ 3); and both
shells style every zone (§ 4). § 2 also reads the source, so a hard-limited tile added later cannot skip
handing its rule to its bar. Withholding GIR's and protein's rules from their bars fails it 11 times.

`verify-build-shells.cjs` pins the **2026-09-17 build step**, which replaced in-browser Babel with
`tools/build.mjs` (`REFERENCE.md` § The frontend build). It is dependency-free and reads files only:
both shells load nothing but `boot.js`, `vendor/` React, `data.js`, `compiled/*.js` and Google
Sign-In, with no inline `<script>`, no `text/babel` and no unpkg, in the exact load order with
`boot.js` first in `<head>`; every `?v=` token is the SHA-256 prefix of the file it loads;
`vendor/` is byte-identical to the React builds the shells used to pin by SRI; `_headers`'
`script-src` is `'self'` plus Google Sign-In and nothing looser; `.assetsignore`
publishes every file the shell loads (a missing `boot.js` silently drops the app into LOCAL MOCK
MODE) and no `.jsx`; `_config.yml` publishes only the pages that send an old address to `moved.html`; the Google Fonts stylesheet sits after the last script; and
`appVersion()` still turns the new script list into the provenance stamp. The CSP and the shells
only work as a pair — the new CSP renders the old shells blank — so it checks both halves. It fails
33 of 43 assertions against `claude/review-0917` (the tree before the build step), and each of the
build's own refusals and this harness's checks was proven to catch a deliberate breakage.

`verify-login-endorsement.cjs` pins the Valhalla endorsement on the login screen, shown once: the foot
reads "by Valhalla Health · © 2026", as Praew set it on 2026-09-22 and put it back on 2026-09-23 after
one round inside the new logo, and neither `<NeoFeedWordmark/>` nor `icons/logo.svg` draws a byline. It
also pins what the foot no longer has: no Guardian V (no `<img>`, no `.login-endorse img` rule in either
shell, no `icons/valhalla-guardian-v.png`) and no version line. Source-level and CRLF-normalised, no
dependencies: `node test/verify-login-endorsement.cjs` (12 checks). Taking the byline off the foot fails
it. It failed 5 of 11 against `76f7610`, where the Guardian V was still stacked above "by Valhalla
Health", and its first version failed 5 of 7 against `e39f66b`.

`verify-neofeed-mark.cjs` pins the **2026-09-23 logo**, three copies of one drawing: `icons/icon.svg`
(the app icon: the N's three shapes, a Forest ribbon, a Sage stem and a Sage head in a round bite out of
the ribbon, on Porcelain Mist), `icons/logo.svg` (the lockup: the N, "eo", "Feed" with a bottle and a
drop in its e's, and the rule, every letter a path) and `<NeoFeedWordmark/>` in `app.jsx`, which must
carry logo.svg's seven paths character for character and paint them in its literal colours. It checks
the head's 4-unit ring (r 11.5 in a bite of r 15.5), "Feed"'s seven contours, that **no joint of any
letter turns more than 12°** (every corner rounded like the N's; Poppins' own corners turn 113–170°),
one component with three call sites (the rule only on the login screen), and the one CSS sizing rule
(1em = the N's height, 4.56em wide). It decodes all seven PNGs with Node's own `zlib` (a small in-file reader, no
dependencies) and checks what each one actually shows: the Porcelain Mist ground, Forest present but not
the whole tile, the light stem and head left of the dark ribbon, the right corners (transparent on the
"any" icons, opaque on the maskable and Apple ones), the letter at 60–64% of the square on the
whole-square icons and 36–42% on the maskable pair, whose furthest ink must also sit inside Android's
66/108 dp circle. A master changed without the component or the PNGs, or the reverse, fails.
`node test/verify-neofeed-mark.cjs` (136 checks). It fails 43 of 128 against `f19a1fe` (the two-tone N
of 2026-09-22), and three deliberate breakages were each caught by exactly one check: the head nudged in
`app.jsx` only, "Feed" recoloured in `app.jsx` only, one stale PNG. The PNGs are rendered by
`tools/render-icons.cjs`.

**`compiled-loader.cjs` is not a harness** but a `--require` preload that runs the harnesses
against the shipped `compiled/*.js` instead of their in-harness `@babel/preset-react` transform of
the `.jsx` sources — no harness is edited for it:

```bash
NODE_OPTIONS="--require ./test/compiled-loader.cjs" node test/verify-resync-and-lists.cjs
```

It swaps a module only when the harness transforms the whole, unmodified `.jsx` file, throws
otherwise, and prints which modules it replaced. Source-text assertions (regexes over the `.jsx`)
still read the sources, which is what they pin.

**CI:** `.github/workflows/test.yml`'s `pre` job rebuilds with `npm ci --prefix tools && node tools/build.mjs`
on its clean checkout and fails if that changes anything (stale or hand-edited `compiled/`, or
shell tokens), and checks shell byte-identity. Alongside it, parallel shards (§ CI in parallel shards, the
last section) run every `verify-*.cjs` (plus `DEAD=0` for the Factor harness) **twice**: against the
sources, and with the compiled preload, where a harness that mounts modules but swapped none fails the step.
`verify-calc-compare.cjs`, `verify-babel-cache.cjs`, `verify-boot-midnight-1225.cjs` and
`verify-scenario-tally-1230.cjs` run once, in the sources pass, for the reason each has in `tools/checks.json`. CI runs
on each pull request and on pushes to `main`; a push to `release` runs nothing, since its tree is always a
`main` commit already passed.
The sources pass installs no browser, so there `verify-sync-gate-and-poll.cjs`'s Chromium measurement
prints a SKIP and its static CSS assertions carry the section; the compiled pass installs Chromium and runs
the measurement.

## Running

`verify-targets-and-dates.cjs`, `verify-gas-registry-upsert.cjs`,
`verify-gas-session-revocation.cjs`, `verify-usage-metrics.cjs`, `verify-usage-log.cjs`,
`verify-must-change-password.cjs`, `verify-input-validation.cjs`,
`verify-provenance-stamp.cjs`, `verify-sync-freshness.cjs`,
`verify-publish-lock.cjs`, `verify-build-shells.cjs`, `verify-check-deployments.cjs`,
`verify-chula-google-signin.cjs` and
`verify-pdpa-erased-dob-backend.cjs` need **no dependencies at all** — run them directly:

```bash
node test/verify-build-shells.cjs
node test/verify-check-deployments.cjs
node test/verify-targets-and-dates.cjs
node test/verify-gas-registry-upsert.cjs
node test/verify-gas-session-revocation.cjs
node test/verify-usage-metrics.cjs
node test/verify-usage-log.cjs
node test/verify-must-change-password.cjs
node test/verify-input-validation.cjs
node test/verify-provenance-stamp.cjs
node test/verify-sync-freshness.cjs
node test/verify-publish-lock.cjs
node test/verify-chula-google-signin.cjs
node test/verify-pdpa-erased-dob-backend.cjs
```

`verify-sync-gate-and-poll.cjs` needs the jsdom set below, and additionally
uses `playwright` **if it is installed** — without it the harness still runs and
simply reports SKIP for the Chromium measurement. To get that measurement:

```bash
npm install --no-save --no-package-lock playwright
node test/verify-sync-gate-and-poll.cjs
```

The same holds for the other harnesses with browser sections (`verify-phone-sweep.cjs`,
`verify-mobile-fit.cjs`, `verify-admin-census.cjs`, `verify-mobile-bed-button.cjs`,
`verify-nursing-frontend.cjs`, `verify-bed-transfer-0927.cjs`, `verify-ward-requests-0925.cjs`,
`verify-archive-fab-1028.cjs`, which is a browser section and nothing else).
**CI runs those sections since 2026-10-04**, once, in its compiled pass, and there a SKIP fails the
job. Locally a SKIP still only means Playwright is not installed.

The two KCMH harnesses, `verify-registry-logged-today.cjs`,
`verify-bed-dol-io.cjs`, `verify-patient-ga-bw-edit.cjs`,
`verify-delete-session.cjs`, `verify-forced-password-client.cjs`,
`verify-tpn-calc-weight.cjs`, `verify-required-log-fields.cjs`,
`verify-center-point-entry.cjs`, `verify-center-point-print-parity.cjs`,
`verify-center-point-drafts-view.cjs`, `verify-center-point-order-changes.cjs`,
`verify-nutrition-unit-review.cjs`, `verify-review-0917-calc.cjs`,
`verify-review-0917-drafts.cjs`, `verify-ward-requests-0918.cjs`,
`verify-tpn-team-0922.cjs`, `verify-single-source-weight-dol.cjs`, `verify-pdpa-erased-dob-frontend.cjs`,
`verify-ward-requests-0925.cjs`, `verify-name-id-0927.cjs`, `verify-ward-requests-1001.cjs`,
`verify-help-request-frontend.cjs` and
`verify-picker-print-identity.cjs` are the only things
in this repo that need `npm` (they
mount real components in jsdom); nothing else does. (The frontend build has its
own pinned install, `npm ci --prefix tools`, which the harnesses do not need:
they transpile the `.jsx` themselves, or read `compiled/` through
`compiled-loader.cjs`.) Dependencies are dev-only
and are **not** committed — install them into a scratch folder and point Node at it:

```bash
npm install --no-save react@18 react-dom@18 @babel/core@7 @babel/preset-react@7 jsdom@30
```

jsdom is pinned to 30, as CI pins it. jsdom 31 (2026-11-05) keeps six significant digits of a percentage in
`style`, so `verify-status-zones.cjs` reads tiled zones that no longer add up to 100 and fails 25 checks.

Then, from the repo root:

```bash
node test/verify-kcmh-constants.cjs && node test/verify-kcmh-factor.cjs
node test/verify-registry-logged-today.cjs
node test/verify-bed-dol-io.cjs
node test/verify-resync-and-lists.cjs
node test/verify-patient-ga-bw-edit.cjs
node test/verify-delete-session.cjs
node test/verify-forced-password-client.cjs
node test/verify-tpn-calc-weight.cjs
node test/verify-required-log-fields.cjs
node test/verify-center-point-entry.cjs
node test/verify-center-point-print-parity.cjs
node test/verify-center-point-drafts-view.cjs
node test/verify-center-point-order-changes.cjs
node test/verify-nutrition-unit-review.cjs
node test/verify-picker-print-identity.cjs
node test/verify-ward-requests-0918.cjs
node test/verify-tpn-team-0922.cjs
node test/verify-single-source-weight-dol.cjs
```

`verify-resync-and-lists.cjs` is the only one that mounts the **whole**
`<App/>` (against a stubbed `fetch`, with `window.NEOFEED_GAS_URL` set so the
GAS code paths are live) rather than a single component, because the defect it
pins — the app blanking to its first-load spinner on every focus re-sync — only
exists at that level. It drives the real Calculator through a real focus event,
so it also serves as the closest thing here to an integration test.

The browser runthrough additionally needs Playwright and a Chromium:

```bash
npm install --no-save playwright && npx playwright install chromium
node test/runthrough-app.cjs           # screenshots → test/.screenshots/
```

It no longer needs React or Babel in `node_modules`: since the 2026-09-17 build step the
app loads React from `vendor/` and its modules from `compiled/`, straight from the repo.

To run every harness against the shipped compiled output, as CI's second pass does:

```bash
NODE_OPTIONS="--require ./test/compiled-loader.cjs" node test/verify-kcmh-factor.cjs   # any verify-*.cjs
```

`verify-kcmh-factor.cjs` reads `DEAD` from the environment (mL of dead space,
default 20). Run it both ways — overfilled and not:

```bash
DEAD=20 node test/verify-kcmh-factor.cjs && DEAD=0 node test/verify-kcmh-factor.cjs
```

## What each one proves

**`verify-targets-and-dates.cjs`** — regression cover for the 2026-08-08 code
review fixes (`../CODE_REVIEW_2026-08-08.md`). 46 assertions, pure `data.js`, no
React and no jsdom. It freezes the clock at 19:00 UTC — 02:00 ICT, the night
shift — to reproduce directly the condition under which every `toISOString()`
date in the app used to return *yesterday*. It also asserts that
`TPN_TARGETS.k` and `TARGETS.k` agree at every DOL (their four-day divergence is
what exposed the potassium bug), that a parenteral prescription is never scored
against enteral protein/energy targets, and that GA `WW.D` decoding is
single-valued across both helpers.

These are the checks the two KCMH harnesses structurally cannot make: those
verify compounding arithmetic against the worksheet, and every defect this file
covers lives outside that surface.

**`verify-registry-logged-today.cjs`** — mounts the real `<PatientRegistry>` in
jsdom and reads the counts straight off the rendered stats strip and the
per-patient `LOGGED` / `NEEDS ENTRY` badges. It exists because the registry
once reported "0 logged today · everyone needs entry" on a ward that had been
logging all morning: the counts were computed correctly from the wrong values.
It pins all three causes — a Daily_Log `ts` that comes back from Sheets as a
date *value* (so `e.ts === todayLocal()` is false for a Date, always), a
"logged today?" check that only looked at the last array element (a back-filled
past date is appended after today's entry and hid it), and an Active tile
counted over a different patient set than the Needs-entry tile beside it. The
assertion that logged + needs entry === active is the one that keeps the strip
internally honest.

**`verify-kcmh-constants.cjs`** — loads `data.js` and checks every
`KCMH_STOCK` strength against the divisor the worksheet uses, then reproduces
the worksheet's *own cached results* for its two starter recipes (sheets
`s tpn2` / `s tpn3`): osmolarity 856/896 mOsm/L, calories 46/48 kcal, component
total 59.9/63.4 mL, WFI 40.1/36.6 mL.

**`verify-kcmh-factor.cjs`** — transpiles the real `.jsx` through Babel, mounts
`<Calculator>` in jsdom, drives the actual inputs, and reads the numbers back
out of the rendered order form. It compares them against an **independent
transcription of the worksheet's formula chain** held in the script's `sheet()`
function — two implementations of the same documented formulas must agree.

It also asserts the identities the Factor exists to guarantee:

- delivered dose per kg comes back out **exactly as ordered**, for AA, Na and Ca
- **osmolarity and GIR are unchanged** by overfill (amount and volume scale
  together, so concentration is invariant)
- Soluvit and Peditrace are **the one named departure from the sheet** (since
  2026-09-18, Praew). The worksheet's compounding cells `G43`/`G45` use actual
  weight `C6`, while every electrolyte row uses the Factor `H9`. Until then the
  app followed the sheet and showed an info alert that an overfilled bag
  under-delivered them. Now it scales them by the overfill too, so they come
  back to the ordered 1 mL/kg. `sheet()` is left exactly as the workbook
  computes, and the harness adds the difference as `vitExtra`: the vitamin mL,
  components and WFI on an overfilled bag.

**`verify-bed-dol-io.cjs`** — regression cover for the three defects reported
from the ward on 2026-08-17. Sections 1 and 2 are pure `data.js`:
`normalizeBed()` collapses every legacy spelling of a NICU/SCN bed onto the
label the ward uses (and onto a value that actually exists in `BED_OPTIONS`,
which is what the old `"NICU 1-1"` default did not), while leaving iso rooms'
genuine room-bed pairs and unrecognized free-text beds alone; `entryDol()`
re-derives a saved log row's DOL from its calendar date, reproducing the
reported patient's rows (a row dated nine days into the admission that
displayed as "DOL 1").

Section 3 mounts the real `<Calculator>` in jsdom like the Factor harness does,
because the Intake/Output defect was an effect-ordering race that only exists
once mounted: reopening a saved entry restored `ioInput` and then immediately
had it overwritten with the not-yet-recomputed prescribed-fluid total, so the
field came back empty and the next save wrote that `0` over the real figure. It
asserts the round trip (restore → untouched re-save writes the same numbers),
the fallback to the `ioInput`/`ioOutput`/`drainContent` columns for a row whose
`calcInput` predates the card, and — in the other direction — that a brand-new
entry's Input still tracks the prescribed total live until the user types in it.

Sections 1b-1c were added on 2026-09-15 with the ward's one-patient-per-bed
rule: `bedOccupancy`/`bedOccupant` (a discharged patient frees their bed, an
unbedded one occupies nothing, a legacy spelling still collides with the bed
it names, and excluding a patient frees their own bed so re-saving them is
never blocked), `nextFreeBed` (the lowest free running number in a ward, `""`
when the ward is full — never a wrong bed), and `wardGroup`, which decides
which tile of the registry's ward gate a patient appears under. The bed list
itself now comes from `data.js` rather than being re-listed here: a second
copy in the harness would pass while the app rendered a different set of beds,
which is the exact class of defect this file exists for. It also pins that
`registry.jsx` does **not** re-declare `const BED_OPTIONS` — the two files
share one global lexical scope, so that is a parse-time redeclaration that
kills the page, and it happened during this change.

`bedBlocker` was added the same day, in 2026-09-15 (2). It answers "who stops this record being
saved on its bed", and a record that is not on the unit is stopped by nobody. A discharged record
still carries the bed label it left from, so without this rule, correcting it after that bed was
reused read as a double-book. There is also a structural check that `app.jsx`'s `bedConflict` calls
`bedBlocker` rather than re-deriving the rule.

**`verify-patient-ga-bw-edit.cjs`** — mounts the real `<EditPatientModal>` in
jsdom and drives its fields, because what it pins is the payload the modal
submits. GA, birth weight and sex were a read-only chip strip there until
2026-08-19, so a registration typo (the reported one was a BW keyed as 1090)
could only be corrected by deleting the session and re-registering it — which
takes the whole Daily_Log with it, since `deletePatient` drops every row for
the sessionId. The two invariants that make editing them safe are what the
assertions are for: the **sessionId is not re-derived** from the corrected BW
(it is the key both tabs are matched on — regenerating it strands the log), and
GA stays **`WW.D` shorthand** rather than decimal weeks, seeded through
`gaTotalDays` so a hand-edited `27.9` in the sheet comes back as 27+6. It also
covers the birth measurement following a corrected BW only while
`weights[0].w` still matches the old one, that neither field can be *cleared*
(the same gate registration applies — a 0 there corrupts every subsequent
dose), and that a GA outside 22–43 wk is neither preselected nor offered but
must be re-picked before the record can be saved — with a structural check
that both modals render the one shared `GA_WEEK_OPTIONS` list, so the range
can't drift between register and edit.

Section 7 (2026-09-15 (2)) mounts the modal for a discharged record whose bed now holds another,
active infant. Save stays enabled, the correction is submitted with `statusDate` unchanged, and
picking Active in the form blocks Save and names the infant in the bed.

**`verify-delete-session.cjs`** — pins the admin-only, permanent "Delete
session" flow end to end, written after a ward question ("can a whole session
be deleted?") was answered by reading the code rather than by a bug report.
Three parts:

- `deletePatient()` itself, called directly through the same `vm`-sandbox
  technique as `verify-gas-registry-upsert.cjs`: it removes the matching
  `Patient_Registry` row **and** every `Daily_Log` row for that `sessionId`,
  leaves a different patient's registry row and log rows untouched, takes and
  releases the script lock, and rejects a missing/unknown `sessionId` without
  touching either sheet.
- `doPost`'s `"deletePatient"` branch — a structural check (regex over the
  branch's own source slice, same technique as the GA/BW harness's shared-list
  check) that the `user.role !== "admin"` gate runs *before* the delete, and
  that `logAudit("deletePatient", …)` runs *after* it succeeds. Not exercised
  end-to-end: no harness here stubs `ContentService`'s chainable
  `setMimeType()` output, so this is the cheapest thing that would actually
  fail if the gate or the audit call were ever removed.
- `<EditPatientModal>`'s "Delete session" button, mounted for real in jsdom
  (same technique as `verify-patient-ga-bw-edit.cjs`): the button does not
  render at all when `onDelete` is `undefined` — the shape
  `role === "admin" ? handleDeletePatient : undefined` in `app.jsx` produces
  for anyone who isn't an admin — declining `window.confirm()` calls neither
  `onDelete` nor `onClose`, accepting it calls `onDelete` with the patient
  being edited and then closes, and the confirm text itself names the patient
  and says the deletion is permanent and irreversible (`ถาวร` /
  `ไม่สามารถย้อนกลับได้`) rather than a generic "are you sure?".

Not covered here: `app.jsx`'s `handleDeletePatient` — the optimistic
client-side removal that rolls back on any server failure (error,
unauthorized, or a network exception; `gasPost` never throws past its own
try/catch, so the rollback branch always runs). That would need the full
`<App/>` mount `verify-resync-and-lists.cjs` uses; worth adding there if this
flow ever regresses in a way the three checks above don't catch.

**`verify-gas-registry-upsert.cjs`** — one of the two harnesses that run
backend code. `gas-backend.gs` is Apps Script, but every top-level statement in it is
a `var` constant or a function declaration, so the whole file evaluates in a
`vm` context against stubbed `SpreadsheetApp`/`Utilities`/`CacheService`
globals and the real `registerPatient()` can be called directly. The sheet
double throws on an out-of-bounds `getRange()` exactly as SpreadsheetApp
does, which is the defect being pinned: `registerPatient` upserts, and its
in-place write (`getRange(row, 1, 1, 18)`) used to throw on a
`Patient_Registry` tab narrower than 18 columns — a failed save when
*editing* a patient, while registering a new one kept working, because
`appendRow` widens the sheet itself. It now widens on demand, the same fix
`updateDailyNutrition` got for Daily_Log in `2b7d2a4`. The harness also
checks the no-op case on a wide grid, that `multiplesCount`/`currentBed`
land in columns R/K, and that `_sheetSafe`'s formula-injection guard still
applies on the widened path.

Section 6 pins the server-side one-infant-per-bed rule in `_bedConflict`, including that a record
not on the unit (Discharged/Transferred/Expired) can be edited after its old bed has been reused,
while an Active or blank-status one on that bed is still refused.

This one is worth extending whenever a backend function's sheet-range
arithmetic changes — it is cheap (no npm) and there is no other way to run
`gas-backend.gs` outside a live Apps Script project.

The collision-guard section also carries a case added in the 2026-09-10
identification review: registering a second twin under the *same* Multiples
letter as an already-registered sibling (same initials, same integer BW, same
`twinSuffix` by mistake) is refused exactly like any other duplicate
`sessionId` — this doesn't add new guard logic, it documents the specific
nurse-facing mistake ("picked A for both twins") that the generic
same-initials-same-BW case already covers.

**`verify-gas-session-revocation.cjs`** — the same `vm` technique pointed at
the auth path. Sessions live in `CacheService` for `SESSION_TTL_SECONDS`
(21600 — 6h, Apps Script's cap) and used to be trusted wholesale for that
window: only the user *epoch* was re-checked, which a password change bumps,
so nothing re-read `role` or `active`. Disabling or demoting someone in the
Staff tab left their existing session working, with its old role, for up to
six hours. `verifyToken` now re-reads the Staff row behind a 60s cache
(`_getStaffRowCached`). The harness pins both halves — that revocation
happens (disable, demote, rename, deleted row) and that the caching caches
(one sheet read per user per minute, not one per request, negative results
included) — plus the `exp` check in `verifyGoogleIdToken` and
`createSession`'s `mustChangePassword` flag.

Unlike the sheet double above, the `CacheService` and `PropertiesService`
doubles here are **real stores**, not no-ops, because the caching behaviour is
itself under test; the cache double also records the TTL each key was written
with, so the 60s bound is asserted rather than assumed.

Worth knowing: these changes were recovered from an uncommitted working copy
with no known author (branch
`security/session-revocation-and-registry-lock`), so the harness was written
against the *intended* behaviour rather than to ratify the code. It was
checked by running it against the unpatched `origin/main` backend, where 18
of the 31 assertions fail — a disabled account still returning a live admin
session, a demoted admin still reporting `admin`. If you change this area,
re-run it against both versions; a security test that cannot fail is worth
nothing.

**`runthrough-app.cjs`** — the only harness that runs the whole app the way a
nurse does: it serves the repo statically **as-is** (no file edits, `index.html`
exactly as GitHub Pages would serve it), launches Chromium, logs in, and clicks
through the registry → dashboard → calculator. One thing a sandbox cannot
reach is intercepted: the GAS URL is answered by an in-process fake backend that
mirrors `gas-backend.gs`'s response shapes **and records every write it
receives**, so the assertions can check what actually went over the wire rather
than only what the screen shows. Everything in between — `boot.js`, `vendor/`
React, `data.js` and `compiled/*.js` — is the shipped code.

Until 2026-09-17 it also answered `unpkg.com` from `node_modules` with the exact
React and Babel builds the shells pinned by SRI. The build step removed both
from the page, so now the reverse is asserted: every script comes from the
served repo or Google Sign-In, and `compiled/app.js` and `vendor/` React were
the ones loaded. A request to unpkg fails the run. The SRI pin itself moved to
`tools/build.mjs` and `verify-build-shells.cjs` §3.

Its fixture is the patient from the 2026-08-17 bug reports — plus, since
2026-09-15, a roommate on `NICU 5` so the one-patient-per-bed rule has a bed
to hold — bed stored as
`"NICU 1-1"`, log rows whose stored `dol` disagrees with their own date, an
entry carrying real Intake/Output figures, and one row whose `ts` arrives in
the stringified-`Date` shape the live sheet can return — so every defect fixed
that day would be visible on screen if it came back. The malformed-`ts` row is
also the one with a stale `dol`, so it only renders correctly if `ts`
normalization and the DOL re-derivation both work, which is the one real
interaction between that day's two sessions. Since 2026-09-15 it also clicks through the ward gate on the way in (the app
no longer lands on the patient list), checks that the roommate's bed is
offered-but-disabled in the picker while the patient's own stays selectable,
and drives the editable TPN calculation weight: that it is a real input, that
overriding it raises the `แก้เอง` flag alongside the automatic figure, and that
`ใช้ค่าอัตโนมัติ` puts it back. It checks the rendered bed label and that
the picker offers nothing outside `BED_OPTIONS`, the DOL/day-admit columns and
their ordering, that reopening an entry restores Input/urine/drain and the
balance line, that editing drain and saving sends the right numbers to the
backend, that reopening round-trips them, and that a different entry does not
inherit them. It fails on any uncaught page error, and on any failed request
other than the two that are expected to be offline (Google Identity Services
and Google Fonts).

Screenshots land in `test/.screenshots/` (gitignored) — useful when a layout
question is easier to look at than to assert.

**`verify-usage-metrics.cjs`** — pins **M1, the first product metric this repo
has ever had**: weekly active users, read off `Audit_Log`. No new
instrumentation was needed — the PDPA accountability trail has recorded
`readRegistry` with an actor email on every `getActivePatients` all along — so
`usageMetrics()` is a pure function over rows and this harness never touches a
sheet. 30 assertions.

Two of them are compliance, not correctness-in-the-usual-sense, and are written
that way on purpose. Test 1 feeds **500 rows from one nurse in one week** and
asserts the answer is **1**: since `syncFromGAS` began firing on tab focus a row
count measures how long a tab was left open, not usage. Test 9 serialises the
entire result and fails on an `@`, on the string `kcmh`, and on any per-actor
key — `Audit_Log` holds staff email under an accountability basis, and a
per-staff figure would be personnel monitoring under a different one.

It also pins two traps a naive implementation walks into. Sheets coerces the
`ts` column, so `getValues()` returns **Date objects for some rows and strings
for others in the same column** (test 5). And weeks are cut in **ward-local time
(UTC+7)**, because bucketing in UTC files a Monday 06:00 round — Sunday 23:00
UTC — under the previous week (test 7). That test is the one that fails if
someone later "simplifies" the offset away.

**`verify-must-change-password.cjs`** — the server half of the 2026-08-21 fix,
43 assertions, driving the real `doPost` in a `vm` sandbox.

The gap it closes: `mustChangePassword` was enforced **only in the client**.
`login()` reported it and `verifyToken()` even recomputed it from Staff col G on
every single request — and then nothing on the server ever acted on it. The only
thing between an auto-provisioned ~40-bit temp password, sitting in clear text
in Staff col H for a human to relay, and the whole registry was `app.jsx`
choosing to render `<ChangePasswordModal forced>`. Anything that skipped that
render — curl, a stale bundle, a second tab restored from `sessionStorage` — was
fully authorised. Before the fix this harness failed 23 assertions, one of them
being that the refusal carried no patient payload: it did.

It pins that every action is refused, that **an admin gets no exemption**, and
— just as importantly — that `changePassword` keeps working, because a gate with
no exit is a permanent lockout. Part 4 pins that the **sheet** governs and not
the token: flagging col G closes a session already in flight, clearing it
restores that same session without a re-login. Part 6 pins that Google/Workspace
accounts are never gated, since they have no password to change and so no way
out.

**`verify-forced-password-client.cjs`** — the client half. Mounts the real
`<App/>` in jsdom and flips the stubbed server to refusing **mid-session**,
which is the only way a browser ever meets that refusal: in the normal flow
`App` renders the forced modal before a single request goes out.

Writing it surfaced the thing that made the fix two branches instead of one:
**`syncFromGAS` does not go through `gasPost`.** It issues its own `fetch`, and
it is the call that fires on login, on tab focus and on day rollover — so the
most frequent authenticated request in the app took a completely separate error
path, where the refusal did nothing but turn the sync pill red.

Note the trigger it uses: the header's "Sync now from GAS" button, not a
synthetic `focus` event. The focus listener is throttled to one call a minute
(`RESYNC_AFTER_MS`), so on a freshly-loaded app a focus event is swallowed and
nothing is sent — the first version of this harness failed for exactly that
reason and looked like a product bug.

**`verify-staff-cache-password-writes.cjs`** — the gate's exit, found stuck on 2026-09-22. `verifyToken`
reads the Staff row through a 60 s cache that carries col G, and the `changePassword` request had just
cached col G `TRUE`. So after a successful forced change the rotated token, and a fresh sign-in with the
new password, answered `PasswordChangeRequired` until the cache expired, and the client put the forced
screen back up. The harness drives each function that writes a Staff row's cols E–H (`changePassword`,
`setInitialPassword`, `clearStaffPassword`, `onEdit`, `backfillDefaultPasswords`) and requires the next
request to see the write. That includes a row re-added by `setInitialPassword` after its "not found" was
cached, and the two provisioners, where the stale copy failed **open**: col G read blank, so a sign-in
on a brand-new temp password passed the gate. It also pins that the cache still caches (one Staff-tab
read after a change), that a cache failure while dropping the copy neither fails the change nor skips
the epoch bump, and, at source level, that every E–H write sits in a function that drops the copy. Same
`gas-vm-sandbox.cjs` as the review harnesses, no npm dependencies. 33 assertions; 10 fail against
`f3e9e23` (`@55`'s source), and six deliberate breakages of the fix were each caught.

**`verify-input-validation.cjs`** — pins the 2026-08-25 server-side
plausibility guard. `registry.jsx`'s number inputs set `min="0"` and no upper
bound at all, and `calculator.jsx`'s daily-entry fields were never
range-checked outside the UI meters/tiles — but `doPost` is reachable
directly (curl, a stale bundle, DevTools), so nothing stopped an out-of-range
BW, GA, or daily-entry value (the "BP = 400 mmHg" case) reaching
Patient_Registry or Daily_Log. `_checkRange` is a plausibility bound, not a
clinical target — those stay in `data.js`/`TPN_TARGETS` and drive UI
guidance, not write rejection, so a value can be outside the ESPGHAN target
and still save; only physically-implausible values (BW=50000 g, GA=99 wk,
fluid=99999 mL/kg/d) are rejected.

Same `vm`-sandbox technique as `verify-gas-registry-upsert.cjs`: `_checkRange`
directly (range, boundary, empty/null/garbage skipped, error message shape),
then the three write choke points it guards — `registerPatient` (implausible
BW/GA rejected before reaching the sheet; a registration with BW/GA not yet
known does not get blocked), `_buildLogRow`/`logDailyNutrition` (shared by
create and update, so both inherit the guard from one call site), and
`updateWeights` (an implausible growth-chart point rejected before the write).
Each rejection is checked against the sheet double's own write/append log, not
just the thrown error, so a validation that fired too late to stop the write
would still fail the harness.

**`verify-tpn-calc-weight.cjs`** — regression cover for the 2026-08-26 split of
Step 1's single weight field into "Current weight" (the actual measured
figure, entered directly) and "TPN calc. weight" (what every per-kg dose and
target actually runs on — derived by the birth-weight-floor rule, and
**editable since 2026-09-15**). Same jsdom harness as the
Factor/bed-dol-io scripts: mounts the real `<Calculator>` and drives it.

It pins the floor/track/re-floor state machine — below birth weight the calc
weight pins to `patient.bw` (and the printed order form both switches its
"Weight for calculation" figure and adds a birth-weight note), at or above it
tracks the current weight automatically, and dropping back below birth weight
re-floors rather than sticking at the last value seen above it (a stale-
closure bug this harness would catch). It also pins that the saved Daily_Log
`weight` column carries the real entered weight, never the floored one — that's
what feeds the growth chart and PatientStrip, so using the calc weight there
would fabricate a weight the infant was never actually measured at. (Until
2026-09-24 it also pinned `onWeightChange`, which handed the typed weight to the
strip as it was typed; the strip now shows only the recorded weight, and the
check is that nothing is handed out.) A patient with no birth weight on record never floors
(nothing to floor against). Last, restoring a pre-migration saved entry —
`calcInput.wtG` with no `curWtG` key, the only shape that existed before this
split — must land in Current weight and then re-derive TPN calc. weight from
it and the patient's `bw`, not silently show 0.

Sections 6-8 cover the 2026-09-15 change that made the derived field editable:
that it renders as a real input, that an override drives the doses (not just
the box) while leaving Current weight alone, that typing the automatic figure
back in *releases* the override so the field resumes tracking the weight, and
that a real override round-trips through a saved entry without the `weight`
column picking it up. Sections 1-5 are unchanged and are what pins that the
automatic behaviour still prefills exactly as it did.

**`verify-required-log-fields.cjs`** — the 2026-09-15 rule that every field in
Step 1 and the Intake / Output card must be filled in before an order can be
saved ("บังคับลง log ทุกช่อง ถึงจะ save ได้"). Mounts the real `<Calculator>`.

The interesting part is what "filled" means. A fresh form renders 0 as an
**empty box with a "0" placeholder**, so a field nobody has touched looks
exactly like one somebody deliberately zeroed — and Other IV, Drug volume and
Drain really are 0 most days. The gate therefore asks for a non-empty box, not
a non-zero value, which means a typed `0` has to survive the effect that
re-renders the field from its value. It did not, at first: the keystroke set
the value to 0, the effect wiped the box back to empty, and the field could
not be satisfied at all. That case is section 2 here.

The rest: a prefilled figure (the ESPGHAN fluid midpoint, the last weight)
counts as entered, because the rule is about silent defaults and a visible 130
mL/kg/d is not silent — but clearing it puts it back in the missing list;
entering Current weight also satisfies TPN calc. weight, which derives from
it; Steps 2-6 are outside the gate, so an NPO day with no TPN and no feed
still saves; reopening a saved entry does not demand re-typing the zeros it
already records; and a fresh form for the **next** patient starts blocked
again, which is what stops one infant's answers pre-satisfying another's.

**`verify-center-point-entry.cjs`** — the Center Point entry to `<Calculator>`
(the `centerPoint` prop, PR #57), pinned after the 2026-09-15 review of that PR.
It mounts the real calculator with a stub bridge. Nothing clinical may reach
`localStorage` on that screen: no draft autosave and no draft read, with a
legacy-screen control proving the harness can see an autosave at all. A CP save
reads as saved, and there is no Copy Order button. The Intake / Output card is
absent and not required, while the legacy screen still requires it. The
critical-value reason goes to the bridge, into the `neofeed-tpn-v2` snapshot
and onto `renderTpn`'s sheet as plain text, and `validateTpn` rejects a
malformed one. §4b: any reason the prompt accepts (a cut ending on a space, a
pasted tab, an emoji split at 300) still saves through CP. Both host ignore files keep `center-point/` off NeoFeed's domain.

**`verify-center-point-drafts-view.cjs`** — the `/neofeed/` drafts view on a
record whose latest draft carries a TPN order. That view's review shows no TPN
value and its save carries no TPN, so such a record is read-only there. Form,
Publish and print job do nothing even when forced, and a notice points to the
calculator page. An observation-only record stays editable, which is the
control. CP's `tpn_draft_superseded` refusal is explained. Mounts the real
`center-point/drafts-view.mjs` in jsdom with a stub client.

**`verify-center-point-order-changes.cjs`** — "changes since the previous
confirmed version" on CP's sheet (Praew, 2026-09-16). `tpnChanges` compares what
a prescriber orders, in `ORDER_DIFF_FIELDS` terms plus dosing weight and each
preparation, and never amounts that only follow the weight. `renderTpn`'s third
argument draws the section: nothing when it is left out, "first confirmed
version" for `null`, a note when the previous version had no TPN, "no changes",
or the list. A malformed previous version is refused. CP's server decides which
revision is previous.

**`verify-center-point-print-parity.cjs`** — CP prints from a hand-kept slot
list (`center-point/tpn-document.mjs`), so nothing noticed when NeoFeed's
pharmacy form gained a figure CP lacked. This saves one fully populated order
through both screens and requires every dose figure on `<PrintOrderForm>` (each
is its own `<strong>`) to appear in a CP value slot, allowing for CP printing
more decimals. A new figure on NeoFeed's form fails it until CP gets a slot, or
the figure is listed in `NOT_ON_CP` with its reason. It found the Mg mg/kg and
TPN-only kcal/kg figures missing. The order runs twice, without and with dead
space, because an overfilled bag prints extra lines. Figures are matched by
value, so keep fixture values distinct: a second slot with the same number can
hide a missing one. The patient table, the saved-by line and "changes since the
previous order" are outside it; CP has no previous order yet.

**`verify-nutrition-unit-review.cjs`** — the two items acted on from the
Nutrition Unit's AUG 2026 review, and the only harness here whose subject is
**legibility rather than arithmetic**.

Every salt row's caption used to be a bare `→ {solVol} mL/d`, sitting directly
under an input in mEq/kg. For Glycophos and KCl the two numbers land almost on
top of each other — an order of 3 mEq/kg renders a caption of `3.2 mL/d` — so
the arrow reads as "3 mL becomes 3.2 mL after dead space". The Nutrition Unit
read it that way and filed a phosphorus formula error against it: from
`3 → 3.2 mL` they computed P = 3 × 31 = 93 mg/day and asked why the app showed
47 mg/kg/d.

The arithmetic was never wrong. The Glycophos input is **mEq Na/kg/day, not mL**
(`calculator.jsx` renders `glycophosP * 2` and stores `v / 2`), so an entered 3
is 1.5 mL/kg/day and 1.5 × 31 = 46.5 → "47". Their 93 mg is the right answer for
a different prescription — 3 mL/kg/day, i.e. double the Na actually ordered.
Nothing miscalculated; the caption made the misreading available.

So what is pinned is that each caption **states the conversion it performs** and
**separates what pharmacy compounds from what reaches the infant**. Expected
strings are computed from an independent transcription of the chain, the same
two-implementations rule `verify-kcmh-factor.cjs` follows, against that report's
own case (1.8 kg, 162 mL bag, 30 mL dead space). It also pins that both
phosphorus sources report P the same way — before this, only Glycophos did — and
carries a canary on the three arrow captions deliberately left in the old form
(MgSO₄, which changes when their slide 5 lands; Ca gluconate, whose input is
already mg/kg; and the heparin hint, which states both units either side of the
arrow), so a *new* bare-arrow caption under a mEq/kg input trips it.

Section 3 is their slide 8: oral calcium and phosphate bind each other in the
gut lumen, so the doses must be separated in time — a fact no daily total can
express. The advisory must appear when, and only when, both are ordered.

**`verify-publish-lock.cjs`** — the 2026-09-10 "Save / Submit / Print" publish-lock design
(`CHANGELOG.md`, same date). A saved `Daily_Log` row starts as a draft (editable in place, printed
with a "รอผลแลป" watermark) until a clinician explicitly publishes it (`publishDailyLog` /
`doPost`'s `publishLog` action). Once published, `updateDailyNutrition` never overwrites the row
again — an edit appends a new revision (columns AH–AL: `published`, `publishedBy`,
`revisionNumber`, `revisionOf`, `supersededAt`) and marks the old row superseded. Same `vm`-sandbox
technique as the provenance-stamp harness, driving the real `gas-backend.gs` functions directly:
schema/width (a 33-column, AF/AG-era tab widens to 38 without throwing, on all three write paths),
the draft-overwrite path staying byte-for-byte unchanged, the revision-creation path (new row,
old row superseded, nothing else about the old row touched), the same lock taken on both paths,
`getActivePatients` exposing the five new fields, and `doPost`'s RBAC gate on `publishLog`. A short
regex-based section (the same technique the provenance harness uses for its own frontend checks)
pins that `calculator.jsx`/`app.jsx` actually wire Submit and the watermark through, and that
`data.js`'s `normalizeLogEntries` — the single funnel every log view reads through — drops
superseded rows so TrendGraph and the entry table never double-count a revision chain. Gated behind
`ENABLE_PUBLISH_GATE` in `data.js`, defaulting off; the harness pins that default too.

Checked the way the session-revocation harness was: run against the pre-edit
`calculator.jsx` it fails 14 of its 20 assertions.

**`verify-picker-print-identity.cjs`** — regression cover for the 2026-09-10
patient-identification review, and unlike every harness above it, the subject
is *which infant* rather than *which number*. Two defects, both mount real
components in jsdom:

- `<PatientPicker>` (the modal behind the header's "switch patient" button —
  the fastest path to changing the active patient mid-shift) listed bed, name,
  GA, birth weight and diagnosis per row, but never the twin/multiples label.
  Twins share initials by construction (`sessionId` is
  initials+BW+twinSuffix) and are usually in adjacent beds, so two rows here
  could read identically except for a small bed chip. The registry table and
  mobile cards already call `multiplesLabel()`; the picker was the one place
  it was missing. The harness asserts both twin rows carry distinct,
  human-readable text (not just distinguishable-in-theory via bed color).
- `PrintOrderForm` — the printed pharmacy TPN order, the highest-consequence
  document that leaves the app — labeled its own derived `sessionId` as
  `"AN:"`, which reads to a pharmacist as the hospital's real Admission
  Number. It is not one: it's the same collision-prone
  initials+BW+twinSuffix key `_sessionIdConflict` in `gas-backend.gs` exists
  to guard, mislabeled as if it were an independent hospital identifier a
  pharmacist could cross-check against the chart. Relabeled to
  `"NeoFeed ID:"`, and the twin letter is now printed next to the patient's
  name on the same line, for the same reason the picker needed it. The
  harness reads the rendered `#print-form` text (same technique as
  `verify-tpn-calc-weight.cjs`) and asserts no `"AN:"` ever appears, the new
  label carries the right id, and the twin tag appears only when
  `twinSuffix` is actually set.

Checked against the pre-edit `calculator.jsx`/`registry.jsx`: 5 of 9
assertions fail (the twin-label ones, and both `"AN:"`-relabeling
assertions — the print form's twin-tag assertion coincidentally reuses the
mislabeled-id assertion's regex).

**`verify-review-0917-backend-security.cjs`**, **`verify-review-0917-backend-writes.cjs`**,
**`verify-review-0917-backend-sync.cjs`** — the 2026-09-17 backend review, split three ways. No
npm dependencies. All three load the real `gas-backend.gs` through **`gas-vm-sandbox.cjs`** (a shared
helper, not a harness — CI's `verify-*.cjs` glob does not pick it up), whose Sheets double models what
these fixes are about and the older stubs did not: a string starting `= + - @` written to a cell is
recorded as a formula injection, a leading apostrophe is stripped on read (so the second-order path
is visible), `YYYY-MM-DD` comes back as a Date, ranges read any number of rows and throw past the grid,
CacheService honours TTLs / the 100 KB value cap / the 250-char key cap, and every service can be made
to throw or the script lock to time out. `withNow(ms, fn)` pins the backend's whole clock: `Date.now()`
and an argument-less `new Date()` alike. Until 2026-09-18 it pinned `Date.now()` only, so *sync*'s
"…with a fresh ts" passed only when the real clock ticked between two syncs, and failed CI run
35302157754 when it didn't. Set `NEOFEED_GAS_SRC=<path>` to run any of them against a
different `gas-backend.gs` — that is how they were shown to fail against the pre-review source
(42ce553: 63, 97 and 25 failures respectively).

- *security* — formula escaping in Audit_Log and on read-back write paths; admin password reset/clear
  ending sessions; parallel login guesses counted before the hash; no account enumeration (one message,
  a dummy hash, a CacheService lockout for unknown addresses); the prepared-but-off Google `hd`
  restriction and its telemetry; the 12-hour absolute session age, including pre-deploy sessions being
  stamped rather than logged out; `ServiceUnavailable` instead of `Unauthorized` on a Google service
  failure (at the `doPost` level); SHA-256 key names and the epoch migration (with a rollback check);
  nothing internal echoed to an unauthenticated caller.
- *writes* — the column-drift guard (blank optional headers accepted, a different label refused with the
  exact `SchemaMismatch` shape, reads unaffected) and `sheetHealthReport()` (counts, and no email, name,
  ID or bed anywhere in it); `Busy` on every write; narrow in-lock reads equal to a full scan on 2,000
  rows; a hand-moved row refused on every positional write; `deletePatient` ordering, retry and the
  published-row refusal; the revision fields reaching the client; failed supersede / publish / erasure
  never half-applied; entry-date normalisation and `DuplicateDate`; the three-way patient merge
  (including the lost-DOL-17-weight reproduction); PDPA erasure staying erased; sex and
  measurement-array validation; the 4-column Audit_Log grid.
- *sync* — the undated-archive window decision; the narrow Daily_Log read proven identical to the
  pre-review full read (embedded verbatim as the reference) across the perf review's edge cases and
  row-shift races; the 5-minute payload cache (hit, miss, fresh `ts`, audited hits, TTL, eviction, cache
  outage, multi-chunk payloads, every write visible to the next sync); and a source-level check that
  every function taking the script lock and touching either data tab bumps `DATA_VERSION` in its
  `finally`.

The 2026-09-17 change also upgraded four older harness stubs where the new code legitimately needs
more of the Sheets API — multi-row `getRange`, column-true `setValues`, `getMaxColumns`, an Audit_Log
tab, and real header labels in row 1 (a placeholder header is now, correctly, refused as column
drift). No assertion was weakened; two in `verify-review-0911.cjs` were updated to decisions made that
day — the lockout counter's hashed key name, and an undated archived patient leaving the ward sync.

**`verify-chula-google-signin.cjs`** — Praew's 2026-09-22 rule: every Chula Google Workspace domain
(`chula.ac.th`, `student.chula.ac.th`, `md.chula.ac.th`, `docchula.com`, `chulahospital.org`) signs in
with Google and gets no NeoFeed password, and nobody signs in without a Staff row. Same
`gas-vm-sandbox.cjs` as the review harnesses, no npm dependencies. It pins that no password is
provisioned for those domains by the `onEdit` trigger or the backfill (with a `redcross.or.th` control,
and look-alike domains staying password domains); that a Google sign-in on a row that picked up a temp
password before its domain was listed is **not** stopped by the forced-change gate, while a **password**
sign-in on that same row still is — the gate follows how the session signed in, not the address; that
both paths refuse a missing, disabled or role-less Staff row, and deleting the row ends a live session;
that the prepared `hd` restriction and its telemetry cover all five domains; and that a session minted
before the change keeps its old rule. 57 assertions; 21 fail against `7049f60` (`@55`), including the
chula.ac.th temp password that the domain-keyed gate let skip the change.

## The three calculator harnesses (2026-09-23)

`verify-calc-oracle.cjs`, `verify-calc-clicks.cjs` and `verify-calc-fuzz.cjs` came out of the
2026-09-23 safety review. Everything else here pins *what the app did on the day it was written*;
these three ask whether the arithmetic is right at all, and they are the reason a future change to
`calc` cannot quietly move a dose.

**`verify-calc-oracle.cjs`** — 13 orders typed into the real `<Calculator>`, saved through the real
Save button, then every figure read back off four surfaces at once: the `Daily_Log` entry handed to
`onLog`, the tiles and bedside readouts, the printed pharmacy form (front and back) and, from the same
order typed into the quick calc, its copied text (a patient's order has had no Copy since 2026-10-28) —
plus the Active-alerts panel, compared by level and title. 1,827 checks (2026-10-28). The rule that
makes it worth running is at the top of the file: **it must never import the app's own formulas.**
Stock strengths, feed compositions, energy densities and the ESPGHAN bands are transcribed into it
by hand, so a changed constant in `data.js` shows up as a disagreement instead of being copied into
the expectation. Change `data.js`, change this file too — from the source, not from `data.js`.
The scenarios cover a below-birth-weight ELBW day 3, a growing preterm on peripheral PN entered by
pump rate with the 10% Mg vial (the only one) and every oral supplement, a feeds-only day, a term infant on a manual
dosing weight with a MEN feed and the Vitalipid cap, an alert-stress order, the 16 kg
Soluvit/Peditrace ceilings, every remaining feed in `EN_DB`, and a prepared volume of 130.45 mL whose
WFI must come from the printed 130.5 (NF-17).
`NEGATIVE_CONTROL=1` perturbs one expected GIR by 0.4 mg/kg/min; the run must then fail on all four
surfaces GIR appears on. **Trust a pass only after seeing that fail.**

**`verify-calc-clicks.cjs`** — 242 assertions that press things rather than type into them: all 16
preset-chip groups, both routes, the three lipid durations, the 10% Mg vial (the only one, no toggle), every checkbox, every
option of every select, volume↔rate typed a character at a time, the dosing-weight override and its
reset. For each control: the value reaches the field it names, the control shows itself as chosen, and
the figure that depends on it moves as the label promises. It also drives the gates around a printed
order — Print refused before a save, no Copy on a patient's order, Save disabled until Step 1 and Intake/Output are filled,
a zero-volume bag refused, a critical value demanding a typed reason (cancelled, blank, then given),
the second save updating the same row instead of appending, Delete behind its confirm, the prefill and
draft banners, and the quick calc's narrower set.

**`verify-calc-fuzz.cjs`** — pseudo-random orders from a fixed seed (the seed and the whole input
object print with any failure), each checked against a recomputation written separately from the
oracle's — a third opinion, not a copy of the second. Five invariants hold for every order, however
odd: the Factor round-trip (what reaches the infant per kg is what was ordered, to within the 0.05 mL
a syringe can be drawn to); dead space moves no delivered figure; the on-screen bag total is the
prepared volume, and "cannot be compounded" shows exactly when the components exceed it (whether the
printed parts add up is `verify-calc-sum.cjs`'s check, below); no NaN, Infinity, float tail or trailing zero in any text node; and no critical tile without a
critical alert. CI runs the default 80 orders (≈40 s, twice — sources and `compiled/`); a deep local
run is `FUZZ_N=500`. The three harnesses together are why the job's timeout went from 20 to 30 minutes.

**`verify-calc-sum.cjs`** (2026-10-11, NF-17) — does the printed bag add up, and does a click move the
figure on screen? 60 orders: the oracle's 12, eight of its own (a 900 g infant on day 3 of TPN, a term
infant, a bag 0.6 mL short of full, one that overflows, K₂HPO₄ and MgSO₄ under 0.05 mL (0 mL, so not
orderable since 2026-10-27), hundredths carried
across the sum, a prepared volume typed with a second decimal, and components that fill such a bag
exactly) and 40 random from seed 20261011
(`SUM_N`, `SUM_SEED`). Each is saved through Submit, and every stock mL in the back page's "Aqueous bag —
stock" table is added up: Σ parts + printed WFI must equal the printed prepared volume within **0.05 mL**
(0 when every part is a whole tenth), printed Components + WFI must equal it exactly, and the on-screen
Components and Bag total must carry the same figures (the copied BAG MAKE-UP line was a third surface
until a patient's order lost its Copy, 2026-10-28). The same order typed into the quick calc must copy a
BAG MAKE-UP line that carries the quick calc's own on-screen Components and Bag total, closes exactly, and
says COMPONENTS EXCEED BAG VOLUME exactly when that screen says the bag cannot be compounded. The tolerance is the
rounding chain's own (per-stock rounding, then one rounding of the sum to 0.1, then WFI = prepared −
components); the arithmetic is in the file's header. An over-full bag (Components above Bag total on
screen) cannot be submitted since 2026-10-28: the sum is skipped, the stop must show on screen, and an
over-full bag that prints fails. Then one input changes the way a person changes it (a dead-space chip,
or a TPN volume typed a key at a time): the on-screen Bag total must move to delivered + dead, the stale
form must be withdrawn, and the second save's reprint must carry the new figures and still add up.
**Two feeds** (§ 3, 2026-10-28, for #182 and #185): three orders (6 + 2 beside a bag, 4 + 4 feeds only,
5 + 3 on a peripheral line) each run four times on the same infant and bag: no feed, feed 1 alone, feed 2
alone, both. Both feeds must equal feed 1 + feed 2 in the saved Daily_Log row (fluid, kcal, protein, Na,
K, Ca, P, EN mL/kg/d, within 1e-9), in Step 2's "Delivered per kg from EN" (one unit of the digit shown)
and on the printed form (energy from EN within 2 kcal/kg, protein from EN within 0.01 g/kg). Each feed's
mL/day, the EN volume tile, the total line's interval and Prescribed must follow from the inputs, and the
feeds must move no printed bag line. Then feed 2's volume is typed, its kcal/oz picked, or the
frequencies typed through a refused 7 a day, and the screen, the withdrawn form and the reprint follow.
Nothing in it recomputes the app's formulas. `NEGATIVE_CONTROL=1` (heparin dropped from `componentVol`), `=2` (WFI
from the delivered volume), `=3` (`deadVol_mL` out of the memo's dependencies), `=4` (feed 2 left out of
the EN volume), `=5` (both feeds costed as feed 1's milk) and `=6` (`enVol2` out of the feeds' memo
dependencies) patch the source in memory and must fail; the patched text is transformed under another
name, so the compiled loader never stands in for it. `SUM_N=0` runs the fixed orders only. Order S7 is the regression case for the WFI fix: on `677123d` a prepared volume of
130.45 mL printed "87.5 + 42.9 = 130.5"; WFI now comes from the printed prepared volume, so it prints
87.5 + 43 = 130.5 (`CHANGELOG.md`, 2026-10-11 (8)). The oracle's scenario H holds the same rule.

All four mount the modules the same way the other jsdom harnesses do, so
`NODE_OPTIONS=--require ./test/compiled-loader.cjs` runs them against the shipped `compiled/*.js`.

## `verify-safety-fixes-0923.cjs` — the 2026-09-23 review's findings, fixed

The review that found these wrote them down; this is the harness that keeps them fixed. Ten sections,
100 assertions, **38 of which fail against `d08e0fc`** — and they fail by reproducing the reported
symptom, not merely by missing a new function: § 2 returns DOL 5 where the infant is 9 days old, § 3b
finds the admit-date field pre-stamped with today and lets the save through, § 4 finds no merge base
sent at all, § 7 finds one target band step at one height, § 8 finds the DOL box snapping back to "1",
and § 10 finds a 250 g weight, GIR 25 and 240 kcal/kg/d all refused, in English.

Sections: § 1 the two weight stores read as one · § 2 DOL anchored on the date of birth · § 3 and
§ 3b the admit-date guards, in the helper and in the edit modal · § 4 the merge base frozen at editor
open · § 5 one GIR grading and no float noise in an alert body · § 6 growth velocity, including the
two states in which it must refuse to grade · § 7 the per-day target band · § 8 the patient-less quick
calculator · § 9 NPE:AA's low side as a warning · § 10 the server's bounds, its Thai refusals and the
legacy tolerance on its date check.

§ 1–2, § 5–6 and § 10 are pure functions and a vm sandbox; § 3b, § 4 and § 7–8 mount the real
`EditPatientModal`, `TrendGraph` and `QuickCalcView` in jsdom, so they need the same dev-only deps as
the other component harnesses. The jsdom sections render into their own `#probe` node: `app.jsx`
mounts the whole app into `#root` on its last line.

## The UX roadmap, 2026-09-24 — three harnesses

One per item. Each fails against `68e302f` by reproducing the reported symptom, not merely by
missing a new function. Each mounts the real modules in jsdom, like the harnesses above.

**`verify-alarm-fatigue.cjs`** (57 assertions; 39 fail before). **The Alerts badge counts only
unacknowledged critical and caution alerts, and is coloured by the worst.** Against `68e302f`:
- an in-range PN infant carries a red "1", which is the info reminder;
- a caution-only infant reads a red "2";
- a discharged infant still raises `gir-high`;
- an acknowledged stale weight is back the next morning.

§ 6 mounts the real `<App/>` in local mode on a fixture census, swapped into `MOCK_PATIENTS` before
`app.jsx` loads, and reads the rail and the phone tab bar.

**`verify-admin-census.cjs`** (58 assertions; 44 without a browser; 25 fail before). **The admin
census and its phone tab.**
- `buildCensus` on a 13-record fixture covers beds, parked, drafts, a double-booked bed, the
  7-day window edges and acknowledgement independence.
- **It checks that no name or NeoFeed ID reaches the census.**
- An admin session of the real App finds an Admin tab on the phone.
- § 4 renders the real page into the shell CSS and measures it in Chromium at 280–1280 px.

**`verify-mobile-bed-button.cjs`** (42 assertions; 24 without a browser; 16 fail before). **The
phone card's ⇄ opens the one `TransferBedModal`.** It drives a real move (the bed, the "Previous
beds" hop, the frozen merge base) and a real park from the card. It checks that archived cards get
no ⇄. It measures the three-action row at 280–430 px.

**The two Chromium sections** use playwright when it can be required, and print `SKIP` when it
cannot, as CI installs no browser, like `verify-mobile-fit.cjs`. Locally, with the pre-installed
Chromium and a global playwright: `NODE_PATH="$(npm root -g)" node test/<file>`.

## The nurse form, 2026-09-24 — two harnesses

UX roadmap #4, built to Pp's decisions (`docs/NURSING_FORM_SPEC.md` § 8).

**`verify-nursing-backend.cjs`** (94 assertions; fails on `68e302f`, run as
`NEOFEED_GAS_SRC=<old gas-backend.gs>`). It uses the shared Sheets double, `gas-vm-sandbox.cjs`, and
needs no npm dependencies. It covers:
- **the go-live switch** (`NURSING_LOG_ENABLED`): off, it is the old backend; a flip is seen on the
  next sync; erasure works either way;
- `Nursing_Log` is created by the first save at 13 columns, and never by a sync;
- the role gates (D3), and D5: a nurse's order write is refused, while registry and weight writes
  stay open;
- the validation, in Thai: blanks stay blank, the bounds hold, the feed is a key, an empty record is
  refused;
- `DuplicateDate` and edit conflicts;
- the sync payload: blank → null, window-scoped, and never a payload cached by the previous deploy,
  which lacked `nursing` (the `sync2_` key, with `+n` while the switch is on);
- audit rows, including a delete's strict start row;
- formula injection, the `deletePatient` cascade, and the column-drift guard.

**`verify-nursing-frontend.cjs`** (262 assertions with a browser, 238 without; fails on `b64c7fa`,
the backend commit). It runs one scenario per process through `review-0917-boot.cjs`:
- the `data.js` helpers;
- the form: blank ≠ 0 in the payload, the bounds, no free-text box, a weight-only save, the offered
  weight, errors shown in place, the backdrop guard, nothing kept in browser storage;
- the Dashboard card;
- D4: **nothing fills a new order's Intake/Output by itself**. The nurses' record is a one-tap
  offer, saved orders are untouched, and corrected or deleted records are flagged. §4 fails on
  `3c02db2`, which auto-filled;
- the weight prefill (§4w): the latest weight on or before the order's day. A back-filled order
  took a later weight before; this fails on `3c02db2`;
- D5: a nurse's Calculator saves nothing;
- the real `<App/>` against the fake Apps Script, extended with the nursing actions. **Before the
  backend serves `nursing`, nothing changes.** After it, the scenarios cover the nurse, doctor and
  admin paths, `DuplicateDate`, the edit conflict and the switch both ways;
- a Chromium layout pass at 280–1280 px, which prints `SKIP` without playwright.

The eight pre-merge review findings (`CHANGELOG.md` 2026-09-24 (7)) each have assertions in these two
harnesses that fail on `9f3357d`.

The §6a scenario is the one that also passes on `b64c7fa`. It pins that the old behaviour is kept
until the switch is on.

## PDPA: an erased date of birth stays erased, 2026-09-24 — two harnesses

A weight save wrote the date of birth back into a PDPA-erased record (`CHANGELOG.md` 2026-09-24 (9)).
F2's `updateWeights` fills an empty dob cell, and the erasure had emptied it. F2 itself is pinned by
`verify-backend-batch-0924.cjs` § F2, and the registry writes by `verify-review-0917-backend-writes.cjs`
§ SEC-B6.

**`verify-pdpa-erased-dob-backend.cjs`** (21 assertions, no npm dependencies; 6 fail on `2731387`,
`@58`'s source, run as `NEOFEED_GAS_SRC=<that gas-backend.gs>`). It uses `gas-vm-sandbox.cjs`:
- § 1: a device that synced after the erasure sends the dob it derives from the retained admission date,
  which is the erased date of birth. The weight saves and the dob cell stays empty, for a doctor and for
  a nurse;
- § 2: a device that synced before the erasure sends the real dob. It is not written back either;
- § 3, the control: the same record, never erased, still gets its dob. It passes before and after the
  fix, which shows the harness can see a refill.

**`verify-pdpa-erased-dob-frontend.cjs`** (7 assertions; the jsdom set). It runs the real `<App/>`
through `review-0917-boot.cjs`. A Growth-chart weight save on an erased record sends no `dob`, and the
same record never erased still sends its derived one. Scenario 1 fails on `4434a77`, from the sources
and from `compiled/`. A device that synced before the erasure cannot be caught here, because its copy
still shows the real name; the backend harness's § 2 covers it.

## Weight chip first, and no velocity until above birth weight, 2026-09-24 — one harness

Pp's two requests (`CHANGELOG.md` 2026-09-24 (10)). **`verify-weight-chip-and-bw-velocity.cjs`**
(37 assertions; the jsdom set) mounts the real `TrendGraph` and `FentonChart` and calls the real
`computeAlerts`:
- § 1: the trend graph's Weight chip comes before Energy, the other seven keep their order, and the
  graph still opens on Energy;
- § 2: `growthVelocity` grades nothing until a weight is above birth weight. The reported shape is two
  order weights equal to a 1,200 g birth weight on DOL 8 and 10;
- § 3: the Growth chart says "Weight below birth weight" or "Weight at birth weight" with the BW,
  instead of a g/kg/d figure, and adds "not regained by DOL 14" past DOL 14;
- § 4: the Alerts page follows. The reported shape raises the informational "not yet assessable" line,
  not "Growth velocity critically low".

24 assertions fail on `3bb6288`, and § 3 reproduces the reported readout verbatim there. The controls (a
real gain above birth weight, a fall below it after a real regain, a history that starts above birth
weight) pass before and after, so the harness can tell a quieter alarm from a missing one.

## Login speed, 2026-09-24 — one harness, and one comparison changed

Pp's fixes 1–4 (`CHANGELOG.md` 2026-09-24 (11)). **`verify-login-speed-0924.cjs`** (43 assertions)
has one `server` scenario in the vm sandbox (no npm dependencies) and four scenarios that drive the real
`<App/>` through `review-0917-boot.cjs`:
- the login reply carries the first sync only with `wantSync`, and never on a pending temp password,
  a wrong password or a disabled account. It is byte-identical to getActivePatients except `ts`, and is
  audited `login` then `readRegistry`;
- one `openById` per request. The token check after a cold login reads no Staff cell;
- the ward sync leaves out superseded rows, while the admin archive keeps them;
- the timing lines hold no email or sessionId;
- on the client, the carried snapshot is applied with no second request and is never stored. An old
  backend's reply falls back to one ordinary sync;
- a temp-password account sends no sync until it changes its password, then syncs at once;
- the admin dashboard shows the sign-in time.

It fails 28 on `3bb6288`, in every scenario. The 15 that pass there are the compatibility controls.

**`verify-review-0917-backend-sync.cjs`** proves the fast sync equal to a verbatim copy of the old
full-read `getActivePatients`. Since this change, its ward comparisons go through `refFor`, which
removes superseded rows from the reference's output. That is the one documented difference, applied in
the open. The reference source is untouched, and the admin archive comparisons still take the reference
as it is.

## Every phone swept, 2026-09-25 — one harness

Pp: "Check ด้วย ว่า all phone จะไม่มีปัญหาการเลื่อนหน้าจอแบบเดียวกัน" (`CHANGELOG.md` 2026-09-25 (3)).
**`verify-phone-sweep.cjs`** (220 assertions; no npm dependencies for § 1, `playwright` for § 2–3).
- **§ 2, the sweep:** it serves the repo, answers the GAS URL with a fake backend, signs in and opens every
  screen: the ward list, Register, Edit, Dashboard, Growth, Alerts, and the calculator with every step
  open. It does this at 24 device profiles: 280 px Galaxy Z Fold cover to 440 px iPhone 16 Pro Max, three
  landscape phones, three tablets, and three phones at 130 % text. On each screen it fails on:
  - a box with overflow hidden holding more than itself (content cut off with nothing to scroll to: the
    Android report's bug);
  - a lowest piece of content that a tap at the end of the scroll does not land on (a real hit-test, so
    the tab bar, the Calculator button and a modal's backdrop count in their true stacking order);
  - a sideways drag of the document or the workspace.
- **§ 3, negative control:** the old 1800 px cap put back must be reported.
- **§ 1, static pins, run in CI:** the six fixes its first run led to (the login footer, the rail, the
  patient strip, the calculator grids, two tables).
  - On `b0bfda9` § 1 fails all 33 checks.
  - About four minutes locally. CI installs no browser, so there § 2–3 are a notice, as in
    `verify-mobile-fit.cjs`.

## Android step clipping, ชื่อ + นามสกุล, and the search, 2026-09-25 — one harness, six adjusted

Pp's three requests (`CHANGELOG.md` 2026-09-25 (2), and the letters-only rule of (3)).
**`verify-ward-requests-0925.cjs`** (159 assertions; the jsdom set, plus `playwright` if installed, which CI
does not install). The name sections now pin the letters-only rule: ทองดี → ทอ, เรยา → รย, and a composing
keyboard's word left whole until `compositionend`.
- § 1: in both shells, no rule caps `.accordion-body` at a height. A step slides one grid row from `0fr`
  to `1fr`, and `calculator.jsx` renders all six step bodies through `StepBody`;
- § 2: `D.namePart` keeps the first two characters of a first name or a surname: Thai, or English for a
  foreign infant. Also pinned: the stored `"สม ใจ"`, and pre-2026-09-25 names that must not split. The
  id keeps initials (first consonant: สม ใจ → สจ);
- § 3: `D.searchPatients`, one query at a time: first name or surname, whole or begun, tone marks,
  honorifics, the old two-letter initials, bed, NeoFeed ID, diagnosis, and a query typed on an English
  keyboard. It also re-derives all 94 keys of the Thai layout from xkb `th` where xkb-data is installed;
- § 4: Register and Edit, in jsdom:
  - the two boxes, the script note and the honorific note;
  - the Register gate, and what is saved;
  - an old name kept untouched through an unrelated edit;
  - an English name reopening with ชาวต่างชาติ ticked;
- § 5: the ward list's box and the topbar switcher, in jsdom: best match first, the count, the clear
  button, Escape. It also covers the search glyph's handle, and 44 px touch sizes in both shells;
- § 6, in Chromium: the shipped `compiled/calculator.js` at 320–1280 px, all six steps open.
  - No step is clipped, and every closed step is 0 px and hidden.
  - At 360 px a step really is taller than the old cap (1943 px).
  - **Negative control:** the old `max-height: 1800px` rule put back must clip.
  - The search glyph is drawn with its handle and a hollow lens.

On `55d56ba` it fails § 1's twenty checks and then stops at § 2, where `D.namePart` does not exist.

`verify-registry-logged-today.cjs`'s search section now pins the reverse of 2026-09-15:
- a search stays in the open ward;
- a miss offers the other ward in one tap, query kept;
- `← เปลี่ยน ward` clears the box.

Five harnesses that registered or renamed an infant through the old ชื่อย่อ box now fill ชื่อ and
นามสกุล with Thai letters: `verify-patient-ga-bw-edit`, `verify-review-0917-shell`,
`verify-review-0917-sync`, `verify-review-fixes-0924` and `verify-single-source-weight-dol`. What they pin
is unchanged.

## The bed-transfer review, 2026-09-27 — two harnesses, two adjusted

Pp: *"verify and scrutinize all bed transfer bug"*, after a parked infant's chip printed over the infant's
name on the release she was capturing for the manual (`CHANGELOG.md` 2026-09-27).
**`verify-bed-transfer-0927.cjs`** (75 assertions; 60 without a browser). Every section except the § 6b
guard fails on `f675420`, the tree release `10a4272` serves.
- § 1–2, jsdom:
  - the parked bed cell in the ward table and in Switch patient: the "รอเตียง" chip and the "จาก NICU 7"
    line, with the tooltip kept and no column widened;
  - the phone card's one-line chip;
  - an infant who left the unit while parked is not "รอเตียง".
- § 2b, jsdom: Switch patient lists the unit first, both browsing and searching a bed number. An infant
  who has left follows, dimmed, and their bed cell reads "Transferred จาก NICU 9", never a plain bed chip.
- § 3–5, jsdom:
  - in the transfer dialog a taken bed can be chosen; it names who is in it and how to swap, and
    Confirm stays disabled. Edit still refuses the bed at the dropdown;
  - "next free bed" never offers the infant's own bed;
  - Edit records the bed left. It records nothing for a legacy spelling, for a parked infant given a
    bed, or for a correction on a discharged record.
- § 6: the real `gas-backend.gs` in `gas-vm-sandbox.cjs`, driven by the real dialog. NICU 4 → SCN 1 →
  NICU 4 → park keeps its last hop, and a retried park adds none. § 6b: a retry from the same dialog
  re-sends the same hop.
- § 7, in Chromium (playwright; CI skips it): the real app with a fake backend at 1024, 1280 and
  1440 px.
  - Nothing in a bed cell reaches past its column or over the name, on the NICU and SCN tables with
    archive rows and in Switch patient.
  - At 390 px, the phone card and Switch patient.

**`verify-bed-transfer-0927-sync.cjs`** (7 assertions; one scenario through `review-0917-boot.cjs`, like
`verify-review-0917-sync.cjs`; fails on `f675420`). It drives the real App against the fake Apps Script,
given the server's three-way merge.
- An Edit opens on an infant in SCN 1, and another device moves the infant to SCN 9. This device then
  saves a diagnosis.
- The device syncs once after the save, and lists SCN 9.
- A park from it records SCN 9 as the bed left, on a base holding SCN 9.

`verify-bed-park.cjs` set a disabled option by script, and its swap-hint check matched the park button's
own label. It now checks that the option can be chosen, and matches the hint's own words.
`verify-mobile-bed-button.cjs` compares a hop's bed and date, since each hop now also carries `at`.

## Names, Edit patient and the NeoFeed ID, 2026-09-27 — one harness, four adjusted

**`verify-name-id-0927.cjs`** (68 assertions; the jsdom set). The 2026-09-27 audit drove the real client
against the real backend. It found three bugs that neither side's harnesses could see, because each fakes
the other. § 5 is built the same way: the real `<App/>` in jsdom (review-0917-boot's driver), with every
request answered by the real `gas-backend.gs` in `gas-vm-sandbox.cjs`.
- § 1: a name with fewer than two letters keeps its vowels (ฤดี → ฤด, ใจ → ใจ, คำ → คำ). Every other name is
  cut as before.
- § 2: a new id is `NF-` and six random digits, with no modulo bias. Search finds it with or without `NF-`,
  or by four digits or more.
- § 3, one source for each kind of data (Pp's check before the merge):
  - one definition each for the displayed name, dob from an admission date and DOL, the bed-taken message,
    "on the unit" and the NF prefix;
  - no view spells one out again;
  - the look-alike rule and its words live in `gas-backend.gs` only.

  Each static check fails on the tree before that pass (`21cfcd5`).
- § 4, the backend:
  - an Admit date or DOL แรกรับ correction saves, including on a record with no stored dob and on one dated
    in พ.ศ.;
  - two devices correcting one dob, a taken id and a look-alike are each refused in words, none of them
    "ชื่อย่อ", and nothing is written.
- § 5, both together:
  - the Edit modal's Admit-date correction lands on the sheet;
  - a taken id is drawn again without a word to the user;
  - the server asks about a look-alike, whether this device has synced it or not.

Against `f675420` (release `10a4272`) it fails 35 of those checks, in every section.

`verify-backend-batch-0924.cjs` (BE-4) and `verify-gas-registry-upsert.cjs` (§ 5f) each register a second
fixture infant with the same birth weight and date of birth as the first. They now send the ward's answer,
`confirmDuplicate`. What they pin is unchanged. `verify-review-0917-backend-writes.cjs` does the same for BB-2. `verify-ward-requests-0925.cjs` now expects "ใจ" to be a
complete part and "ปร พั" to read as a name (a part with one letter keeps its vowel), and a registration to
carry an NF id rather than initials + BW.

`verify-tpn-meeting-0928.cjs` pins **group A of the TPN team's meeting on 2026-09-28** (`BACKLOG.md` § Now),
the requests that change what the screen and the form show and need no new number. It mounts the real
`<Calculator>` in jsdom:

- § 1, the dead-space chips are 30 / 50 / 100, a new NICU order still starts at 30, and 0 or 45 can be typed;
- § 2–4, the dextrose hint gives g/kg/d only, the AA row has no grams column, and Step 2 has no WFI while the
  form's back sheet keeps it and an over-full bag still says "cannot be compounded";
- § 5, "20% lipid" on screen and no product in the lipid card; g/kg/h to 2 decimals on screen, form and
  copied order; typed hours (18 h saves and prints; 30 is held at 24; an emptied box or 0.5 keeps the last
  value); the pump rate's 2 decimals unchanged, since that is a question for the team; the form's front still
  ticks the paper form's own "20% SMOF";
- § 6, both phosphate notes give P per mL;
- § 7, "สารน้ำเกินแผน" and "IV เกินแผนสารน้ำ" where "Over target" and "IV เกิน target" were;
- § 8, no Nutritional Status on the front, "แพทย์" a blank line to sign for every order since 2026-11-06 (#224; it
  printed the saver's name until then), and the back sheet still naming the saver with the email;
- § 9, preterm, post-discharge and high-energy feeds in their own groups, every feed still offered once,
  and the Formula page (a static read of `app.jsx`) grouped the same way with Pre Nan on it.

Praew's answers the same day added three sections: § 10, K⁺ in the bag by route (peripheral amber above 40,
critical above 60; central amber above 60, critical above 120, and above 200 not orderable: Submit disabled, a
draft still possible), on the tile, its alerts, the form and the copied order; § 11, no upper osmolarity limit on a central line; § 12, the lipid rate ceiling (amber above 0.13 until 2026-11-18,
critical above 0.17 g/kg/h, graded on the 2-decimal figure shown). § 5 also pins typed hours kept to one decimal,
and § 6 that Step 4 no longer shows the to-patient / in-line split.

Against `6269b88` it failed 33 of its first 65 checks, in every section; the 19 checks added with Praew's answers
fail against `6b752a1`. § 13 pins the acetate display: hidden while `KCMH_STOCK.naAcetate.acetateMeqPerMl` is
`null` (as shipped, until the vial label is read), shown in the note, caption and copied order once it is set.
The review of PR #129 added Praew's "max 200 ทั้งสองสาย": § 10 now pins the 200 maximum on a peripheral line too
(a central bag above it switched to Peripheral stays refused; peripheral 199 is critical, not the maximum), the
peripheral limit on the form, back sheet and copied order, and a saved row above it reopening without Print
even with every critical alert given a reason (and, as the control, printing at 50 mEq/L); § 10b, the quick
calc's copied text flagging a bag above the maximum. Against `76db4d9`, 9 checks fail.
113 checks in all. Since 2026-10-08 the peripheral maximum is 60, and § 10 and the new § 14 pin it (below).

## The search wording and the All entries table, 2026-10-01 — one harness, seven adjusted

Pp's four requests from three phone screenshots (`CHANGELOG.md` 2026-10-01).
**`verify-ward-requests-1001.cjs`** (28 assertions; the jsdom set).
- § 1: in both shells, `table.tbl-entries` cells are `nowrap` and its headers top-aligned; `.th-unit` is a
  block under the name with `text-transform: none`; `.tbl-scroll` still scrolls sideways;
- § 2: the ward list's box and the topbar switcher both read "เตียง / ชื่อ / นามสกุล", each with an
  aria-label starting "ค้นหา", and the old wording is gone from `registry.jsx`;
- § 3: the real `<DailyLog>`: the columns (no Day admit), each unit under its name from `METRICS`, no unit
  in any cell, and each row's `data-admit-day` equal to `entryDol − admissionDol` (9 and 7 for an infant
  admitted on DOL 6, one of the rows carrying a stale stored `dol`).

Against `HEAD` before the change, 23 of the 28 fail. Seven harnesses read the old layout and were moved to the
new one, pinning the same facts: `verify-tpn-team-0922` (cell indices; "3", not "3 g/kg"),
`verify-single-source-weight-dol` 5.1 and `runthrough-app` (Day admit read from `data-admit-day`),
`verify-review-0917-calc` (rows found by the weight cell), `verify-phone-sweep` (the table's class list),
`verify-ward-requests-0925` (the placeholder wording) and `verify-review-0917-session` (the switcher found by
its aria-label).

## Help requests from inside the app, 2026-10-05 — two harnesses

Pp's request: staff ask the Valhalla team for help from NeoFeed, by email (`CHANGELOG.md` 2026-10-05).
`gas-vm-sandbox.cjs` gained a `MailApp` double that records every `sendEmail` and can be told to throw.

**`verify-help-request-backend.cjs`** (64 assertions; no npm). § 1 only a signed-in session sends, and not
on a temp password; § 2 the mail: to valhalla.team.th@gmail.com, subject `[NeoFeed help] <ประเภท>` (the
team account's Gmail filter forwards on that tag), sender name NeoFeed, replyTo the staff member, the
request and its context in a plain-text body, one `helpRequest` audit row; § 3 every role; § 4 the Script
Property `HELP_REQUEST_TO`; § 5 validation in Thai (category from the list, non-blank detail, at most 2000
characters); § 6 control characters out, so a crafted userAgent cannot start a line; § 7 five per person per
rolling hour; § 8 a MailApp failure is MailFailed, retryable, unaudited, and does not use up the allowance;
§ 9 a cache outage does not block a request; § 10 `authorizeHelpMail` sends nothing. Against `origin/main`
before the change, 52 of the 64 fail.

**`verify-help-request-frontend.cjs`** (29 assertions; the jsdom set). The user menu item and the form
(four categories, the "no HN" notice); a blank detail refused in place; one request carrying the category,
the detail and exactly four context fields, with no patient or session id; the toast; a refusal shown in the
server's words and a network failure as "ไม่แน่ใจว่าส่งถึงทีมหรือยัง", the text kept both times; the item
for a Google sign-in user. Against `origin/main` it reports 9 failures and 1 pass (the unchanged
change-password check); three scenarios stop where the form should open.

## The peripheral K⁺ maximum 60, 2026-10-08 — one harness extended, four adjusted

Pp: "เพดาน K⁺ สาย peripheral จะให้อยู่ที่ 60" (it was 200; `CHANGELOG.md` 2026-10-08).
**`verify-tpn-meeting-0928.cjs` § 14** (the jsdom set): the constant (peripheral 40 / 60 / 60, central
60 / 120 / 200); peripheral 61, 65, 100, 150, 199 and 200 each red with "K⁺ above the maximum" alone, Submit
disabled and the line by it naming the peripheral 60, a typed reason saving nothing and a draft still kept;
peripheral 60 amber with Submit open in five fixtures, three of which land above 60 in floating point (the
check says which), and one of them saved with no reason asked and printed; central 65 amber, 200 a confirm,
201 refused; a peripheral order saved at 100 mEq/L under 2026-09-28.1 with its reason, refused on reopening and
printable once brought to 60 and saved again; an order at 50 under 2026-09-28.1 held for re-save; one at 60
under the new version printing. § 10 now pins the 60 maximum on a peripheral line (65 is above it; the switched
213 bag names 60; the form, back sheet and copied order say "max 60"). 149 checks; against `f055360`, 30 fail.
With the maximum lowered but K⁺ graded on the raw figure, 5 fail: the three floating-point 60s, the save and
its print.

Adjusted: `verify-kcmh-constants` pins `peripheral.hardMax` = 60; `verify-tpn-team-0922` § 7 (peripheral 70 is
above the maximum, and the critical tier with a reason is shown at central 130); `verify-status-zones`
(the peripheral bar is 90 long, red from 60); `verify-calc-oracle` (its own rule has the peripheral 60 and grades
without float noise; the copied order's "max 60").

## The dosing weight, 2026-10-08 — one harness, one extended, one adjusted

Pp, after the outside review's 900 g infant dosed at 8,500 g (`CHANGELOG.md` 2026-10-08 (2)).
**`verify-dosing-weight-1008.cjs`** (jsdom): a typed weight at exactly ±20 % (1,080 and 720 over 900 g) saves
with no alert and no reason asked; +21 % and −21 % are critical, naming both weights; a cancelled reason saves
nothing, a given one saves with the alert in `critOverride`, prints with the reason and leaves Print open;
8,500 over 900 g is out of range alone (no "far" alert beside it), with its banner, both buttons disabled
and nothing sent; 7,000 over 700 g is critical; 8,000 and 200 save, 8,001 and 199 do not; the birth-weight
floor raises nothing, a weight typed over it is judged against it, and "ใช้ค่าอัตโนมัติ" clears the alert;
a measured 9,000 g with no override stops the same way. 48 checks; against `453108a`, 23 fail.

**`verify-input-validation.cjs` § 3b**: `_buildLogRow` refuses `calcInput.tpnWtG` 8,500 (the review's
probe), 8,001, 199, 0 and "x", an override of 9,000 beside an in-range `tpnWtG`, and a negative override,
naming "TPN calc. weight (g)"; it accepts 8,000 and 200, a far but in-range weight, override 0, a row with
no `tpnWtG` and one with no `calcInput`. 14 checks; on the old backend, 9 fail.

Adjusted: **`verify-calc-oracle.cjs`** models both alerts itself, and its 16 kg "F caps" scenario, the only
weight at which the Soluvit and Peditrace ceilings bind, now expects Submit disabled and no save, print or
copy; its ceilings are still checked on screen. 1,000 checks (1,053 before: F's print and copy are gone);
against `453108a` it reports F's 5 surfaces, and `NEGATIVE_CONTROL=1` still fails 4.

## The iPhone zoom, 2026-10-09 — one harness

Pp, from an iPhone: the page ran off the right edge, and the help menu could not be found (`CHANGELOG.md`
2026-10-09). **`verify-ios-input-zoom-1009.cjs`** (no npm dependencies for § 1, `playwright` for § 2–3, so CI
runs § 1 only). iOS zooms in on a text field under 16 px and stays zoomed; Chromium never does, so this
harness measures the font size, the figure iOS reads. § 1, in both shells: one rule keyed on the element
(`input` but not checkbox, radio or range, `textarea`, `select`, `.inp`, `.sel`) at 16 px `!important`
under `(max-width: 767px), (hover: none) and (pointer: coarse)`, and no class-list rule left in the phone
block; the avatar 44 × 44 on a phone; `.modal-box` capped at 90 dvh (82 on a phone) as a column with a
scrolling `.modal-body`. § 2 in Chromium at 402 px (Pp's iPhone), 375, 280, 360, 420 and 440 px, and a
landscape iPhone at 874 × 402: it signs in and opens the topbar search, the ward list, the help form, the
register form, the quick calc and the calculator with every step open, and fails on any visible text field
under 16 px. It also checks that the avatar is 44 × 44 inside the screen, that the help item is inside it at
44 px tall, and that the help form's ส่ง is inside it. A desktop with a mouse keeps its 14 px search. § 3 is
the negative control: put the old `.inp, .sel` rule back and the topbar search reads 14 px. 123 checks;
against `fbb19f4`, 52 fail.

## The help button and a picture, 2026-10-09 (2) — one harness new, two extended

Pp: the help button at the top right beside the login name, and a cropped picture with the request
(`CHANGELOG.md` 2026-10-09 (2)). **`verify-help-request-backend.cjs`** 64 → 94: § 11 a JPEG goes as one
attachment, byte for byte, named `neofeed-help-<YYYYMMDD-HHMM>.jpg`, and the body says so; § 12 a PNG, a PNG
or PDF claiming JPEG, a `data:` URL, one byte over 1.5 MB and nine more are refused in Thai, nothing mailed,
nothing counted against the hour. `gas-vm-sandbox.cjs`'s `newBlob` now keeps its third argument, the file
name. Against `main`'s backend (`d59e156`), 25 of the 94 fail. **`verify-help-request-frontend.cjs`** 29 →
53: #5 the topbar button opens the form directly and the menu item stays; #6–#8 the picture (preview, ลบรูป,
the request's `image`, a PDF, a picture that will not open, one that will not shrink), with `Image`, the
canvas and object URLs stood in for. `menuItem()` names the user menu's item; `t.btn(/ขอความช่วยเหลือ/)`
now finds the topbar button first. Against `main`'s `app.jsx` and `icons.jsx`, 11 fail, all in #5–#8.

**`verify-help-button-1009.cjs`** (no npm dependencies for § 1, `playwright` for § 2–4, so CI runs § 1
only). § 1 both shells carry the same `.help-btn` lines, and the narrow-phone block sits after the phone
block, which would otherwise undo it. § 2 in Chromium at 280, 300, 310, 320, 340, 359, 360, 375, 402 and 440
px, a landscape iPhone, an iPad and two desktops: the button is inside the screen, clear of the search and
the avatar, 44 px tall on touch, shows the right words for the width (or is hidden below 310 px, where the
menu item must be on screen), opens the form with ส่ง on screen, leaves no sideways scroll, and the NeoFeed
wordmark keeps its full 4.56em. The wordmark is the check that bites: it shrinks before anything overlaps.
§ 3 a real 3000 × 2000 JPEG with an EXIF block goes in at 402 px and at 1440 px; the preview and the request
hold a 1600 × 1067 JPEG with no EXIF, under 1.5 MB. § 4, the negative control: with the narrow-phone block
taken out, the 320 px wordmark is squeezed. 154 checks; against `main` (`d59e156`), 80 fail.
`verify-ios-input-zoom-1009.cjs` clicked the first button reading ขอความช่วยเหลือ, which is now the topbar's;
it names the menu item (`button:not(.help-btn)`) and is back to 123/123.

**`verify-status-words-1011.cjs`** (jsdom, no browser; it also runs against `compiled/`) pins the 2026-10-11 Hallmark-audit fix. `statusWord()` gives an off-range tile a word, with the direction read from the value against the tile's own target; a tile that is fine says nothing. Every warn / crit tile of the real calculator has a chip beside its `.lbl` (its own tone, a shape, one of the six words, the side of the range the number is on), an ok tile has none, and no tile has a `.stripe`. No colour emoji is on the calculator screen, in an `<optgroup>` label or in a feed note. `RegStatMark` draws a shape for warn / crit and nothing otherwise. The layout cost of the chip is covered by the existing browser sections (`verify-mobile-fit`, `verify-phone-sweep`, `verify-help-button-1009`).

**Running the browser sections on Pp's PC.** The global `playwright` (1.62.1) wants Chromium build 1234;
`%LOCALAPPDATA%\ms-playwright` holds 1217 and 1248, so every harness's browser section prints SKIP. Rather
than download a browser, preload a three-line shim that fills in `executablePath`:

```js
// pw-launch-shim.cjs: node -r ./pw-launch-shim.cjs test/verify-help-button-1009.cjs
const pw = require('playwright');
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = (o = {}) => launch(Object.assign({}, o, { executablePath: o.executablePath || process.env.CHROME_EXE }));
```

with `CHROME_EXE` set to `…\ms-playwright\chromium-1248\chrome-win64\chrome.exe`. In Git Bash, give
`NODE_OPTIONS` and `NODE_PATH` Windows paths (`cygpath -m`): Node does not read `/c/…` there.

## The peripheral K⁺ maximum alone, 2026-10-11 — one harness extended, three adjusted

Pp, on PR #137: "ให้เหลือแค่ max 60", and on 2026-10-11: "> 60 peripheral จะสั่งไม่ได้" (`CHANGELOG.md`
2026-10-11 (6)). **`verify-tpn-meeting-0928.cjs` § 15** (jsdom; also against `compiled/`): where red is the
maximum, the line under the tile reads "peripheral: amber > 40 · max 60 mEq/L", the caution names the
maximum and no critical tier, and the form, the back sheet and the copied order say "max 60" with no
"confirm" and no "red > 60" on the screen, the form or the copy; central reads as before (red 120, max 200); and
with the figures moved for the check alone, red 200 = max 200 on central writes the maximum alone and red 50 <
max 60 on peripheral writes both. 162 checks; against `daaad66`, 11 fail. Adjusted: § 10 and § 14 in the same
file, `verify-tpn-team-0922` § 7 (the peripheral line under the tile) and `verify-calc-oracle` (its regex for the
copied order's "(N mEq/L; …)" matched only the old wording and read the new one as `null` in two scenarios).

## The ward Print order list and the stats tiles, 2026-10-12 — one harness added, one extended

Pp: tap Active / Logged today / Needs entry to see that group, and a Print order button per ward on the
first page that lists the day's submitted orders and opens the print preview as Print order inside does
(`CHANGELOG.md` 2026-10-12 (1)). **`verify-ward-print-1012.cjs`** drives the real `<App/>` through
`review-0917-boot` (jsdom; also against `compiled/`), 48 checks in six scenarios: the tiles narrow both
layouts and say so; one Print order button per ward, outside its tile, counting its submitted orders; the
list holds only today's Submitted orders of that ward (no draft, yesterday, discharged or other ward), a
`tmp_` row cannot be opened, two orders on a day go to the Dashboard, the rest are counted; a tap prints
once and the printed sheet is the tapped infant's even with another one open, a re-render or sync does
not print again, the page leads back to the list; an order with an unreasoned critical value does not
print and shows the calculator's own toast; a colleague holding the edit lock stops the automatic print
for good, the page's Print order still works. Against `main` before it, 14 fail. **`verify-phone-sweep.cjs`** now also sweeps the ward gate, the print list and the list
narrowed to Needs entry on every device (234 screens), with one patient given today's submitted order.

## The Back button inside the app, 2026-10-12 — one harness added

Pp: "ให้ปุ่ม back ย้อนกลับในแอป" (`CHANGELOG.md` 2026-10-12 (2)). **`verify-back-button-1012.cjs`** drives
the real `<App/>` through `review-0917-boot` (jsdom implements `pushState`, `back()` and `popstate`; also
against `compiled/`), 34 checks in eight scenarios: ward list → gate; Growth → Dashboard → ward list →
gate; Reference values → the calculator → its Dashboard; an order from the print list → the list → gate;
Back closes a dialog and only the dialog; a search typed in a ward is gone after Back; on the gate, the
first Back stays with a toast and no entry of ours for 2 s, then the entry is back; Reference values from an
edit or a back-fill → the Dashboard (Vera). Against the code before it, 12 fail.

**Extended the same day** (`CHANGELOG.md` 2026-10-12 (3)), now 49 checks in ten scenarios. #5 uses the
new-order date dialog, which still closes on Back without asking. **#9:** Back on Register new session,
Edit session and Transfer bed asks "ต้องการออกจากหน้า … ? ข้อมูลที่พิมพ์ไว้จะหายไป" (Pp); Cancel keeps the
dialog and what was typed, OK closes it, a tap outside still closes it without asking. **#10:** three Backs
in a row reach the gate with no `pushState` after any of them, and the guard returns after the 2 s exit
window still without a push. jsdom has no Chrome history intervention, so #10 checks the push that caused
it; the behaviour itself was seen in Chromium (Browser pane, local dev server). Against `main` before it,
7 fail. Checks 7.3 and 10.4 flush once more after the 2 s wait, because `history.forward()` lands a task
later.

## Dev local, 2026-10-12 — one harness added

Pp: "ให้ dev local ก่อน deploy", then "ข้อ 2 ทำเลย" (`CHANGELOG.md` 2026-10-12 (3); `REFERENCE.md` §
Frontend). **`verify-dev-local.cjs`** starts `tools/dev-local.mjs` on a free port and checks the one
failure that matters most, a copy that still talks to production: `boot.js` names the local server and
never `script.google.com`, every script the shell names loads, internal files and a file beside the copy
(`..%2f`) are not served, the seeded doctor signs in through the real `gas-backend.gs` and a wrong
password is refused, the seed is there (AA submitted, BB draft, CC under an older `CONSTANTS_VERSION`, DD
nothing), a `boot.js` it cannot rewrite stops it, and stop removes the copy. The served shell does not load
Google Sign-In, and `.claude/launch.json` starts the tool by name. 19 checks; 1.6 and 5.0 were seen to fail
before the change, the other 17 on a tool broken for them.

## The Fenton rows at exact age, 2026-10-17 — one harness added

The 2026-10-17 provenance audit found the Fenton 2025 rows, which are completed weeks, drawn at x = GA
instead of GA + 0.5 (`CHANGELOG.md` 2026-10-17). **`verify-fenton-half-week-1017.cjs`** mounts the real
`FentonChart` in jsdom (also against `compiled/`), 53 checks in five sections. §1: an infant on the
**official chart's** p10 / p50 / p90 at exact 26, 30, 34 and 36 wk, both sexes, reads about the 10th /
50th / 90th; the weights are the audit's digitised chart values, independent of `data.js`, and the
tolerance (±2 / ±3 / ±4 points) is the digitiser's ±10–15 g. §2: the weight 50th passes through each
row at GA + 0.5, starts at 22.5 and ends at the 42-week edge between the 41 and 42 rows, and nothing lies
past it. §3: before PMA 22+4 the readout is "—" and says where the reference starts; at 42+0 it still
reads. §4 (rewritten 2026-11-16): length and HC are drawn from their LMS tables at exact ages, from
24.0 and 23.0 weeks, with no not-verified note on any tab. §5: a measurement on DOL 1 reads exactly as the same measurement at the same exact PMA on a
later day, with no "size at birth" label, as Fenton's own calculator reads it (Pp, 2026-10-17); before
22+4 it is "—" like any other day. Against `main` before it, 41 fail; against `ea0abe0`, which read DOL 1
by completed week, §5 fails 7 of 8.

## The Fenton readout against Fenton's own calculator, 2026-10-17 — one harness and its fixture

**`verify-fenton-official-1017.cjs`** compares the real `FentonChart`'s "Current trajectory" with what
fentongrowth.ca, Fenton's own plotter (API 2.1.3.0), returned for 75 made-up measurements, kept in
**`fenton-official-1017.json`** with the source URL, version, date and the returned tables verbatim.
81 checks. §1: the fixture is the calculator's answer (each whole percentile is Φ(z) rounded, each point
is a cell of the returned table at the GA it was sent with, and a point carries only sex, age and size).
§2 asserts weight within ±5 points under 37 weeks (growth monitoring, 31 points) and on DOL 1 at any GA
(10 points): linear reading between the p10, p50 and p90 curves strays at most 4.0 points from the
normal curve, plus 0.5 for rounding. DOL 1 is read at exact GA, as the official Birth size evaluation
reads it (Pp, 2026-10-17). §3 records, without failing, the gaps where the app is known to be off: weight
from 37 weeks, and length and HC, DOL 1 included (4-weekly rows no numeric source verified, until
2026-11-16; `verify-fenton-length-hc-1116.cjs` now asserts those 24 points within ±1); a
DOL-1 point there must still carry no size-at-birth label. §4 prints every point, worst gap first in
each group; `--md` prints the same as Markdown tables. Against 55d893d, before the half-week fix, 30
fail (24 weights under 37 weeks, 6 DOL-1 weights); against `ea0abe0`, which read DOL 1 by completed
week, the 18 DOL-1 points fail (the 10 weights in §2, the 8 lengths and HCs in §3 on their label).

To extend it, send more made-up rows to fentongrowth.ca (only with Pp's approval for that round: it is
an outside service), add the returned table under `raw` and the points to `points`, and keep §1 passing.
When NeoFeed reads Fenton's LMS parameters, tighten §2 and turn §3's groups into assertions.

## Weight from 36.5 weeks on Fenton's growth-monitoring curve, 2026-10-19 — one harness and its fixture

**`verify-fenton-monitor-1019.cjs`**, 93 checks, with **`fenton-official-1019.json`**: fentongrowth.ca's
answers (API 2.1.3.0, 2026-10-19) for 96 made-up weights, growth monitoring, both sexes. That is three per
half week from 36 1/2 to 42 (near the 10th, 50th and 90th), from which `FENTON_WEIGHT_GROWTH_LMS` was
solved, and 12 held-out points per sex on other days (near the 3rd, 25th, 75th and 97th). §1: the
fixture is the calculator's answer, and only sex, GA and weight were sent. §2: at every knot the table's L,
M and S give back the three official z within 0.005, and at 36.5, where it takes over, its centiles are
size-at-birth row 36's within 15 g. §3, asserted: 70 monitoring weights from 37 weeks read within ±1
centile point of the official one, in the real `FentonChart` (60 of this round that fall on a whole day,
10 of 17 Oct; mean 0.08, worst 0.44). §4: a DOL-1 weight stays on the size-at-birth rows (girl born 40+5
at 3450 g), and the same weight on DOL 15 reads the monitoring curve; while the newest point is DOL 1 the
chart draws the size-at-birth rows too (boy born 41+4 at 4400 g), and from DOL 2 the monitoring curve.
§5: the drawn 50th passes through M at all 12 knots. Against `a04ba28`, the commit before the change, 44
fail (38 pass): § 3 fails 41 of its 70 points, and §2, §4 and §5 stop at the missing table. Against
`f56cc36`, which drew the monitoring curve under a lone DOL-1 weight, the two DOL-1 drawing checks fail.

## The readout's ordinals, 2026-10-17 — one harness extended

The check above found the readout printing "~51th", "~62th", "~3th" (`CHANGELOG.md` 2026-10-17 (4)).
**`verify-fenton-half-week-1017.cjs` § 6** reads a boy at exact PMA 26+0 on DOL 15 (halfway between rows
25 and 26) at chosen centiles and asserts the exact text: ~3rd, ~11th, ~12th, ~13th, ~21st, ~22nd, ~23rd,
~51st, ~62nd, ~93rd, and "<3rd" / ">97th" at the tails. It leaves DOL 1 alone. Its readout parser now
takes any ordinal suffix. Now 65 checks in six sections. Against 92c2fcf, before the fix, § 6 fails 7 of
12; against 55d893d the harness fails 52.

## CI bans, 2026-10-19 — not a harness, a rule list

NF-19. **`tools/ci_bans.js`** fails the build on a line that breaks a correction Pp has had to make more
than once; `node tools/ci_bans.js --self-test` first runs each rule on **`ci-bans-fixtures.json`** (at
least one case that must fail and one that must pass per rule). The first rule, `raw-tofixed`, is the
trailing-zero rule of 2026-09-22: a `toFixed(n)` with n > 0 that is not inside `parseFloat()` or
`Number()` prints "18.0", so it must go through `D.displayNum`. `toFixed(0)` and comment lines are left
alone; an allow entry that matches nothing fails the run. Seen to fail on a planted
`{calc.kcalKg.toFixed(1)}` in `calculator.jsx` and on a stale allow entry. Its one allow entry, the Trend
graph's curved SVG path in `log.jsx`, came out with that curve (2026-10-30 (3)), and its two fixtures with it.

## Log rules, 2026-10-28 — three more ci_bans rules (NF-08)

Three rules on what goes into a log, in the same file and fixtures, so the same CI step runs them.
A log call is `Logger.log`, `console.*`, any other `x.log()` but `Math.log`, an `appendRow` onto a log
tab (a tab named like `*Log*` or `*Audit*`, except `Daily_Log` and `Nursing_Log`, which are the record),
and any `function` that hands one of its own parameters to one of those, which is how `logAudit` is found.
Only what reaches the log counts, read as code by a small tokenizer: a word inside a string is text.

- **`log-identifier`**: hn, an, name, dob, phone, citizen or initials as a variable, property or key
  (`p.hn`, `motherPhone`, `{ name: x }`, `row["dob"]`, a `${...}` in a template). `name` counts alone,
  first (`nameTh`) or after a person word (`patientName`); `sheetName` and an error's `e.name` pass.
- **`log-raw-cell`**: in `.gs` files only, `row[1]` or `data[i][6]` in a log call. The backend reads
  columns by index, so `cur[1]` (the name, in the vera-bench `phi-log` case) is caught only this way.
- **`log-secret`**: a value read from `PropertiesService`, directly, through a variable (within its
  function) or through a helper that returns it (`SPREADSHEET_ID_()` via `_cfg()`); or a name with token,
  secret, password, salt, or a key after api/private/secret/access/auth/client (`cacheKey` passes). The
  value follows `String()`, JSON and member calls, not another call's result: `openById(SPREADSHEET_ID_())`
  is a Spreadsheet.

27 fixture cases must fail and 25 must pass. `main` passes all three with no allow entry. The tokenizer
sees every identifier Babel's parser sees in all 17 tracked sources. Seen to fail on eight leaks planted
in copies of `gas-backend.gs` and `app.jsx`, among them the `phi-log` line and the session token, which
it also flags at `verifyToken(body.token, …)` once `verifyToken` logs that parameter.

## The birth-weight label, 2026-10-19 — one harness

The session header called a 4,400 g term infant "LBW" (`CHANGELOG.md` 2026-10-19 (4)).
**`verify-bw-category-1019.cjs`** (jsdom; it also runs against `compiled/`). § 1 mounts the real
`PatientStrip` from `app.jsx` at 999, 1000, 1499, 1500, 2499, 2500 and 4400 g and reads ELBW, VLBW, VLBW,
LBW, LBW, then no line under the birth weight and no ELBW, VLBW or LBW anywhere in the strip. Each case
first reads its own grams in the Birth weight cell, so a missing label cannot pass by finding the wrong
cell. § 2: both shells hide `.patient-strip` in `@media print`, so the label never reaches the order. 32
checks; against `main` (`9eb3335`), 4 fail, at 2500 and 4400 g. Its first draft searched the strip's
`textContent`, which runs "4,400g" into "LBW" with no word boundary, so `\bLBW\b` passed on the bug; it now
reads the strip text node by text node.

## Slips the pharmacy phones about, 2026-10-21 — one harness

Pp checked the slips the TPN pharmacy phones doctors about on paper orders against NeoFeed
(`CHANGELOG.md` 2026-10-21). **`verify-incident-gaps-1021.cjs`** (jsdom; it also runs against
`compiled/`). § 1: a bag with volume and amino acid 0, or MgSO₄ 0, raises the caution "Amino acid not
ordered" or "MgSO₄ not ordered" (the MgSO₄ one removed on 2026-10-27; the harness now checks it is
gone); no bag, no caution; a caution asks for no reason and Submit logs the
order. §§ 2–5: an infant's first order has no route (neither button on, a notice in the Step 3 header and
in the save panel), and Submit stays disabled until one is pressed; the choice saves ("TPN peripheral")
and prints. The next order copies it, an edit keeps it, and a row saved with no route key reopens as
Central. An NPO first order submits with route null, prints neither box and copies "Route: —"; a draft
keeps no route, logs "TPN" and still asks at Submit. A route comes over only from an order that had a
bag, so a bag after a feeds-only or NPO day asks again, even when that row was saved as "central" (Pp,
after Vera's review), and so does a bag added by editing such a row; § 4b checks the same for a first
order seeded from this browser's last submission. § 3b: until a route is chosen, osmolarity and the
dextrose flag grade as on a peripheral line. § 6: the quick calc keeps Central. 59 checks; against
`main` (`d9c815c`), 31 fail. `verify-center-point-entry.cjs` § 7 adds that no Center Point order saves
without a route, with a bag or without (8 checks, 6 fail on `main`).

Twelve older harnesses typed a first order and saved it as Central without pressing a route. Each now
presses Central: in `mount()` or the order helper, or just before the save in `verify-review-0911.cjs`
and `verify-review-0917-drafts.cjs`, which check that merely opening a form writes no draft (a press is
an edit). A thirteenth, `verify-calc-oracle.cjs`, already pressed its route and now grades the two
cautions itself.

## Bringing a discharged infant back, 2026-10-22 — one harness

Pp could not find a way, on her phone, to bring back a discharged infant who was on the unit again
(`CHANGELOG.md` 2026-10-22). **`verify-readmit-1022.cjs`** drives the real `<App/>` in jsdom against the
fake Apps Script in `review-0917-boot.cjs`, one scenario per process; it also runs against `compiled/`.
#1: on the ward list, a pick in Switch patient opens that infant's Dashboard, and its Edit session saves
the discharged infant as Active in NICU 9 under the same sessionId: an edit, not a new registration, with
the discharge date cleared and the bed they left still in Previous beds. #2: a pick on a patient screen
(Growth chart) stays on it. #3: a pick from the Admin dashboard opens the Dashboard. #4: the phone's archive
card has Edit and no ⇄; Edit opens Edit session for that infant, not their Dashboard, and saves the same
way. #5: a pick in the quick calc stays there and keeps the DOL typed into it, since that page holds its
figures only in its own state (Vera). 31 checks; against `main` (`3172337`), #1, #3 and #4 fail (5
failures, two of them a scenario that cannot go on), and against the branch's first commit (`4b60d76`), #5
fails. Its fixture is made up: none of its values come from the ward.

## The nutrition unit's and TPN team's answers, 2026-10-27 — one harness

The answers of 2026-10-25 to Pp's 2026-10-19 question sheet, with Pp's readings of 2026-10-27
(`CHANGELOG.md` 2026-10-27). **`verify-tpn-answers-1027.cjs`** (jsdom; it also runs against `compiled/`).
§ 1: the named limits (protein 4.5, IV lipid 4.0, IV K 5.0, IV NPE:AA below 12 and no ceiling, peripheral
osmolarity 900, GIR 12, dextrose 17.3), the 1,250 mL bottle, vitamin D 1,000 IU/day, heparin 1 U/mL, the
ZnSO₄ stock and `CONSTANTS_VERSION`. § 2: fluid from DOL 6 is 140–160 on every preterm tier and VLBW
DOL 5 160–180; Ca, P and Mg keep the first-days ranges to DOL 7. § 3: the NPC : Protein tile reads
"≥ 24" and a ratio far above 32 is not off target. § 3b: IV NPE:AA below 12 is a red line, Submit asks
no reason for it, and the order prints (Pp, after Vera). § 3c: protein above 4.5 on feeds alone (Hi-Q LBW
24 at 176 mL/kg/d) is critical and asks for a reason, because the limit counts TPN + feeds (Pp, after
Vera). § 3d: GIR 12.01 reads "12.01", not "12"; a peripheral bag whose osmolarity prints 900 is red
(Pp: 900 is over) and one that prints 899 is not. § 3e: the front sheet's Normal Requirement prints the
new Na, K, Ca and P bands (DOL 3, 1,200 g). § 4: a bag above 1,250 mL cannot be submitted, says why,
and may be kept as a draft; 1,250 itself is allowed. § 5: heparin above 1 U/mL is a caution. § 6: oral
vitamin D above 1,000 IU/day is a caution, Munti-vim included. § 7: the Reference page and the trend
bands read the new rows. 67 checks; against `main` (`2cf4277`), 46 fail, in every section.

Eighteen older harnesses pinned the limits that moved. Each now pins the new figure, and the cases built
on an old limit were rebuilt on the new one: KCl 6 (or 5.5) where KCl 5 used to cross the IV K limit, and
GIR 3.5 where 12.5 used to be the caution. `verify-calc-oracle.cjs` restates every new rule itself (not read from
`data.js`) and adds two orders: a VLBW day 3 with heparin 10, ZnSO₄ and GIR just above 12, and a bag
above the bottle; its feed list covers the new 24 kcal/oz rows and Enfalac LF. `verify-calc-sum.cjs`
counts the ZnSO₄ line in the bag. Both found one rounding point: a components sum of exactly 116.05 mL
printed 116.0 under `toFixed`; the app now sums in whole hundredths and rounds half up.

## Stock mL to one decimal, 2026-10-27 — one harness

Pp: pharmacy measures to 0.1 mL, "1.25 > 1.3 ml" (`CHANGELOG.md` 2026-10-27 (4)).
**`verify-stock-ml-1027.cjs`** (jsdom; it also runs against `compiled/`). § 1: `roundMl` rounds half up
at one decimal, including the x.x5 values `toFixed(1)` rounded down (0.35, 1.45, 2.55, 87.25). § 2: a
700 g order with no dead space (Factor 0.7) prints KCl 0.35 mL as 0.4, and K₂HPO₄, MgSO₄, ZnSO₄ and
heparin at one decimal on both sheets. § 3: ZnSO₄ 0.05 mg/kg (0.035 mL) is a red line, Submit is
disabled, the save panel says why and a draft may be kept; 0.1 mg/kg (0.1 mL) is orderable. § 4: no
stock mL in `calculator.jsx` goes through `toFixed`. § 2b (Vera): K₂HPO₄ 1.5 mEq/kg at Factor 0.7 reads
"1.1 mEq = 1.1 mL", not "1 mEq = 1.1 mL". § 5: yesterday's row saved as 50% MgSO₄ (600 g, Mg 0.4)
carries over as 10%, with no 50% on the card, and prints MgSO₄ 10% 0.3 mL; the new row saves no
`mgStrength` (Pp: every order was 10%, the 50% path is gone). § 5b: a submitted row that says 50%,
reopened, prints MgSO₄ 10% 0.3 mL too; § 5c (Vera): such a row stamped with an older
`CONSTANTS_VERSION`, as every production row is, is held from Print until it is saved again, then
prints MgSO₄ 10% 0.3 mL. 54 checks; on `83aefe4` (`main` with #170), 26 fail, in every
section. `verify-kcmh-constants.cjs` checks that no 50% stock is left.

Six harnesses pinned two-decimal figures and now pin one decimal. `verify-calc-oracle.cjs` restates the
rule as its own `rMl` (`toPrecision(12)`, not the app's method); `verify-calc-sum.cjs` works out from the
stock strengths which stocks reach 0 mL and expects Submit disabled for those orders.

## The clinical-rules skill, 2026-10-27 — one harness (NF-04)

**`verify-clinical-rules.cjs`** (jsdom; it also runs against `compiled/`) takes every expectation from
`.claude/skills/neofeed-clinical-rules/SKILL.md`, Pp's list of the 56 rules the calculator enforces.
Each rule's ```` ```rule ```` block is JSON lines: the rule (its `coded` values in `data.js` and the
`where` anchors its code must contain), then synthetic cases, each a `data.js` call or an order typed
into the mounted `<Calculator>` with the alert, Submit state, screen text or printed text it must
produce. A limit needs a case inside and one outside it. So Pp adds a test by adding a line to the
skill, and an agent that moves a limit without its rule turns this red. `--show CR-ID` prints what each
case of a rule produced; `--fix-lines` rewrites the `where` line numbers once code has moved (a moved
line is a note, not a failure). `NEGATIVE_CONTROL=1` (`GIR_HARD_HI` 12 → 13) and `=2` (peripheral
osmolarity graded `>` instead of `>=`) must fail: 7 and 4 failures. 607 checks when written.

## Print ทั้งหมด, ticks, and no Calculator button on the print list, 2026-10-28 — one harness added, two adjusted

Pp: "ให้หน้านี้ ทางขวาบนมีปุ่ม ปรินท์ทั้งหมด และไม่ต้องมีแคลคูเลเตอร์ด้านขวาล่าง", then "ให้สามารถมีปุ่มซีเล็ก
เป็น คน ๆ ไปได้หรือซีเล็กออลก็ได้" (`CHANGELOG.md` 2026-10-28 (2)). **`verify-print-all-1028.cjs`** drives the
real `<App/>` through `review-0917-boot` (jsdom; also against `compiled/`). Since 2026-11-06 (#224, one print job;
`CHANGELOG.md` 2026-11-06 (2)) it is 90 checks in eighteen scenarios: the button sits after the title block and counts
only what a tap would print (no `tmp_` row, no two-orders day); no Calculator button on the print list, nor on the
ward list since #222, only on the gate; one tap collects each order in bed order, with nothing to tap and no print
dialog while an order is open, and ends on one print job whose dialog opens once by itself, each sheet the doctor's
sheet for its own infant and today's entry, with no `#print-form` or calculator left behind; afterprint, a re-render
or a sync prints nothing again, "พิมพ์ N ใบ" prints the same job on a tap, ← กลับไปรายการ is the list again and a
second Print ทั้งหมด starts over; a colleague's lock or the Print gate holds an order back and the page names it and
why before "พิมพ์ N ใบ"; leaving ends the run; nothing printable, or no submitted order, leaves the button off; a tick
per printable row, เลือกทั้งหมด, and Print ที่เลือก for the ticked orders only; a sync during the run that takes an
order off the list, moves an infant to another ward, rolls the day over, never answers, hands back a sheet that is
not the order opened, revises an order or corrects a birth weight after its sheet was copied, or leaves a job on
screen past midnight, drops that sheet by name; a No TPN order is not printed. Against `main`
(`326bcd9`), every scenario fails. **`verify-phone-sweep.cjs`** measures the
button on every device profile (at the head's right edge, level with its top, beside the title), the
ticks at 44px or more, and no Calculator button. **`verify-quick-calc.cjs`** pins
`showQuickFab = view === "registry" && !printWard && !ward` (the ward gate only, Pp 2026-11-06).
## The reference tables, 2026-10-28 — one harness (NF-28)

**`verify-reference-tabs.cjs`** (Node only, no jsdom) checks every cell of the tables the calculator
reads clinical numbers from: `EN_DB`, `KCMH_STOCK`, `SUPP_DB`, the limit constants and the target bands
in `data.js`. The check is `checkReferenceTabs` in `tools/reference-tabs.cjs`, a pure function, and
`tools/reference-tabs.json` says what each table must hold: a unit for every column, and for every number
its sign and range. A range is the value a CR- rule in the clinical-rules skill codes, a range a rule
states, the backend's save bound for that field, or a `proposed` range waiting for Pp. Nothing is
coerced: the string `"1.2"`, a comma decimal or a padded label fails with its cell named. The lookup keys
are read from the code: the Calculator's feed dropdown and its defaults, the amino-acid choices, every
`D.KCMH_STOCK.x.y`-style reference in the screens, and the nursing form's feed keys against the backend's
`NURSING_FEED_KEY_RE`. Section 1 runs each kind of bad cell on synthetic tables, section 2 the readers on
synthetic source, section 3 the real files. `NEGATIVE_CONTROL=1` (`EN_DB.BM_20.pro` as the string
`"1.2"`), `=2` (20% NaCl at 34.2 mEq/mL) and `=3` (the feed list asking for `"BM_20 "`) must each fail
one check. 69 checks when written; 71 since the merge with #182, whose feed dropdown reads `D.EN_PRODUCTS`
(#2.13, #2.14).


## The ward list's status and bed chips, 2026-10-28 — one harness

Pp asked for the phone card's "Active" chip to change the status, saved where it was always saved, and
for a tap on the bed to be the ⇄ button, both drawn from one place (`CHANGELOG.md` 2026-10-28).
**`verify-registry-chip-taps-1028.cjs`** drives the real `<App/>` in jsdom against the fake Apps Script
in `review-0917-boot.cjs`, one scenario per process; it also runs against `compiled/`. #1: `D.PATIENT_STATUSES`,
`D.patientStatus` (blank reads Active; "Active " and "active" read Active, as the server's sync reads them,
and an unknown word stays as typed and off the unit) and `D.statusChange`'s statusDate rule.
#2: Active ▾ → Discharged → Save sends one `registerPatient` with only `status` and `statusDate`
changed and the merge base it opened on; the card leaves the list, the Active tile drops, the archive
lists it, its bed is offered as free and its Dashboard strip says Discharged. #3: the bed chip opens the
same Transfer bed as ⇄, showing the same, without opening the patient; a move from it saves the bed and
the Previous-beds hop; a parked infant's reads เลือกเตียง; an archived infant's bed is not a button. #4:
back to Active from the archive is refused on a bed given away since and saved, statusDate cleared, on a
free one. #5: the table's bed and status cells open the same dialogs. #6: a blank status reads Active on
the card and on the Dashboard strip, which read blank; Edit session lists exactly `D.PATIENT_STATUSES`.
#7, in real Chromium as a touch phone at 320–430px (skipped without playwright): every chip's tap area
reaches 44px tall, the status chip stays on the name's line, the page does not scroll sideways; and on a
touch tablet at 1024px, which shows the table, each chip's area stays in its own row (to the 1px border:
the status chip's reaches 0.5px onto it) and overlaps no other row's. #8: a change to Expired, from the
Status dialog or Edit session, asks first, naming the infant and the bed; Cancel sends nothing and leaves the
dialog open; Discharged and an Expired record saved again are not asked about (fails on `1b0866a`). 88 checks
(70 without a browser); against `main` (`326bcd9`) every scenario fails (15 failures, six of them a
scenario that cannot go on). `verify-mobile-bed-button.cjs` §5 now counts one `setTransferPatient(p)`,
inside `openTransfer`, which both ⇄ buttons and both bed chips call. Its fixture is made up: none of its
values come from the ward.

## The backend reads a status as the client does, 2026-10-28 — one harness added, two adjusted

Pp asked for the backend to read a patient status the way the client does (`CHANGELOG.md` 2026-10-28 (10)).
**`verify-status-read-1028.cjs`** runs `gas-backend.gs` in `gas-vm-sandbox.cjs` and, for §5, mounts
`EditPatientModal` in jsdom (it also runs against `compiled/`). §1: `_readStatus` and `_onUnitStatus` give
exactly `D.patientStatus` and `D.isOnUnit`, read from `data.js` itself, on 15 inputs (blank, spaces, case,
unknown words). §2: `getActivePatients` sends "active" and "Active " with no statusDate, a recent
" discharged " and a recent "Expird", not an undated "Expird". §3: "Active " and "active" hold their bed
in `registerPatient`'s bed guard; "Expird" does not. §4: a new "ZZZ" is refused in Thai and nothing is
stored; " discharged " is stored as "Discharged", blank as "Active"; a stored "Expird" edited with only the
diagnosis is refused and the row unchanged, then saved as Discharged once picked; a stored "active " is
written back as "Active"; "toString" and "constructor" are refused (Vera: `VALID_STATUS["toString"]` was
truthy). §4b: `sheetHealthReport` counts `statusNotCanonical`. §5: Edit session seeds the Status select blank
for a stored "Expird", names it, keeps Save off until a status is picked, then sends it with the statusDate
already recorded (§1 checks `D.statusChange` for the same). 37 checks; with `NEOFEED_GAS_SRC` and the tree
of `86bfc91`, 19 fail, in every section, and Vera's five fail on the commit before their fixes. `verify-backend-batch-0924.cjs` BE-4 now expects an unrecognised
status refused rather than stored as Active, and `verify-bed-park.cjs` copies `VALID_STATUS`,
`_readStatus` and `_onUnitStatus` along with `_bedConflict`.

## The archive out from under the Calculator button, 2026-10-28 — one harness

On a phone the archived card's status chip and Edit were under the Calculator button and the bottom nav
once the archive was opened, so Pp could bring an infant back from a PC and not from a phone
(`CHANGELOG.md` 2026-10-28 (8)). **`verify-archive-fab-1028.cjs`** runs the real app in real Chromium,
served by `tools/dev-local.mjs` with `gas-backend.gs` in the sandbox and its made-up infants, and is
skipped without playwright (CI runs it in the compiled pass). #1, as a touch phone at 375×667, 360×740
and 390×844: DD, set Discharged from its chip, is in the archive; the list is scrolled to its foot and the
archive opened, and with nothing else scrolled the archived card's status chip and Edit are each the
element under their own centre; a finger's tap on the chip opens the Status dialog, not the quick calc;
Active → Save brings DD back to NICU 4. #2, a 1366×768 workstation: opening the table's archive leaves the
page where it was, and the archived row's chip is not covered. 14 checks; against `main` (`294d00e`) #1
fails at all three phones (9 failures: the Calculator button over the chip, the bottom nav over Edit, and
the tap opening the quick calc).

## The nutrition team's meeting, 2026-10-28 — one harness added, twelve adjusted

Submit locks, Vitalipid rounded down, Mg typed in mg, the doctor's sheet only (`CHANGELOG.md`
2026-10-28 (13)). **`verify-nutrition-meeting-1028.cjs`** (jsdom; it also runs against `compiled/`)
mounts the Calculator with fake `onLog` / `onUpdate` / `onPublish` and records the calls in order. § 1:
Submit saves, then publishes that row. § 2: Save draft publishes nothing. § 3: an edit of a published
order goes to the server and the revision it returns is published. § 4: an order submitted before the
lock is published first, then edited; a conflict on that first publish sends no edit; a draft is
saved in place, then published. § 5: an unchanged unpublished order is only published; a published
unchanged one offers no Submit. § 6: a revision prints "Revision · ฉบับที่ 2" at the top right of the
front sheet, above the patient table and outside `.print-back`. § 7: the Dashboard chip reads
"Submitted · ฉบับแก้ไข". § 8: both shells hide `.print-back` in print, and the provenance footer stays
outside it. § 9: the Mg row takes mg/kg/d, chips 2.5 / 5 / 7.5, stores mEq to 10 decimals, prints mg
with mEq beside it and the Normal Requirement in mg/kg/day. § 10: the amino-acid line names PED AMINE.
§ 5 also: an unlocked order on an older calculation is locked, revised and locked again, then prints;
a locked one keeps its Submit. § 8 also: the lipid pump rate and the critical-value box print on the
front. § 11: switching infant clears the last order's lock. Vitalipid's rounding (down, at least
1 mL) is in the clinical-rules skill's cases. Against `main` (`ee25e86`) 24 of its first 31 checks
fail; the six added after Vera's review fail on the first commit of the PR.

The twelve that typed Mg in mEq (`verify-calc-clicks`, `-fuzz`, `-oracle`, `-sum`,
`verify-center-point-print-parity`, `verify-kcmh-factor`, `verify-review-0917-calc`,
`verify-stock-ml-1027`, `verify-tpn-answers-1027`, `verify-tpn-team-0922`, `verify-ward-requests-0918`)
type the same dose × 12.1525 or read the new label and band; `verify-status-zones` needed nothing once the
tile read mg.
## A negative WFI cannot be ordered, 2026-10-28 — one harness

Pp's answer to the clinical-rules skill's Q2: "ถ้า WFI ติดลบ ให้ ไม่สามารถสั่งได้" (`CHANGELOG.md`
2026-10-28 (11)). **`verify-wfi-stop-1028.cjs`** (jsdom; it also runs against `compiled/`), on
`verify-calc-sum.cjs`'s S8 with Glycophos in place of its Ca gluconate (WFI 0) and the same order with
KCl 1.1 (WFI −0.1). § 1: WFI 0 saves with no reason asked; WFI −0.1 is a red line, Submit is disabled, the
save panel names 130.6 mL of stock in a 130.5 mL bag, and a draft may be kept. § 2: a row saved before the
change with a reason naming "Bag cannot be compounded" has no order form, and Print and Copy refuse with
the same reason. Since 2026-11-01 the screen shows it, with the 1,250 mL bottle, as one stop, "Bag cannot
be made (ใส่ถุงไม่ได้)"; the saved reason still names the old title. § 3: Center Point's บันทึก is disabled and nothing reaches Center Point. 20 checks; 9 fail
on `326bcd9`.

## The backend and Center Point refuse a stopped order, 2026-10-28 — one new harness

Pp asked for the two gaps Vera named on PR #175 to be closed, and chose how the backend learns of a stop:
the app sends its own check ("แอปส่งผลเช็กไปด้วย", `CHANGELOG.md` 2026-10-28 (12)).
**`verify-backend-stops-1028.cjs`** (real `gas-backend.gs` in `gas-vm-sandbox.cjs`): a submitted row with
`calcInput.stops` `[]` saves; one with a stop, or with no list (a tab opened before the app sent one), is
refused, and only rule IDs are echoed back; a draft is kept either way; an edit, a revision and
`publishDailyLog` follow the same rule. 25 checks; 18 fail on `07f3403`. `verify-wfi-stop-1028.cjs` gains
the payload (S8's Submit sends `stops []`, the over-full draft `["CR-BAG-OVERFULL"]`) and § 4,
`center-point/tpn-document.mjs`'s `tpnBagOverfull` and the red line `renderTpn` draws, and § 5, a submitted
row with no route, which printed "Route: —" until `printable` checked `routeMissing`. Since PR #180 a
patient's order has no Copy Order button, so § 2 and § 5 check that it is absent: 32 checks.
`verify-clinical-rules.cjs` checks that `calculator.jsx`'s `submitStops` names every `stop` rule, and only
those, and each blocked stop case keeps a draft whose `calcInput.stops` names its rule (623 checks). Eleven backend harnesses whose fixtures sent submitted rows with no list, the contract before this
change, now send `stops: []`.

## Vera's second review of the meeting branch, 2026-10-29 — one new harness, three adjusted

Old submitted orders are revised, an admin can delete a submitted order, and Mg below 1 mg/kg/d asks
(`CHANGELOG.md` 2026-10-29 (1)). **`verify-delete-order-1029.cjs`** (real `gas-backend.gs` in
`gas-vm-sandbox.cjs`): an admin deletes a published order and Audit_Log has a row before and after; three
revisions of one order go together, the other infant's row stays, and the date takes a new order; a
superseded revision alone, a doctor, and the wrong patient's id are refused; a draft deletes as before.
16 checks; 4 fail on `4a49e9b`. `verify-backend-stops-1028.cjs` gains a section: a submitted, unpublished
row with no stop list, and one with a blank status, are revised (the old row superseded and unchanged, the
revision publishable), and a draft is saved in place (34 checks; 7 fail on `4a49e9b`).
`verify-nutrition-meeting-1028.cjs` § 4 and § 5 now expect the edit of an unlocked submitted order to go
straight to `onUpdate`, also when `onPublish` refuses that row for its missing list; § 12 checks the delete
prompt on a submitted order. `verify-review-0911.cjs` B4 reads the current rows and B7 checks the whole-order
delete. `CR-MG-MEQ-HABIT` and a 200 g `CR-VITALIPID-CAP` case run in `verify-clinical-rules.cjs`.

## Step 2's developer comment, 2026-10-28 — one harness extended, one ci_bans rule

PR #182 wrote a three-line `//` comment at the top of the feed picker's fragment. Between JSX children `//`
is text, so every ward device showed "// The same three columns as the Volume / Frequency row below…" under
"Step 2 · Enteral feeding" (seen on dev local at 375 px in the PR #175 release; live since release #184). It
is a `{/* … */}` comment now. **`verify-en-db-sources.cjs` § 4.23–4.25** (jsdom; also against `compiled/`)
opens Step 2 with both feed pickers and checks that its text has no "// The same three columns" and that no
text node on the Calculator starts with "//". 4.24 and 4.25 fail on `3359a58`, in both passes.

**`jsx-comment-text`** in `tools/ci_bans.js` catches the next one before it ships: a run of `//` lines whose
line before ends a tag (`>`, not `=>`) or an expression container (`}`), and whose line after starts an
element (`<`) or, after a tag, an expression container (`{`). Plain JS never puts those side by side, so the
run sits between two children. A run after `(`, before a ternary's `:`, in an arrow's body or between a tag's
attributes is JS and passes. Without a parser it misses a run followed by a text child. 4 fixture cases must
fail and 8 must pass. Over the `.jsx` sources of all 294 first-parent commits of `main` it finds one line,
#182's, so it needs no allow entry.

## What the numbers rest on, 2026-10-28 — one harness (NF-12)

**`verify-show-working-1028.cjs`** (jsdom; it also runs against `compiled/`). § 1: Step 3 has no
"ที่มาของตัวเลข" row, toggle, panel or formula text (Pp, 2026-12-25; it had four collapsed panels from
2026-10-28, whose sums `verify-calc-sum` and `verify-calc-oracle` still hold for the tiles). § 2: with breast
milk, BM + HMF, FBM ↔ Infatrini or a MEN feed of breast milk, Step 2 names protein and kcal per 100 mL from
`EN_DB.BM_20` with its source, HMF's addition from `EN_HMF_PROTEIN_G_PER_DOSE` and the Chula p. 10 column, and
that real milk varies; a formula or no feed shows none of it. § 3: change a value in `window.NEOFEED_DATA` (BM
protein, the HMF dose) and the screen follows. § 6: the print form and the quick calc's copied text carry none
of it. § 7: no trailing zero or float tail. § 9: with two feeds (`main`'s #182) the line follows the feeds
given. `NEGATIVE_CONTROL=1` (the line shown whatever is fed) and `=2` (BM protein typed into the JSX) must fail.

## The backend's own calculation, 2026-12-30

**`verify-calc-check-1230.cjs`** (jsdom, React and Babel, for the orders it types into the real Calculator). § 1 the
copy in `gas-backend.gs`, run with nothing beside it, gives the app's figures to the last digit over 4,000 made-up
orders, and `tools/order-calc.cjs` catches an edited or stale copy. § 2 orders typed into the Calculator and sent
through `doPost` all read `same`. § 3 a tampered total, sticker figure or weight is named. § 4 which saves are checked.
§ 5 the reply and the Daily_Log row are the same with the check on, off, throwing, without its tab or late. § 6 no
patient detail in the tab or the log. § 7 the editor functions. `CHECK_N` sets how many orders § 2 types (40).

## The usage tab, 2026-10-28 — three harnesses (NF-02)

**`verify-usage-log.cjs`** (133 assertions since the Admin chart; no npm dependencies, through
`gas-vm-sandbox.cjs`). Pins
`Usage_Log`, one row per completed calculation, which is a TPN/EN order that reaches "submitted" for
the first time. § 1 the tab is made by the first one, never by a sync, at exactly 4 columns
(`ts | week | ward | type`), the week cut in ward time (Monday 06:00 in Bangkok is Monday's week), and
the save's reply is unchanged. § 2 ward is the ward list the infant is on, and `_usageWardOf` agrees
with `data.js` `patientWard` on 390 bed × history cases; type is the route family. § 3 what does not
count: a draft, an edit of a submitted order, Submit, a revision, a refused or Busy save, a nurse's
refused order, a nursing I/O entry, a sync, and the same create or promotion fired twice. § 4 no
patient field: no sessionId, entryId, bed, name, initials, weight, sex or email anywhere in the tab,
nothing a formula, and erasure leaves it as it was. § 5 the row is written after the script lock is
released, and an append, tab-creation or registry-read failure still saves the order, with a note in
the execution log. § 6 `usageWeekly()`: ISO weeks in ward time, every ward and type in every week,
empty weeks filled with 0 up to this week (across a 53-week year), unknown values under `other`, a
fifth column ignored (room for NF-31), and the Admin page's 12-week span. § 7 the `doPost` action
`getUsageWeekly`: Unauthorized without a token, the same `Forbidden` as the other admin-only actions
for a doctor or nurse before the tab is read, then `{ ok, weeks, wards, types }`, 12 weeks, counts only,
nothing written. § 8 the editor's `getUsageWeekly()` reads without creating the tab and logs a table
with no identifier. Against the backend before NF-02 (`326bcd9`) it fails 46 checks of the first 114.

**`verify-admin-census.cjs` § 5** (the jsdom set) mounts `AdminDashboard` with a stub `loadUsage`: no
loader, no card; a 12-week reply draws one chart per ward with orders, one column per week, the types
stacked on one scale; an "Unknown action" reply or no weeks reads ยังไม่มีข้อมูล; a failed request offers
a retry; a re-render does not ask again; nothing raises a toast. § 4 measures the loaded chart in
Chromium from 280px up.

**`verify-admin-usage-1028.cjs`** (19 assertions; the jsdom set, through `review-0917-boot.cjs`) drives the
real `<App/>`: opening Admin dashboard sends one `getUsageWeekly` with only the action and the token, a
sync does not resend it, an old backend and a network failure stay quiet, and a doctor never sends it.

## The cells to fix in the health report, 2026-10-30 — one harness

`sheetHealthReport` names each measurement cell it counts (`CHANGELOG.md` 2026-10-30).
**`verify-health-report-1030.cjs`** runs the real `gas-backend.gs` in `gas-vm-sandbox.cjs` on eight
registry rows. §1: `measurementCellsToFix` lists each failing cell of M–P by row and column, with the rule
and the record's place (on the unit, archived and still synced, archived and not), in sheet order; a blank
M is listed at D; a row with two bad cells is listed twice and counted once. §2: two cells with curly quotes
are counted in `measurementCellsNotJson` and listed, and not counted as failing; the one in M names the
birth-weight fallback, the one in N reads as empty (Vera, PR #202). §3: no sessionId or name in the
report, and no stored value (12345, 99999, "x3") or bedHistory key ("NICU 7 ward") in its registry part.
§4: a clean sheet gives an empty list and zero counts. 11 checks; with `NEOFEED_GAS_SRC` and `8644e78`'s
`gas-backend.gs`, 6 fail. Three mutants each fail their own check: the raw validator message (§1 and §3),
counting per cell (§1's row count) and no fallback to D (§1's list).

## The Trend graph's line, 2026-10-30 — one harness

The Dashboard's Trend graph joins its days with straight lines (`CHANGELOG.md` 2026-10-30 (3)).
**`verify-trend-line-1030.cjs`** (59 checks; the jsdom set) mounts the real `TrendGraph` on the screenshots'
days (admission days 1–4 and 16–19, then 69 and 70). §1: on all nine metrics and both x-axes no point of the
line leaves the plot box, and on Weight, Energy and Protein the line is `M` then `L` only, with the dots as
its corners in day order. §2: between two equal days the line stays at their height. §3: an order dated
three days before the admission day is drawn on the plot's left edge, with the axis labelled from that day,
and a log without one still starts at 0. On `07abbe9`, 36 fail: the line reaches x ≈ 808 on a plot that
ends at 736, and the early dot is at x = −46.

## The "No TPN" tick, 2026-11-01 — one harness

Step 3's "No TPN" tick (`CHANGELOG.md` 2026-11-01 (2)). **`verify-no-tpn-1101.cjs`** (88 checks; the jsdom
set) mounts the real Calculator. §1: the tick, labelled "No TPN", sits in Step 3's header, and ticking it
clears a bag with lipid, KCl and ZnSO₄, names what it cleared, hides the pumps (no note in their place) and
the route, and turns Steps 3 and 4 done; Prescribed falls to the feed alone. §2: unticking puts every value
back and says so, but a KCl typed after the tick stays as typed. §3: feeds with the tick off cannot be
submitted (`CR-NO-TPN-TICK`), the save panel says why, and the draft names the stop for the backend. §4:
Submit saves `calcInput.noTpn: true` with every bag ingredient 0 and no stop; the saved order has no print form
and no red "held" line, and Print says "No TPN — ไม่มีใบสั่ง TPN ให้พิมพ์" and prints nothing. §5: the saved order reopens
ticked and a new day copied from it starts ticked; a submitted feeds-only row saved before the tick existed
reopens ticked and is not printed, the same row as a draft unticked, a row with a bag unticked, and a row with an empty `calcInput` unticked. §6: the changes
list names "No TPN: no → yes". §7: with the tick on and no route chosen, a salt typed into Step 4 raises no
route stop (the tick hides those buttons); the no-volume stop points at the tick. §8: the short sheet, titled
"NO TPN — ORAL / STOP ORDER" and dated "วันที่สั่ง", prints on the first No TPN day after a TPN
day and for a same-day revision of a submitted TPN order (both "TPN stopped today"; `calcInput.replacesTpn`,
also when reopened); oral orders alone print nothing (Pp, 2026-12-19), nor does a draft TPN order ticked and submitted, or a No TPN day after one. §9: Center Point offers
no tick, holds no such stop, and its no-volume line offers no tick. §10 (`CHANGELOG.md` 2026-11-02): a No TPN
order with no short sheet, locked and unchanged, has Submit disabled and a press sends no update and no lock;
unlocked, a press only locks; a feed changed on the locked order, or a calculation that moved since it was
saved, keeps Submit enabled and takes the full save; Print still says there is no TPN order and prints
nothing; with vitamin D only (no sheet), or on the day TPN stopped (the sheet prints), locked is disabled and unlocked only locks. What the feeds must
reach (`CR-NO-TPN-EN`, `CR-NO-TPN-PLAN`) runs in `verify-clinical-rules.cjs`. On `5a8bfe1` it stops at
once: there is no tick. On `6ed5428`, §10 fails four checks (the locked order's Submit is enabled and a press
writes a revision; the unlocked order's press writes one too, and Submit stays enabled).

## One A4 page for the doctor's order, 2026-11-02 — one harness

The doctor's printed order is one A4 page at its fullest, with the signature on it (`CHANGELOG.md`
2026-11-02). **`verify-print-one-page-1102.cjs`** (71 checks since § 2c, 2026-11-06: Print ทั้งหมด's one job prints N
sheets as N pages, each with its own signature line; the jsdom set, plus a Chromium section that
prints SKIP without playwright and that CI runs) saves three real orders through Submit, each with every
stock line, a feed and five oral lines: no critical alert, one (KCl 6 mEq/kg/d), and several. §1a: with no
alert there is no red box and the signature line is as it was (the doctor and the code, 14 px below what it
signs, no ID or date). §1b: with a confirmed critical value the one signature line is inside
`.print-crit-box`, after the confirmation and the reason, between "NeoFeed ID: … · วันที่ให้ TPN: …" (the
strings the top of the sheet prints, as plain spans) and the code; the box keeps its three texts; the line is
at least 14 px below the reason and the box has 8 px under it. §1c: the amino-acid cell is two lines (the
ticked product with its dose, then the other four choices and "Other"), no figure is set below 10 px. §1d: the
same for an order saved with Aminoplasmal 15% (the ward gate is stubbed, as in `verify-ward-requests-0918.cjs`
§9): the ticked line reads "☑ 15% Aminoplasmal", the others start with "☐ 10% Aminoven infant". §1e:
calculator.jsx still has 23 `level: "crit"` alert lines (21 until the Glycophos unit guard, 2026-11-06); the fit test's `ALERTS_14` is every title among them
that takes a reason and can print (the others are `noReason`, a No TPN order's, or stops), so a new critical
alert fails here until it is added or excused. §1f: both shells carry the `break-inside: avoid` and 1.35
line-height rules. §2 puts each order's form into a page with the shells' own CSS, in a wide fallback font
(Verdana here, DejaVu Sans on CI, about 4 % taller than IBM Plex Sans), emulates print and counts the pages of
`page.pdf`: one each, for no alert, one alert, and all 14 titles with a 300-character reason; it reads the computed
`break-inside` and the line height, the room around the signature line, and that its three parts do not overlap
even with a 36-character ID. §2b prints an order that does not fit (all 14 titles, a 300-character reason, a
600-character diagnosis) with a link around each part of the box: Chrome writes a link annotation on the page
where the link falls, as plain text in the PDF, so the check reads which page holds what with no PDF library. It
expects two pages and the whole box, its signature, and the ID and date on page 2; with `break-inside` switched off
the same order splits, which proves the check can see a split. A CI machine has neither IBM Plex nor Sarabun,
which is why the font is forced. To run §2 on Pp's PC use the launch shim above (`CHROME_EXE` set). On `6ed5428`,
45 of the 66 checks that run fail, the three page counts among them (2 pages each).

## The TPN room's figures and the pharmacy role, 2026-11-02 — three harnesses

PR A of `openspec/changes/tpn-room-stickers` (`CHANGELOG.md` 2026-11-02). **`verify-sticker-figures-1030.cjs`** (138
checks; the jsdom set) mounts the real Calculator. §1 is `stickerFigures` from a written-out calc: the sample's rows,
its decimals, the nulls. §2 to §2b2: Submit and Save draft send `printJson` from the calc they saved, a No TPN order
sends null, and `calcInput.printJsonV` marks an order with figures. §2a: an edit carries the date the sheet prints. §2c
to §2c8: an order without figures, for today or tomorrow, gets a notice and can be saved again; a day with no bag, a
No TPN order and a lipid-only order get no notice. §2d sends what the real Calculator saved through the real `gas-backend.gs` in the
sandbox: submitted, edited, draft, No TPN, a same-day No TPN revision, a confirmed critical value, 1625 g.

**`verify-pharmacy-backend-1030.cjs`** (355 checks; the real backend in the sandbox). §1 to §3: `Daily_Log` AM is stored,
checked and kept per revision, and the ward sync never sees it. §4 to §5: the `pharmacy` allow-list, and no registry at
login. §6 to §7: `pharmacyOrders`, its date window and audit; §6b pins the pre-2026-09-27 IDs Pp accepted. §8: the header
migration. §9 to §12: what the attack and the walkthrough found. §13: `printJson` is held to the schema, on a create, a
revision and a draft edit, with nothing written on a refusal; it compares the server's key lists with what the real
`stickerFigures` makes, and sends every whole gram from 200 to 8000 g through `_printJsonField`. Point
`NEOFEED_GAS_SRC` at a copy of `gas-backend.gs` to run it against a mutant without touching the file. A worktree under
a path with spaces needs the loader quoted the way this file shows: run from the worktree, with the relative path.

**`verify-pharmacy-frontend-1030.cjs`** (the jsdom set): the ward app refuses a pharmacy sign-in, through the real
form too, and signs out a ward account whose role becomes pharmacy at its next sync.

## Hardening, 2026-11-02 — one harness

Five whole-app findings of the attack pass of 2026-10-30 (`CHANGELOG.md` 2026-11-02).
**`verify-hardening-1102.cjs`** (backend in the sandbox; §8 needs the jsdom set). §1 (A3): 200 invented addresses write
60 `loginFail` rows and one `loginFailCapped`, the reply never changes, and the next hour starts over; a Google account
not on Staff, a suspended account on either path, a refused Workspace account and a Staff row with no password all share
that ceiling; five guesses at a real password account stay on the record past it, and do not use it up; a cache outage
writes the row. §2 (A3): 40 replays of a token make one tokeninfo fetch; suspending the account is still seen on the
next replay; the token is kept for exactly its life, and a refusal, an outage or a token for another app is not kept; the
token is in no cache key or value. §3 (A4): the lock stays, a flood of invented addresses does not touch a real account,
and `REFERENCE.md` holds the trade-off. §4 (A5): the question names a row exactly when the caller's own sync carries it,
checked row by row against `getActivePatients`; nothing else is in the reply; an admin gets the name; a named match beats
a hidden one; every question is audited, and a confirmed registration asks nothing. §5 (A10): `calcInput` at 10,000
lands, at 10,001 is refused on a create, a draft edit and a revision, and writes nothing. §6 (A10): each registry field at
its cap lands and one over is refused, naming the field; a long value already stored passes while unchanged. §7 (R2):
fourteen bad shapes are refused, with or without `isNew`; 2,000 draws of the real `newSessionId` match; twins land; an old
id still syncs, edits, takes weights, saves an order and answers `IdTaken`. §8 (A10): the real `<Calculator>`'s four
largest kinds of save each stay under half the cap and the real backend stores them whole.
`HARDENING_BACKEND_ONLY=1` skips §8, for a mutation run. 219 checks, 105 of them failing on `6ed5428`. 105 mutants of a
copy of `gas-backend.gs`, one per rule, boundary and refusal, were all caught, and every check failed under at least one
mutant, or (`newSessionId`'s draws, the `REFERENCE.md` note) under a mutated `data.js` or before the note was written.
`g.seedPatient` in `gas-vm-sandbox.cjs` writes the row of an infant registered before 2026-09-27 for a harness whose subject
is not registration.

## The line to phone the TPN room, 2026-11-03 — one harness

`CHANGELOG.md` 2026-11-03. **`verify-revise-phone-1103.cjs`** (the jsdom set) mounts the real Calculator on rows its own
saves made, with `D.todayLocal` pinned. §1: the line shows whenever a save would write a revision of a submitted order
with TPN, for today or tomorrow: a typed change, locked or not, reopened or in the same visit; No TPN ticked over it; a
bag put back over a No TPN order; a moved calculation or a changed dosing weight with nothing typed. It goes when the
change is undone, and stays away from a new order, an earlier day, a draft and a No TPN order. §2: Submit stays open
and saves, nothing is asked, and the line is not on the printed sheet. §3: the quick calculator, a read-only account
and Center Point do not show it.

## Note on the source workbook

The worksheet these were derived from (`TPN 05082569.xlsx`) contained ~45 named
real-patient sheets alongside the templates. It was never committed to this repo
and is no longer on disk. Every constant and formula used here came from the
anonymous template sheets (`NEW Temphate`, `Starter TPN`, `s tpn2/3`), and the
expected values baked into these scripts are the only thing that survives from
it — no patient-level data is present in either script.

## Backend deployment gate, 2026-11-03 — one harness added

Pp: "ต้องเหลือ 2 ตัวเท่านั้น ถ้าเกินให้หยุด" (`CHANGELOG.md` 2026-11-03; `REFERENCE.md` § Backend (GAS)).
**`verify-check-deployments.cjs`** feeds `tools/check-deployments.mjs` saved lists and a stand-in `clasp` on PATH,
and checks the failure that matters most, a pass it should not give: a third deployment stops, the wrong two stop,
a list it cannot read stops, a `clasp` that fails stops even if it printed a good list, and the output never holds
another deployment's whole ID. 27 checks, each seen to fail on a tool broken for it.

## The TPN room's page, 2026-11-05 — three harnesses and a fixture

`CHANGELOG.md` 2026-11-05; `openspec/changes/tpn-room-stickers`, PR B. **`verify-tpn-room-core-1105.cjs`** (Node, no
dependency): every reason an order cannot print, what changed after a print, and a reply from the real `gas-backend.gs`
through the same rules. **`verify-tpn-room-store-1105.cjs`** (Node, real WebCrypto, a fake folder): the silent open, a cleared
device key, a wrong passphrase, a copy on another PC, a changed byte in each part of the file, a failed write, two saves at
once, the purge, a lost passphrase. **`verify-tpn-room-page-1105.cjs`** (Playwright, SKIP without it; CI runs it): the whole
flow under the real CSP on `tools/dev-local.mjs`, with an origin-private folder for the picker. Every number on the sheet
is a `printJson` string, one A4 page, and the sentinel name reaches no request. `TPN_ROOM_PDF_OUT=<file>` keeps the sample sheet,
`TPN_ROOM_SHOT_DIR=<dir>` keeps screenshots. **`tpn-room-fixture.cjs`** makes a synthetic order's figures with the real
`stickerFigures`. `verify-build-shells.cjs` § 8 pins the two room shells.

## The lipid pump, 2026-11-06 — one harness added

Pp: "ถ้ากดที่ลิพิตโวลุ่มจะ rounding ให้ หน่วยเป็น ml/day" and "Pump rate ให้ปรับเป็นทศนิยม 1 ตำแหน่ง และแจ้ง infusion in กี่ hr"
(`CHANGELOG.md` 2026-11-06 (5); `CR-R-LIPID-WHOLE-ML`, `CR-R-PUMP-RATE`). **`verify-lipid-whole-ml-1106.cjs`** (jsdom; it
also runs against `compiled/`) taps the real box: 1,680 g on 2 g/kg/d goes 16.8 → 17 mL, the 20 % lipid box reads 2.02,
the pump 1 mL/hr for 23 h and 0.09 g/kg/h; 4 g/kg/d goes to 33 mL (3.93), not 34 (4.05); 400 g on 3.4 g/kg/d over 20 h
goes to 6 mL, not 7 (0.18 g/kg/h); under 0.5 mL nothing moves; the TPN pump's Rate box reads 8.4 for 200 mL with
"infusion 23.8 h". 25 checks. It fails on `ce06e16` (no box to tap; rates at 2 decimals).

## One list of checks, 2026-11-08 — one harness added

`verify-run-checks.cjs` (NF-32): `tools/run_checks.js` on made-up configs (the gate, one line per dimension and no
average, levels and phases, a bad config refused), the loop guard and skip rules of the hooks, CI's two compiled-pass
guards, Pp's gate in the real `tools/checks.json`, and that CI, both hooks and `AGENTS.md` call the runner. No npm
install. To run every harness as CI's sources pass does, set `NODE_PATH` as above and run
`node tools/run_checks.js --level ci --phase sources` (here it runs up to three harnesses at once: § A faster local
gate, 2026-12-18).

## "No TPN" on the ward list, 2026-11-08 — one harness added

`verify-no-tpn-ward-tag-1108.cjs`: the latest Submitted order decides by date, whatever the array order; a draft and a
discharged infant are not tagged; both the phone card and the desktop row show it. Needs the jsdom set above.

## "TPN ทั้งหอ", the ward's TPN page, 2026-11-15 — one harness added

`verify-ward-tpn-page-1115.cjs`: who is listed (Active only; latest order has TPN, or the last order with TPN is at
most 14 days old; a draft is not an order; one ward at a time), each care flag on both sides of every edge (AA < 2.5 on
DOL 2–7 with EN < 50, preterm below 37 weeks, by today's DOL; no lipid on DOL 2; GIR above 12 and below 2.5 (4 until 2026-11-18); PN still
ordered at NICE's 140 / 120 mL/kg/d; No TPN, with the AA and lipid flags as AA 0 below EN 50, Pp 2026-11-17), the day of PN,
AA, lipid and EN graded as printed and GIR as every screen grades it (float tails at every line), the Submit time (`orderSubmittedAt`, not a later I/O save),
and the page itself: rows flagged first then by bed, the chips in words, no QI figure, a tap or Enter opens the infant,
the ward switch, the phone cards, the rail item and the ward list's button. Mounts the real `data.js` and
`registry.jsx`; needs the jsdom set above. The PR lists the planted changes each rule was seen failing under.

## Old against new, 2026-11-08 — one harness added

`verify-calc-compare.cjs` (NF-42): `tools/calc-compare.cjs` on a version against itself; one planted change of each kind
the report must name (printed line, sticker, alert level, GIR colour, tile, other screen text, saved string, empty object);
`--intended`, a version number alone, orders that cannot be entered or submitted, git refs, and that the release template
and `REFERENCE.md` name the tool and its limits. Needs the jsdom set above; about three minutes.

## The Reference page and the last copies read data.js, 2026-11-10 — one harness added, one extended

`verify-one-source-reference-1110.cjs`: renders the real `<GuidelinesPanel>` (the Reference page) in jsdom after
planting other values in `ESPGHAN_TARGETS`, `TPN_TARGETS`, `KCMH_STOCK` and `VIT_D_MAX_IU_DAY`, and reads each
RangeRow by its own label, the fluid and electrolyte tables, the feeding steps and the 2022 column of the WHO tab;
then the real values read today's words and no figure on any tab ends in ".0". 70 of its 85 checks fail on `a360580`.
`verify-one-source-thresholds-1110.cjs` gains §7 (lipid "Infuse over" and `PUMP_MAX_HOURS`), §8 (the MEN caution's
MEF range) and §9 (`FULL_EN_ML_KG`: the banner, the P:E tile by its label cell and the alert, and P:E at exactly
the switch (120 mL/kg/d since 2026-11-18); a show-working check went with those panels, 2026-12-25); 9 of them fail on `a360580`. Both need
the jsdom set above.

## Limits written out read data.js, 2026-11-10 — one harness added

`verify-one-source-thresholds-1110.cjs`: plants other values for `TARGETS.girTarget`, `GIR_HARD_HI`,
`OSM_PERIPHERAL_MAX`, `NPE_IV_WARN_LO` (gone since 2026-12-18; § 3 now checks it stays gone), `DEX_PERIPHERAL_MAX_PCT`, `MAX_DEXTROSE_G_KG` and
`HEPARIN_USUAL_MAX_U_ML` in `window.NEOFEED_DATA` and reads the GIR meter and its line, the dextrose-ceiling alert,
the heparin hint and printed line, the printed route line, the quick calc's Copy, the NPE:AA alerts and the
"Central only!" flag; then the real values print the same words as before (GIR, route line, NPE:AA, heparin hint,
dextrose alert). 12 of its 23 checks fail on `e555695`. Needs the jsdom set above.

**`verify-sheet-backup-1115.cjs`** (208 assertions; no npm dependencies, through `gas-vm-sandbox.cjs`) — the
Sheet backup and the restore drill. Setup makes 14 books once; a backup equals the live book cell for cell and
holds the script lock for every tab; 14 nights rotate; a backup past 14 days has its tabs deleted and an erased
infant is in no backup after 14 nightly runs; a failed run or a failed drill leaves its slot listed as empty; an
audit row landing mid-copy fails nothing; every slot id is checked before any book is touched; a book that will
not open is skipped and reported; no id, sessionId or name in a log line, and no book id in a thrown message.
`node test/mutate-sheet-backup.cjs` (by hand, not in CI) breaks the backend block one small change at a time and
expects this harness to turn red each time. The sandbox's `copyTo` is a deep copy and its lock
has no clock, so Google's own copy and the lock's duration are proven only by the first drill on the real Sheet.

```
node test/verify-sheet-backup-1115.cjs
```

**`verify-mybm-push-1127.cjs`** (no npm dependencies, through `gas-vm-sandbox.cjs`) — the MyBreastmilk
push. Off unless `MYBM_PUSH_ENABLED` is exactly `true`; signature v2 with a key id and the receiver's URL; only
`NF-dddddd` sessionIds; more than 5 identity failures in one run held and named by link id; the audit row names the deliveryId and receipt; identity (DOB, admission date) before status, and a DOB NeoFeed
does not trust (`dobCredible`) is a mismatch; the current
order is not superseded, not a draft and not dated after today; a feed counts when volume × feeds > 0, the
Calculator's own `feed2Given` read from `calculator.jsx`; an NPO day written as 0 mL is no feed and no flag;
weights are NeoFeed's own `weightSeries` (chart and order weights), checked against the real one in `data.js` on what the
real ward sync (`getActivePatients`) sends for the same rows, and
fail closed on a future date or an impossible weight; a ward bed only; no sessionId, name or initials in
an envelope; a sessionId or linkId listed twice is skipped; the card's DOL comes from its date; one links call, one
read of each tab, chunks of 20, every request signed; a 401 stops the run; a network error is rethrown without the URL.
`node test/mutate-mybm-push.cjs` (by hand, not in CI) makes 79 small changes to the backend block and expects
this harness to turn red each time. The sandbox's `fetchAll` is a fake, so MyBM's real answers are proven by the
synthetic run on a test spreadsheet (`REFERENCE.md` § MyBreastmilk push).

```
node test/verify-mybm-push-1127.cjs
```

**`verify-fenton-birth-length-hc-1116.cjs`** (63 assertions; jsdom, the same dev-only dependencies as the
other Fenton harnesses): a DOL-1 length or head circumference is read as a size at birth. §1: the fixture
`fenton-official-birth-1116.json` is what fentongrowth.ca's Birth size evaluation returned. Its raw text
hashes to the SHA-256 taken in the page. 164 points, each a cell of a returned table. The 42-week rows and
the probes past 41 4/7 are named. §2: `FENTON_LENGTH_BIRTH_LMS` and `FENTON_HC_BIRTH_LMS` are the solver's
answer from 35.0. At 33–35 weeks the birth-size curve is the monitoring curve, and at 41 weeks it is not.
§3: on screen every DOL-1 knot and probe point at 33+0 to 41+4 reads within ±1 centile point. The same
35.9 cm head at 41+0 reads ~69th on DOL 1 and ~51st on DOL 15. §4: from 41+5 to 42+0 a DOL-1 point reads
the 41 4/7 row. §5: on DOL 1 the drawn 50th is the birth-size M; on DOL 15 it is the monitoring M. Against
`302dae6` it fails 8 checks.

```
node test/verify-fenton-birth-length-hc-1116.cjs
```

**`verify-fenton-length-hc-1116.cjs`** (57 assertions; jsdom, the same dev-only dependencies as the other
Fenton harnesses) — length and head circumference on Fenton's own growth-monitoring curve. §1: the fixture
`fenton-official-1116.json` is what fentongrowth.ca returned (two submissions of 75 made-up rows, 282 points,
12 cells it did not answer named). §2: `FENTON_LENGTH_GROWTH_LMS` and `FENTON_HC_GROWTH_LMS` are the
solver's answer on it (`tools/fenton-lms-solve.cjs`): L is 1, the knots read back within 0.001 z, the
held-out points within 0.02 z. §3: on screen all 234 knot points read within ±1 centile point of the
official percentile, and so do the 24 length and head points of `fenton-official-1017.json` (12 between
whole weeks, 8 on DOL 1), and a DOL-1 length at 34+0 (from 35.0 a DOL-1 point has its own curve). §4: before 24.0 (length) or 23.0 (head) there is no percentile and the chart says
where the reference starts. §5: each of the five drawn lines passes through its centile at every week.
§6: the old rows are gone. Against `e1d99cd` it fails 16 checks.

```
node test/verify-fenton-length-hc-1116.cjs
```

**`verify-growth-weekly-print-1116.cjs`** (99 assertions; jsdom, through `review-0917-boot.cjs`, one
child process per scenario) — the weekly length and head circumference (Monday since 2026-11-29, Sunday
before), and the growth charts on paper. `data`: the two Bangkok midnights, the two stores a measurement can be
in, who is asked, an infant with no DOL anchor. `monday`: a doctor
opens a patient and lands on the growth page with the banner; "ไว้ทีหลัง" goes to the log; opening again asks
again; one value keeps it asking; both end it. `picker`: the patient picker asks too, and the quick calc is
left alone. `tuesday`, `nurse`, `admin`: the log on a Tuesday, a nurse is asked, an admin is not. `print`: the
button calls `window.print`, the sheet is three pages, each with the patient block and one chart with no
control in it, and both shells carry each print rule. It cannot show the printed page.

```
node test/verify-growth-weekly-print-1116.cjs
```

**`verify-tpn-sticker-1116.cjs`** (45 assertions; jsdom, the real Calculator on saved orders) — the TPN unit's
answers of 2026-11-16 that move the bag. §1: `D.preparedVolFor` rounds delivered + dead space up to the next 10 mL
above the sum, every whole mL from 1 to 1200 keeping more than 30 and at most 40 mL over; no dead space is not
rounded. §2: the printed form's prepared volume, Factor, whole-mL D50W, amino acid and WFI, a one-decimal Ca
gluconate, and the "→" lines; §2b a bag with no dead space keeps D50W at one decimal; §2d a peripheral bag at
12.5 % rounds D50W down (17 mL, central 18), one above 12.5 % does not (19). §3: a bag over-full by 0.3 mL is
refused, not rounded to WFI 0. §4: `stickerFigures` Dead space is printed Prepared − printed Delivered. §5: the
unit's three PN lines ship. Against `fabe44a` it fails 24 checks; with the negative-WFI guard, the peripheral
round-down or the no-dead-space decimal removed from the calculator, the check for each fails.

```
node test/verify-tpn-sticker-1116.cjs
```

## CI in parallel shards, 2026-11-16 — one harness extended

CI no longer runs the ~285 harness steps one after another in one job (33.7 min on main run 43864098626).
`.github/workflows/test.yml` runs `pre` (with Center Point), three `sources` shards and three `compiled` shards
side by side, and the `harnesses` job, the one the branch rules require, is green only when all seven are.
Each shard calls `node tools/run_checks.js --level ci --phase <pass> --shard K/N`, with K and N taken from the
job's index and the matrix size. Every job computes the same split from the same tree, so the shares cover a
pass exactly once; `shard_seconds` in `tools/checks.json` only evens them out (longest step first, onto the
lightest share; a step it does not name counts 3 s). Refresh it from the `slowest:` line each shard prints.

`verify-calc-compare.cjs` now runs in the sources pass only. It clears `NODE_OPTIONS` for the trees it builds,
so the compiled loader never reached them and its compiled-pass run repeated the sources one (about 160 s).

`verify-run-checks.cjs` § 7 checks the shares on a made-up config: three cover every step once, none is empty, a
heavy step runs alone, a bad `--shard`, or one with no value, or a bad hint is refused, and the `slowest:` line
lists a fast hinted step but not a fast unhinted one. § 5 checks that every hint names a real step and that
calc-compare runs once.

§ 6 pins every line of `test.yml` that is not blank or a whole-line comment (Pp, 2026-11-16, after four reviews
each found a way to write YAML that a pattern missed). **The pin is the guard.** A whole-line comment may change
or move freely; any other edit to the workflow changes the pinned list in the same commit, where a reviewer sees
it. The pin reads lines as LF splits them, so § 6 also refuses any other line break (a lone CR, U+0085, U+2028,
U+2029): YAML breaks a line there, and `# note<CR>if: false` would be a comment to the pin and a skipped step to
GitHub.

The checks after the pin are a second layer. They say why the lines that matter are what they are and catch the
plain mistakes, but they read text, not YAML, so an escaped or quoted key, a ` #` inside quotes or a commented
job key can get past them (never past the pin). They check: the `harnesses` job (it waits for every job, runs
after a failure or a cancel, and is green only when each one passed); each runner step's `run:` line, with a
blank line after it, under a job key `pre`, `sources` or `compiled` (each shard's share comes from the job's
index); four lines naming the runner and no more; one `if:`, the gate's `always()`; no `shell:`, `defaults:` or
`continue-on-error`; and the `concurrency` block with its `cancel-in-progress: true`. No npm install.

To change the workflow, edit `test.yml` and run `node test/verify-run-checks.cjs`. The pin's failure names the
first differing line by index (`firstDiff`), with what the file has (`got`) and what the list has (`want`): edit
`LIVE` in § 6 until they agree, or regenerate it from the file's non-blank, non-comment lines. A change to a
runner line, the `harnesses` job or the `concurrency` block also changes `want`, `GATE` or the concurrency lines
in the checks after the pin.

To run one shard here as CI does (the jsdom set above, through `NODE_PATH` in a worktree):

```bash
node tools/run_checks.js --level ci --phase sources --shard 2/3
```

## "ต้อง Submit ใหม่" and Active's green, 2026-11-17 — one harness added, one fixture stamped

`verify-resubmit-tag-1117.cjs`: which order tags an infant (today's or tomorrow's Submitted order that would print,
saved under another `CONSTANTS_VERSION`; not yesterday's, a draft, or a No TPN order with nothing to print), the
tag on the desktop row and the phone card in both wards, the Print order list's held row (a tap prints nothing, the
Calculator says why, Print ทั้งหมด leaves it out) and the status chip's own green in both shells. Drives the real
`<App/>` through `review-0917-boot.cjs`; needs the jsdom set above.

`verify-registry-logged-today.cjs` counts every `.log-badge`, so its rows now carry this release's
`constantsVersion`: an unstamped row is one the Print gate holds, and the ward list tags it. The same goes for
`verify-phone-sweep.cjs`, whose print list needs one order that prints: unstamped, Print ทั้งหมด had nothing to
tick and "เลือกทั้งหมด" was missing on every device.

## QI submit times, 2026-11-18 — one harness added

`verify-qi-submit-times-1118.cjs`: the `QI_SubmitTimes` tab. One day for the unit and each ward (first, last and
median Submit, the 14:00 cut-off, drafts, "other" outside ALL; an erased infant, an EN order and a superseded row
left out; an empty day still has its rows); a revision; a nurse's I/O-only revision through the real backend, read
at the doctor's Submit, the same time the TPN room's page reads; a Submit after midnight and at exactly midnight;
the ward at the moment of Submit from `bedHistory`; `no_time` and the cut-off by the minute shown; the tab written
and rewritten whole, plain-text times, no patient field, yesterday as the last day; out of `doPost`'s reach, and a
schema fault throws; a sticker-only revision read as the TPN room reads it (the run reads AM), and a grid grown past
1000 rows. No npm dependencies. Red against `main`'s backend (`NEOFEED_GAS_SRC`); 18 planted rule changes each turn it
red.

## Pp's ward requests, 2026-12-04 — one harness added, one fixture re-recorded

`verify-ward-requests-1204.cjs` (40 assertions; the jsdom set). § 1: a low GIR is not flagged while the saved order's
counted feed is more than half its prescribed fluid (`D.girLowExemptByFeeds`): exactly half, a MEN feed and a row with
no fluid still flag, and a GIR above 12 stays critical, on TPN ทั้งหอ (`D.wardTpnRow`) and the Alerts page
(`computeAlerts`). § 2: TPN ทั้งหอ says "flag", not "ธง". § 3: on the admin page every census number and top tile is a
button; a tap lists the infants behind it under the census (Critical and Caution with their findings), a tap on a row
opens the infant, a second tap or ปิด closes it, and before a tap the page names no infant. Red against `2bfe040`
(10 of 11).

`newborn-unmoved-wards.json` is recorded again from this change's tree: its three TPN ทั้งหอ pages say "flag" and carry
the legend's new clause, and nothing else moved. The census reading leaves out `who`, the lists behind each count,
which § 3 above pins.

## A faster local gate, 2026-12-18 — one harness added, two extended

On Pp's PC (8 cores, 15 GB) `node tools/run_checks.js --level ci --phase sources` took 38 to 47 minutes, one harness
after another. The steps are the same now; three things make them cheaper. Nothing is dropped, no assertion changes and
every dimension still blocks.

- **`--jobs`.** In a phase marked `"parallel": true` in `tools/checks.json` (the sources and compiled passes only) the
  runner starts up to N steps at once, the longest by `shard_seconds` first, and prints each step's output whole under
  its name when it ends. The report is filled in plan order, so it reads the same as one at a time. `pre` and
  `center-point` stay in order (the fresh build first; Center Point installs before it builds). The default outside
  GitHub at `--level ci` is `auto`: one job per 4 threads, per 5 GB of RAM and per 1.5 GB free at the start, at most 3
  and not under 2 for free memory alone (three at once took this PC to 2 MB of free RAM, two at once passed with
  almost none free; a job peaks near 600 MB). On GitHub and at the hooks it is 1, so CI runs as before. `--jobs 1`
  gives the old order back. CI's shards already show the steps do not depend on each other's order.
  `verify-dev-local.cjs` #4 counted every `neofeed-dev-*` folder in the shared temp folder, which another harness
  starting dev-local beside it would upset; it now points the temp folder at one of its own and keeps the same count.
- **A Babel cache in the sources pass** (`test/babel-cache.cjs`, loaded through the pass's `NODE_OPTIONS`). About 250
  of a run's 380 processes transform the same six `.jsx` files, 2.3 s each here; a warm cache answers in 0.1 s. The
  key is a SHA-256 of the exact text, the file name, every installed `@babel` package's version and the hash of
  `node_modules/.package-lock.json`, so a patched copy, a slice or a reinstall is transformed afresh. Only the option
  shape every harness uses is kept; anything else goes to Babel. Each entry carries its code's hash and is used only if
  it still matches. The compiled pass does not load it, and on GitHub it does nothing unless
  `NEOFEED_BABEL_CACHE_DIR` names a folder, so CI's sources pass runs as before.
- **calc-compare's two snapshots run side by side** (`tools/calc-compare.cjs`): the same base and head snapshots, the
  same comparison, and a failure still names base first. It shortens a release's comparison too.

`verify-babel-cache.cjs` (33 assertions; `@babel/core` and `@babel/preset-react`; its own check, `babel-cache`, in the
sources pass only, since its children set their own `NODE_OPTIONS` and the compiled loader would swap nothing): cold,
warm and uncached code are
byte for byte the same for all seven `.jsx` files; a patched copy, a slice and the same text under another name each
get their own entry; three other option shapes are passed to Babel and write nothing; an entry whose body no longer
matches its hash, or cut short, is not served and is rewritten; the key names every `@babel` version and the lock
file's hash; only the sources pass loads it; on GitHub with no folder named it is off. `verify-run-checks.cjs` § 8
runs five made-up steps with `--jobs 3` (side by side, never more than three, each output whole), the same report as
`--jobs 1` with and without failures, failures listed in plan order when a later step fails first, a phase not marked
parallel in order, one at a time on GitHub and at the hooks, `--jobs auto` at most three, and a bad `--jobs` or
`parallel` refused; § 5 pins which phases may run in parallel.

To see the old timing, run with `--jobs 1`. The cache lives in the system temp folder
(`neofeed-babel-cache-v1`); deleting it only makes the next run slower.

## Amber alert lines removed, 2026-12-18 — no harness added, 17 changed

Pp's decision of 2026-12-18: an amber alert that asks for no action and leaves no trace is removed. The Calculator's
"off target" lines (the tile still turns amber), the K⁺ concentration, lipid-rate, vitamin D, Ca–phosphate and NPE:AA
cautions are gone; Amino acid not ordered, MEN above trophic volume, No TPN feeds well below the plan and Heparin
above 1 U/mL are red with a reason. The harnesses that read those lines now read the tile, or the line's absence, or
expect the red line and give a reason:
`verify-calc-oracle`, `verify-calc-sum` (§ 4), `verify-center-point-entry`, `verify-incident-gaps-1021`,
`verify-no-tpn-1101` (plan 110), `verify-one-source-thresholds-1110` (§ 3, P:E tile), `verify-print-all-1028`
(feeds 15 × 8), `verify-print-one-page-1102` (26 red pushes; the fit list holds 15 titles: Amino acid not ordered, MEN and Heparin join it, No TPN feeds well below the plan stays out as a No TPN order has no bag, and one title stands for Ca:P with no P and the two Glycophos unit lines, which one order cannot raise together), `verify-review-0917-calc`,
`verify-revise-phone-1103` and `verify-sticker-figures-1030` (feeds 26 × 8), `verify-safety-fixes-0923`,
`verify-safety-review`, `verify-tpn-answers-1027`, `verify-tpn-meeting-0928`, `verify-tpn-team-0922`,
`verify-ward-requests-0918`. Where a No TPN order's feeds were more than 20 mL/kg/d under the plan, the harness moved
the feeds or the plan rather than give a reason, so its own subject stays what it tests. `verify-clinical-rules`
runs the new cases from the skill.

## A weight between two curves, read on z, 2026-12-24 — one harness added, one changed

**`verify-fenton-weight-centile-z-1224.cjs`** (169 checks; jsdom, the same dev-only dependencies as the other
Fenton harnesses) mounts the real `FentonChart`. §1 takes the app's own `FENTON_WEIGHT` rows at three ages a
sex and on DOL 1, puts a weight 0, ¼, ½ and ¾ of the way between each pair of curves, and expects
100·Φ(z) for a straight line in z. §2 reads the 40 weight points of `fenton-official-1017.json` that take
this path and holds each within ±2 points of fentongrowth.ca (`verify-fenton-official-1017.cjs` keeps ±5).

```
node test/verify-fenton-weight-centile-z-1224.cjs
```

**`verify-fenton-half-week-1017.cjs`** §5 expects "~14th" for 740 g at 26+0, and §6 places each ordinal
weight at the z of its centile, since that is how the app now reads between curves.

## The growth chart and the day's weight, 2026-12-24 — two harnesses added

Both use jsdom and the same dev-only dependencies as the other screen harnesses, on made-up infants.

**`verify-fenton-readable-1224.cjs`** — the chart's line, dots, label, axes and centile curves, on screen and on the
printed growth sheet.

**`verify-weight-rules-1224.cjs`** — growth velocity with weekly weights, a flat week and 20 g/day from 2,000 g; the
rows carried on unchanged milk and where they stop; the draft waiting for its weight; and `_validateLogEntry` in
`gas-backend.gs`, which takes weight 0 for a draft only.

```
node test/verify-fenton-readable-1224.cjs
node test/verify-weight-rules-1224.cjs
```

## The growth chart past the Fenton rows, 2026-12-26 — two harnesses added

**`verify-who-growth-1226.cjs`** (jsdom, the same dev-only dependencies) with **`who-growth-standards-2006.json`**: the WHO
Child Growth Standards' daily L, M and S for weight, length and head circumference, days 0–182, both sexes, copied from WHO's
R package `anthro` (the file names its commit). It holds `WHO_*_LMS` in `data.js` to those rows, the straight line between
rows to within 0.015 z of them, the chart under 42 weeks as it was, from 42 to 50 weeks Fenton alone on a longer axis, and past
50 weeks the WHO curves as their own piece, each reading equal to the daily table's centile and marked "WHO", and the count of
measurements past PMA 66. An infant born at term is WHO alone from birth, on an axis of age since birth, with the DOL-1 point
still read on Fenton.

**`verify-fenton-to-50-1227.cjs`** with **`fenton-official-1227.json`**: Fenton's calculator's z-scores for made-up weights,
lengths and head circumferences at 42 1/2 to 50 weeks (one round, 2026-12-27, approved by Pp). It holds the rows past 42 in
`FENTON_*_GROWTH_LMS` to the solver's answer on that fixture, every knot and every held-out point to the official z, the
chart's reading of each held-out point to the official centile, and the fact the chart's note rests on: Fenton's median at
50.0 is WHO's at 9.5 weeks of age. Three older Fenton harnesses now read only the rows of their own fixtures (to 42).

```
node test/verify-fenton-to-50-1227.cjs
node test/verify-who-growth-1226.cjs
```

## QI weekly totals, 2026-12-24 — one harness added

`verify-qi-weekly-totals-1224.cjs`: the `QI_WeeklyTotals` tab. One week for the whole unit, equal to
`QI_SubmitTimes`' `ALL` rows added up; a row from fewer than 5 infants hidden with no number, an empty week too; a
count from 1 to 4 infants, or leaving 1 to 4 behind it, blank and 0 shown; admission-day orders outside `late`, and
`late_of` blank when it or the orders outside it come from 1 to 4 infants, and `late` blank when `orders` less
`late` does (Vera's two cases); an erased infant, a draft, an EN order, a
superseded row, "other" and an unknown infant left out; a week not yet settled has no row; four weeks of energy and
protein by day of life, with no infant count on a block row; the tab written once per finished period and unchanged after an erasure and a late order;
no patient field; out of `doPost`'s reach, and a schema fault or a foreign header throws before anything is written.
No npm dependencies. Red against `main`'s backend (`NEOFEED_GAS_SRC`); 22 planted rule changes each turn it red.

## The shared boot and midnight, 2026-12-25 — one harness added

`verify-boot-midnight-1225.cjs` loads `review-0917-boot.cjs` in a child process whose clock starts at a chosen Bangkok
time, and checks that the boot's `TODAY` is still the live day 1.5 s later: at midday, 1 s and 4 minutes before midnight,
1 s before the growth day, and late on the growth day. No npm dependencies. Sources pass only, as it mounts no `.jsx`.
Four of its five cases are red on the old boot.

## Current weight corrected on a submitted order, 2026-12-27 — one harness added

`verify-weight-same-order-1227.cjs`: a doctor's Submit that corrects Current weight and leaves the TPN calc. weight the
one the order was dosed on keeps the order's ฉบับ, its author and its Submit time (Pp, 2026-12-27). §5 and §6 are the log
page's correction with no Submit: the backend's `correctCurrentWeight` (one number, the stored order written with it, the
dosed weight kept up to 20 % from the automatic one, and everyone and everything it refuses) and the real `<DailyLog>`'s
button and dialog. The real
`<Calculator>` in jsdom: the save-panel line, what is sent, and each case that stays a new version (a re-dosed bag, a dose
changed beside it, a red line the stored reason does not name or names and no longer shows, the weight line whose gap
grew under the same title, other constants, a row with
no recorded dosing weight, a nurse account). Then the same saves against the real `gas-backend.gs`: the stored order
written back with the new weight, the TPN room reading the same order, ten modified-client payloads never stored as the
same order, a weight under a dosed weight that is not the birth weight, and a weight-only revision from before the rule
still read as a signed version; a DOL that moved since Submit, and the panel's line when the server stores another number
than the save was sent as. Last, on a Monday it moves to: a length-and-HC reason given and not stored is a new version. Needs the jsdom, Babel and
React dev dependencies. Red on `main` (`8c18f1e`).
Since 2026-12-30 typing Current weight leaves the TPN calc. weight on the order's own, so the re-dosed cases here type both.

## The milk tick and the weight-only notice, 2026-12-27 — one harness added, 14 changed

`verify-milk-check-1227.cjs` (94 checks). `calculator` mounts the real `<Calculator>`: a feeds-only order saved one day, the
next day's order opened from it with only Step 1 and Step 2 open, yesterday's feeds in it, Submit disabled for the milk alone,
a draft that carries `CR-NO-TPN-MILK-CHECK`, the red line's button back to the tick, a new weight, a changed feed and a restored draft taking the tick off, a Submitted TPN order revised to No TPN, and who
is not asked (a bag, a Submitted order revised, a nurse account, the quick calc, Center Point). The other scenarios boot the
whole app on `review-0917-boot.cjs`: the notice after a weight is saved on the Growth page (today, a draft, yesterday under the
ward's lock, a nurse), none for a weight the server refused or where no order is owed, and the nurses' I/O toast. Red on `main` (15 fail).
`verify-clinical-rules.cjs` ticks "เช็กนมแล้ว" for a feeds-only case unless the case names it. Thirteen harnesses that submit a
feeds-only order tick it after "No TPN": `verify-calc-oracle`, `verify-calc-sum`, `verify-incident-gaps-1021`,
`verify-no-tpn-1101`, `verify-required-log-fields`, `verify-review-0917-calc`, `-drafts` and `-sync`,
`verify-revise-phone-1103`, `verify-sticker-figures-1030`, `verify-tpn-answers-1027`, `verify-tpn-calc-weight` and
`verify-ward-requests-0918`. No expectation in them changed.

## A scenario's last lines, 2026-12-30 — one harness added

`verify-scenario-tally-1230.cjs` (10 checks) runs small planted harnesses through `review-0917-boot.cjs`'s `runScenarios`
and reads none of their output for 1.5 s, so the pipe fills. All 600 lines, the tally and the summary must arrive; a scenario that calls
`process.exit(0)` early, waits for ever with nothing left to run, or throws must still turn the harness red; and
`compiled-loader.cjs`'s exit line must arrive on a full pipe. No npm dependencies. Sources pass only, as it mounts no
`.jsx`. Five checks are red on the old boot and loader (Linux; a pipe write waits on Windows). In a harness that prints and then exits, put
`process.exit` in the callback of the last `process.stdout.write`, never on the line after a `console.log`, when another process
reads its output.
