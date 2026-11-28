<!-- SPDX-License-Identifier: MIT -->

# tests/golden

Golden-case regression (D-QA-001, D-DATA-003; architecture §6; EP-12c): authored action scripts
replayed through the engine, each run snapshotted with its workspace artifacts, the five
subscores, the debrief data and the action-log hash. The snapshots are the accepted-alternative
regression: any diff is a change of scoring or debrief behaviour, for the owner to review
(OQ-8).

## Layout

One folder per case, named by its case id (`cNN-<slug>`); other folders are ignored.

- `<name>.script.json` — authored: `{ "description": "...", "actions": [ ... ] }`, the exact
  action log in the engine's `LearnerAction` vocabulary, ending with its one `{ "type": "sign" }`.
  Every action must be accepted; a refusal fails the run with the action's position and the
  engine's error code.
- `<name>.snapshot.json` — written by the harness, never by hand or by a formatter (it is in
  `.prettierignore`): `{ artifacts, case, debrief, logHash, script, subscores }`.

`c00-exemplar-scaffold/` holds the three EP-12c scripts against the placeholder exemplar:
`full-credit` (every counted item met), `hint-using` (the whole hint ladder before one find, so
that find is "partially met — found with support"; a nudge elsewhere changes nothing) and
`unsafe-path` (a stopped medicine continued: the mechanism-of-harm card; a discrepancy missed).
Real case scripts arrive with their cases (C01 at EP-14).

## Snapshot format

Written by `stablePrettyJson` (`packages/engine/src/test-support/golden.ts`): object keys sorted
by code point at every level, arrays in their order, `undefined` members dropped, two-space
indent, LF line ends, one trailing newline, UTF-8 — the same bytes on every platform.

- `case` — `{ id, contentVersion }` of the compiled bundle (drafts included).
- `script` — `{ name, actionCount }`.
- `logHash` — `sha256:` and the hex SHA-256 of the log's `stableStringify` (sorted keys, no
  spaces).
- `artifacts` — the three learner artifacts at signature.
- `subscores` — `getDebrief().subscores`.
- `debrief` — `getDebrief().debrief`: the event log, the per-discrepancy triple and the joins.

No paths, clocks or app versions enter a snapshot.

## Commands

From `medrecsim/`:

- `pnpm run golden` — replay every script and compare (CI stage 6). In CI a missing snapshot
  fails; locally a missing one is written on first run.
- `pnpm run golden --update` — rewrite the snapshots from the current engine. Review the diff:
  a pull request that changes a snapshot ticks the template's **Golden snapshots** flag and is
  merged only after the owner's review.
- A new script: add `<name>.script.json`, run `pnpm run golden`, commit both files.
- A snapshot without a script fails the run: delete both together.
