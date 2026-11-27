---
ep: 12b
title: "Scoring frame, information seeking and detection (EP-12b split at pickup)"
size: M
model: claude-opus-5-5
effort: max
status: done
---

# EP-12b — Scoring frame, information seeking and detection

**Size:** M · **Type:** implementation + owner rulings · **Core/Stretch:** core ·
**Depends on:** EP-12a (Signature gate, hint recording and the scoring rulings) · **Blocks:**
EP-12d (action safety, uncertainty & escalation, documentation), EP-12c (debrief data + golden
harness), and through them EP-14, EP-18, EP-24

## Context

The five transparent subscores of D-SCOR-001, computed inside the headless engine behind the
seam from the folded state and the reference layer, following
[appendices/clinical-model.md](appendices/clinical-model.md) §4 as the owner's rulings
**D-SCOR-004** read it, with hint use never score-subtracting except D-SCOR-004 (2)'s
reveal-source find (D-PED-001). Scoring semantics are owner-only (D-EXEC-003): any
implementation-forced deviation pauses for an owner ruling. Split from EP-12 at its pickup
(2026-11-27, the owner's choice; D-ROAD-004); the roadmap's brief note carries the original
brief's items verbatim and the facts EP-12a handed on.

**Session start (2026-11-27, about 12:25 EST).** Launched from clauderoadmapwrangler into VS
Code with claude-opus-5-5 at max (as launched; the panel's own setting is not readable from
inside the session). Read first: CLAUDE.md, DECISIONS.md, the roadmap (EP-12b the first
unchecked row, its brief note), EP-12a's completion note and handoff, clinical-model.md §1–§4,
the engine (`session.ts`, `core/**`), the reference-layer schema, TAXONOMY.md §3, the exemplar
bundle. `roadmap/owner-tasks.md` and `roadmap/inbox.md` hold nothing open. The tree is clean at
`397c41d`.

**Survey (2026-11-27).**

- **The seam.** `getDebrief()` answers `{available: false, reason: 'not-signed' |
  'not-implemented'}`; the state freezes at signature, so every access, hint and workspace line
  in it is pre-signature. The state records first-access minutes (`sources`, `asked`,
  `examined`, `reveals`, `allergyReveals`, `escalations[].answeredAtMinutes`) and hints with
  their log index (`seq`); workspace lines carry no log index, but the session holds the log,
  whose every entry was applied, so a `discrepancy/set`'s index is its position there.
- **What the reference layer authors.** Yield tags per evidence ref (`kind:id`); per
  discrepancy the axes, detectability paths in DNF (all units of one path suffice; an
  `irreducible` path means no path in the case resolves the fact, TAXONOMY §3), accepted
  classifications beside its own (type, mechanism), a D-RISK-004 `scoring` state; action sets
  with a default band; expected escalations (`required`, `byTime` compiled to an absolute
  instant); hints with a target discrepancy; actual-use facts with knowability marks.
- **The exemplar** has two U2 / S1 discrepancies (both `standard`), two critical units
  (`dialogue-node:q-stopped`, `artifact:art-bottle-beta`), one low-yield source, no required
  escalation, one irreducibly uncertain medication; escalation responses reveal no claim. The
  tests mutate a deep clone for the bands it lacks (U3/U4, required escalations, freezes).
- **Open points D-SCOR-004 leaves once implemented** (owner decisions below): which critical
  units count for prioritization when a discrepancy has alternative paths; whether an
  escalation's answer can be the "low-yield access first", which would let an unnecessary
  escalation lower prioritization against the acceptance's property; whether detection's
  x-of-y is counted across tiers.
- **Size at pickup.** Access times, entry matching, five subscores with a dozen item kinds, the
  seam, a no-composite test, three property tests and band tests for every item kind: about
  twice an M by this session's estimate (house style 8: split at pickup, never run long).

**Decided at pickup (the owner, 2026-11-27, through `AskUserQuestion`; each the recommended
option).**

1. **The split:** this session builds the scoring frame (access times, entry matching, the seam,
   the no-composite test, the three property tests written over every item, so later subscores
   fall under them), information seeking and discrepancy detection with their band tests. A new
   M row **EP-12d** — action safety, uncertainty & escalation, documentation quality, with their
   band tests — runs next, before EP-12c, which then depends on it (the parser takes one letter
   after the number, so EP-12d sits before EP-12c in table order). One extra brief.
2. **Prioritization across alternative paths (D-SCOR-004 (3)):** a U3/U4 discrepancy's item is
   met when every critical-tagged unit on one of its paths was accessed no later than the first
   low-yield access; partially met when one path's critical units were all accessed, but only
   after; not met when no path's were. Paths without a critical unit don't count; a U3/U4
   discrepancy with no critical unit on any path is listed and not counted. Same-minute accesses
   count as before.
3. **Escalations never count as the low-yield access:** an escalation's answer, and claims first
   revealed by it, count as accessed for coverage, sufficiency and a discrepancy's critical
   units, never as the low-yield access prioritization looks for; only the learner's own reads
   (opening a source, asking a question, examining an artifact) can be that. The
   unnecessary-escalation property then holds for an escalation inserted anywhere in the log.
4. **Tallies per tier and per kind:** detection gives one x-of-y per display tier, never a count
   across tiers; every subscore gives one tally per item kind (information seeking three,
   uncertainty three, documentation two, action safety one); the engine never adds tallies
   together.

## Safety & policy preconditions

- **Synthetic-only content:** tests run against the synthetic exemplar scaffold and mutated
  clones of it in memory; no content file changes.
- **Clinical sign-off (D-EXEC-003):** scoring semantics are owner-only. The brief implements
  D-SCOR-004 as written; each point it leaves open goes to the owner through `AskUserQuestion`.
- **Harm language (D-SCOR-003):** items carry ordinal labels, reason codes, ids and authored
  text only; the engine writes no clinical prose and no number other than tally counts,
  minutes and indexes.
- **Leak prevention:** the brief and the handoff carry counts, ids and hashes; scratch work stays
  in the session's scratchpad; new and changed files are screened for paths, usernames and
  e-mail addresses before commit.
- **Licensing (D-DATA-006):** no package added.
- **Accessibility (D-UX-004):** n/a — headless; no learner-visible surface changes.
- **Security baseline (D-SEC-001):** no new `uses:`; standing CI rules.

## In scope

1. **The scoring frame** in `packages/engine/src/scoring/` (outside the evidence-only project:
   it reads the reference layer, like `session.ts`): evidence-unit access minutes per ref kind
   (D-SCOR-004 (3)'s "accessed", decision 3's low-yield reads); log-entry ↔ authored-discrepancy
   matching and each discrepancy's find time (the session's technical calls, logged below); the
   result types — per subscore, named groups (decision 4), each item met / partially met / not
   met, or listed as not scored, with reason codes, ids and authored text, each group its own
   tally.
