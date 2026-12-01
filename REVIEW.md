# NeoFeed review rubric

The rules a reviewer of a NeoFeed diff checks it against, each with an ID and a severity. Written for a
reviewer from the other model family than the author (Codex on a `claude/` branch, Claude on a `codex/`
branch), and usable by any reviewer, human or agent. Added 2026-12-01 (VH-13, Pp's apply list of
2026-11-30).

This file is the rubric only. No job runs a cross-family reviewer yet. Vera (`REFERENCE.md` § Pre-PR
review (Vera)) stays the pre-PR risk review, the `harnesses` check stays the only machine gate, and Pp
stays the only approver.

## How to review

1. **Read only the work order and the diff**, in a fresh context. The work order is Pp's request as she
   wrote it; the diff is `git diff origin/main...HEAD`. Do not read the PR body or the commit messages:
   they are the author's pitch.
2. **Assume there is a defect.** Another agent wrote this diff and may have done more, or less, than the
   work order asked. Look for the place where it goes wrong before you look for reasons it is fine.
3. **Check every rule below**, one focused pass at a time: calculation and units, patient data and
   security, the printed order and accessibility, then scope. Use the committed files for evidence.
4. **Run the work order's test plan last**, when it has one, and report what it showed.
5. **Report in the shape below.** A finding you cannot quote from the diff or a committed file is a
   question, not a finding.

When two reviewers agree that a units, sign or rounding change is right, that agreement is not a pass:
only a deterministic test that fails on the old code and passes on the new is. Where two reviewers
disagree on a finding, that finding goes to Pp first.

## Rules

`block` holds the merge until it is fixed or Pp overrides it in the PR with her reason. `advise` never
holds it.

| ID | Severity | The diff fails this rule when it |
|---|---|---|
| RV-CALC-TEST | block | changes a calculation, limit, target band, unit, conversion, rounding or printed figure without a test that fails on the old code and passes on the new. The test drives the calculator and reads what a person sees (the screen, the printed order, the copied text or the saved figure); a test that only restates the constant it checks, or reads the source text, does not count here. Source: `docs/CLINICAL_CONSTANTS.md` § The change protocol, step 2. |
| RV-UNIT-ROUND | block | changes a unit, a conversion or how a figure is rounded where the work order did not ask for it. |
| RV-RULE-BLOCK | block | changes a limit, band, unit or rounding in `calculator.jsx` or `data.js` without changing its block in `.claude/skills/neofeed-clinical-rules/SKILL.md` in the same commit, or puts a clinical limit (GIR, lipid, K, osmolarity, protein, fluid) as a number literal outside `data.js`. Source: `AGENTS.md`, NF-04. |
| RV-CONSTANTS | block | moves a printed figure without bumping `CONSTANTS_VERSION` and adding its row to `docs/CLINICAL_CONSTANTS.md` in the same change. Source: that file's version history. |
| RV-LOG-PATIENT | block | lets a patient identifier, a raw sheet cell or a Script Property reach a log, an `Audit_Log` row, an email, an error message or a client response. `tools/ci_bans.js` catches the direct patterns; look for what it cannot see, such as a helper that logs its argument or an error that echoes a row. Source: NF-08, `REFERENCE.md` § Thai PDPA compliance posture. |
| RV-EXTERNAL | block | adds a call that leaves NeoFeed: a new `UrlFetchApp` or `MailApp` call, a `fetch` to a new host, a change to `connect-src` or `script-src` in `_headers`, or a new third-party script. |
| RV-ACCESS | block | adds or changes a backend action that reads or writes a sheet before `gas-backend.gs` checks the caller's role and wards on the server. |
| RV-SHEET-COLUMN | block | reads or writes a sheet column by an index that does not match its header list (`PAT_HEADERS`, `LOG_HEADERS`, `NURSING_HEADERS` and the rest in `gas-backend.gs`), or adds a column without adding it to that list. |
| RV-SCOPE | block / advise | changes files or behaviour the work order did not ask for. `block` when the extra change touches a dose file (`data.js`, `calculator.jsx`, `gas-backend.gs`, `docs/CLINICAL_CONSTANTS.md`), the printed order, access or patient data; `advise` otherwise. |
| RV-TEST-PROOF | advise | offers as proof of a calculation change a test that restates a constant, reads the source text in place of running the code, or mocks the calculation module. Harnesses that read the source to pin structure (`test/README.md`) are fine for that purpose. |
| RV-STYLE | advise | names, comments or structure could be clearer. |

## Look for

Bug types that reached NeoFeed's fix commits and the Vera benchmark (`test/vera-bench/`):

- A dose computed on the wrong weight basis (birth weight, today's weight, the TPN calculation weight).
- A limit compared with `>` where its source says `≥`, or the reverse.
- A figure rounded twice, or rounded before it is graded.
- A float tie rounded the other way: `toFixed(0)` or `Math.round` on a figure a person reads, in place
  of `D.displayNum`.
- A clinical limit or band written outside `data.js`.
- A sheet column read by an index that no longer matches its header.
- A role given a backend action it was not given before.
- A patient name or date of birth in a log line.
- A `//` line between two JSX children, which React prints as text.
- A saved order that should be held for a re-save (`calcMoved`) and is not, after a printed figure moves.

## Not a finding

- A defensive check that adds a layer and changes no output.
- A style remark, a rename, or a moved block with no change in behaviour.
- A `compiled/` diff that matches its sources: CI checks that.
- A comment-only `.jsx` edit that moves no `compiled/` file and no `?v=` token: the build drops comments.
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

When a bug reaches `main` after a review passed, or a reviewer's flag proves false twice, Pat proposes
one line here with its source. A line goes in only on Pp's tick. A rule a reviewer raises twice that a
script can check moves into `tools/ci_bans.js` with its fixtures instead (`AGENTS.md`, NF-19).

- none yet
