# Inbox — messages from other projects

Read right after the roadmap at the start of a session. Triage rule (clauderoadmapwrangler D-13):
for each open message, roll it into this session if it fits the brief and is at most S-sized;
otherwise add it to the brief notes of a named later EP or propose a new row in the right phase,
confirming the choice with the owner; or decline with a reason. Write the disposition on the
message's line and tick its box. One message per line,
`- [ ] IN-n (from <project> EP-k, date) text`, delivered by the tool.

- [x] IN-1 (from the owner, 2026-11-25) Sweep (Roadmap Wrangler EP-55): in one session I open here,
  /roadmap-wrangler:status first, settle with me: (1) State: active; paused, with a reason and a
  pickup note; maintenance, and what that means here; done; or abandoned and archived. I set it on
  its row in Roadmap Wrangler. (2) House style: the files are there: /roadmap-wrangler:formalise (or
  Formalise... on its row) replaces the rule block between its markers with the current one, the
  conventions' update with the Sizes bullet, the text around it kept. (3) Sizes: a brief is S (about
  30 min of active work) or M (about 45), no L, an open L split at pickup, as the rule block's Sizes
  bullet says. (4) Manual: whether it works well enough to owe one (Markdown built to PDF, a
  convention still to come); note my answer. Record the outcome (a dated note in its roadmap where
  it has one) and tick this. **Disposition (2026-11-25):** settled with the owner in this
  session. (1) State: active, EP-12 next; the owner sets it on the row. (2) The rule block
  replaced by `crw formalise` (the Sizes and Manual bullets added; the text around it,
  owner-tasks.md, inbox.md and _TEMPLATE.md kept). (3) Sizes S or M adopted, an open L row split
  at its pickup (amends D-RISK-006). (4) A manual is owed now: `docs/manual.md` (stub) and
  `docs/manual-changes.md` created; EP-19a (M, after EP-19) writes the first. Recorded as
  D-ROAD-004 and a dated note in roadmap/README.md.
- [x] IN-2 (from the owner, 2026-11-27) Screenshots for the site, from prime (2026-11-27): when the
  row that completes your v1, or your roadmap's equivalent (the phase or milestone it names as the
  first complete version), is done, make two screenshots on hupsim's precedent: n=2, landscape PNG,
  2698x1429 px or larger at that ratio (1.888:1, so prime's 1280x678 thumbnails pair like hupsim's),
  two distinct views a reader would want, each with a few-word caption and a one-sentence alt text.
  Show the real thing where nothing on screen has a provenance, licence or privacy issue; otherwise
  a mock or smoke build on synthetic data, never patient, credentialed or personal records or a
  private project's name. Keep the files on this machine only, untracked in a folder you name, never
  pushed, and hand on to prime with paths, captions and alt text: the owner decides there whether
  they go on the site (for now only projects with a public card). Park this in your v1-closing row's
  brief notes; the real-or-mock call goes to the owner then. **Disposition (2026-11-27, EP-12a):**
  delivered mid-session; parked in the brief notes of **EP-38** (v1.0 release audit & sign-off,
  the roadmap's first complete version) under the R3 table, the owner's choice, with medrecsim's
  own screening rules (synthetic only, leak screen, no image metadata — D-UX-006) added; the
  real-or-mock call goes to the owner at EP-38.
- [x] IN-3 (from devenv EP-13, 2026-11-28) For EP-11c, from the owner's environment repository
  (2026-11-28): what wrote pnpm 12.23.0 into `%APPDATA%\npm` at 14:27 on 2026-11-27 was UniGetUI
  2026.3.4, this PC's package-manager front end, in a run of ten updates from 14:23 to 14:28
  (winget, npm and pip) that ended ten seconds before a Windows Update restart. Its npm manager ran
  `npm.ps1 install pnpm@12.23.0 --global` through Windows PowerShell at 14:27:26, with install
  scripts run (hence the hard-linked native bins); its history
  (`%LOCALAPPDATA%\UniGetUI\Configuration\OperationHistory.json`) holds no other npm operation.
  UniGetUI lists pnpm among its global npm packages, so a later run of its updates moves this PC's
  pnpm to npm's `latest` again unless pnpm's updates are ignored there, which bears on keeping
  `pmOnFail: error` against an exact pin. Its winget updates also moved Node 24.22.1 to 26.13.0
  (`OpenJS.NodeJS.LTS`) on 2026-10-29, where Corepack went, and to 26.13.1 on 2026-11-12, not on
  2026-11-10 as EP-11a recorded. The dead Corepack `yarn` and `yarnpkg` shims in `%APPDATA%\npm`
  were removed on the owner's word on 2026-11-28; `pnpm`, `pnpx`, `pn` and `pnx` are untouched.
  **Disposition (2026-11-28, EP-12c):** noted, no new work: EP-11c already acted on it (its
  decision 3 kept `pmOnFail: error` with UniGetUI set to skip pnpm, OT-2, which the owner has
  ticked). The corrected Node dates went into a dated addendum under D-ROAD-006, the owner's
  choice; the roadmap README's 2026-11-26 note and EP-11a's handoff stay as written.
