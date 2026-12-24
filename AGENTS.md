# NeoFeed

Feeding and TPN calculator for a NICU ward: React `.jsx` sources built into a committed `compiled/`,
served by Cloudflare Workers and GitHub Pages from `release`, with a Google Apps Script backend.
It prints pharmacy orders, so the tests and the release gate are strict on purpose.

Read before you act:

- **Opening or updating a PR** that touches a dose file, the printed order, auth or patient data:
  `REFERENCE.md` § Pre-PR review (Vera). Run her before the PR and paste her report into it.
- **Reviewing a diff another agent wrote**: `REVIEW.md`, the rules a reviewer checks, each with an ID
  and a severity (`block` or `advise`), what to look for and what is not a finding (VH-13).
- **Touching calculation code** (a limit, target band, unit, conversion or rounding in `calculator.jsx`
  or `data.js`, or a figure on the printed order): load the `neofeed-clinical-rules` skill first. It is
  Pp's list of every rule as coded, with its ID, source and cases; change a rule's block in the same
  commit as its code, and `test/verify-clinical-rules.cjs` runs the cases (NF-04).
- **Checking whether a cited guideline or label has been revised**, or auditing the coded rules against
  their sources, also before a rule set is added or changed: the `neofeed-guideline-watch` skill. It
  audits the code the ward is running, reports differences as questions for Pp and changes no dose file.
- **Changing a calculation**: keep `test/verify-calc-sum.cjs` passing. A PR that adds or changes a
  figure adds it to that harness's on-screen check in the same PR (NF-17).
- **One piece of work, one PR** (Pp's PR rule: 2026-09-18 for deploys, 2026-10-28 for any record). A PR
  carries one piece of work and everything that records it: its `CHANGELOG.md` entry, its own `STATUS.md`
  line and its review fixes. Never open a PR that only records another PR (its merge, a release, a tag
  or a `verify-release` result): say it in a comment on that PR, and `STATUS.md` catches up in the next
  PR on the repo, beside that PR's own work. Pp approves one merge per piece of work, not two (#62, #68,
  #72, #193).
- **Merging, releasing or deploying** anything: `REFERENCE.md` § Deploying, and rolling back.
  Merging into `main` deploys nothing; `release` deploys. An agent merges into `release`, or runs a
  backend `clasp deploy`, only on Praew's explicit go-ahead. A release PR starts from
  `.github/PULL_REQUEST_TEMPLATE/release.md`: a release that changes a calculation records its
  before-and-after numbers from dev local there, and every one names its rollback target (NF-05).
- **Editing a `.jsx` file**: `REFERENCE.md` § The frontend build (rebuild, commit `compiled/` with it).
- **Keep what outsiders need not read off GitHub** (Pp, 2026-12-03): this repo is public and holds what deploys,
  what CI runs and the documents those read. A plan, spec, review, validation table or new formula goes in
  Pp's private folder, `~\OneDrive\Desktop\PraewPP\NeoFeed\Product\Business Secret\repo-docs\`; `REFERENCE.md`
  § Architecture and file inventory lists what moved there. Keep PR bodies to what changed and how it was tested.
- **Writing down agreed behaviour before building it**: OpenSpec (PR #146). `/opsx:propose` starts a change; `explore`,
  `apply`, `verify`, `sync`, `update` and `archive` follow. **Its files live in the private folder above, not here:**
  `.gitignore` hides `openspec/changes/`, so a change written in this repo disappears with its worktree. Start the
  session here for the commands, and put `cd "<private folder>" &&` in front of every `openspec` command, so it
  reads and writes that folder's `openspec/changes/` and `openspec/specs/`. This repo's `openspec/specs/` is empty.
  The rules are `openspec/config.yaml`; copy a change to it into both. A session without that folder (cloud, phone)
  asks Pp first. Neither host serves `openspec/` or `.agents/`.
- **Clinical rules, GA/PMA, the printed order, PDPA**: the matching section of `REFERENCE.md`.
- **What is live now, and rollback**: `STATUS.md`. **Open work**: `BACKLOG.md`. Keep `STATUS.md` short: after
  a release, the next PR on the repo, beside its own work, writes the new ✅ entry at the top and moves the ✅
  entry before it, and the entries that release made live, to the top of `STATUS-HISTORY.md`, unchanged. Open `STATUS-HISTORY.md` only to trace a past release; grep it, never read it whole.
- **Product work stays out of this repo.** It is public. Product decisions and bets, ward requests, ward
  feedback (read it before any UI work) and the stakeholder map live in Pp's private notes,
  `~\OneDrive\Desktop\PraewPP\NeoFeed\Product\` (Pp, 2026-10-11). Never add product, meeting or
  stakeholder documents here; `PRD.md` is the one product page this repo keeps.
- **Before any PR**: `node tools/run_checks.js --level ci --phase pre`, then the harnesses your change
  touches, or `--level ci --phase sources` for all of them (the compiled pass needs Playwright, and CI runs it; off
  GitHub it runs up to three harnesses at once, and `--jobs 1` runs one at a time). It is the one command CI, the pre-commit hook and the Stop hook
  all call. A new check goes in `tools/checks.json` with a dimension and `blocking: true`; a harness named
  `test/verify-*.cjs` is picked up by itself. Every dimension closes the gate (Pp, 2026-11-08), and moving
  one to `false` is her call (NF-32).
- **Showing Pp a screen change** (Pp, 2026-12-23): look at it yourself on dev local at phone size and send her the
  screenshot in the chat, made-up infants only. Never ask her to open a Cloudflare preview: Google sign-in refuses it.
- **Running the harnesses**: `test/README.md`.
- **Seeing the app run**: start `neofeed-dev-local` from `.claude/launch.json`, or `node tools/dev-local.mjs`.
  It runs the real `gas-backend.gs` on made-up infants and never reaches production. Sign in with an account
  the server prints, click through what you changed, and restart it after a backend commit.
- **A correction Pp makes a second time** becomes a rule in `tools/ci_bans.js` with a failing and a
  passing case in `test/ci-bans-fixtures.json` (NF-19), not a third review comment. CI runs it.
- **Writing a log line** (`Logger.log`, `console.*`, an `Audit_Log` row, or a function that logs its
  argument): no patient identifier, no raw sheet cell such as `row[1]`, and no Script Property, token
  or key. Log the `sessionId` or a count. `tools/ci_bans.js` fails the PR otherwise (NF-08).
- **Why something is the way it is**: `CHANGELOG.md`, newest first. Add an entry for your session.
