# Dependency policy (D-SEC-002)

**Status:** policy current as of 2026-11-28 (EP-11c: pnpm moved to 12.23.0, a native binary
shipped in per-platform packages, on the owner's choice; the provisioning script now checks the
wrapper against `packageManager`'s hash and this host's binary package against the hash pnpm 12
records in `pnpm-lock.yaml` (`packageManagerDependencies`, which pins the wrapper and all 16
platform binaries), installs nothing unless both match, and places the binary itself (§5, §8);
`pmOnFail: error` stays; no package added or removed. EP-11b: the project moved to Node 26.13.1, the
active LTS, and pnpm 11.25.0 reaches CI and contributors without Corepack, through a
hash-checked download, `medrecsim/scripts/provision-pnpm.mjs`, on the owner's choice (§5, §8);
`engineStrict`, `ignoreScripts` and `saveExact` now sit in `pnpm-workspace.yaml`, because pnpm
11 reads only auth and registry settings from `.npmrc` and had ignored the copies there since
EP-8; `@types/node` moved to the 26 line with Dependabot's major-version rule (§4, §9); no
package added or removed. EP-11a: Dependabot PRs #11 and #10, the
successors of #9 and #7, reviewed under §9 and merged on the owner's word; the §3 and §4
versions below updated, no package added to or removed from either table; `devalue` and
`source-map-js` re-resolved in the lockfile inside their parents' ranges, so no open Dependabot
alert matches a locked version; the machine's move to Node 26 recorded in §8, the project's own
move is EP-11b. EP-11: no new package; `@medrecsim/schema` (types,
vocab, version) and `@medrecsim/content-tools` (test fixtures only) linked into the engine as
workspace devDependencies; ESLint refuses value imports of `zod`, `yaml`, `fast-check` and the
content tools from engine sources. EP-10: §3a added — two vendored OFL fonts, no
new package; `@medrecsim/schema` linked into the app as a workspace devDependency. EP-9: `zod` and `yaml` added to §4 as dev/build
dependencies of the private schema and content-tools packages; the §3 runtime allowlist is
unchanged and ESLint now refuses `zod` and `yaml` imports from the app and engine. EP-8: §3 and §4 seeded from the toolchain
bootstrap, §5 and §8 updated to pnpm/Corepack and Node 24.14.1, gitleaks decision recorded) ·
**Owner:** repository owner · **Revisit trigger:** §9 and §11.

This document implements the dependency half of D-SEC-002 and is the detailed control for trust
boundary **B4 (dependencies → build)** in [THREAT-MODEL.md](THREAT-MODEL.md). It exists because a
dependency is the one thing that runs *inside* the build with the build's authority, bypassing
the review path that every other input goes through. The verified state of the related server
settings (Dependabot alerts, CodeQL, workflow permissions) is recorded in
[SECURITY-BASELINE.md](SECURITY-BASELINE.md); a suspected compromise is handled by
[INCIDENT-PROCEDURE.md](INCIDENT-PROCEDURE.md) §A and §C. Data dependencies are a different
question with a different answer: restricted datasets are never a dependency of any kind
([MIMIC-GATE.md](MIMIC-GATE.md)).

## 1. Presumption: minimal dependencies

The default answer to "should we add a dependency?" is **no**. A dependency is added only when
all of the following hold and are written down in the table it joins:

- the problem is real, present now, and not solvable in a small amount of owned code;
- the package is the narrowest thing that solves it (no frameworks for utilities);
- the checklist in §6 passes;
- for **runtime** dependencies, the owner has approved the addition (D-EXEC-003: runtime
  dependencies beyond the allowlist are owner-only, never delegated).

Justifications are written *per dependency*, in this file, at the time of adding. "Everyone
uses it" is not a justification; "the accessible-widget primitives it provides would take weeks
to reimplement to WCAG 2.2 AA and are the ADR-1 measured choice" is.

## 2. Classes of dependency

