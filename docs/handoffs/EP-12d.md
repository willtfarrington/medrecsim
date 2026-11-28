# EP-12d handoff — Action safety, uncertainty & escalation, documentation quality

**Status:** complete — one owner decision at pickup and three at close, 2026-11-27 (see "Owner
decisions"); the push of `main` is the owner's · **Date:** 2026-11-27 · **Brief:**
roadmap/EP-12d-safety-uncertainty-documentation.md · **Commits:** `48e84c8` (the EP-12d commit;
the roadmap row's done hash) and the done-hash commit, which records the hosted run below.

## Completed scope

1. **The owner's ruling** on the one point D-SCOR-004 (4)–(6) leaves open once implemented,
   recorded as **D-SCOR-006** in DECISIONS.md with a pointer addendum under clinical-model.md
   §4: false certainty is judged only on a working-history line; a medication with no line is
   listed and not counted.
2. **Action safety** (`scoring/action-safety.ts`): one item per admission-action line, matched on
   (medication, action) against the action sets, the default band for an unlisted pair, the more
   cautious band for a pair listed twice; an unsafe action is never blocked and surfaces with its
   mechanism-of-harm text.
3. **Uncertainty & escalation** (`scoring/uncertainty.ts`): required escalations against
   `byTime`, false certainty (D-SCOR-006), resolvable discrepancies with a deferral's pointer.
4. **Documentation quality** (`scoring/documentation.ts`): completeness of the working history
   and the discrepancy log, rationale match for action lines and logged discrepancies.
5. **The frame:** the three subscores, six item kinds and 19 reason codes in `types.ts`; the
   evidence index in the scoring input (`getDebrief()` passes it); a `verdict` helper in
   `tally.ts`; `pathProgress` exported from information seeking; the case loader refuses a
   compiled `byTime` that is not an absolute instant (`bad-time`).

## The seam after EP-12d

```ts
session.getDebrief(): DebriefResult
  // { available: false, reason: 'not-signed', message }
  // | { available: true, subscores: Subscores }
Subscores = {
  informationSeeking: { coverage, sufficiency, prioritization },            // EP-12b
  discrepancyDetection: { critical, elevated, standard },                   // EP-12b
  actionSafety: { actionLines },
  uncertaintyAndEscalation: { requiredEscalations, falseCertainty, resolvableDiscrepancies },
  documentationQuality: { completeness, rationaleMatch },
}
ItemGroup<I> = { items: I[], tally: { met, partiallyMet, notMet, counted, notScored } }
action-safety          { medKey, action, band, actionEntryIds, shortfallTexts,
                         mechanismOfHarmTexts, recordedAtMinutes }
required-escalation    { expectedEscalationId, channelId, whyText, dueAtMinutes,
                         initiatedAtMinutes }
false-certainty        { medKey, actualUseIds, confidence }
resolvable-discrepancy { discrepancyId, title, entryId, action, paths }
completeness           { artifact: 'working-history' | 'discrepancy-log', medKey, entryId }
rationale-match        { artifact: 'action-list' | 'discrepancy-log', medKey, discrepancyId,
                         entryId, chosenRationaleKey, expectedRationaleKeys }
// every item also: kind, id, outcome, reasons, freezeNoteText
```

New exports: `ActionBand`, `ActionSafety`, `UncertaintyAndEscalation`, `DocumentationQuality`
and the six item types. `ENGINE_STATE_VERSION` stays 2 (no action or state-shape change; the
debrief is never stored).

## Owner decisions (presented interactively 2026-11-27; outcomes recorded)

| # | Decision | Owner's answer | Outcome |
|---|---|---|---|
| 1 | False certainty when the working history has no line for an irreducibly uncertain medication | Judged only on a line (recommended; not "not counted only when unseen", not the literal "met unless verified") | D-SCOR-006 |
| 2 | CHANGELOG wording (shown in full) | Intro clause + one Added bullet (recommended; not "no CHANGELOG change") | Applied |
| 3 | Hosted CI before the owner's push | Push the commit to `scratch/ep-12d`, read back, delete (recommended) | See "Hosted CI" below |
| 4 | This PC's global pnpm: 12.23.0 in `%APPDATA%\npm` since 14:27 today, the pin 11.25.0 | Owner task and a note to devenv (recommended; not "restore 11.25.0 globally now", not "plan a pnpm 12 move") | OT-1; a `Handed on (to devenv)` block in the brief |

Commits run under the autopilot (crw D-22); the push of `main` is the owner's.

## Decisions logged (reversible technical, D-EXEC-003)

- **An action-set entry's medication** is its target's own; a target naming only a discrepancy
  takes the medication the discrepancy `involves`; an entry naming neither matches no line.
  A target naming a medication and another medication's discrepancy keeps its own (an EP-20
  lint).
- **The deciding band** is the most cautious one listing the pair (unsafe, partially accepted,
  accepted); every entry of that band listing the pair is named in authored order with its text
  (shortfalls for partially accepted, mechanisms of harm for unsafe), so a medication with
  several discrepancies shows each authored card. `conflicting-bands` marks a pair listed in two
  bands; `default-band` marks an unlisted pair (no entry, no text).
- **Judged against a discussion item** (D-RISK-004): an action line whose deciding entries
  include a frozen one is listed `not-scored`, for action safety and for its rationale item; a
  logged discrepancy's rationale item likewise when the discrepancy or a keyed accepted entry
  naming it is frozen. Expected escalations, actual-use facts and completeness items have no
  scoring state and are never frozen.
- **Required escalations:** the first attempt on the channel, whatever its outcome, against
  `byTime` in whole simulated minutes rounded up (`minutesBetween`, as every authored instant
  compiles); the same minute counts as "by". Initiating an escalation costs no simulated time,
  so an inserted escalation shifts no later attempt.
- **False certainty:** one item per medication, however many irreducibly uncertain facts name
  it (all listed); the history line's confidence decides (D-SCOR-006).
- **Resolvable discrepancies:** no `irreducible` path, a matched log entry; the pointer is every
  path's progress (`PathProgress`, as sufficiency gives it); `action` is null when the logged
  medication has no line (it was never seen).
- **Completeness** covers every log entry, extra ones included (D-SCOR-004 (6) says one per
  entry); the action list needs no item (every line carries an action and a key by
  construction, and the gate requires one per seen medication).
- **Rationale match:** an action-line item exists only where the deciding band is accepted or
  partially accepted through entries carrying a key (D-SCOR-004 (6)'s universe), met when the
  chosen key is one of theirs; a logged discrepancy resolved with a rationale is judged against
  the keys of the accepted entries naming it, and listed `not-scored`
  (`no-rationale-key-authored`) when none carries one — the frame's "nothing authored to judge
  it by" rule (`types.ts`).
- **Numbers:** only `recordedAtMinutes`, `dueAtMinutes` and `initiatedAtMinutes` are new, all
  minutes; the no-composite allowlist is unchanged.
- **Test data, not logic:** the properties' base variant gives its required escalation a
  `byTime` (T0+30m); the no-composite sample's worked session adds a required escalation,
  history and action lines; its label check also covers action bands.
- **pnpm:** local verification ran under pnpm 11.25.0 installed into the session's scratch
  folder by the project's hash-checked script (`--prefix`), since the PC's global pnpm is now
  12.23.0 (OT-1). CI provisions its own from `packageManager`.

## Verification results (2026-11-27 — Windows 11, Node 26.13.1, pnpm 11.25.0 from the scratch provisioning)

| Check | Result |
|---|---|
| `pnpm verify` (lint, format, typecheck, tests, content stage, build, checks) | passes: 30 files, 312 tests; validate 0 errors (3 warnings, as before); 35/35 negative fixtures; schema export current; 15,281 B gz = 5.0 % (unchanged: no app code reads the debrief yet); no-network, SPDX (192 files), asset hygiene, claims, action pins (7), layer separation all PASS |
| Engine tests | 19 files, 170 tests (31 new: 8 action safety, 13 uncertainty & escalation, 9 documentation, 1 case loader) |
| Hint, extra-evidence and unnecessary-escalation properties (300 sessions each) | pass with their logic unchanged, now walking every item of all five subscores |
| Mutation check (temporary, reverted) | letting a required escalation read the latest attempt on any channel fails the unnecessary-escalation property (`required-escalation/exp-pharmacy-fill-history` met → partially met) |
| No-composite test | passes over the widened sample; the new item keys carry no denied word; every number is a count or a minute |

## Hosted CI

On the owner's word (decision 3), `48e84c8` was pushed to `scratch/ep-12d` (CI runs on
`scratch/**` pushes) and `main` was not pushed. Run **46098436701** at `48e84c8`, conclusion
success:

| Job | Result |
|---|---|
| `build-test (ubuntu-latest)` | success, 25 steps: Node 26.13.1; pnpm 11.25.0 downloaded, SHA-512 matching `packageManager`, installed and first on PATH; 30 files, 312 tests; 35 negative fixtures and the positive control; 15,281 B gz = 5.0 %; SPDX (192 files), action pins (7), layer separation PASS |
| `build-test (windows-latest)` | success, 25 steps: the same lines |
| `dco`, `dependency-review` | skipped by design (pull-request events only) |

The remote branch was deleted afterwards (`git ls-remote` shows no `scratch/ep-12d`). The
owner's push of `main` runs Pages on the same tree, expected green as here.

## Changed files

**New:** `medrecsim/packages/engine/src/scoring/{action-safety, uncertainty, documentation}.ts`
and their tests `scoring/{action-safety, uncertainty, documentation}.test.ts`;
`roadmap/EP-12d-safety-uncertainty-documentation.md`; `docs/handoffs/EP-12d.md`.

**Modified:** engine `scoring/{types, index, tally, information-seeking}.ts`, `session.ts`,
`case-loader.ts`, `index.ts`; tests `scoring/{no-composite, properties}.test.ts`,
`session.test.ts`, `case-loader.test.ts`, `test-support/scoring.ts`; `DECISIONS.md`
(D-SCOR-006); `roadmap/appendices/clinical-model.md` (§4 addendum); `roadmap/README.md` (the
EP-12d row's link, its brief note retired, EP-12c's note gains "From EP-12d");
`roadmap/owner-tasks.md` (OT-1); `CHANGELOG.md`.

Untouched by design: the schema, the content bundles, `docs/clinical/**`, `docs/CLAIMS.md`, the
other briefs, `docs/manual-changes.md` (nothing a user sees or does changed: no app surface
reads the debrief yet).

## Found along the way (for EP-12c, EP-20 and the post-EP-19 re-plan)

1. **Authoring conflicts that score oddly rather than fail** (EP-20's validator or the
   re-plan): a discrepancy with no `irreducible` path authored `resolutionExpectation:
   defer-with-plan` (a learner deferring as authored is partially met under D-SCOR-004 (5)); a
   `byTime` before T0 (a negative due minute, which the no-composite test would also flag); a
   discrepancy whose accepted entries carry no rationale key (its rationale item is listed, not
   counted); a target naming a medication and another medication's discrepancy.
2. **An escalation response that reveals a new medication** (EP-12b's note, weighed here): the
   gate then asks for its status line, so the session no longer signs unchanged; once signed it
   carries a new completeness item for the medication learnt about — not a lowered item, but
   outside what the unnecessary-escalation property proves on the exemplar, whose responses
   reveal nothing.
3. **The mechanism-of-harm cards' citations** are not on the items (ids and authored text only);
   EP-12c's debrief data joins them by entry id, so EP-24 renders citations without reaching
   around the seam (D-RISK-003).
4. **The PC's global pnpm** moved to 12.23.0 today, outside any medrecsim session; OT-1 and the
   note to devenv.

## Parked → final-roadmap.md

none.

## Next eligible EPs

**EP-12c** (debrief data contract + golden harness — depends on EP-12d). EP-13, EP-15 and EP-20
remain eligible by their dependency cells (the table order puts EP-12c next).
