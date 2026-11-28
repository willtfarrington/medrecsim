# ADR-4 — Package manager: pnpm workspaces, provisioned by Corepack

**Status:** accepted; provisioning and settings amended 2026-11-27 (EP-11b) and the pin moved
to pnpm 12 on 2026-11-28 (EP-11c), addenda at the end · **Date:** 2026-09-04 (EP-8) ·
**Implements:** D-ARCH-002/003 (monorepo
workspace on a Windows-native Node LTS toolchain), D-SEC-001/002 and DEPENDENCY-POLICY.md §5
(frozen lockfile, `ignore-scripts`, no unpinned execution) · **Reversibility:** moderate (a
lockfile swap plus CI edits; no code changes).

## Context

The architecture appendix §1 left "pnpm-or-npm workspaces" to this ADR and named pnpm's strict
isolation as a supply-chain criterion (§8). Both candidates satisfy the functional need (a
four-package workspace with one lockfile). The question is which one gives the dependency policy
the most enforcement for free. Build orchestrators (Turborepo, Nx) are rejected by the brief as
unnecessary supply-chain surface.

## Comparison

| Criterion | pnpm 11.25.0 | npm 11 workspaces |
|---|---|---|
| Phantom dependencies | Strict `node_modules` layout: a package can import only what it declares. Import mistakes surface immediately (seen during EP-8: `@eslint/js` and `globals` had to be declared explicitly). | Hoisted layout: any transitive package is importable from anywhere; undeclared imports go unnoticed until a hoisting change breaks them. |
| Lifecycle scripts | Blocked by default since pnpm 10; `allowBuilds: {}` keeps the allow-list explicit and empty. `.npmrc` `ignore-scripts=true` additionally applies. | `ignore-scripts=true` in `.npmrc` only. |
| Publication-age guard | `minimumReleaseAge` (default 1440 min in pnpm 11): a freshly published version — the window in which most registry compromises are caught — cannot be installed for a day. Set explicitly in `pnpm-workspace.yaml`. | No equivalent. |
| Lockfile | `pnpm-lock.yaml` v9, integrity hashes, supported by Dependabot (`package-ecosystem: npm`) and by `actions/dependency-review-action`. | `package-lock.json` v3. |
| Frozen install | `pnpm install --frozen-lockfile` (fails if the lockfile would change). | `npm ci`. |
| Provisioning | Not bundled with Node; provisioned by **Corepack** from the `packageManager` field, which pins the version *and* a SHA-512 of the tarball (`pnpm@11.25.0+sha512.5cde…`). Corepack ships with Node 24. | Bundled with Node. |
| Windows | Verified on the owner's Windows 11 machine (Git Bash and cmd shims); CI runs the windows lane. | n/a |
| Disk / speed | Content-addressable store; the 236-package workspace installs in ~10 s cold. | Comparable at this size. |

## Decision

**pnpm** (11.25.0, exact, hash-pinned in `medrecsim/package.json#packageManager`) with a single
workspace lockfile at `medrecsim/pnpm-lock.yaml`. Provisioned by Corepack (`corepack enable`
once per machine; CI runs `corepack enable` after `actions/setup-node`). No global pnpm install,
no third-party setup action.

Settings (all in `medrecsim/pnpm-workspace.yaml` and `medrecsim/.npmrc`):

- `minimumReleaseAge: 1440` — one-day publication age (pnpm 11 default, stated explicitly).
- `allowBuilds: {}` — no dependency may run install-time scripts; plus `ignore-scripts=true`.
- `engine-strict=true` with `engines.node >=24.14.1 <25` and `.nvmrc` = `24.14.1`.
- `save-exact=true` — direct dependencies are exact in every manifest.

## Consequences