| Class | Definition | Governing rule |
|-------|-----------|----------------|
| **Runtime** | Any package whose code ships in the bundle served from GitHub Pages | Allowlist in §3; additions owner-only; each row justified; counted against the bundle budget (≤ ~300 KB gzipped initial JS, D-ARCH-007) |
| **Build / dev** | Compilers, bundlers, test runners, linters, formatters, type definitions, content-tooling packages that run in CI or on the owner's machine but never ship | Register in §4; agent-addable when the §6 checklist passes and the addition is logged in the EP handoff; still subject to frozen installs and `ignore-scripts` |
| **GitHub Actions** | Workflow steps pulled from the Marketplace or other repositories | §7: full-length commit SHA pins only; official (`actions/*`, `github/*`) preferred; minimal per-job permissions |
| **Tool binaries** | Native tools the workflow relies on but npm does not manage: Node LTS, gitleaks, `gh`, `git-filter-repo` | §8: version recorded; install source recorded; reverified at each R-phase boundary |
| **Source material** | Reference texts and assets, not code | Not governed here; see `source material/REGISTRY.md` (D-DATA-006) |

Transitive dependencies are dependencies. A direct package that drags in forty transitive
packages is evaluated as forty-one packages.

## 3. Runtime dependency allowlist

*Seeded at EP-8 (2026-09-04) from what the toolchain bootstrap actually installed and
presented to the owner for confirmation (EP-8 owner checkpoint). Exactly one runtime package
ships; workspace packages (`@medrecsim/engine`, `@medrecsim/schema`) are owned code, not
dependencies.*

| Package | Pinned version | Purpose and why owned code will not do | Licence | Install scripts | Gzipped contribution | Registry / THIRD-PARTY row | Approved (date) |
|---------|---------------|----------------------------------------|---------|-----------------|----------------------|----------------------------|-----------------|
| `svelte` | 5.59.1 | UI framework chosen by measurement in [ADR-1](adr/ADR-1-ui-framework.md) (SP-4). Reactive rendering, compile-time accessibility warnings, and the component model are not something a solo maintainer should hand-write to WCAG 2.2 AA. No network I/O. The compiler's own dependency closure (acorn, magic-string, …) is compile-time only and does not ship (the build's `bundle-manifest.json` lists exactly which packages are bundled). | MIT | none (blocked by `allowBuilds: {}`) | 15,281 B gz for the *entire* initial bundle at the hello-world shell with 5.59.1 (11,644 B with 5.57.0 at EP-11; 10,780 B at EP-8). The EP-11a growth is svelte's own runtime (5.59's custom-renderer API, 5.58's batching rework); `bundle-manifest.json` still lists `svelte` alone. App code included; whole-bundle figure re-measured by `check:budget` on every build | THIRD-PARTY.md generated row | 2026-09-04 — owner confirmation recorded in the EP-8 handoff; 5.59.1 merged on the owner's word 2026-11-26 (EP-11a) |

Rules specific to this table:

- Every row names the ADR that chose it where one exists (ADR-1 framework, ADR-2 validation
  library; see EP-8).
- The "Gzipped contribution" column is re-measured whenever the bundle-budget CI check moves by
  more than a trivial amount, and at every tagged release.
- Removing a row needs no approval; adding or replacing one does.
- No runtime dependency may perform network I/O. Boundary B7 (no network at runtime) is
  enforced by CSP and a CI invariant regardless, but a dependency whose *purpose* is network
  I/O fails this policy before it reaches that test.

### 3a. Vendored runtime assets (fonts)

Fonts ship with the application but are files, not packages: they enter through the §6
checklist (licence, identity, size, registry, notices) rather than the lockfile, and a new face
is an owner checkpoint like a runtime package (EP-10 brief). Rule: SIL OFL 1.1 only; self-hosted;
licence file vendored beside the font; provenance (upstream commit, hash, subset command) in a
README beside it; rows in `source material/REGISTRY.md` and `THIRD-PARTY.md`.

