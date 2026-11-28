# EP-11c handoff — pnpm 12: the pin, its provisioning and the PC's pnpm

**Status:** complete — six owner decisions ruled 2026-11-28 (see "Owner decisions"); the push of
`main` is the owner's · **Date:** 2026-11-28 · **Brief:** roadmap/EP-11c-pnpm-12.md ·
**Commits:** `532dc42` (the EP-11c commit; the roadmap row's done hash) and the done-hash
commit, which records the hosted run below.

## Completed scope

All eight in-scope items of the brief.

1. **Survey:** releases, advisories, provenance, the wrapper read from its tarball (the brief's
   "Survey").
2. **Trial** in two scratch worktrees (the brief's table T1–T7, S1–S5, N1–N2).
3. **Provisioning for a native pnpm** (owner decision 1): `medrecsim/scripts/provision-pnpm.mjs`
   reworked.
4. **The pin:** `packageManager` `pnpm@12.23.0+sha512.02da94ff…5975`; the lockfile's
   `packageManagerDependencies` document; `pmOnFail: error` kept (decisions 2 and 3).
5. **This PC's pnpm** installed by the script (decision 4).
6. **CI:** the provisioning step's name and the header comment in `ci.yml` (the command is
   unchanged: `node scripts/provision-pnpm.mjs --beside-node`).
7. **Documents:** DEPENDENCY-POLICY (status, §4, §5.1, §5.2, §5.4, §8, §11), ADR-4 (status and an
   addendum) and the ADR index, SECURITY-BASELINE rows C2 and C3, both READMEs, the comments in
   `pnpm-workspace.yaml`, `.npmrc` and the script, CHANGELOG (decision 6),
   `docs/manual-changes.md`.
8. **Records:** brief, this handoff, roadmap row, OT-2, a message to devenv.

## What pnpm 12 changes

pnpm 12 is a native program. The `pnpm` npm package (the wrapper, 1.2 MB) carries `sh`
placeholders for its commands `pnpm`, `pn`, `pnpx` and `pnx`; the binary (54 MB on win32-x64)
comes from one of 16 optional packages, `@pnpm/exe.<os>-<arch>`, and the wrapper's
`preinstall`/`postinstall` links it over the placeholders and regenerates npm's shims. The
`+sha512` in `packageManager` covers the wrapper alone. Under a 12.x pin, every pnpm command
records the pin in the lockfile's first YAML document, `packageManagerDependencies`, with the
SHA-512 of the wrapper and of all 16 platform packages; a frozen install fails while it is
missing or stale. pnpm 12's own version switch checks those lockfile hashes (with a registry
signature) and ignores the `packageManager` hash, and under `pmOnFail: download` it runs the
installed pnpm, with a warning, whenever its check or its run fails.

## Provisioning as built

`scripts/provision-pnpm.mjs` (Node standard library only):

1. reads the version and the wrapper's hash from `packageManager`, and from the lockfile's
   first document the SHA-512 of the wrapper and of this host's package (`win32-x64`,
   `linux-x64`, `linux-x64-musl`, `darwin-arm64`, …, named as the wrapper's
   `native-binary.mjs` names them); refuses unless the lockfile pins the same version and the
   same wrapper hash;
2. downloads both tarballs from the registry and refuses unless each SHA-512 matches its pin;
   nothing is written before both match;
3. installs the wrapper with the npm bundled beside Node (`npm install --global
   --ignore-scripts --offline --cache <empty temp folder>`): offline against an empty cache, npm
   can install the verified file and nothing else, so the optional platform packages are skipped
   as unreachable (npm 11.20.0 fetches them otherwise, even under `--omit=optional`, trial N1);
   refuses if anything appears beside the wrapper;
4. extracts the binary from its verified tarball (a small ustar reader over `zlib`) and places
   it over the four commands, as the wrapper's `install.js` would: on Windows as `<name>.exe`
   and `<name>` (hard links), the wrapper's `bin` rewritten to the `.exe` names and npm's shims
   regenerated (`npm rebuild --global --ignore-scripts`, offline); elsewhere over the
   placeholders with mode 755;
5. checks that the `pnpm` first on PATH reports the pinned version (not with `--prefix`).

