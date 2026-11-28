---
ep: 12c
title: "Debrief data contract + golden harness (D-PED-002, D-QA-001, OQ-8)"
size: M
model: claude-opus-5-5
effort: max
status: done
---

# EP-12c — Debrief data contract + golden harness

**Size:** M · **Type:** implementation (engine + test harness + CI) · **Core/Stretch:** core ·
**Depends on:** EP-12d (action safety, uncertainty & escalation, documentation quality) ·
**Blocks:** EP-14 (case C01 exemplar + review), EP-18 (workspace, signature & score views),
EP-24 (evidence-timeline debrief)

## Context

Split from EP-12 at its pickup (2026-11-27, the owner's choice; D-ROAD-004); the last of its
rows. The engine already folds the action log into state (EP-11), gates the signature and
records hints (EP-12a, D-WF-005) and computes the five subscores behind `getDebrief()` (EP-12b,
EP-12d; D-SCOR-004 … D-SCOR-006). What is missing is the **debrief data** the subscores sit
beside — the engine-derived event log and the what-was-knowable-when derivation that EP-24's
evidence-timeline debrief renders (D-PED-002; clinical-model §4 "Debrief data contract") — and
the **golden harness** that locks scoring and debrief behaviour against authored action scripts
(D-QA-001, D-DATA-003; architecture §6), with snapshot updates guarded by the pull-request flag
and the owner's review (OQ-8).

From the original EP-12 brief, verbatim: "Debrief data contract (engine-derived event log,
golden-locked): evidence-access events, dialogue (incl. channel), escalations
(initiated/latency/received), artifact edits (before/after), clock events + fired triggers,
hints, terminal signature + frozen artifact snapshots; knowable-when derivation — the
(earliest-knowable, accessed, logged) triple per discrepancy that becomes the EP-24 overlay
spine." and "Golden harness: ≥3 authored action scripts against the exemplar scaffold
(full-credit, hint-using, unsafe-path) → stable-serialized snapshots {artifacts, five subscores,
debrief data, log hash} in `tests/golden/`; `--update` flag wired into the PR template as an
owner-review item (OQ-8); demonstrate a snapshot break on a branch (change a scoring rule, CI
fails, revert)."

What exists in the tree: `session.ts` (`getDebrief()` → `{available, subscores}`, the seam's
only post-signature accessor); `core/state.ts` (sources, asked, examined, reveals with `via`,
escalation records, the fired-trigger `timeline`, workspace, `hints`, `signedAtMinutes`);
`scoring/` (`matchDiscrepancies` gives each discrepancy's first-find log position;
`evidenceAccess` gives each evidence unit's first access); `core/serialize.ts`
(`stableStringify`); `test-support/` (the exemplar compiled through the content CLI, script
shorthands); the pull-request template's "Golden snapshots" checkbox (EP-2); a commented stage-6
slot in `.github/workflows/ci.yml`; an empty `medrecsim/tests/golden/` with a README. The
debrief UI (EP-24), the score UI (EP-18) and replay (OQ-7) do not exist and stay out.

**Design (technical calls, logged here; D-EXEC-003 reversible).**

- The debrief data sits beside the subscores: `getDebrief()` → `{available: true, subscores,
  debrief}`. It is computed after signature from the compiled case, the evidence index and the
  log, in a new `src/debrief/` module outside the engine's evidence-only core (it reads the
  reference layer, as `scoring/` does). Nothing is stored; `ENGINE_STATE_VERSION` stays 2.
- The **event log** is derived by re-folding the action log through the reducer and reading what
  each action changed: every event carries its action's log position (`seq`) and its simulated
  minute. Kinds: source opened, artifact examined, question asked (tree, interlocutor,
  interpreter channel, reliability), each with the claims it revealed; escalation initiated
  (outcome at the call, latency, when the response is due); escalation awaited; triggers fired
  (a time-gated source becoming available, an escalation answered — with what it revealed — a
  retry becoming sensible, a channel opening), each with its authored instant and the minute the
  clock crossed it; workspace edits with the line before and after (one per line, so a bulk
  seed gives one per seeded line); hints shown with their target; the signature. Within an
  action, events keep causal order, so minutes never decrease along the log.
