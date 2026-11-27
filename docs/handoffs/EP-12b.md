# EP-12b handoff — Scoring frame, information seeking and detection

**Status:** complete — four owner decisions at pickup and two at close, 2026-11-27 (see "Owner
decisions"); the push of `main` is the owner's · **Date:** 2026-11-27 · **Brief:**
roadmap/EP-12b-subscores.md · **Commits:** `3fd8970` (the EP-12b commit; the roadmap row's
done hash) and the done-hash commit, which records the hosted run below.

## Completed scope

1. **The split.** EP-12b proved about twice an M at pickup and became EP-12b (this) and
   **EP-12d** (action safety, uncertainty & escalation, documentation quality), placed before
   EP-12c, which now depends on it; the owner's choice under D-ROAD-004. EP-12d's brief note in
   `roadmap/README.md` carries the original EP-12 brief's items (c)–(e) verbatim.
2. **The owner's rulings** on the points D-SCOR-004 leaves open once implemented, recorded as
   **D-SCOR-005** in DECISIONS.md with a pointer addendum under clinical-model.md §4:
   prioritization needs one path's critical units; an escalation is never the low-yield access;
   one tally per display tier and per item kind, never added together.
3. **The scoring frame** in `packages/engine/src/scoring/`, outside the evidence-only project
   (it reads the reference layer), called only by `getDebrief()` after signature:
   `access.ts` (first access and first own read per evidence ref), `matching.ts` (log entry ↔
   authored discrepancy, find time), `types.ts` (the result), `tally.ts`, `index.ts`
   (`scoreSession`).
4. **Information seeking** (`information-seeking.ts`): coverage, sufficiency, prioritization.
5. **Discrepancy detection** (`detection.ts`): display tiers, the bands, the reveal-source rule.
6. **The seam:** `getDebrief()` after signature returns `{available: true, subscores}`; the
   `not-implemented` reason is gone.

## The seam after EP-12b

```ts
session.getDebrief(): DebriefResult
  // { available: false, reason: 'not-signed', message }
  // | { available: true, subscores: Subscores }
Subscores = {
  informationSeeking: { coverage, sufficiency, prioritization },     // ItemGroup each
  discrepancyDetection: { critical, elevated, standard },            // ItemGroup per tier
}
ItemGroup<I> = { items: I[], tally: { met, partiallyMet, notMet, counted, notScored } }
item = { kind, id, outcome: 'met'|'partially-met'|'not-met'|'not-scored', reasons: ReasonCode[],
         freezeNoteText, …kind fields (ref / discrepancyId, title, paths, tier, urgency,
         severity, entryId, pathIndex, *AtMinutes) }
```

New exports: the result types (`Subscores`, `InformationSeeking`, `DiscrepancyDetection`,
`ItemGroup`, `Tally`, `ScoreItem` and its four item types, `PathProgress`, `ItemOutcome`,
`DisplayTier`, `ReasonCode`) and the token lists `ITEM_OUTCOMES`, `DISPLAY_TIERS`,
`REASON_CODES`. `scoreSession` is not exported: the seam is `getDebrief()`.
`ENGINE_STATE_VERSION` stays 2 (no action or state-shape change; the debrief is never stored).

## Owner decisions (presented interactively 2026-11-27; outcomes recorded)

| # | Decision | Owner's answer | Outcome |
|---|---|---|---|
| 1 | EP-12b proved about twice an M: how to run it | Split; EP-12d next (recommended; not all five in one long session) | Rows, brief note, dated note; EP-12c depends on EP-12d |
| 2 | Prioritization when a discrepancy has alternative paths | One path's critical units (recommended; not all of them, not the first) | D-SCOR-005 (1) |
| 3 | Can an escalation be the "low-yield access first"? | Never as low-yield (recommended; not "as any access" with the property scoped) | D-SCOR-005 (2) |
| 4 | Tallies and "no cross-tier arithmetic" | One tally per tier and per kind (recommended; not one per subscore) | D-SCOR-005 (3) |
| 5 | CHANGELOG wording (shown in full) | Intro clause + one Added bullet (recommended; not "no CHANGELOG change") | Added |
| 6 | Hosted CI before the owner's push | Push the commit to `scratch/ep-12b`, read back, delete (recommended) | See "Hosted CI" below |

Commits run under the autopilot (crw D-22); the push of `main` is the owner's.

## Decisions logged (reversible technical, D-EXEC-003)

- **Accessed / read per ref kind.** `source` opened, `claim` / `allergy-claim` revealed,
  `dialogue-node` asked (a node of that id in any tree: refs name nodes without their tree),
  `artifact` examined, `escalation-channel` answered (`answeredAtMinutes`; a response pending at
  signature is no access). A read is the same minus escalation answers and claims first revealed
  by one (D-SCOR-005 (2)). Refs are matched as strings, so the schema's zod-carrying parser is
  not imported into the engine runtime.
- **Matching** (EP-12a handed it on): per medication; a maximum matching on accepted
  classifications first (augmenting paths, discrepancies in authored order, entries in log
  order), then unpaired discrepancies take the medication's remaining entries in log order; an
  entry stands for one discrepancy at most; extra entries make no item. Accepted = the
  discrepancy's own (type, mechanism) or one of `acceptedClassifications`, exactly; a secondary
  mechanism counts only when listed there.
- **Find time** for the reveal-source rule: the first `discrepancy/set` in the log naming the
  discrepancy's medication with an entry id not matched, at signature, to another of that
  medication's discrepancies. One discrepancy per medication: logging, removing and re-logging
  keeps the first find; several: each find is timed by its own entry. The log index is compared
  with the hint's `seq`.
- **Detection bands.** An entry with no classification is "partially met — unclassified" (the
  only band between "logged with an accepted classification" and "absent"); a find both
  misclassified and after the reveal carries both reasons.
- **Not counted:** an item whose authored discrepancy is a discussion item (D-RISK-004) is listed
  `not-scored` with its freeze note and keeps its facts (paths, minutes); a discrepancy whose
  `involves` names no medication is `not-scored` / `not-loggable` until the post-EP-19 re-plan
  (no current content has one).
- **Yield tags:** a ref tagged twice keeps its first tag (EP-20 should lint the duplicate).
- **Rationale as codes:** each item carries reason codes for the score UI to word (EP-18), ids
  and authored text (titles, freeze notes); the engine writes no clinical prose (D-SCOR-003).
- **Every number is a count, a minute or a path index;** the no-composite test enforces it.
- **Caching:** the signed state is frozen, so `getDebrief()` scores once and returns the same
  object after.

## Verification results (2026-11-27 — Windows 11, Node 26.13.1, pnpm 11.25.0)

| Check | Result |
|---|---|
| `pnpm verify` (lint, format, typecheck, tests, content stage, build, checks) | passes: 27 files, 281 tests; validate 0 errors (3 warnings, as before); 35/35 negative fixtures; schema export current; 15,281 B gz = 5.0 % (unchanged: no app code reads the debrief yet); no-network, SPDX (186 files), asset hygiene, claims, action pins (7), layer separation all PASS |
| Engine tests | 16 files, 139 tests (42 new: 17 information seeking, 15 detection, 3 properties, 6 no-composite, 1 seam), including EP-12a's 1000-log determinism property |
| Hint property (300 sessions, each logging the hint's target at a random place) | a graduated hint changes no item except a find after its reveal-source grade; counters over three local runs: 129–154 sessions found with support, 146–171 unchanged |
| Extra-evidence property (300 sessions) | an access appended before signature never lowers an information-seeking item; 71–84 appends replay, 27–34 raise an item |
| Unnecessary-escalation property (300 sessions) | an escalation no required escalation names, inserted anywhere, never lowers any item; every insertion replays, 39–55 answered before signature |
| Mutation check (temporary, reverted) | letting an escalation's answer count as a low-yield read fails the escalation property (`prioritization/disc-alpha-commission` met → partially met) |
| No-composite test (62 signed sessions) | no key a composite would wear; numbers only as counts, minutes and path positions; each group's tally equals a count of its own items; no detection group mixes tiers; the package exports nothing named like a composite; the session has no accessor beyond the seam |

## Hosted CI

On the owner's word (decision 6), `3fd8970` was pushed to `scratch/ep-12b` (CI runs on
`scratch/**` pushes) and `main` was not pushed. Run **46048574370** at `3fd8970`, conclusion
success:

| Job | Result |
|---|---|
| `build-test (ubuntu-latest)` | success, 25 steps: Node 26.13.1 (tool cache); pnpm 11.25.0 downloaded, SHA-512 matching `packageManager`, first on PATH; 27 files, 281 tests; 35 negative fixtures rejected by name; 15,281 B gz = 5.0 %; layer separation PASS |
| `build-test (windows-latest)` | success, 25 steps: Node 26.13.1 (downloaded); the same lines |
| `dco`, `dependency-review` | skipped by design (pull-request events only) |

The remote branch was deleted afterwards (`git ls-remote` shows no `scratch/ep-12b`). The
owner's push of `main` runs Pages on the same tree, expected green as here.

## Changed files

**New:** `medrecsim/packages/engine/src/scoring/{types, tally, access, matching,
information-seeking, detection, index}.ts` and the tests `scoring/{information-seeking,
detection, properties, no-composite}.test.ts`; `medrecsim/packages/engine/src/test-support/
scoring.ts`; `roadmap/EP-12b-subscores.md`; `docs/handoffs/EP-12b.md`.

**Modified:** engine `session.ts`, `index.ts`, `session.test.ts`; `DECISIONS.md` (D-SCOR-005);
`roadmap/README.md` (dated note, rows EP-12b / EP-12d / EP-12c, EP-12d's brief note, critical
path); `roadmap/appendices/clinical-model.md` (§4 addendum).

Untouched by design: the schema, the content bundles, `docs/clinical/**`, `docs/CLAIMS.md`, the
other briefs, `docs/manual-changes.md` (nothing a user sees or does changed: no app surface
reads the debrief yet).

## Found along the way (for EP-12d, EP-20 and the post-EP-19 re-plan)

1. A `dialogue-node:` ref names a node without its tree; node ids are unique per tree only
   (INV-SHAPE-001), so two trees sharing a node id would make the ref ambiguous. Scoring takes
   either; EP-20 could require node ids unique per case.
2. A ref tagged with two yields, or an escalation channel tagged low-yield (which can now never
   act as one), is worth a lint at EP-20.
3. The allergy-record gap (EP-12a) now shows as a `not-loggable` detection item for any
   discrepancy that names no medication.

## Parked → final-roadmap.md

none.

## Next eligible EPs

**EP-12d** (action safety, uncertainty & escalation, documentation — depends on EP-12b), then
**EP-12c**. EP-13, EP-15 and EP-20 remain eligible by their dependency cells (the table order
puts EP-12d next).
