---
ep: 11c
title: "pnpm 12: the pin, its provisioning and the PC's pnpm (D-ROAD-007)"
size: M
model: claude-opus-5-5
effort: max
status: done
---

# EP-11c — pnpm 12: the pin, its provisioning and the PC's pnpm

**Size:** M · **Type:** implementation (toolchain) · **Core/Stretch:** core · **Depends on:**
EP-11b (Node 26 LTS: the pin, engines and pnpm without Corepack) · **Blocks:** EP-12c (debrief
data contract + golden harness), and every later session that runs `pnpm` on this PC

## Context

The owner keeps pnpm 12 as this PC's global pnpm (OT-1, D-ROAD-007), while the project pins
11.25.0 with `pmOnFail: error`, so `pnpm` stops in `medrecsim/` unless a session installs the
pin into its scratch folder. This brief moves the project to a pnpm 12 release, locally and in
CI, keeping what EP-11b built (ADR-4 addendum; DEPENDENCY-POLICY §5.4, §8): the version and
hash in `package.json#packageManager` as the one source of truth, nothing run unless it matches
a hash the repository pins, and pnpm refusing any other version. The roadmap's brief note for
EP-11c carries the facts checked at planning (2026-11-27): pnpm 12 is a native CLI whose binary
comes from per-platform optional dependencies (`@pnpm/exe.<os>-<arch>`) that neither
`scripts/provision-pnpm.mjs` nor the `packageManager` hash covers; installed with scripts
ignored, its bins stay `sh` placeholders.