| Asset | Version | Purpose | Licence | Gzipped contribution | Rows | Approved (date) |
|---|---|---|---|---|---|---|
| Atkinson Hyperlegible Next (Latin subset, variable wght 200–800) | 2.001 | Document face (`--font-document`, ADR-8); legibility-designed (I/l/1, 0/O) for drug names and dose strings | OFL 1.1 | 34,080 B WOFF2 (already compressed; not JS, outside the D-ARCH-007 JS budget) | REGISTRY `FONT-ATKINSON-HYPERLEGIBLE-NEXT`; THIRD-PARTY "Fonts" | 2026-09-04 — EP-10 owner checkpoint (handoff) |
| Caveat (Latin subset, variable wght 400–700) | 2.000 | Handwriting face for authored artifacts (`--font-handwriting`, ADR-8); loaded only when an artifact uses it | OFL 1.1 | 77,480 B WOFF2 (lazy) | REGISTRY `FONT-CAVEAT`; THIRD-PARTY "Fonts" | 2026-09-04 — EP-10 owner checkpoint (handoff) |

## 4. Build and development dependency register

*Seeded at EP-8 (2026-09-04); versions current at EP-11b (2026-11-27).* Direct development
dependencies only; the full closure (236 packages in `medrecsim/pnpm-lock.yaml` at EP-8; 238
lockfile entries at EP-11a, 206 of them installed on Windows; the same counts at EP-11b and
EP-11c) is reviewed through the lockfile diff at each update.
"Install scripts" is *none run* for every row: pnpm blocks lifecycle scripts by default and the
allow-list is empty (ADR-4). Dev tooling is not redistributed, so it has no THIRD-PARTY row
(THIRD-PARTY.md says so in its "Development-time tooling" section). Manifest: `medrecsim/`
(root) unless noted.

