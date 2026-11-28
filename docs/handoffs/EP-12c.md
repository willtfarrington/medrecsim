# EP-12c handoff — Debrief data contract + golden harness

**Status:** complete — four owner decisions at pickup and two before the commit, 2026-11-28 (see
"Owner decisions"); the push of `main` is the owner's · **Date:** 2026-11-28 · **Brief:**
roadmap/EP-12c-debrief-data-golden-harness.md · **Commits:** `1e66114` (the EP-12c commit; the
roadmap row's done hash) and the done-hash commit, which records the hosted runs below.

## Completed scope

1. **Inbox IN-3** (devenv EP-13): noted, no new work (EP-11c had acted; OT-2 is ticked); the
   corrected Node dates are a dated addendum under D-ROAD-006, the owner's choice.
2. **The owner's ruling** on the debrief's "earliest-knowable", recorded as **D-PED-003** with a
   pointer addendum under clinical-model.md §4 "Debrief data contract".
3. **The debrief data** (`packages/engine/src/debrief/`): the event log derived from the action
   log (`events.ts`), the within-reach rule (`knowable.ts`), the per-discrepancy triple and the
   joins (`index.ts`), the contract's types (`types.ts`); `getDebrief()` returns it beside the
   subscores. Two scoring helpers exported for reuse, logic unchanged: `actionTargetMedKeyOf`
   (action-safety) and `dueAtMinutes` (uncertainty).
4. **The golden harness:** `test-support/golden.ts` (script reader, runner, stable serializer,
   case folders, one compile per run), `tests/golden/{vitest.config.ts, golden.test.ts,
   README.md}`, three exemplar scripts and their snapshots, `pnpm run golden` (also in `verify`),
   CI stage 6, the pull-request template's wording, snapshots in `.prettierignore`.
5. **Tests:** `debrief/debrief.test.ts` (21); the no-composite test walks the debrief data.

## The seam after EP-12c

```ts
session.getDebrief(): DebriefResult
  // { available: false, reason: 'not-signed', message }
  // | { available: true, subscores: Subscores, debrief: DebriefData }
DebriefData = {
  caseId, t0Iso,
  events: DebriefEvent[],            // the event log, below
  discrepancies: DiscrepancyDebrief[],
  actionEntries: ActionEntryCard[],  // every authored action-set entry, by band
  defaultBandForUnlisted,
  rationaleMenu: { key, text, citationIds }[],
  expectedEscalations: { expectedEscalationId, channelId, required, whyText, dueAtMinutes,
                         discrepancyIds, citationIds }[],
  hints: { hintId, targetDiscrepancyId, nudgeText, directedText, revealSourceText,
           revealSourceRef }[],
  actualUse: { actualUseId, medKey, regimenId, status, detailText,
               knowability: { mark, knowableVia }, lastTakenTime }[],
  teachingNotes: { teachingNoteId, anchor, title, summaryText, citationIds }[],
  citations: CitationRecord[],       // each record any card names, once, in citations.yaml order
  signature: { atMinutes, seq, artifacts },  // the frozen workspace
}
DebriefEvent (every one: kind, seq = its action's log position, atMinutes) =
  source-opened        { sourceId, sourceType, costMinutes, revealed }
  artifact-examined    { artifactId, sourceId, costMinutes, revealed }
  question-asked       { treeId, nodeId, sourceId, interlocutor, viaInterpreter, reliability,
                         costMinutes, revealed }
  escalation-initiated { channelId, channel, attempt, outcome (awaiting-response |
                         voicemail-left | busy | closed), latencyMinutes, respondsAtMinutes,
                         retryAfterMinutes, nextOpensAtMinutes }
  escalation-awaited   { channelId, attempt, waitedMinutes }         // at when the wait began
  source-available | escalation-response (+ revealed) | escalation-retry-available |
  escalation-window-opens  { …ids, firedAtMinutes }  // atMinutes = the authored instant
  workspace-edited     { artifact: working-history | discrepancy-log | action-list,
                         change: added | changed | removed, medKey, entryId?, before, after }
  hint-shown           { hintId, tier, targetDiscrepancyId }
  signed               {}
revealed = { claimIds, allergyClaimIds }   // first reveals only
DiscrepancyDebrief = { discrepancyId, title, medKey, type, mechanism, secondaryMechanisms,
  acceptedClassifications, urgency, severity, reversibility, timeToHarm, tier,
  resolutionExpectation, scoring, freezeNoteText, teachingNoteId, citationIds, regimenId,
  actualUseId, claims (+ eventTime, documentationTime, revealedAtMinutes, revealedVia),
  allergyClaims (same), entryId,
  paths: { detectability, units: { ref, knowableAtMinutes, accessedAtMinutes }[],
           knowableAtMinutes, completedAtMinutes }[],
  earliestKnowable: { atMinutes, pathIndex } | null,
  accessed: { atMinutes, pathIndex } | null,
  logged: { atMinutes, seq } | null }
```

New exports: `DebriefData`, `DebriefEvent`, `DEBRIEF_EVENT_KINDS` and the event and card types.
`ENGINE_STATE_VERSION` stays 2: no action or state-shape change, and the debrief is never stored.

## Snapshot format and serializer notes

- **Where:** `medrecsim/tests/golden/<case-id>/`, a folder per case named by its case id
  (`cNN-<slug>`; any other folder is ignored). `<name>.script.json` is authored;
  `<name>.snapshot.json` is written by the harness only.
- **Script:** `{ "description": string, "actions": LearnerAction[] }`, the exact log, ending in
  its one `{ "type": "sign" }`; the reader checks every entry with the engine's
  `isLearnerAction`, and the runner fails on the first refused action, naming its position and
  the engine's error code.
- **Snapshot:** `{ artifacts, case: { contentVersion, id }, debrief, logHash, script:
  { actionCount, name }, subscores }`. `logHash` = `sha256:` + hex SHA-256 of
  `stableStringify(log)` (UTF-8). The case is compiled from its bundle with drafts included, once
  per run, in a temporary folder; `compiledFrom` (a local path) never enters a snapshot.
- **Serializer** (`stablePrettyJson`): keys sorted by code point at every level, arrays in
  order, `undefined` members dropped (as JSON does), non-finite numbers as `null` (via
  `stableStringify` for primitives), two-space indent, LF, one trailing newline, UTF-8 with
  non-ASCII kept (the exemplar's em dashes). Byte-identical across runs: a rule changed and
  reverted, then `--update` twice, restored the identical SHA-256.
- **Compare:** Vitest file snapshots (`toMatchFileSnapshot`), exact text. With `CI` set a missing
  snapshot fails and nothing is written (checked: three missing snapshots failed in CI mode);
  locally a missing one is written on first run (documented in the folder's README). A snapshot
  without a script fails the run. The folder's `vitest.config.ts` roots at the workspace so
  Vite's cache never lands among the case folders.

## The pull-request template's golden flag, as landed

```markdown
## Golden snapshots (owner review required if checked)

- [ ] This pull request **updates golden-case snapshots** (the
      `*.snapshot.json` files under `medrecsim/tests/golden/`,
      rewritten with `pnpm run golden --update`). I have explained
      below which scoring or debrief behavior changes and why it is
      intended. A snapshot update is a scoring-semantics change and
      is merged only after the owner's review.
```

## OQ-6 and OQ-8, restated

- **OQ-6 (bulk-cite allowed and scoring-neutral).** `history/seed-from-source` writes one
  unverified line per visible claim of the source, keeping existing lines; it scores exactly as
  the same lines written one by one — a test compares the two sessions' subscores byte for byte,
  and the `hint-using` script seeds from the imported list. Its debrief shows one
  `workspace-edited` event per seeded line.
- **OQ-8 (golden updates guarded by the PR-template flag + owner review; CI hard-block available
  if drift is observed).** CI fails on any snapshot difference and never writes a snapshot; only
  `pnpm run golden --update` rewrites one, and the template's flag marks the pull request for the
  owner's review. No CI rule blocks a pull request that changes a snapshot file: the hard block
  stays available if drift is observed.

## Readiness note for EP-14 (what a case bundle must author for scoring to run)

The engine scores whatever is authored and lists, not counts, what is missing; for C01's
subscores and debrief to say something, its bundle authors:

1. **Discrepancies** with the five axes, at least one detectability path that is not
   `irreducible` (paths are OR-ed, units AND-ed), `involves` naming the medication (a
   discrepancy with none cannot be logged and is listed, not counted), `acceptedClassifications`
   for every type and mechanism pair a learner may defensibly log, a `resolutionExpectation`,
   citations and a teaching note.
2. **Evidence yield tags** (`evidenceYield`): `critical` units give coverage items and feed
   prioritization; `low-yield` units are prioritization's "read first"; U3/U4 discrepancies need
   a critical unit on a path, or their prioritization item is listed, not counted.
3. **Action sets:** a `defaultBandForUnlisted`; accepted and partially accepted entries with a
   `rationaleKey` from the rationale menu (rationale match judges only keyed entries);
   partially accepted entries with a `shortfallText`; unsafe entries with a cited
   `mechanismOfHarm`; each entry's medication named directly or through its discrepancy.
4. **Expected escalations:** `required: true` for the ones scored, with a `byTime` where
   timeliness is taught (initiated later is partially met).
5. **Actual-use state** with knowability marks: an `irreducibly-uncertain` fact gives a
   false-certainty item for its medication, judged on its history line (D-SCOR-006).
6. **Hints:** one per target discrepancy, all three grades, the reveal grade's `sourceRef`.
7. **Teaching notes** with cited summaries, and every citation id resolving in
   `citations.yaml` (the debrief resolves each once).
8. **Golden scripts** for C01 under `tests/golden/<C01's case id>/`: full credit, hint-using
   and an unsafe path at least; their snapshots join the owner's clinical review.

## Owner decisions (presented interactively 2026-11-28; outcomes recorded)

| # | Decision | Owner's answer | Outcome |
|---|---|---|---|
| 1 | The debrief's earliest-knowable rule | Within reach (recommended; not the fastest possible path, not within reach gated by documentation time) | `debrief/knowable.ts`; D-PED-003 |
| 2 | IN-3's disposition | The inbox line plus a dated addendum to D-ROAD-006 (recommended; not the inbox line only) | Ticked; the addendum corrects 2026-11-10 to 2026-10-29 (26.13.0) and 2026-11-12 (26.13.1) |
| 3 | Hosted CI and the snapshot-break demo | A scratch branch, three runs, then deleted (recommended; not a local demo only) | See "Hosted CI and the snapshot-break demo" |
| 4 | The pull-request template's golden wording | Name the command and the folder (recommended; not today's wording) | As landed above |
| 5 | CHANGELOG wording (shown in full) | The intro clause and two Added bullets (recommended; not one shorter bullet) | Applied |
| 6 | How the rule is recorded | D-PED-003 and an appendix pointer (recommended; not the brief and handoff only) | DECISIONS.md; clinical-model.md §4 addendum |

Commits run under the autopilot (crw D-22); the push of `main` is the owner's.

## Decisions logged (reversible technical, D-EXEC-003)

- **Where the debrief data lives:** beside the subscores in `getDebrief()`, built in
  `src/debrief/` outside the evidence-only core (it reads the reference layer), cached with the
  subscores for the frozen state.
- **The event log is a second fold:** the applied log is folded again through the same reducer
  and each action's events are read from what it changed; nothing new is recorded during play.
  An action that changes nothing (a line set to what it was, a seed with every line present)
  yields no event; a refusal during the second fold would be an engine fault and throws.
- **Event order within an action:** a call or a wait first, then the triggers the clock crossed
  (at their authored instants, in firing order, each with the minute it was crossed), then the
  access the action's cost paid for (at the minute after the cost), then edits, hints and the
  signature. Minutes never decrease along the log (a test checks it).
- **What a call met** (`outcome`) is read back from the escalation record and the channel's
  window at the call (a zero-latency answer has already arrived by the time the record is
  read); `latencyMinutes` is the response's due minute less the call's.
- **The triple:** `accessed` and `earliestKnowable` take the earliest qualifying path (the first
  path index on a tie) and skip `irreducible` paths; `logged` is the first find's position
  (`matchDiscrepancies`, as detection times it) and the clock after it (a find costs no time).
- **Joins:** every authored action-set entry is carried (not only those a line matched), so the
  debrief can show the accepted alternative beside an unsafe choice; an entry's medication
  follows action safety's rule (`actionTargetMedKeyOf`). Citations are collected from every
  card and resolved once; ids that do not resolve are dropped (INV-CIT-001 forbids them).
- **Numbers** in the debrief data: minutes (instants end in `AtMinutes`; durations
  `costMinutes`, `latencyMinutes`, `waitedMinutes`), log positions (`seq`), attempts and path
  indexes. The no-composite test's allowlist grew by exactly those, and it now lets
  `asOfMinutes` (a working-history line's pre-T0 stamp) be negative and nothing else.
- **The golden run is its own Vitest config**, not a project of the workspace run, so stage 4
  never runs it and stage 6 shows its result alone; CI runs stage 6 whenever install succeeded,
  even after an earlier stage failed, so a scoring change shows its snapshot diff in the same
  run.
- **Scripts** are test data on the placeholder exemplar (every clinical string
  `PLACEHOLDER — not reviewed`), no clinical content.

## Verification results (2026-11-28 — Windows 11, Node 26.13.1, pnpm 12.23.0)

| Check | Result |
|---|---|
| `pnpm verify` (lint, format, typecheck, tests, content stage, golden, build, checks) | passes: 31 files, 333 tests; validate 0 errors (3 warnings, as before); 35/35 negative fixtures; schema export current; golden 6 tests; 15,281 B gz = 5.0 % (unchanged: no app code reads the debrief yet); no-network, SPDX (200 files), asset hygiene, claims, action pins (7), layer separation all PASS |
| Engine tests | 20 files, 191 tests (21 new in `debrief/debrief.test.ts`) |
| Golden, CI mode, no snapshots | 3 failed "mismatched", nothing written |
| Golden after `--update` | 3 written; CI mode then 6/6 |
| Local snapshot break | a find after a reveal-source hint scored met (`detection.ts`): `hint-using` failed with the diff (`partially-met` → `met`, `found-with-support` → `logged-accepted-classification`, the standard tally 1 → 2 met), the other two passed; `--update` rewrote that one file only; reverted, `--update` again restored the original bytes (SHA-256 `7f92190b…238955`) |
| Hint, extra-evidence and unnecessary-escalation properties | pass unchanged |
| No-composite test | passes over the debrief data too (the walk counts its numbers) |

## Hosted CI and the snapshot-break demo

On the owner's word (decision 3), three runs on `scratch/ep-12c` (CI runs on `scratch/**`
pushes), each pushed only after the previous run had finished (a new push cancels a running one
on that branch); `main` was not pushed.

| Run | Commit | What it carried | Result |
|---|---|---|---|
| 46202105070 | `1e66114`, the EP-12c commit | the harness and snapshots as committed | success: `build-test` ubuntu and windows, 26 steps each; the new "Golden harness" step passed 6 of 6 on both, so the snapshots written on Windows match on Linux byte for byte |
| 46202257497 | `f0e015b`, scratch only | one scoring rule changed: D-SCOR-004 (2)'s comparison reversed in `scoring/detection.ts`, so a find after a reveal-source hint no longer counts as found with support; snapshots not updated | failure on both jobs: the Test step (four D-SCOR-004 (2) unit tests in `detection.test.ts`) and the Golden harness step, which ran after the failed stage as designed: `hint-using replays to its snapshot` mismatched (1 failed, 5 passed), its diff `"outcome": "partially-met"` → `"met"`, `found-with-support` → `logged-accepted-classification`, the standard tier's tally `met` 1 → 2 and `partiallyMet` 1 → 0; Build and the later steps skipped |
| 46202422458 | `a30bbc7`, scratch only | the revert, a tree identical to `1e66114` | success on both jobs, 26 steps each, the Golden harness 6 of 6 |

The remote branch and the local break and revert commits were deleted afterwards (`git
ls-remote` lists no `scratch/*`); `main` never carried them. The owner's push of `main` runs
Pages on the EP-12c tree, expected green as run 46202105070 was.

## Changed files

**New:** `medrecsim/packages/engine/src/debrief/{types, events, knowable, index}.ts` and
`debrief/debrief.test.ts`; `medrecsim/packages/engine/src/test-support/golden.ts`;
`medrecsim/tests/golden/{vitest.config.ts, golden.test.ts}`;
`medrecsim/tests/golden/c00-exemplar-scaffold/{full-credit, hint-using, unsafe-path}.{script,
snapshot}.json`; `roadmap/EP-12c-debrief-data-golden-harness.md`; `docs/handoffs/EP-12c.md`.

**Modified:** engine `session.ts`, `index.ts`, `scoring/{action-safety, uncertainty}.ts` (two
exports), `scoring/no-composite.test.ts`, `tsconfig.test.json`; `medrecsim/package.json`
(`golden`, `verify`); `medrecsim/.prettierignore`; `medrecsim/tests/golden/README.md`;
`.github/workflows/ci.yml` (stage 6); `.github/PULL_REQUEST_TEMPLATE.md`; `DECISIONS.md`
(D-PED-003; the D-ROAD-006 addendum); `roadmap/appendices/clinical-model.md` (§4 addendum);
`roadmap/README.md` (the row's link; EP-12c's note retired; notes for EP-14, EP-18, EP-24);
`roadmap/inbox.md` (IN-3); `CHANGELOG.md`.

Untouched by design: the schema, the content bundles, `docs/clinical/**`, `docs/CLAIMS.md`, the
other briefs, `docs/manual-changes.md` (nothing a user sees or does changed: no app surface reads
the debrief yet), and `roadmap/owner-tasks.md` (the owner's own uncommitted tick of OT-2 is left
as it is).

## Found along the way (for EP-20, EP-24 and the post-EP-19 re-plan)

1. **Irreducible paths:** the triple skips a path marked `irreducible`, while sufficiency
   (EP-12b) counts any completed path. They can differ only if an irreducible path's units can
   all be accessed, which INV-DISC-003 (EP-20) forbids; that validator closes the gap.
2. **Not in the debrief data yet:** the reference regimen (a discrepancy's `regimenId` points at
   it) and replay checkpoints (OQ-7). EP-24 adds what it needs with a golden update for the
   owner's review.
3. **A local first run writes a missing snapshot** (Vitest's default outside CI); CI never
   does. A pull request with a script and no snapshot fails CI.
4. **A no-op action yields no event:** re-setting a line to the same value, or a seed when
   every line exists, leaves no trace in the debrief's timeline although it is in the log.

## Parked → final-roadmap.md

none.

## Next eligible EPs

**EP-13** (formulary wave 1) is next in table order; EP-14 (case C01) now waits only on EP-13.
EP-15 and EP-20 remain eligible by their dependency cells.