**Session start (2026-11-28, about 14:18 EST).** Launched from clauderoadmapwrangler into VS
Code with claude-opus-5-5 at max effort. Read first: CLAUDE.md, DECISIONS.md (D-ROAD-005 …
007), the roadmap (EP-11c the first unchecked row, its brief note), EP-12d's completion note,
EP-11b's handoff, the files EP-11b built (`package.json`, `pnpm-workspace.yaml`, `.npmrc`,
`scripts/provision-pnpm.mjs`, `ci.yml`), DEPENDENCY-POLICY §5, §8 and §11, ADR-4,
SECURITY-BASELINE rows C2 and C3, both READMEs, the CHANGELOG and `docs/manual-changes.md`.
`roadmap/owner-tasks.md` and `roadmap/inbox.md` hold nothing open. The tree is clean at
`e67ff2b`. On this PC: Node 26.13.1; `pnpm --version` outside the workspace answers 12.23.0 from
`%APPDATA%\npm` (npm's shims, written 2026-11-27 14:27). devenv's memory now answers the brief
note's open "what installed it": UniGetUI's update run of 2026-11-27 ran
`npm install pnpm@12.23.0 --global`.

**Survey (2026-11-28; the registry, the GitHub advisory database and the tarballs, read in
scratch).**

- **Releases.** `latest` 12.23.0 (2026-11-22), `next-12` 12.24.0 (2026-11-26), 80 releases on
  the 12 line; pnpm 11 still maintained (11.29.0, 2026-11-22). The wrapper and the
  `@pnpm/exe.*` packages of 12.23.0 and 12.24.0 are published by GitHub Actions trusted
  publishing with SLSA provenance, and each downloaded tarball matches the registry's
  integrity. The win32-x64 binary package is 24.5 MB packed (one 54 MB `pnpm.exe`), linux-x64
  27.6 MB; neither has scripts or bins. The PC's `pnpm.exe` equals the registry's 12.23.0
  binary by SHA-512.
- **Advisories.** None affects a stable 12.x release (the one 12.x advisory covers
  12.0.0-alpha.0 to alpha.5) or 11.25.0.
- **The wrapper.** `pnpm@12.23.0` (1.2 MB, 499 files) carries `sh` placeholders for its four
  bins (`pnpm`, `pn`, `pnpx`, `pnx`), `install.js`, `native-binary.mjs`, a Corepack entry
  (`bin/pnpm.mjs`) and a `dist/` payload (node-gyp and a downloader). `preinstall` links the
  host's binary over the four bins (on Windows also as `.exe`, rewriting `bin`); `postinstall`
  has npm regenerate its shims. The binary infers `dlx` from the name it runs under. Without a
  platform package, `bin/pnpm.mjs` downloads a binary at first use, checked with registry
  signing keys, not against a pin.
- **pnpm 12 pins itself in the lockfile.** Under a 12.x `packageManager` pin, every pnpm
  command writes a first YAML document into `pnpm-lock.yaml`, `packageManagerDependencies`,
  holding the SHA-512 of the wrapper and of all 16 platform packages; a frozen install fails
  with `ERR_PNPM_FROZEN_LOCKFILE_WITH_OUTDATED_LOCKFILE` until it is there.

**Trial (2026-11-28; scratch worktrees at `e67ff2b`, Node 26.13.1, the verified 12.23.0 binary
alone in a scratch folder first on PATH, a scratch store, cache and `PNPM_HOME`).**

| # | Trial | Result |
|---|---|---|
| T1 | The bare `pnpm.exe` (no wrapper), outside the workspace and under the old pin | 12.23.0; under `pnpm@11.25.0` `ERR_PNPM_BAD_PM_VERSION` |
| T2 | Pin `pnpm@12.23.0+sha512.<wrapper hash>`; `pnpm config get` for the six settings | 1440, `{}`, true, true, true, error: all read from `pnpm-workspace.yaml`; no `ERR_PNPM_UNRECOGNIZED_WORKSPACE_SETTINGS` |
| T3 | The lockfile after `pnpm --version`, a plain install and a frozen install | +177 lines, the `packageManagerDependencies` document only; the v9 document byte-identical; 206 packages; all 238 entries pass pnpm 12's supply-chain check; the frozen install passes |
| T4 | `pnpm verify` | green: 30 files, 312 tests, 35 negative fixtures, 15,281 B gz, every check (45 s) |
| T5 | Root `engines.node` `>=24.14.1 <25` (`engineStrict`) | `ERR_PNPM_UNSUPPORTED_ENGINE`; exit 1 |
| T6 | jsdom@31.0.1's lockfile `engines.node` narrowed to `^24.15.0` | `ERR_PNPM_UNSUPPORTED_ENGINE` for jsdom@31.0.1; exit 1 |
| T7 | Pin 12.23.0, the lockfile without its block, frozen install | `ERR_PNPM_FROZEN_LOCKFILE_WITH_OUTDATED_LOCKFILE`; lockfile untouched; exit 1 |
| S1 | `pmOnFail: error`, pnpm 12.24.0 running, pin 12.23.0 | `ERR_PNPM_BAD_PM_VERSION`; exit 1 |
| S2 | `pmOnFail: download`, the same | first run fetched and ran 12.23.0; the second warned "cannot find the path specified" and ran 12.24.0, exit 0 |
| S3 | `download`, the lockfile's win32-x64 integrity altered | `ERR_PNPM_PNPM_ENGINE_IDENTITY_MISMATCH` (registry signature over the pinned bytes) as a warning, then ran 12.24.0; exit 0 |
| S4 | `download`, the lockfile's wrapper integrity altered | the same warning; ran 12.24.0; exit 0 |
| S5 | `download`, the `packageManager` hash zeroed, the lockfile intact | fetched and ran 12.23.0: the `+sha512` is not checked |
| N1 | npm 11.20.0 `install --global --ignore-scripts --omit=optional <wrapper.tgz>` | fetched `@pnpm/exe.win32-x64` from the registry anyway (2 packages) |
| N2 | The same `--offline` against an empty cache, then the binary linked over the bins and `npm rebuild` | 1 package; shims point at `pnpm.exe`; `pnpm` and `pn` answer 12.23.0 in PowerShell and cmd |

What it means: pnpm 12's own version switch now checks pinned bytes, but the lockfile's, and
under `download` a failed check or run falls back to whatever pnpm is running with a warning, so
only `pmOnFail: error` refuses another version. The lockfile pins the binaries, so the
provisioning can take each binary's hash from it. npm fetches the binary unchecked unless it
cannot reach the registry at all.

**Size at pickup.** The survey and the trial took about 15 minutes; the rework, the documents,
the PC and the hosted run fit the rest of an M: no split.

**Decided at pickup (the owner, 2026-11-28, through `AskUserQuestion`; each the recommended
option).**

1. **Provisioning: the script links the binary.** It checks the wrapper against
   `packageManager`'s hash and the host's binary package against the lockfile's, refusing
   unless the two pins agree; npm installs the wrapper offline against an empty cache, scripts
   ignored; the script extracts the binary, links it over the four bins and has npm regenerate
   its shims, so nothing from the tarballs runs while provisioning. *Alternatives:* the
   wrapper's own install script allowed (leaves the binary as a second global package); a bare
   binary in a folder of its own on PATH; pnpm's own switch (`pmOnFail: download`, S2–S5).
2. **The pin: 12.23.0,** the current `latest`, trialled end to end and byte-identical to the
   PC's pnpm. *Alternative:* 12.24.0 (`next-12`).
3. **`pmOnFail: error` stays, and UniGetUI skips pnpm:** an owner task to set UniGetUI to ignore
   pnpm's updates, so the PC's pnpm moves only when the pin does; devenv is told.
   *Alternatives:* keep `error` and let UniGetUI move pnpm (it stops in `medrecsim/` until the
   script runs again); `warn`.

## Safety & policy preconditions

- **Synthetic-only content:** n/a — toolchain only; no content, case or engine source changes.
- **Clinical sign-off (D-EXEC-003):** n/a — no clinical content or scoring semantics.
- **Harm language (D-SCOR-003):** n/a.
- **Leak prevention:** downloaded tarballs and trials stay in the session's scratchpad, each
  download in its own folder; the brief and the handoff carry versions, hashes and counts, and
  no machine path beyond the `%APPDATA%\npm` form the records already use; new and changed files
  are screened for paths, usernames and e-mail addresses before commit.
- **Licensing (D-DATA-006):** pnpm is a tool binary (DEPENDENCY-POLICY §8), never
  redistributed; no package enters the lockfile.
- **Accessibility (D-UX-004):** n/a — no learner-visible surface.
- **Security baseline (D-SEC-001):** no new `uses:`; the provisioning keeps its rule that
  nothing is installed before every hash matches; a change to the machine-wide pnpm is the
  owner's word.

## In scope

1. **Survey at pickup:** the current 12.x (dist-tags, release dates against
   `minimumReleaseAge`), advisories for pnpm 12, provenance of the wrapper and the
   `@pnpm/exe.*` packages; the wrapper's manifest, bins and install scripts read from its
   tarball, nothing run.
2. **Trial in a scratch worktree** under the chosen 12.x: the six settings
   (`minimumReleaseAge`, `allowBuilds`, `ignoreScripts`, `engineStrict`, `saveExact`,
   `pmOnFail`) read and honoured; `engineStrict` on the root and on a locked dependency;
   `pmOnFail: error` against a mismatched pin; whether pnpm 12's own version switch checks the
   pinned hash (`pmOnFail: download` with a wrong hash), tested, not assumed; a frozen install
   and whether the lockfile changes; `pnpm verify`.
3. **The provisioning for a native pnpm, chosen with the owner** (decision): rework
   `scripts/provision-pnpm.mjs` so that everything that runs is checked against hashes the
   repository pins, the binary included, and a tampered wrapper or binary installs nothing.
4. **The pin:** the exact 12.x in `packageManager` with its hash; whether `pmOnFail: error`
   stays (decision).
5. **This PC's pnpm** matched to the pin by the chosen route, on the owner's word (decision).
6. **CI:** `ci.yml`'s provisioning step.
7. **Documents:** DEPENDENCY-POLICY §5, §8 (EP-19 still reverifies) and §11; an ADR-4 addendum
   and its ADR index line; SECURITY-BASELINE rows C2 and C3; both READMEs; the comments in
   `pnpm-workspace.yaml`, `.npmrc` and the script; a CHANGELOG line on the owner's word; a
   `docs/manual-changes.md` section if the local start steps change.
8. **Records:** this brief's completion note, `docs/handoffs/EP-11c.md`, the roadmap row and
   its hash, a message to devenv for what changes on the PC, and the session memory that
   installs 11.25.0 into scratch retired.

## Out of scope

- A Node move: the Node 26 line stays; EP-19 reverifies tool binaries.
- The experimental `v13` lockfile format: not adopted; the lockfile stays v9 unless the trial
  shows pnpm 12 rewriting it on its own.
- pnpm 12's new features (`globalShims`, `permissions`, `trustPolicy`) unless the move needs
  one: parked in `final-roadmap.md` if worth keeping.
- Other tool binaries (gitleaks, `gh`, git): EP-19's reverification.
- Dependabot tracking `packageManager`: it does not, and the move stays a reviewed edit (§11).

## Owner checkpoints

- The provisioning route (step 3); the exact 12.x and `pmOnFail` (step 4); the PC's pnpm
  (step 5); a hosted run on a scratch branch (a push); the CHANGELOG wording; any scope change,
  a split included if the trial shows more than an M.

## Verification / acceptance

From the brief note: `pnpm --version` equals the pin in PowerShell and Git Bash on this PC; the
provisioning refuses a tampered wrapper or binary, installing nothing; a frozen install passes,
any lockfile change reviewed; `pnpm verify` green under Node 26.13.1; hosted CI green on both
lanes (a scratch branch on the owner's word); no current document names pnpm 11 as the
toolchain. A trial showing more than an M splits the row at pickup: the trial with the owner's
choice, then the move.

**Residual risk.** `--beside-node` runs only on the hosted runners, and no platform package
beyond win32-x64 and linux-x64 has been installed (no macOS run). Until OT-2 is done, UniGetUI's
next pnpm update stops `pnpm` in `medrecsim/` with `ERR_PNPM_BAD_PM_VERSION` (the script restores
the pin). The script's guard against packages fetched beside the wrapper is untested, since npm
offline cannot fetch. Whether GitHub's dependency graph, and with it Dependabot alerts (baseline
row A4) and dependency review (C7), reads a lockfile whose first YAML document is
`packageManagerDependencies` is checked on the scratch branch through the dependency-review
compare API; its outcome is in the completion note. `pnpm self-update` would bypass the script.
A pin move rewrites the lockfile's first document and is reviewed as a lockfile change
(DEPENDENCY-POLICY §11).

## Handoff

`docs/handoffs/EP-11c.md`: the survey, the trial table, the provisioning as built with its
refusal trials, the lockfile diff reviewed, the owner decisions, the PC's state before and
after, verification and the hosted run, the changed files, the risks.

## Parked → final-roadmap.md

none.

> **Completion note (2026-11-28; claude-opus-5-5/max, as launched; about 45 minutes of working
> time, 14:18 to 14:37 and 17:12 to the done-hash commit at about 17:37 EST, the owner's answers
> to the first round taking about 2 h 35 min of wall time).**
>
> **What was done.** medrecsim moved from pnpm 11.25.0 to **12.23.0**, locally and in CI.
> `scripts/provision-pnpm.mjs` now checks pnpm's wrapper against the hash in `packageManager`
> and this host's native binary package against the hash pnpm 12 itself records in
> `pnpm-lock.yaml` (a new first YAML document, `packageManagerDependencies`, pinning the wrapper
> and all 16 platform packages), refuses unless both pins agree and both downloads match,
> installs the wrapper with npm offline against an empty cache with no script run, and links the
> binary over pnpm's four commands itself. The trial found pnpm 12 reading all six workspace
> settings, refusing a wrong Node on the root and on a locked dependency, and passing a frozen
> install and `pnpm verify` with the lockfile's project document unchanged; its own version
> switch checks the lockfile's hashes but, under `download`, runs the installed pnpm with a
> warning when that check fails, so `pmOnFail: error` stays. This PC's pnpm was reinstalled by
> the script (12.23.0, the same binary bytes), and `pnpm --version` answers 12.23.0 in fresh
> PowerShell, cmd and Git Bash. `pnpm verify` passes under Node 26.13.1 and pnpm 12.23.0 (30
> files, 312 tests, 35 negative fixtures, 15,281 B gz, every check), and hosted CI on the scratch
> branch (run 46197178980 at `532dc42`) is green on both lanes, each provisioning its own binary
> (`linux-x64`, `win32-x64`) against the lockfile's pin. GitHub's dependency graph reads the
> two-document lockfile: its dependency-review compare finds no change between `main` and
> `532dc42`, where it does find EP-11b's `@types/node` move, so Dependabot alerts and dependency
> review keep seeing the project's packages. Full record:
> [docs/handoffs/EP-11c.md](../docs/handoffs/EP-11c.md).
>
> **Owner decisions.**
>
> | # | Decision | Owner's answer | Outcome |
> |---|---|---|---|
> | 1 | How the script installs pnpm 12's native binary | The script links the binary (recommended) | Built; refusals R1–R8′ in the handoff |
> | 2 | The exact 12.x | 12.23.0 (recommended) | `packageManager` and the lockfile's first document |
> | 3 | `pmOnFail` with UniGetUI moving the PC's pnpm | Keep `error`; UniGetUI skips pnpm (recommended) | Kept; OT-2; devenv told below |
> | 4 | This PC's pnpm | Run the script now (recommended) | Done: 12.23.0 by the script, the nested package UniGetUI's install left removed |
> | 5 | Hosted CI before the owner's push | Push the EP-11c commit to `scratch/ep-11c` and check GitHub's dependency compare (recommended) | run 46197178980 at `532dc42`: `build-test` ubuntu and windows green (25 steps each); compare `main`…`532dc42`: no dependency change; the branch deleted |
> | 6 | CHANGELOG wording (shown in full) | Under "Changed" (recommended) | Applied |
>
> Commits run under the autopilot (crw D-22): the EP-11c commit `532dc42` (the roadmap row's
> done hash), then the done-hash commit; the push of `main` is the owner's (GitHub's `main` is at
> `397c41d`, seven commits behind with the done-hash commit).
>
> **Routine choices** (logged in the handoff): the binary's hash read from the lockfile document
> pnpm writes rather than a file of our own; anchored regular expressions over that document;
> only the host's package downloaded; an owned ustar reader rather than the system `tar`; npm's
> global layout computed rather than read from `npm root`, whose output masks UUID-shaped path
> segments; the whole wrapper kept, only its commands replaced; a guard against anything npm
> installs beside the wrapper.
>
> **For later sessions.** Plain `pnpm` works on this PC again; the scratch-folder install of
> 11.25.0 is retired. OT-2 keeps UniGetUI off pnpm. A pin move follows DEPENDENCY-POLICY §11
> (the lockfile's first document rewritten and reviewed, then the script on each machine).

> **Handed on (to devenv).** Machine facts from medrecsim EP-11c (2026-11-28), following IN-14
> (medrecsim's OT-1 settled, 2026-11-27). (1) medrecsim now pins pnpm **12.23.0** with `pmOnFail: error`, and
> `%APPDATA%\npm`'s pnpm was reinstalled by medrecsim's `scripts/provision-pnpm.mjs` on the
> owner's word: the same version, the wrapper installed by npm offline with scripts ignored,
> the hash-checked `pnpm.exe` linked over `pnpm`, `pn`, `pnpx` and `pnx` (`.exe` and
> extensionless), `bin` rewritten to the `.exe` names and npm's shims regenerated; the nested
> `@pnpm/exe.win32-x64` package UniGetUI's install had left is gone. UniGetUI still lists pnpm
> 12.23.0 as an npm package and would update it; the owner's task OT-2 (medrecsim) sets it to
> ignore pnpm's updates, and once it moves anyway, `pnpm` in `medrecsim\medrecsim` stops with
> `ERR_PNPM_BAD_PM_VERSION` until that script runs again. (2) npm 11.20.0 ignores
> `--omit=optional` on a global install, and masks UUID-shaped path segments as `***` in what it
> prints (`npm root`, `npm prefix`), as it would a legacy token. (3) pnpm 12 records the pnpm a
> project pins (pnpm 12 or later in `packageManager`, or any `devEngines.packageManager`) in a
> first YAML document of `pnpm-lock.yaml`, `packageManagerDependencies`; a tool that reads only
> the first document sees none of the project's packages. Its own version switch checks those
> lockfile hashes, but under `pmOnFail: download` (the default) a failed check or run prints a
> warning and runs the installed pnpm: a project that pins another pnpm gets the PC's pnpm, not
> its pin, whenever the switch fails.