| Package | Pinned version | Purpose | Licence | Install scripts | THIRD-PARTY row | Logged in |
|---------|---------------|---------|---------|-----------------|-----------------|-----------|
| `typescript` | 6.0.3 | Compiler / typechecker (6.x chosen over 7.0.2 because `typescript-eslint` and `svelte-check` do not yet support 7) | Apache-2.0 | none run | — | EP-8 |
| `vite` | 8.3.8 | Bundler and dev server (ADR-1/ADR-3) | MIT | none run | — | EP-8; EP-11a |
| `vitest` | 5.1.1 | Test runner (5.x since EP-11a; EP-8 chose 4.x over the day-old 5.0.0 major under `minimumReleaseAge`) | MIT | none run | — | EP-8; EP-11a |
| `@sveltejs/vite-plugin-svelte` (app) | 7.3.1 | Svelte compiler integration for Vite | MIT | none run | — | EP-8; EP-11a |
| `svelte-check` (app) | 4.7.8 | Typechecks `.svelte` files (`--fail-on-warnings` includes the compiler's a11y warnings) | MIT | none run | — | EP-8; EP-11a |
| `jsdom` (app) | 31.0.1 | DOM for component tests under Vitest | MIT | none run | — | EP-8; EP-11a |
| `fast-check` (engine) | 4.11.0 | Property-based tests ([ADR-6](adr/ADR-6-property-test-library.md)) | MIT | none run | — | EP-8; EP-11a |
| `eslint` | 10.15.0 | Linter (10.15.0 since EP-11a; EP-8 chose 10.9.1 over the same-day 10.10.0 under `minimumReleaseAge`) | MIT | none run | — | EP-8; EP-11a |
| `@eslint/js` | 10.0.1 | ESLint recommended rule set | MIT | none run | — | EP-8 |
| `typescript-eslint` | 8.73.0 | TypeScript parser + rules for ESLint | MIT | none run | — | EP-8; EP-11a |
| `eslint-plugin-svelte` | 3.24.1 | Svelte rules for ESLint (incl. a11y) | MIT | none run | — | EP-8; EP-11a |
| `eslint-config-prettier` | 10.1.8 | Disables formatting rules that conflict with Prettier | MIT | none run | — | EP-8 |
| `globals` | 17.14.0 | Browser / Node global declarations for ESLint | MIT | none run | — | EP-8; EP-11a |
| `prettier` | 3.10.1 | Formatter | MIT | none run | — | EP-8; EP-11a |
| `prettier-plugin-svelte` | 4.2.0 | Svelte support for Prettier | MIT | none run | — | EP-8; EP-11a |
| `@types/node` | 26.6.11 | Node type definitions on the pinned Node line (26.x since EP-11b; scripts, content-tools; schema tests only — the schema's evidence-layer project compiles with no Node types). DefinitelyTyped publishes no provenance (§5.6) | MIT | none run | — | EP-8; schema at EP-9; EP-11a; EP-11b |
| `zod` (schema) | 4.6.7 | Content-schema source of truth ([ADR-2](adr/ADR-2-validation-library.md)): typed schemas, inferred types, JSON Schema export. Declared as a `dependency` of the private `@medrecsim/schema` package because the package cannot function without it, but it is **not** on the §3 runtime allowlist: ESLint forbids importing it from `packages/app` and `packages/engine`, and `bundle-manifest.json` would expose it (EP-11a: Dependabot labels its alerts runtime; the local build and the deployed site's `bundle-manifest.json` both list `svelte` alone, and the built JS carries no zod code). Checklist §6: need — validation + type inference + editor schema from one definition, chosen by spike SP-5; owned-code alternative would be a hand-kept JSON Schema plus hand-kept types (drift); licence MIT; maintenance active (4.5.4 published 2026-08-29); no install scripts; zero new transitive packages; identity verified (`zod` by colinhacks); no network behaviour; no redistributed assets. | MIT | none run | — | EP-9; EP-11a |
| `yaml` (content-tools) | 2.9.1 | YAML parser for the content CLI only ([ADR-3](adr/ADR-3-build-time-content-compile.md): the runtime never parses YAML; ESLint forbids the import from `packages/app` and `packages/engine`). Chosen for its CST/line-position API (`LineCounter`, `Document.getIn`) that lets validator findings carry line numbers for GitHub annotations. Checklist §6: need — parse authored bundles at build time; owned-code alternative is no alternative (a YAML parser is not small); licence ISC; maintenance active (2.9.0 published 2026-05-11); no install scripts; zero new transitive packages; identity verified (`yaml` by eemeli); no network behaviour; no redistributed assets. | ISC | none run | — | EP-9; EP-11a |

**Licence notes on the transitive closure (2026-09-04):** 163 MIT, 19 Apache-2.0, 10 BSD-2-Clause,
9 ISC, 3 BSD-3-Clause, 2 BlueOak-1.0.0, 2 MIT-0, 1 CC0-1.0, **2 MPL-2.0** (`lightningcss` and
its Windows binary — Vite 8's built-in CSS transformer, build-time only, never redistributed;
accepted as a documented exception to §6.2's copyleft rule for *build tooling* by the owner at
EP-8, see the handoff), and 25 platform-specific binary packages (`@rolldown/binding-*`,
`lightningcss-*`, `fsevents`) that declare no `license` field in their own manifest but are
published under their parent package's licence (MIT / MPL-2.0 respectively). The
`dependency-review-action` allow-list in `ci.yml` mirrors this: §6.2's permissive set plus
`MPL-2.0` for that one build-time family.

**EP-11a (2026-11-26):** the closure installed on Windows is 206 packages: 160 MIT, 19
Apache-2.0, 10 BSD-2-Clause, 9 ISC, 3 BlueOak-1.0.0, 3 BSD-3-Clause and the same 2 MPL-2.0
(`lightningcss` and its Windows binary). The MIT-0 and CC0-1.0 packages left with jsdom 30's CSS
stack. One licence new to the lockfile, 0BSD (`tslib`), belongs to rolldown's wasm32 fallback
binding, which no CI lane and no local install fetches; 0BSD is on §6.2's list and the
dependency-review allow-list.

**EP-11b (2026-11-27):** `@types/node` 26.6.11 and its one dependency, `undici-types` 8.9.0
(published 2026-07-24 with provenance), replace 24.19.2 and 7.24.6; the closure keeps its size
and its licences (both MIT, no install scripts).

**EP-11c (2026-11-28):** `pnpm-lock.yaml` gains a first YAML document,
`packageManagerDependencies`, which pnpm 12 writes under a 12.x pin: `pnpm` 12.23.0 and its 16
`@pnpm/exe.<os>-<arch>` platform packages, each with its SHA-512. They are the package manager,
a tool binary (§8), not part of the installed closure; all are MIT and published by GitHub
Actions trusted publishing with provenance; the platform packages carry no install scripts and
the wrapper's never run (§8). The closure in the second document is unchanged (238 entries, 206
installed on Windows).

## 5. Installation and lockfile rules

1. **The lockfile is committed and authoritative.** CI and every fresh clone install with the
   frozen-lockfile command: `pnpm install --frozen-lockfile` from `medrecsim/` (package
   manager decided in [ADR-4](adr/ADR-4-package-manager.md); the lockfile is
   `medrecsim/pnpm-lock.yaml`). A lockfile change is a reviewable diff, never a side effect.
   pnpm itself comes first, from `node scripts/provision-pnpm.mjs` (§8). Under a pnpm 12 pin
   the lockfile also records pnpm itself (`packageManagerDependencies`, its first YAML
   document), and a frozen install fails while that record is missing or names another version
   (EP-11c).
2. **Install scripts are disabled**: `medrecsim/pnpm-workspace.yaml` sets `ignoreScripts: true`
   and keeps pnpm's lifecycle-script allow-list empty (`allowBuilds: {}`); `medrecsim/.npmrc`
   carries the npm equivalent, `ignore-scripts=true`, for any npm run in the workspace. pnpm
   (11 and 12) reads nothing but auth, registry and network settings from `.npmrc` (rechecked
   under 12.23.0 at EP-11c), so until EP-11b, when this item
   named only the `.npmrc` line, pnpm's own default and the empty allow-list did the blocking.
   A package that genuinely needs a build step at install time is either avoided or has that
   step approved by name there and reviewed, with the reason recorded in its row. The same file
   sets `minimumReleaseAge: 1440`: a version published less than one day ago cannot be
   installed, transitively included.
3. **One registry.** Packages come from the default public npm registry. No git URLs, no
   tarball URLs, no private or mirror registries, no `file:` links to paths outside the
   workspace.
4. **No unpinned execution.** CI never runs `npx <package>` or a `curl | sh` style installer
   against an unpinned version. Tools run from the lockfile or from a SHA-pinned action. pnpm
   runs only at the version `package.json#packageManager` pins (`pmOnFail: error` in
   `pnpm-workspace.yaml`): pnpm 11's own version switch fetched another version without checking
   the pinned hash (EP-11b), and pnpm 12's checks the bytes the lockfile pins but, under
   `download`, runs the pnpm already installed, with only a warning, when that check fails
   (EP-11c).
5. **Exact versions for direct dependencies** in the manifests where the package manager
   allows it (`saveExact: true` in `pnpm-workspace.yaml`; `save-exact=true` in `.npmrc` for
   npm); ranges are the lockfile's job, not the manifest's.
6. **Provenance when offered.** Where the registry shows a build-provenance attestation for the
   chosen version, the reviewer notes it; its absence is not disqualifying but is recorded.
7. **The Node line is enforced at install** (EP-11b). `engineStrict: true` in
   `pnpm-workspace.yaml` fails an install whose Node does not satisfy `engines.node` in
   `medrecsim/package.json` (`>=26.13.1 <27`), or a locked dependency's own `engines.node`,
   frozen installs included; `.nvmrc` names the exact version CI installs. Before EP-11b the
   setting sat only in `.npmrc`, so a wrong Node merely warned: jsdom 31, merged at EP-11a,
   declares Node `^24.15.0` on the 24 line and was installed under 24.14.1.

## 6. New-dependency checklist

Copied into the PR description or the EP handoff entry that adds the package. All items are
answered, not ticked.

1. **Need.** What breaks or what is not built without it? What is the owned-code alternative
   and why is it worse?
2. **Licence.** Permissive and compatible with MIT (code) and CC BY 4.0 (content): MIT, BSD,
   ISC, Apache-2.0, 0BSD, Unlicense, CC0, or OFL for fonts. Copyleft, source-available, or
   "non-commercial" licences fail. Dual-licensed packages are recorded under the licence
   actually relied on.
3. **Maintenance health.** Last release and last meaningful commit within roughly the past
   year; issues get responses; more than one person can publish, or the bus-factor is
   acknowledged in the row. Archived or "looking for maintainers" projects fail for runtime use.
4. **Install scripts.** `preinstall`, `install`, `postinstall`, `prepare` present? If yes, what
   do they do, and is the package still acceptable with scripts ignored (§5.2)?
5. **Size versus budget.** Runtime only: gzipped contribution measured in the real bundle
   against the ~300 KB budget (D-ARCH-007) and recorded in the row.
6. **Transitive footprint.** How many new packages enter the lockfile? Any of them with install
   scripts, network access, or unusual publishers?
7. **Identity.** Exact package name checked against typosquats; publisher matches the project's
   known maintainers; the version being added is the one the registry lists as latest stable or
   a deliberate pin with a reason.
8. **Network behaviour.** Does the package, or anything it pulls in, make network calls at
   runtime? If yes, it cannot be a runtime dependency (§3).
9. **Registry and notices.** THIRD-PARTY.md is regenerated (EP-8 script) so the licence text
   ships; if the package redistributes third-party assets (fonts, icon sets, data), a
   `source material/REGISTRY.md` row is added (D-DATA-006).
10. **Owner approval** for runtime dependencies (D-EXEC-003), recorded with a date in the §3
    row.

## 7. GitHub Actions

- Every `uses:` reference is pinned to a **full-length commit SHA**, with the human-readable tag
  in a trailing comment. Tag and branch references fail review; the EP-8 acceptance check greps
  for this.
- Prefer official actions (`actions/checkout`, `actions/setup-node`, `actions/deploy-pages`,
  `actions/dependency-review-action`, `github/codeql-action`). A third-party action needs the
  §6 checklist like any package, plus a read of its source at the pinned SHA.
- The Dependabot `github-actions` ecosystem (configured at EP-2) keeps pins fresh through the
  same weekly, grouped, reviewed-never-auto-merged flow as npm.
- Workflow permissions: repository default is read-only (baseline row A8); each job declares
  only what it needs; `pages: write` and `id-token: write` appear only on the Pages deploy job;
  no secrets are defined in the repository at all (boundary B2).
- `pull_request_target` is never combined with a checkout of fork code (baseline row A10).

## 8. Tool binaries

| Tool | Version in use | Source | Role | Reverify |
|------|----------------|--------|------|----------|
| Node.js | **26.13.1** (LTS "Lithium"; `medrecsim/.nvmrc` and `engines.node >=26.13.1 <27`, enforced at install by `engineStrict: true` in `pnpm-workspace.yaml`, §5.7) | nodejs.org / winget | Toolchain runtime; CI installs the same version from `.nvmrc` via `actions/setup-node` | Each R-phase boundary (next: EP-19). **EP-11b (2026-11-27):** moved from 24.14.1 (LTS "Krypton"), which trailed its own line (24.22.3 by then) and no longer ran on the owner's machine: winget's LTS channel installed 26.13.1 there on 2026-11-10, and Node 25 and later ship no Corepack (owner decision at EP-11a, D-ROAD-006) |
| pnpm | **12.23.0**, a native binary. The wrapper package's SHA-512 is pinned in `medrecsim/package.json#packageManager`; the wrapper's and each of the 16 platform packages' (`@pnpm/exe.<os>-<arch>`) in `medrecsim/pnpm-lock.yaml` (`packageManagerDependencies`, written by pnpm 12) | Two npm registry tarballs, the wrapper and this host's binary package, installed by **`medrecsim/scripts/provision-pnpm.mjs`**: it refuses unless the lockfile pins the same version and wrapper hash as `packageManager`, downloads both, refuses unless each SHA-512 matches its pin (nothing written before), installs the wrapper with the npm bundled with Node, scripts ignored and offline against an empty cache (so npm cannot fetch the binary packages itself), places the verified binary over the wrapper's four commands (`pnpm`, `pn`, `pnpx`, `pnx`), on Windows has npm regenerate its shims, and checks the `pnpm` first on PATH. CI runs it with `--beside-node` (setup-node's tool-cache folder, first on PATH); a contributor runs it once per machine and again when the pin moves (npm's global folder; on Windows `%APPDATA%\npm`). No Corepack, no third-party action, no lifecycle script | Package manager ([ADR-4](adr/ADR-4-package-manager.md)); hash-checked downloads are not "unpinned execution" under §5.4, and `pmOnFail: error` makes pnpm refuse to run at any other version | Each R-phase boundary (next: EP-19). **EP-11c (2026-11-28), owner decisions:** 12.23.0 (`latest`, trialled end to end, byte-identical to this PC's pnpm) over 11.25.0, because the owner keeps pnpm 12 as this PC's global pnpm (D-ROAD-007); the script links the binary itself rather than allowing the wrapper's install script (which leaves the binary as a second global package), a bare binary in a folder of its own, or pnpm's own switch (`pmOnFail: download`: it checks the lockfile's pins but runs the installed pnpm, with a warning, when the check or the run fails); `pmOnFail: error` stays, and UniGetUI, which installed 12.23.0 on this PC on 2026-11-27, is set to skip pnpm (OT-2), so the PC's pnpm moves only with the pin. **EP-11b (2026-11-27), owner decision:** the hash-checked download rather than a lockfile-pinned standalone `corepack` package (0.36.0) |
| gitleaks | 8.30.1 (pinned in `.gitleaks.toml`) | winget `Gitleaks.Gitleaks` | Pre-commit secret scan (boundary B5) | **EP-8 decision (2026-09-04): stay on 8.30.1.** The binary works, the default ruleset still receives security patches upstream, and the successor project had not published a stable release with a verified-compatible ruleset format at the time of checking; migrating now would trade a working control for churn. Next reverification: **EP-19** (the `v0.1.0` tag), then each R-phase boundary. Migration trigger: a gitleaks advisory without a patch, or the successor reaching a stable release that reads `.gitleaks.toml` unchanged. |
| GitHub CLI (`gh`) | 2.100.0 (2.98.0 at EP-1; updated by winget) | winget `GitHub.cli` | Baseline verification, ruleset export, incident runbook | Each R-phase boundary |
| git | 2.55.0 | Git for Windows | Everything; `git-filter-repo` needs ≥ 2.36 | Each R-phase boundary |
| git-filter-repo | Not installed by default; installed only when INCIDENT-PROCEDURE §A is executed | `pip install git-filter-repo` or the single-file script from the upstream repository | History rewrite (needs ≥ 2.47 for `--sensitive-data-removal`) | At use |