Nothing from either tarball runs during provisioning. Flags as before: none (npm's global
folder), `--beside-node` (CI), `--prefix <dir>` (trials).

**Trials** (Windows 11, Node 26.13.1, npm 11.20.0; copies of the script against tampered copies
of `package.json` and `pnpm-lock.yaml` in scratch folders):

| # | Trial | Result |
|---|---|---|
| R0 | Untampered, `--prefix` | installed (515 files); `pnpm` and `pn` 12.23.0 from PowerShell, cmd and Git Bash; `pnpx`/`pnx` resolve to their shims |
| R1 | Wrapper bytes differ from both pins (the two pins agreeing on a wrong hash) | "SHA-512 mismatch for …/pnpm-12.23.0.tgz … Nothing was installed."; exit 1; prefix empty |
| R2 | win32-x64 binary bytes differ from the lockfile pin | "SHA-512 mismatch for …/exe.win32-x64-12.23.0.tgz"; exit 1; prefix empty |
| R3 | `packageManager` hash differs from the lockfile's wrapper hash | "pin different pnpm 12.23.0 wrappers; nothing was installed."; exit 1; prefix empty |
| R4 | Lockfile without `packageManagerDependencies` | refused, naming the fix (run pnpm 12.23.0 here, review the diff); exit 1; prefix empty |
| R5 | No pinned binary for this host | "pins no @pnpm/exe.win32-x64@12.23.0 for this host"; exit 1; prefix empty |
| R6 | Unknown argument | usage error; exit 1 |
| R7 | `packageManager` without a hash | format error; exit 1 |
| R8 | Default mode, another `pnpm` (answering 9.9.9) earlier on PATH | installed, then "another pnpm comes first"; exit 1 |
| R9 | Default mode, npm's global prefix (a scratch folder) on PATH | "installed and first on PATH"; exit 0 |
| R8′ | Default mode where npm's global folder path holds a UUID-shaped segment | refused before installing: npm masks such segments as `***` in its output, so the script asks for `--prefix` |

The guard in step 3 (packages beside the wrapper) was not exercised: npm offline cannot fetch.

## The lockfile change, reviewed under §9

`git diff` of `medrecsim/pnpm-lock.yaml`: +177 lines, none removed — a first YAML document:

| Entry | Version | Integrity | Publisher | Provenance | Scripts |
|---|---|---|---|---|---|
| `pnpm` (wrapper; `importers['.'].packageManagerDependencies`) | 12.23.0 | sha512-AtqU/68T… (= `packageManager`'s hash) | GitHub Actions trusted publishing | SLSA v1 | `preinstall`/`postinstall` (never run: §8) |
| `@pnpm/exe.<os>-<arch>` × 16 (optional, `os`/`cpu`/`libc` tagged) | 12.23.0 | one each; win32-x64 sha512-OnbBaQWQ… and linux-x64 sha512-vu/N1nUJ… match the downloaded tarballs | GitHub Actions trusted publishing | SLSA v1 (checked for win32-x64, linux-x64) | none |

Published 2026-11-22 13:21 UTC (six days before the move; `minimumReleaseAge` 1440 passed). The
project document (`lockfileVersion: '9.0'`, 238 entries) is byte-identical; no package added or
removed; THIRD-PARTY.md unchanged (no runtime change; pnpm is never redistributed).

## Verification results (2026-11-28 — Windows 11, Node 26.13.1, pnpm 12.23.0)

| Check | Result |
|---|---|
| `pnpm --version` on this PC after the script, in fresh PowerShell, cmd and Git Bash, outside and inside `medrecsim/` | 12.23.0 everywhere ✔ |
| `pnpm install --frozen-lockfile` on the final tree | lockfile passes pnpm 12's supply-chain check (238/238); "Lockfile is up to date"; no file changed ✔ |
| `pnpm verify` on the final tree | lint, Prettier clean, typecheck (svelte-check 467 files 0/0, tsc), **312 tests** (30 files), content validate 0 errors (the 3 known warnings), **35** negative fixtures + positive control, schema export current, compile, build, budget **15,281 B gz = 5.0 %**, no-network, SPDX (192), assets, claims, action pins (7), layer separation — all PASS, exit 0 (40 s) ✔ |
| Engine enforcement and the pin under pnpm 12 | trials T5–T7 and S1 ✔ |
| Provisioning refusals | R1–R8′ ✔ |
| Hosted CI, scratch branch `scratch/ep-11c` at `532dc42` (run 46197178980) | `build-test` ubuntu and windows green (25 steps each): "pnpm 12.23.0 and @pnpm/exe.linux-x64 downloaded" on ubuntu, "… @pnpm/exe.win32-x64 …" on windows, "each SHA-512 matches its pin", "installed and first on PATH" (`--beside-node`); frozen install with pnpm v12.23.0; 312 tests (30 files), 35 fixtures, 15,281 B gz, SPDX 192 and 7 action pins on both lanes. `dco` and `dependency-review` skipped by design on push; the branch deleted after ✔ |
| GitHub's dependency graph on the two-document lockfile | `GET …/dependency-graph/compare/397c41d…532dc42` (GitHub's `main` against the EP-11c commit): no change; the control, EP-11b's `54e632e^…54e632e`, lists the `@types/node` and `undici-types` moves in `medrecsim/pnpm-lock.yaml`. GitHub reads the project document and ignores the pin document, so Dependabot alerts (A4) and dependency review (C7) keep seeing the 206-package closure; pnpm itself is not in the graph (`main`'s SBOM: 257 npm entries, no `pnpm`) ✔ |
| Leak screen over new and modified files | 0 hits (paths, usernames, e-mail) ✔ |
| No current document names pnpm 11 as the toolchain | remaining mentions are dated history (EP-8 and EP-11b text kept by design) ✔ |

