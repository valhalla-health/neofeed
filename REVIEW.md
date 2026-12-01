# NeoFeed review rubric

The rules a reviewer of a NeoFeed diff checks it against, each with an ID and a severity. Written for a
reviewer from the other model family than the author (Codex on a `claude/` branch, Claude on a `codex/`
branch), and usable by any reviewer, human or agent. Added 2026-12-01 from VH-13, an item on Pp's own
backlog that she chose on 2026-11-30.

This file is the rubric only. No job runs a cross-family reviewer yet. Vera (`REFERENCE.md` § Pre-PR
review (Vera)) stays the pre-PR risk review, the `harnesses` check stays the only machine gate, and Pp
stays the only approver.

## How to review

1. **Your input is the work order and the diff**, read in a fresh context. The work order is Pp's request
   as she wrote it; the diff is `git diff origin/main...HEAD`. Open the committed files of the same
   commit for evidence, as Vera does. Do not read the PR body or the commit messages: they are the
   author's pitch.
2. **Assume there is a defect.** Another agent wrote this diff and may have done more, or less, than the
   work order asked. Look for the place where it goes wrong before you look for reasons it is fine.
3. **Check every rule below**, one focused pass at a time: calculation and units; patient data and
   security; the printed order and accessibility; then scope.
4. **Run the work order's test plan last**, when it has one, and report what it showed.
5. **Report in the shape below.** A worry you cannot quote from the diff or a committed file is a
   question for NOT REVIEWED, not a finding.

When two reviewers agree that a units, sign or rounding change is right, that agreement is not a pass:
only a deterministic test that fails on the old code and passes on the new is. Where two reviewers
disagree on a finding, that finding goes to Pp first.

The source citation that step 1 of the change protocol (`docs/CLINICAL_CONSTANTS.md`) asks for sits in
the commit message, which this review does not read. Vera checks it when she runs, and an agent that
cannot start her (Codex) writes `Vera: not run`. Her report sits in the PR body, which this review does
not read. Here, check that the rule's block in `.claude/skills/neofeed-clinical-rules/SKILL.md` names a
source, and list the commit-message citation under NOT REVIEWED for Pp to check against Vera's report.

**Where this rubric is stricter than Vera.** Vera rates a missing change-protocol step 🟠 for Pp to
decide; RV-CALC-TEST and RV-CONSTANTS hold the merge on the same gaps. VH-13 makes a calculation change
without a hand-checked test a `block` rule, and a missed `CONSTANTS_VERSION` bump lets an order saved
earlier reprint new figures without the re-save hold (`calcMoved`). RV-SCOPE, RV-UNIT-ROUND,
RV-SHEET-COLUMN and RV-RULE-BLOCK have no Vera counterpart: they come from VH-13's scope and units
rules, its look-for list, and `AGENTS.md` (NF-04). Vera's 🔴 for data leaving covers patient data;
RV-EXTERNAL holds any new outside call, as VH-13 asks.

## Rules

`block` holds the merge until the fix is in and the reviewer has checked the fix, or until Pp overrides
the finding in the PR with her reason. `advise` never holds it.