2. **Information seeking (D-SCOR-004 (3), decisions 2–3):** coverage, sufficiency,
   prioritization.
3. **Discrepancy detection (D-SCOR-004 (1)–(2)):** one item per authored discrepancy, labelled
   with its display tier, grouped by tier; the reveal-source rule.
4. **The seam:** `getDebrief()` after signature returns `{available: true, subscores}`,
   computed once from the compiled case, the folded state and the log; the `not-implemented`
   reason goes. EP-12d adds three subscores; EP-12c adds the debrief data beside them.
5. **Tests:** band tests for every item kind built here; the three property tests of the
   acceptance and the no-composite test, each walking every item the debrief returns.
6. **Records:** D-SCOR-005 (decisions 2–4) in DECISIONS.md; the roadmap's EP-12d row and brief
   note, the dated note, EP-12c's Depends-on cell; this brief's completion note;
   `docs/handoffs/EP-12b.md`; the roadmap row's hash; a CHANGELOG line if the owner approves
   its wording.

## Out of scope

- Action safety, uncertainty & escalation, documentation quality → EP-12d.
- The score UI → EP-18. The debrief data contract and the golden harness → EP-12c. The hints
  UI → EP-25. Coverage tool and the remaining invariants (a (medication, action) in two bands,
  yield-tag hygiene) → EP-20.
- Allergy-record discrepancies a learner can log (a log entry needs a medication key) → the
  post-EP-19 re-plan.

## Owner checkpoints

- Each point D-SCOR-004 leaves open once implemented (scoring semantics, D-EXEC-003).
- The size at pickup (house style 8).
- Outward text (the CHANGELOG line) and any push: the owner's.

## Verification / acceptance

- From the brief note, verbatim: "Property tests: adding an unnecessary escalation never lowers
  any subscore; using hints never lowers any subscore; extra evidence access never lowers the
  info-seeking score. Unit tests per subscore band (met/partial/not-met) … No composite score
  derivable from the public API (test asserts absence). `main` runnable, CI green on both
  OSes." — with the hint and extra-evidence properties scoped as D-SCOR-004 (2) and (3) say.
- `pnpm verify` green under Node 26.13.1; hosted CI green on both operating systems.

