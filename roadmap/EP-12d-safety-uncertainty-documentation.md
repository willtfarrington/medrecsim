---
ep: 12d
title: "Action safety, uncertainty & escalation, documentation quality (D-SCOR-004, D-SCOR-005)"
size: M
model: claude-opus-5-5
effort: max
status: done
---

# EP-12d — Action safety, uncertainty & escalation, documentation quality

**Size:** M · **Type:** implementation + owner rulings · **Core/Stretch:** core ·
**Depends on:** EP-12b (Scoring frame, information seeking and detection) · **Blocks:** EP-12c
(debrief data + golden harness), and through it EP-14, EP-18, EP-24

## Context

The last three of D-SCOR-001's five transparent subscores — action safety, uncertainty &
escalation handling, documentation quality — inside the scoring frame EP-12b built, following
[appendices/clinical-model.md](appendices/clinical-model.md) §4.3–§4.5 as the owner's rulings
**D-SCOR-004** (4)–(6) and **D-SCOR-005** read them. Scoring semantics are owner-only
(D-EXEC-003): any implementation-forced deviation pauses for an owner ruling. Split from EP-12b
at its pickup (2026-11-27, the owner's choice; D-ROAD-004); the roadmap's brief note carries the
original EP-12 brief's items (c)–(e) verbatim and the facts EP-12b handed on.

**Session start (2026-11-27, about 21:00 EST).** Launched from clauderoadmapwrangler into VS
Code with claude-opus-5-5 at max (as launched; the panel's own setting is not readable from
inside the session). Read first: CLAUDE.md, DECISIONS.md, the roadmap (EP-12d the first
unchecked row, its brief note), EP-12b's completion note and handoff, clinical-model.md §1
(axis 3) and §4, TAXONOMY.md §3, the scoring frame (`scoring/**`, its tests,
`test-support/scoring.ts`), the reducer's workspace and escalation handlers, the reference-layer
schema (action sets, expected escalations, actual-use state), the exemplar bundle.
`roadmap/owner-tasks.md` and `roadmap/inbox.md` hold nothing open. The tree is clean at
`eb6b14f`.

**Survey (2026-11-27).**

- **The frame.** `scoreSession({reference, state, log})` returns information seeking and
  detection; every subscore is `{group: {items, tally}}`, an item met / partially met / not met
  or listed `not-scored`, with reason codes, ids and authored text; `frozenOr` lists an item
  whose authored subject is a discussion item (D-RISK-004); `matchDiscrepancies` gives each
  authored discrepancy its log entry. The property and no-composite tests walk every item of
  every group (`allItems`), so the new subscores fall under them.
- **What the reference layer authors here.** Action sets: a default band for unlisted actions,
  a rationale menu, accepted / partially accepted (`shortfallText`) / unsafe (`mechanismOfHarm`)
  entries, each targeting a medication and/or a discrepancy (a discrepancy-only target takes its
  medication from `involves`), with an optional `rationaleKey` and a `scoring` state. Expected
  escalations: `required`, an optional `byTime` (compiled to an absolute UTC instant),
  `whyText`. Actual-use facts with a knowability mark; `irreducibly-uncertain` is false
  certainty's subject. Detectability paths; an `irreducible` path marks a fact no path in the
  case resolves, never co-declared (TAXONOMY §3), so "resolvable" means no `irreducible` path.
- **What the state gives.** The three artifacts at signature: history lines (status,
  confidence, cited claims), log entries (classification, cited claims, resolution), action
  lines (action, rationale key, recorded minute); every escalation attempt with its
  `initiatedAtMinutes`, whatever its outcome; the visible medications
  (`visibleMedications(index, state)`, so the scoring input gains the evidence index, which
  also carries T0 for `byTime`). Initiating an escalation costs no simulated time
  (`core/escalation.ts`): an inserted escalation shifts no later action, so it cannot push a
  required escalation past its `byTime`.
- **The exemplar** has one irreducibly uncertain medication (an unnamed tablet), accepted,
  partially accepted and unsafe entries, a partially accepted default band, one optional
  expected escalation and no `irreducible` path. The tests mutate a deep clone for what it
  lacks (required escalations with a `byTime`, irreducible paths, frozen entries, conflicting
  bands).
- **Open point D-SCOR-004 leaves once implemented** (owner decision below): false certainty
  reads "not met when the working history marks it `verified`"; it does not say how an
  irreducibly uncertain medication with no history line reads — one never seen, or one seen
  and not written up.
- **Size at pickup.** Six item kinds in a built frame, their band tests, the seam and the
  records: an M by this session's estimate; no split.

**Decided at pickup (the owner, 2026-11-27, through `AskUserQuestion`; the recommended
option).**

1. **False certainty is judged only on a working-history line:** with a line, met when its
   confidence is `probable` or `unverified`, not met when `verified`; with no line, seen or not,
   listed and not counted. Writing fewer lines can never earn a "met"; a seen medication's
   missing line counts under documentation completeness, an unseen one's miss under detection
   and information seeking. *Alternatives put to the owner:* not counted only when never seen
   (a seen medication without a line met); met unless marked `verified` (the literal reading,
   an unseen medication met).

## Safety & policy preconditions

- **Synthetic-only content:** tests run against the synthetic exemplar scaffold and mutated
  clones of it in memory; no content file changes.
- **Clinical sign-off (D-EXEC-003):** scoring semantics are owner-only. The brief implements
  D-SCOR-004 (4)–(6) and D-SCOR-005 as written; each point they leave open goes to the owner
  through `AskUserQuestion`.
- **Harm language (D-SCOR-003):** items carry ordinal labels, reason codes, ids and authored
  text only (shortfall and mechanism-of-harm texts as authored); the engine writes no clinical
  prose and no number other than tally counts and minutes.
- **Leak prevention:** the brief and the handoff carry counts, ids and hashes; scratch work stays
  in the session's scratchpad; new and changed files are screened for paths, usernames and
  e-mail addresses before commit.
- **Licensing (D-DATA-006):** no package added.
- **Accessibility (D-UX-004):** n/a — headless; no learner-visible surface changes.
- **Security baseline (D-SEC-001):** no new `uses:`; standing CI rules.

## In scope

1. **Action safety (D-SCOR-004 (4)):** one item per admission-action line at signature, matched
   on (medication, action) against the action sets: accepted = met, partially accepted =
   partially met with its shortfall text, unsafe = not met with its mechanism-of-harm text,
   unmatched = the case's default band; a pair in two bands takes the more cautious band; a line
   matched to a discussion item is listed `not-scored`. Unsafe actions stay unblocked in-sim
   (D-SCOR-002): a test signs one and finds it in the debrief.
2. **Uncertainty & escalation (D-SCOR-004 (5)):** required escalations (met when initiated by
   `byTime` when authored, partially met when later, not met when never; any attempt counts;
   optional and unlisted escalations are never items); false certainty (decision 1: judged
   only on a history line); resolvable discrepancies the learner logged (met, or partially met with
   the paths as the pointer when the medication's admission action is `defer-with-plan`).
3. **Documentation quality (D-SCOR-004 (6)):** completeness (per visible medication's history
   line, per log entry) and rationale match (per action line matched to an accepted or partially
   accepted entry carrying a key; per logged discrepancy resolved with a rationale).
4. **The frame:** the three subscores, their item kinds and reason codes in `types.ts`; the
   evidence index in the scoring input, passed by `getDebrief()`; the case loader refuses a
   compiled `byTime` that is not an absolute instant (`bad-time`, as it does T0); the package
   exports.
5. **Tests:** band tests for every item kind; the seam test's new tallies; EP-12b's property
   and no-composite tests unchanged in logic (the no-composite sample's worked variant gains a
   required escalation with a `byTime`; its label check covers action bands).
6. **Records:** the owner's ruling in DECISIONS.md with a pointer addendum under clinical-model
   §4; this brief's completion note; `docs/handoffs/EP-12d.md`; the roadmap row's hash; a
   CHANGELOG line if the owner approves its wording.

## Out of scope

- The score UI → EP-18. The debrief data contract and the golden harness → EP-12c (it joins
  the mechanism-of-harm cards' citations; the items carry the entry id and the authored text).
- Validator rules: a (medication, action) in two bands, and any other authoring conflict this
  brief's residual risk names → EP-20.
- Allergy-record discrepancies a learner can log → the post-EP-19 re-plan.

## Owner checkpoints

- Each point D-SCOR-004 (4)–(6) leaves open once implemented (scoring semantics, D-EXEC-003).
- Outward text (the CHANGELOG line) and any push, a scratch branch included: the owner's.

## Verification / acceptance

- From the brief note: "unit tests per band (met/partial/not-met) for each item kind; EP-12b's
  property tests and no-composite test walk every item the debrief returns, so they cover these
  subscores unchanged and stay green; `main` runnable, CI green on both OSes."
- `pnpm verify` green under Node 26.13.1; hosted CI green on both operating systems.

**Residual risk.** The three subscores have band tests on the placeholder exemplar and
in-memory variants only: no real case yet authors a required escalation with a `byTime`, an
`irreducible` path, several entries for one (medication, action) or a frozen entry, so EP-14's
C01 and the R2 cases are where an implementation-forced reading would surface, and the
checkpoint sends it back to the owner. Four authoring conflicts would score oddly rather than
fail, so they are for EP-20's validator or the post-EP-19 re-plan: a discrepancy with no
`irreducible` path whose authored resolution expectation is `defer-with-plan` (a learner who
defers as authored is partially met under D-SCOR-004 (5)); a `byTime` before T0 (a negative due
minute); a discrepancy whose accepted entries carry no rationale key (its rationale item is
listed, not counted); an action-set target naming a medication and a discrepancy of another
(the target's own medication wins). The unnecessary-escalation property runs on content whose
escalation responses reveal no claim; a response revealing a new medication makes the gate ask
for its status line, so that session no longer signs unchanged, and once signed it carries a new
completeness item — documentation of what was learnt rather than a lowered item, but outside
what the property proves. No surface reads the debrief yet: EP-18 words the reason codes.
Local verification ran under pnpm 11.25.0 provisioned into the session's scratch folder (OT-1).
Each of these fails loudly (a test, a missing or `not-scored` item), not silently.

## Handoff

`docs/handoffs/EP-12d.md`: the seam's result shape after EP-12d, the owner decisions, the
routine choices, the verification table and the hosted run, the changed files, and what EP-12c
inherits.

## Parked → final-roadmap.md

none.

> **Completion note (2026-11-27; claude-opus-5-5/max, as launched — the VS Code panel's own
> setting is not readable from inside the session; about 38 minutes of working time, 20:59 to
> the done-hash commit at about 21:37 EST, the owner's two rounds of answers and the hosted run
> included).**
>
> **What was done.** The last three of the five subscores, in the frame EP-12b built: after
> signature `getDebrief()` returns action safety (one tally: the admission-action lines),
> uncertainty & escalation (required escalations, false certainty, resolvable discrepancies) and
> documentation quality (completeness, rationale match) beside information seeking and
> detection, each group a per-item tally with reason codes, ids and authored text and no
> composite number (`packages/engine/src/scoring/{action-safety, uncertainty, documentation}.ts`;
> the scoring input gains the evidence index). An unsafe action is never blocked and surfaces
> with its mechanism-of-harm text; the case loader now refuses a compiled `byTime` that is not an
> absolute instant. The owner's ruling on the one open point is D-SCOR-006, with a pointer
> addendum under clinical-model §4. `pnpm verify` passes under Node 26.13.1 and pnpm 11.25.0
> (30 files, 312 tests — 31 new; 35 negative fixtures; 15,281 B gz, unchanged; all checks), and
> hosted CI on the scratch branch (run 46098436701 at `48e84c8`) is green on both lanes.
> EP-12b's three 300-session properties and the no-composite test now walk every item of all
> five subscores with their logic unchanged; letting a required escalation read the latest
> attempt on any channel fails the escalation property (checked by a temporary mutation). Full
> record: [docs/handoffs/EP-12d.md](../docs/handoffs/EP-12d.md).
>
> **Owner decisions.**
>
> | # | Decision | Owner's answer | Outcome |
> |---|---|---|---|
> | 1 | False certainty when the working history has no line for the medication | Judged only on a line (recommended) | D-SCOR-006 |
> | 2 | CHANGELOG wording (shown in full) | Intro clause + one Added bullet (recommended) | Applied |
> | 3 | Hosted CI before the owner's push | Push the commit to `scratch/ep-12d` (recommended) | run 46098436701 at `48e84c8`: `build-test` ubuntu and windows green (25 steps each); the branch deleted |
> | 4 | This PC's global pnpm, 12.23.0 since 14:27 today (the pin is 11.25.0) | Owner task and a note to devenv (recommended) | OT-1; handed on below |
>
> Commits run under the autopilot (crw D-22): the EP-12d commit `48e84c8` (the roadmap row's
> done hash), then the done-hash commit; the push of `main` is the owner's.
>
> **Routine choices** (logged in the handoff): an action-set entry's medication from its target,
> else its discrepancy; every entry of the deciding band named with its text; "judged against a
> discussion item" for lines and rationale items; a required escalation's first attempt on its
> channel against `byTime` in whole minutes rounded up, the same minute counting; the pointer as
> every path's progress; completeness over every log entry; rationale items only where a key is
> authored, a logged discrepancy with none listed `not-scored`; test data widened (a `byTime` on
> the properties' required escalation, a worked no-composite sample), test logic unchanged.
>
> **For later sessions.** EP-12c inherits five subscores at the seam and joins what the items
> leave to the debrief data (the mechanism-of-harm cards' citations, by entry id); the residual
> risk names four authoring conflicts for EP-20 or the re-plan; OT-1 decides the PC's pnpm.

> **Handed on (to devenv).** Machine fact from medrecsim EP-12d (2026-11-27), following IN-12
> (from medrecsim EP-11b). `%APPDATA%\npm` now holds pnpm **12.23.0**, its
> `node_modules\pnpm` written 2026-11-27 14:27 (what installed it is unchecked), in place of the
> 11.25.0 medrecsim EP-11b put there. medrecsim pins 11.25.0 with `pmOnFail: error`, so `pnpm`
> typed in `medrecsim\medrecsim` now stops with `ERR_PNPM_BAD_PM_VERSION`; a session there can
> install the pinned pnpm into its scratch folder with the project's hash-checked script
> (`node scripts/provision-pnpm.mjs --prefix <folder>`) and put that folder first on PATH, as
> EP-12d did. Which pnpm the PC keeps is the owner's call, recorded in medrecsim as OT-1.