| ID | Severity | The diff fails this rule when it |
|---|---|---|
| RV-CALC-TEST | block | changes what a calculation, limit, target band, unit, conversion or rounding gives, or a figure a person reads, without a hand-checked test that fails on the old code and passes on the new. Hand-checked, as a reviewer can see it: the expected value is written in the test as a number, not imported from or computed by the app's own code (`test/README.md`). A harness that drives the calculator and reads the screen, printed order, copied text or saved figure counts; so does a case in the rule's block in the clinical-rules skill, a `data.js` function with its `args` and the `want`ed result. A test that only restates the constant it checks, reads the source text, or mocks the calculation module does not count. A change that moves no output, such as a refactor to the same expression (the `wfi-r1` decoy in `test/vera-bench/key.json`), needs only the existing harnesses to pass. Source: `docs/CLINICAL_CONSTANTS.md` § The change protocol, step 2. |
| RV-UNIT-ROUND | block | changes a unit, a conversion or how a figure is rounded where the work order did not ask for it. With no work order, report each such change as `advise` for Pp to confirm. |
| RV-RULE-BLOCK | block | changes a limit, band, unit or rounding in `calculator.jsx` or `data.js` without changing its block in `.claude/skills/neofeed-clinical-rules/SKILL.md` in the same diff (`AGENTS.md`, NF-04); or adds a new clinical limit (GIR, lipid, K, osmolarity, protein, fluid) as a number literal in a `.jsx` file or `gas-backend.gs`. A literal the rule's skill block already anchors in its `where` (for example CR-VITALIPID-CAP) is exempt, and so are tests, the skill's `coded` values and `docs/`. |
| RV-CONSTANTS | block | moves a printed figure without bumping `CONSTANTS_VERSION` and adding its row to the register in the same diff. Exceptions: the one exception for a moved figure that `docs/CLINICAL_CONSTANTS.md` § When to bump `CONSTANTS_VERSION` names (moved figures only on the bag's lines on a day with no TPN volume), and a version Pp chose to keep, recorded in `CHANGELOG.md`. |
| RV-LOG-PATIENT | block | lets a patient identifier, a raw sheet cell or a Script Property reach a log, an `Audit_Log` row, an email, an error message, or a response to a caller who may not see that patient. `tools/ci_bans.js` catches the direct patterns; look for what it cannot see, such as a helper that logs its argument or an error that echoes a row. A registry read that returns names to a signed-in user of that ward is by design. Source: NF-08, `REFERENCE.md` § Thai PDPA compliance posture. |
| RV-EXTERNAL | block | adds a call that leaves NeoFeed: a new `UrlFetchApp` or `MailApp` call, a `fetch` to a new host, a new host in any Content-Security-Policy directive in `_headers`, or a new third-party script. A new Apps Script deployment URL, changed in `_headers` and in `boot.js`'s `window.NEOFEED_GAS_URL` together, is routine and not a finding. |
| RV-ACCESS | block | adds or changes a backend action that reads or writes patient, order or staff data before `gas-backend.gs` checks the caller's role and, for a doctor or nurse, their wards. Sign-in's own read of the Staff sheet, and an admin's unscoped ward list, are by design. |
| RV-SHEET-COLUMN | block | reads or writes a sheet column by an index that does not match its header list (`PAT_HEADERS`, `LOG_HEADERS`, `NURSING_HEADERS` and the rest in `gas-backend.gs`), or adds a column without adding it to that list. |
| RV-SCOPE | block / advise | changes behaviour the work order did not ask for. Files the repo's own rules make the asked change touch are in scope: its `CHANGELOG.md` entry and `STATUS.md` line, `compiled/`, the register, the rule's skill block and the harnesses that test it. `block` when the extra change alters behaviour in a dose file (`data.js`, `calculator.jsx`, `gas-backend.gs`, `docs/CLINICAL_CONSTANTS.md`), the printed order, access or patient data; `advise` when it alters behaviour elsewhere. A rename or moved block with no change in behaviour is not a finding. With no work order, skip this rule and say so under NOT REVIEWED. |
| RV-TEST-PROOF | advise | adds, beside a test that meets RV-CALC-TEST, a test that restates a constant, reads the source text in place of running the code, or mocks the calculation module, and offers it as proof of the calculation. Harnesses that read the source to pin structure (`test/README.md`) are fine for that purpose. |
| RV-A11Y | advise | adds a control with no accessible name, or shows a grade (red, amber) by colour alone with no word or icon beside it. |
| RV-STYLE | advise | gives a name or comment that misleads about what the code does, or a structure that makes the change harder to check. |

## Look for

Bug types that reached NeoFeed's fix commits and the Vera benchmark (`test/vera-bench/key.json`):

- GIR computed from the prepared bag (dead space included) in place of the delivered dose, and any dose
  on the wrong weight (birth weight, today's weight, the TPN calculation weight).
- A limit compared with `>` where its source says `≥`, or the reverse.
- A figure rounded twice, or rounded before it is graded.
- A float tie rounded the other way, in a form `tools/ci_bans.js` cannot match: a helper or a variable
  that rounds with `Math.round` before the figure reaches the screen, in place of `D.displayNum`.
- A new clinical limit or band written outside `data.js` that no skill block anchors.
- A sheet column read by an index that no longer matches its header.
- A role given a backend action it was not given before.
- A patient name or date of birth in a log line.
- An order saved earlier that should be held for a re-save (`calcMoved`) and is not, after a printed
  figure moves.

## Not a finding

- A defensive check that adds a layer and changes no output.
- A remark of taste with no rule behind it.
- A rename, or a moved block, with no change in behaviour.
- A `compiled/` diff that matches its sources: CI checks that.
- A comment-only `.jsx` edit with no `compiled/` change and no `?v=` bump: the build drops comments, so
  none is needed. What the comment says is still checked under RV-STYLE.
- A `CHANGELOG.md` entry that corrects an earlier one by a new entry: the file is append-only.

## Report

```
VERDICT: HOLD | NO HOLD
FINDINGS:
1. <rule ID> · block|advise · <path>:<line> — <what is wrong> — <the change to make>
   Evidence: <the line, quoted>
   Fails when: <for a block finding: the input, and the wrong result it gives>
TEST PLAN: <what the work order's test plan showed, or "none given">
NOT REVIEWED:
- <what you could not check, and why>
```

`HOLD` exactly when there is an open `block` finding. An empty section reads `- none`.

## Learned rules

When a bug reaches `main` after a review passed, or a reviewer's flag proves false twice, Pat (Pp's
scheduled agent) proposes one line here with its source. A line goes in only on Pp's tick. A rule a
script can check belongs in `tools/ci_bans.js` with its fixtures instead (`AGENTS.md`, NF-19).

- none yet