- **Per discrepancy:** the reveal card's authored fields (title, classification and accepted
  alternatives, the four ordinals and the display tier, resolution expectation, scoring state,
  teaching note and citation ids), each detectability path with every unit's knowable and
  accessed minute, the involved claims with their event and documentation times (D-MED-002),
  the learner's matched entry, and the triple: **earliest-knowable** (by the rule the owner
  chooses, decision 1), **accessed** (the first minute every unit of one path had been
  accessed, with that path), **logged** (the first find's minute and log position).
- **Joins for EP-24 and D-RISK-003:** the authored action-set entries with their band, texts
  and citation ids (an action-safety item's entry ids resolve here), the rationale menu, the
  expected escalations with their due minute, the authored hints, the actual-use facts with
  their knowability marks (the uncertainty rationale), the teaching notes, and every cited
  record resolved once. Only ordinal labels, tokens, ids, minutes, log positions and authored
  text (D-SCOR-003); the no-composite test walks the debrief data too.
- **Golden harness:** one folder per case under `medrecsim/tests/golden/<case-id>/` holding
  JSON action scripts (`*.script.json`, the exact log, ending in `sign`) and their snapshots
  (`*.snapshot.json`): `{case, script, logHash, artifacts, subscores, debrief}`, written by a
  stable serializer (keys sorted, two-space indent, LF, trailing newline); `logHash` is the
  SHA-256 of the log's `stableStringify`. A separate Vitest config runs it
  (`pnpm run golden`; `pnpm run golden --update` rewrites the snapshots), so stage 4 does not;
  a missing snapshot fails in CI, an orphan snapshot fails everywhere. CI stage 6 runs it, and
  runs it even when an earlier stage failed once install succeeded, so a scoring change shows
  its golden diff in the same run.

## Safety & policy preconditions

- **Synthetic-only content:** the scripts drive the placeholder exemplar (every clinical string
  `PLACEHOLDER — not reviewed`); no new content, no real data.
- **Clinical sign-off (D-EXEC-003):** no accepted/unsafe set, scoring semantics or teaching
  content is authored or changed; the debrief only carries authored text through. The
  earliest-knowable rule frames the debrief's teaching view and is put to the owner (decision
  1). Golden snapshot updates are scoring-semantics review items (OQ-8).
- **Harm language (D-SCOR-003):** the engine writes no clinical prose; tokens and authored text
  only.
- **Leak prevention:** no `.local/` content, no paths or usernames in snapshots (the harness
  writes case ids and relative names only).
- **Licensing (D-DATA-006):** no new dependency (`node:crypto` in tests; Vitest file snapshots).
- **Accessibility (D-UX-004):** n/a here; the debrief data is complete so EP-24's table and SVG
  views render the same data without reaching around the seam.
- **Security baseline (D-SEC-001):** the CI change adds one step with no secrets and no new
  action.

## In scope

1. Inbox triage of IN-3 (from devenv EP-13): disposition on its line, the owner's choice
   (decision 2).
2. `src/debrief/` — types and derivation as the design says; `getDebrief()` returns it beside
   the subscores; exports from `index.ts`.
3. Unit tests: event order and kinds over a worked session; before/after edits; the triple on
   the exemplar (and on a variant with a time-gated or escalation-only path); citation joins;
   minutes never decreasing; the debrief deterministic over replays; OQ-6 bulk-cite
   scoring-neutral (seeding scores as the same lines written by hand).
4. The no-composite test walks the debrief data (its numeric-key allowlist extended to log
   positions, attempts and minute durations, nothing else).
5. Golden harness: `test-support/golden.ts` (load scripts, run, serialize), the stable pretty
   serializer, `tests/golden/vitest.config.ts` + `golden.test.ts`, three exemplar scripts
   (full-credit, hint-using, unsafe-path) and their snapshots, the `golden` script in the
   workspace `package.json` and in `verify`, the engine test tsconfig covering the folder.
6. CI stage 6 step; the pull-request template's golden wording (decision 4);
   `tests/golden/README.md` (format, commands, owner review).
7. Hosted runs on a scratch branch per decision 3: the golden stage green, the snapshot-break
   demo (one scoring rule changed, the golden step red, reverted, green).
8. Handoff `docs/handoffs/EP-12c.md` with the extras the brief note asks for; CHANGELOG
   (decision 5, wording shown in full); roadmap row and README notes.

## Out of scope

- The score and debrief UI (EP-18, EP-24); replay mode and authored checkpoints (OQ-7, EP-24).
- Real C01 scripts and snapshots (EP-14); the reference regimen in the debrief (EP-24 may ask
  for it with a golden update).
- Hint texts shown before signature (EP-25).
- Validator rules for authoring conflicts EP-12d found (EP-20).

## Owner checkpoints

1. The earliest-knowable rule (debrief teaching semantics; golden-locked).
2. IN-3's disposition (a dated addendum to D-ROAD-006 or the inbox line only).
3. Hosted CI and the snapshot-break demo on a scratch branch (pushes are the owner's word).
4. The pull-request template's golden wording (public contributor text).
5. CHANGELOG wording (public text).

## Verification / acceptance

- `pnpm verify` passes (lint, format, typecheck, tests, content stage, golden, build, checks).
- `pnpm run golden` passes; with a scoring rule changed it fails with the snapshot diff, and
  `pnpm run golden --update` rewrites only the changed snapshots.
- Hosted CI: the "Golden harness" step green on the EP-12c commit; red on the break commit;
  green on its revert (run ids in the handoff). *(Acceptance, verbatim: "Golden CI stage green;
  snapshot-break demo recorded in the handoff.")*
- The no-composite test passes over the debrief data; the hint, extra-evidence and
  unnecessary-escalation properties still pass.

## Handoff

`docs/handoffs/EP-12c.md` adds, verbatim from the brief note: "exact snapshot format +
serializer notes; the PR-template golden-flag wording as landed; OQ-6/OQ-8 assumptions
restated; readiness note for EP-14 (what a case bundle must author for scoring to run)." — and
the debrief data's shape for EP-18 and EP-24.

## Parked → final-roadmap.md

none.

> **Completion note (2026-11-28; claude-opus-5-5/max, as launched — the VS Code panel's own
> setting is not readable from inside the session; about 50 minutes of working time, 17:50 to
> the done-hash commit at about 18:40 EST, the owner's two rounds of answers and the three hosted
> runs included).**
>
> **What was done.** `getDebrief()` returns the debrief data beside the five subscores: an event
> log derived from the action log by folding it again (twelve event kinds, each with its
> action's log position and simulated minute, minutes never decreasing); per discrepancy the
> reveal card, every path's unit timings and the (earliest-knowable, accessed, logged) triple
> under the owner's within-reach rule (D-PED-003); and the authored joins, every citation
> resolved once (D-RISK-003). The golden harness replays three authored scripts on the exemplar
> (full credit, hint-using, unsafe path) to committed snapshots in CI stage 6 (`pnpm run
> golden`; `--update` rewrites them, which the pull-request template flags for the owner's
> review, OQ-8). `pnpm verify` passes (31 files, 333 tests; golden 6 of 6). Hosted, on the
> scratch branch: run 46202105070 green on both lanes; the break run 46202257497 red at the
> golden step (and at the unit tests); the revert run 46202422458 green. Full record:
> [docs/handoffs/EP-12c.md](../docs/handoffs/EP-12c.md).
>
> **Owner decisions.**
>
> | # | Decision | Owner's answer | Outcome |
> |---|---|---|---|
> | 1 | The debrief's earliest-knowable rule | Within reach (recommended) | `debrief/knowable.ts`; D-PED-003 |
> | 2 | IN-3's disposition | The inbox line and a dated addendum to D-ROAD-006 (recommended) | Ticked; the addendum corrects the Node dates |
> | 3 | Hosted CI and the snapshot-break demo | A scratch branch, three runs, then deleted (recommended) | Runs 46202105070 (green), 46202257497 (red at the golden step), 46202422458 (green); the branch deleted |
> | 4 | The pull-request template's golden wording | Name the command and the folder (recommended) | Landed as the handoff quotes it |
> | 5 | CHANGELOG wording (shown in full) | The intro clause and two Added bullets (recommended) | Applied |
> | 6 | How the rule is recorded | D-PED-003 and an appendix pointer (recommended) | DECISIONS.md; clinical-model.md §4 addendum |
>
> Commits run under the autopilot (crw D-22): the EP-12c commit `1e66114` (the roadmap row's
> done hash), then the done-hash commit; the scratch branch's `f0e015b` and `a30bbc7` were
> deleted with it. The push of `main` is the owner's (GitHub's `main` is at `964d051`, two
> commits behind with the done-hash commit).
>
> **Routine choices** (logged in the handoff): the event log as a second fold of the applied
> log; causal order within an action, triggers at their authored instants with the minute the
> clock crossed them; every authored action entry carried, not only the matched ones; the
> golden run as its own Vitest config rooted at the workspace; stage 6 running whenever install
> succeeded; snapshots outside prettier; the no-composite allowlist grown by log positions,
> attempts and minute durations only, with `asOfMinutes` allowed to be negative.
>
> **For later sessions.** EP-13 is next in table order. EP-14's brief note carries the
> golden-script and readiness instructions; EP-18's and EP-24's carry the debrief data's shape.
> The owner's tick of OT-2 in `roadmap/owner-tasks.md` is still uncommitted, left as it was.