- DEPENDENCY-POLICY.md §5.1 now reads `pnpm install --frozen-lockfile`; §8 records pnpm as a
  tool binary provisioned by Corepack (version + hash in the manifest, so it is not "unpinned
  execution").
- `.github/dependabot.yml`'s npm entry points at `/medrecsim`, where the lockfile lives.
- Pinning a version younger than one day fails the install by design; EP-8 therefore chose
  ESLint 10.9.1 and Vitest 4.1.11 over same-day releases. `minimumReleaseAgeExclude` exists for
  a deliberate exception and would be logged in the handoff that uses it.
- **Corepack revisit trigger:** Node 25 no longer bundles Corepack; when the project's LTS line
  moves past 24 (an R-phase boundary decision), provisioning switches to either the standalone
  Corepack package pinned in the lockfile or a hash-verified pnpm download in CI. Recorded in
  DEPENDENCY-POLICY.md §8.
- Local setup note (Windows): `corepack enable` writes shims next to `node.exe`; when Node is
  installed under *Program Files* that needs elevation, so the documented alternative is
  `corepack enable --install-directory <a user-writable directory on PATH>` (EP-8 used
  `%APPDATA%\npm`). Either way, `corepack pnpm …` works without enabling.
- The workspace root is `medrecsim/` (A-001, I-1); every pnpm command runs from there, and the
  CI workflows set it as the default working directory.

## Evidence at EP-8

Cold install from the committed lockfile on Windows 11 / Node 24.14.1: 236 packages, zero
lifecycle scripts run, `pnpm install --frozen-lockfile` re-run reports "Already up to date".
The full pipeline (`pnpm verify`) passes locally; the CI matrix result is recorded in the EP-8
handoff.

## Addendum (2026-11-27, EP-11b): pnpm without Corepack; settings where pnpm 11 reads them

The Corepack revisit trigger above was met when the project moved to Node 26 (D-ROAD-006):
Node 25 and later ship no Corepack. pnpm itself stays (11.25.0, hash-pinned in
`packageManager`); two parts of the decision change, on the owner's choice.

- **Provisioning.** `medrecsim/scripts/provision-pnpm.mjs` downloads the pinned version's
  registry tarball, refuses it unless its SHA-512 equals the hash in `packageManager`, installs
  it with the npm bundled with Node (lifecycle scripts ignored) and checks the `pnpm` first on
  PATH. CI runs it with `--beside-node` in place of `corepack enable`; a contributor runs it once
  per machine and again when the pin moves. It was chosen over the other exit named above, the
  standalone `corepack` package pinned in a lockfile of its own, which would add a dependency, a
  second kind of lockfile and a Dependabot entry. `pmOnFail: error` makes pnpm refuse to run at
  any other version: under the default, `download`, pnpm switches versions by itself without
  checking the pinned hash (an all-zero hash was accepted in a test).
- **Settings.** pnpm 11 reads only auth and registry settings from `.npmrc`, so
  `engine-strict`, `ignore-scripts` and `save-exact` there had not reached pnpm since this ADR
  (an install on the wrong Node only warned). They now sit in `pnpm-workspace.yaml` as
  `engineStrict`, `ignoreScripts` and `saveExact`, next to `minimumReleaseAge`, `allowBuilds`
  and `pmOnFail`; `.npmrc` keeps the npm equivalents for any npm run in the workspace.
  `engines.node` is `>=26.13.1 <27` and `.nvmrc` is `26.13.1`.

The settings list under "Decision" and the local setup note under "Consequences" describe the
EP-8 state and are kept as written. Evidence (Windows 11, Node 26.13.1, 2026-11-27): the
provisioning installs 11.25.0 and refuses a wrong hash, an unhashed pin and a shadowing `pnpm`
on PATH; with the settings moved, an install against an `engines` range that excludes the
running Node fails, and `pnpm verify` passes. Detail in `docs/handoffs/EP-11b.md`.

## Addendum (2026-11-28, EP-11c): pnpm 12, a native binary pinned in two places

The owner keeps pnpm 12 as this PC's global pnpm (D-ROAD-007), so the pin moves from 11.25.0 to
**12.23.0**. pnpm 12 is a native (Rust) program: the `pnpm` package is a wrapper whose four
commands are placeholders, and the binary comes from one of 16 platform packages,
`@pnpm/exe.<os>-<arch>`, which the wrapper's own install script links over those commands. The
`+sha512` in `packageManager` covers the wrapper alone. Three parts of the decision change, on
the owner's choice.

- **Where the binary's hash lives.** Under a 12.x pin, pnpm writes a first YAML document into
  `pnpm-lock.yaml`, `packageManagerDependencies`, holding the SHA-512 of the wrapper and of
  every platform package, and a frozen install fails until it is there. The committed lockfile
  is therefore the pin for the binaries; `packageManager` stays the source of the version and
  the wrapper's hash, and the provisioning refuses when the two disagree.
- **Provisioning.** `scripts/provision-pnpm.mjs` downloads the wrapper and this host's platform
  package, refuses unless each SHA-512 matches its pin, installs the wrapper with npm offline
  against an empty cache with scripts ignored (npm 11.20.0 fetches the platform package by
  itself otherwise, even under `--omit=optional`), and places the binary over the four commands
  itself, regenerating npm's shims on Windows; nothing from either tarball runs during
  provisioning. Chosen over running the wrapper's install script, which leaves the binary as a
  second global package, and over a bare binary in a folder of its own.
- **`pmOnFail: error` stays.** pnpm 12's own version switch now checks the bytes the lockfile
  pins (a tampered hash fails its registry-signature check), but under `download` a failed
  check or run only warns and runs the pnpm already installed, and it ignores the
  `packageManager` hash. An exact pin with `error` stops `pnpm` whenever the machine's pnpm moves,
  so UniGetUI, which moved it on 2026-11-27, is set to skip pnpm on this PC.

The six `pnpm-workspace.yaml` settings read unchanged under pnpm 12 (none unrecognised), and the
dependency closure in the lockfile's second document is unchanged. Evidence (Windows 11, Node
26.13.1, 2026-11-28): the trial table and the provisioning refusals in
`docs/handoffs/EP-11c.md`.