**Residual risk.** The subscores have met tests and generated sessions only, on the placeholder
exemplar and in-memory variants of it: no real case yet authors U3/U4 discrepancies, critical
units on alternative paths or several discrepancies on one medication, so EP-14's C01 and the R2
cases are where an implementation-forced reading would surface, and the checkpoint sends it back
to the owner. Matching and the find time are this session's technical calls (logged in the
handoff); one entry never stands for two discrepancies, so a learner who logs a single line for
two discrepancies of one medication gets the second "not logged". A `dialogue-node:` ref names
no tree, so a case whose trees share a node id would score either node (an EP-20 lint). The
escalation property runs on content whose escalation responses reveal no claim; a response that
reveals a new medication adds documentation items, which EP-12d should weigh. No surface reads
the debrief yet: EP-18 words the reason codes. Each of these fails loudly (a test, a missing or
`not-scored` item), not silently.

## Handoff

`docs/handoffs/EP-12b.md`: the result shape at the seam, the owner decisions, the routine
choices (access, matching, find time, ties, freezes), the verification table and the hosted run,
the changed files, and what the next row inherits.

## Parked → final-roadmap.md

none.

> **Completion note (2026-11-27; claude-opus-5-5/max, as launched — the VS Code panel's own
> setting is not readable from inside the session; about 60 minutes of working time, 12:25 to
> the done-hash commit at about 13:24 EST, the owner's two rounds of answers and the hosted run
> included).**
>
> **What was done.** EP-12b proved about twice an M at pickup and was split on the owner's word:
> this brief built the scoring frame and the first two subscores, and **EP-12d** (action safety,
> uncertainty & escalation, documentation quality) runs next, before EP-12c. After signature
> `getDebrief()` returns `{available: true, subscores}`: information seeking (coverage,
> sufficiency, prioritization) and discrepancy detection (one group per display tier), each group
> a per-item tally with reason codes, ids and authored text and no composite number
> (`packages/engine/src/scoring/`). The owner's rulings on the points D-SCOR-004 left open are
> D-SCOR-005, with a pointer addendum under clinical-model §4; EP-12d's brief note carries the
> original brief's items (c)–(e) verbatim. `pnpm verify` passes under Node 26.13.1 (27 files,
> 281 tests — 42 new, three 300-session properties among them — 35 negative fixtures,
> 15,281 B gz, all checks), and hosted CI on the scratch branch (run 46048574370 at `3fd8970`)
> is green on both lanes. The escalation property fails, as it should, when an escalation's
> answer is let count as a low-yield read (checked by a temporary mutation). Full record:
> [docs/handoffs/EP-12b.md](../docs/handoffs/EP-12b.md).
>
> **Owner decisions.**
>
> | # | Decision | Owner's answer | Outcome |
> |---|---|---|---|
> | 1 | EP-12b proved about twice an M | Split; EP-12d next, before EP-12c (recommended) | Rows, brief note, dated note |
> | 2 | Prioritization across alternative paths | One path's critical units (recommended) | D-SCOR-005 (1) |
> | 3 | An escalation as the "low-yield access first" | Never as low-yield (recommended) | D-SCOR-005 (2) |
> | 4 | Tallies and "no cross-tier arithmetic" | One tally per tier and per kind (recommended) | D-SCOR-005 (3) |
> | 5 | CHANGELOG wording (shown in full) | Intro clause + one Added bullet (recommended) | Added |
> | 6 | Hosted CI before the owner's push | Push the commit to `scratch/ep-12b` (recommended) | run 46048574370 at `3fd8970`: `build-test` ubuntu and windows green (25 steps each); the branch deleted |
>
> Commits run under the autopilot (crw D-22): the EP-12b commit `3fd8970` (the roadmap row's
> done hash), then the done-hash commit; the push of `main` is the owner's.
>
> **Routine choices** (logged in the handoff): accessed and read per ref kind, refs matched as
> strings (no zod in the engine runtime); per-medication matching, accepted classifications
> first by augmenting paths; the find time (one discrepancy per medication keeps its first find
> through a remove and re-log, several are timed by their own entries); unclassified = partially
> met; discussion items and medication-less discrepancies listed `not-scored`; a ref tagged
> twice keeps its first tag; rationale as reason codes; `getDebrief()` scores once.
>
> **For later sessions.** EP-12d's brief note says what the frame gives it (matching, the
> discussion-item listing, the generic property walk) and what it adds (`index` in the scoring
> input for visible medications and `byTime`, "resolvable" read from TAXONOMY §3); three
> frictions are recorded in the handoff (node refs without a tree, yield-tag hygiene, the
> allergy gap now visible as `not-loggable`).