No tool binary is committed to the repository. Versions are recorded here and in
SECURITY-BASELINE.md so that a "works on my machine" difference can be diagnosed.

## 9. Update cadence and review

**Weekly, grouped, reviewed, never auto-merged.** Dependabot opens at most five PRs per
ecosystem per week (`.github/dependabot.yml`, EP-2). There is deliberately no auto-merge
workflow, and Actions cannot approve PRs (baseline row A9). Reviewing a Dependabot PR means:

1. Read the grouped changelog links; look for licence changes, new install scripts, new
   maintainers, and major-version behaviour changes.
2. Diff the lockfile: every *new* transitive package gets a glance at name, publisher, and
   scripts.
3. CI green on both operating systems (EP-8 matrix), including the bundle-budget check.
4. Merge or close with a one-line reason. A closed update is revisited the following week; a
   security advisory is not closed without a written accepted-risk note.

Where a major version is known to be unusable for a stated reason, `.github/dependabot.yml`
carries an `ignore` rule for that major with the reason and the removal condition written
beside it, so the weekly review is not spent re-closing the same PR. Current rules (EP-8,
2026-09-04): `typescript` majors (7.x unsupported by typescript-eslint and svelte-check) and
`@types/node` majors (tracks the pinned Node LTS line; 26.x since EP-11b, the rule's comment
moved with it). Each rule is removed in the same change that lifts its reason.