## This PC (owner decision 4)

Before: `%APPDATA%\npm` held pnpm 12.23.0 from UniGetUI's update run of 2026-11-27 (`npm
install pnpm@12.23.0 --global`, the wrapper's scripts run; the binary nested as
`node_modules\pnpm\node_modules\@pnpm\exe.win32-x64`). The script replaced it with the same
version: npm "removed 1 package, and changed 1 package"; the binary over the four commands
(`pnpm.exe` SHA-512 `f3114b54…`, the verified one), `bin` rewritten to the `.exe` names, npm's
shims regenerated (`pnpm.cmd` → `node_modules\pnpm\pnpm.exe`), "installed and first on PATH".
UniGetUI still lists pnpm 12.23.0 (an npm global package) and would update it: OT-2.

## Owner decisions (presented interactively 2026-11-28; outcomes recorded)

1. **Provisioning.** Options: the script links the binary (recommended); the wrapper's own
   install script allowed; a bare binary in a folder of its own on PATH; pnpm's own switch
   (`pmOnFail: download`). **Ruling: the script links the binary** → the script above.
2. **The pin.** Options: 12.23.0 (recommended); 12.24.0 (`next-12`). **Ruling: 12.23.0.**
3. **`pmOnFail` and UniGetUI.** Options: keep `error` and set UniGetUI to skip pnpm
   (recommended); keep `error` and leave UniGetUI; `warn`. **Ruling: keep `error`; UniGetUI
   skips pnpm** → OT-2; devenv told.
4. **This PC's pnpm.** Options: run the script now (recommended); leave it. **Ruling: run it** →
   done (above).
5. **Hosted CI before the owner's push.** Options: push the EP-11c commit to `scratch/ep-11c`
   and check GitHub's dependency compare (recommended); no push. **Ruling: push** → below.
6. **A CHANGELOG line** (wording shown in the question). Options: under "Changed"
   (recommended); under "Security"; none. **Ruling: under "Changed".**

## Decisions logged (reversible technical, D-EXEC-003)

- The binary's hash is read from the lockfile document pnpm writes, not kept in a file of our
  own: one copy, written and checked by pnpm itself, reviewed in every lockfile diff.
- The lockfile is parsed with anchored regular expressions over its first document (the script
  runs before any dependency is installed); anything unexpected refuses.
- Only the host's binary package is downloaded; all 16 stay pinned in the lockfile.
- The host target is named as the wrapper names it (`-musl` on a Linux without glibc).
- An owned ustar reader extracts the binary rather than the system `tar` (Git Bash's GNU tar on
  the Windows runner and Windows' bsdtar differ); the binary is checked through its tarball.
- npm's global layout is computed (`<prefix>\node_modules` on Windows, `<prefix>/lib/node_modules`
  elsewhere) rather than read from `npm root`, whose output masks UUID-shaped path segments.
- The whole wrapper is kept (its `dist/` carries node-gyp for any other project's native builds
  under the shared global pnpm); only its commands are replaced.
- Trials ran in two scratch worktrees with a scratch store, cache and `PNPM_HOME`, and in
  scratch prefixes; the two default-mode trials ran under a UUID-free temporary folder, removed
  at close.

## Changed files

**EP-11c commit:** `medrecsim/package.json` (`packageManager`), `medrecsim/pnpm-lock.yaml`,
`medrecsim/scripts/provision-pnpm.mjs`, `medrecsim/pnpm-workspace.yaml` (comments),
`medrecsim/.npmrc` (comment), `medrecsim/README.md`, `README.md`, `.github/workflows/ci.yml`
(comment, step name), `CHANGELOG.md`, `docs/DEPENDENCY-POLICY.md`, `docs/SECURITY-BASELINE.md`,
`docs/adr/ADR-4-package-manager.md`, `docs/adr/README.md`, `docs/manual-changes.md`,
`roadmap/README.md`, `roadmap/owner-tasks.md`, `roadmap/EP-11c-pnpm-12.md`,
`docs/handoffs/EP-11c.md`.

**On the owner's machine (outside the repository):** `%APPDATA%\npm` — pnpm 12.23.0 reinstalled
by the script (above).

Untouched by design: application, engine, schema and content sources; DECISIONS.md (the move is
D-ROAD-007's, and the owner's rulings are technical, recorded here and in ADR-4);
THIRD-PARTY.md.

## Found along the way

1. **pnpm 12's own version switch falls back silently** under `pmOnFail: download`: a refused
   identity check (S3, S4) or a failed run (S2's second call: "cannot find the path specified"
   for the copy it had just downloaded) prints a warning and runs the installed pnpm, exit 0.
2. **npm 11.20.0 ignores `--omit=optional` on a global install** (N1).
3. **npm masks UUID-shaped segments in paths it prints** (`npm root`, `npm prefix`), as it
   would a legacy token.
4. **pnpm 12 accepted the `node_modules` pnpm 11 had linked**: the frozen install finished in
   1.5 s without relinking.
5. **Lockfile tools that read only the first YAML document** see the pnpm pin and none of the
   project's packages; pnpm's lockfile documentation says so. GitHub's dependency graph is not
   one of them (verification table), but any other scanner pointed at the lockfile should be
   checked the same way.

## Risks / notes for the next session

- **The owner's push of `main`** (GitHub's `main` is at `397c41d`, seven commits behind: EP-12b,
  EP-12d, the EP-11c row and this EP with their hash commits) runs Pages on the done-hash
  commit; expected green, as on the scratch branch.
- **`--beside-node`** runs only on the hosted runners (both lanes, the scratch run); there is
  no macOS run, and no platform package beyond win32-x64 and linux-x64 has been installed.
- **UniGetUI** updates the PC's pnpm until OT-2 is done; until then an update stops `pnpm` in
  `medrecsim/` (`ERR_PNPM_BAD_PM_VERSION`), and `node scripts/provision-pnpm.mjs` restores the
  pin.
- **`pnpm self-update`** would replace the script's install with one pnpm fetched itself; the
  pin moves only through §11's checklist.
- **When the pin moves**, any pnpm command at the new version rewrites the lockfile's first
  document; review it as a lockfile change (its hashes are the binaries'), then run the script
  on each machine.
- **Clean-machine quickstart** (RELEASE-CRITERIA G9) not run; on Linux or macOS a root-owned
  Node needs a user-writable npm prefix, as before.

## Parked → final-roadmap.md

none.

## Next eligible EPs

**EP-12c** (debrief data contract + golden harness, next by table order); EP-13, EP-15 and EP-20
remain eligible.