**Security advisories** (Dependabot alerts, baseline row A4) are triaged on a best-effort
basis with no SLA (SUPPORT.md, SECURITY.md). Resolution options in order of preference: update,
pin to a fixed version, remove the dependency, or record an accepted risk in
SECURITY-BASELINE.md with the reason and a re-check date. An advisory affecting a *runtime*
dependency with a plausible path to a learner's browser is treated as a vulnerability under
INCIDENT-PROCEDURE.md §C.

**Annual audit**, aligned with the annual content re-review (D-GOV-001, D-RISK-005) so that
there is exactly one recurring obligation, not two: re-read §3 and §4 row by row; remove
anything unused; confirm each maintenance-health answer is still true; regenerate
THIRD-PARTY.md; re-measure the bundle; update the status line of this document. The audit is
also part of the EP-38 release audit (gate 6: THIRD-PARTY regenerated, registry complete).

## 10. Removal

Dependencies are removed when they stop earning their row: the feature was cut, owned code
replaced them, or maintenance health failed. Removal is a normal PR with the row deleted and
THIRD-PARTY.md regenerated; it needs no approval.

## 11. Revisit triggers

- ~~**EP-8** seeds §3 and §4, confirms the package-manager commands in §5, pins Node, and
  decides the gitleaks successor question.~~ Done 2026-09-04 (EP-8 handoff).
- **EP-9** adds `zod` and `yaml` to §4 (ADR-2, ADR-3) with the §6 checklist in its handoff;
  any proposal to validate at runtime with Zod is a §3 addition (owner).
- **Any proposed addition to §3** (owner decision).
- **Any Dependabot or CodeQL alert** that ends in an accepted risk.
- **Every tagged release** and the EP-38 audit (gates 5 and 6).
- **Any change to D-ARCH-007** (bundle budget) or to the framework/validation ADRs.
- **A move of the Node LTS line** (EP-11b's checklist): `.nvmrc`, `engines.node`,
  `@types/node` and its Dependabot rule's comment move together, with §8; after any change to
  `packageManager`, `node scripts/provision-pnpm.mjs` runs again on each machine.
- **A move of the pnpm pin** (EP-11c's checklist; Dependabot does not update `packageManager`):
  the version and wrapper hash in `packageManager`; the lockfile's `packageManagerDependencies`,
  which any pnpm command run at the new version rewrites (review the diff: the wrapper's and the
  16 platform packages' hashes; the script refuses while it disagrees with `packageManager`);
  the trial of EP-11c's table (settings, engine checks, frozen install, `pnpm verify`); §8; then
  the script on each machine, this PC included, where UniGetUI skips pnpm (OT-2).
